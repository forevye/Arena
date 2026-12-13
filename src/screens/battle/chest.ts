// Savaş Merkezi — sandık açma: bekleme penceresi (süre / mücevherle hızlandırma) ve açılış animasyonu.
// Açma kuralı ve içerik `openChest` (progress.ts) içindedir: içerik tek `update` çağrısında hesaplanıp kayda işlenir ve yuva boşalır.
// Animasyon yalnızca gösterimdir; erken kapatılsa bile ödül kaybolmaz, ikinci kez de verilmez (aynı sandık: kilit + boş yuva).
import { shell } from '../../app/shell';
import { haptic, sfx } from '../../app/audio';
import { getSave, now, rng, update } from '../../app/store';
import { h } from '../../ui/dom';
import { cardEl } from '../../ui/card';
import { getChestUrl } from '../../art';
import { chestReady, chestSkipGems, openChest, type OpenChestResult } from '../../../shared/rules/progress';
import { Lock } from './pure-core';
import { btn, calmClass, chestImg, liveTimer } from './ui';
import { btModal, chestName, resChip } from './ui-pop';

const lock = new Lock();

export function openChestFlow(arg?: unknown): void {
  const raw = typeof arg === 'object' && arg !== null ? (arg as { index?: unknown }).index : undefined;
  const index = typeof raw === 'number' && Number.isInteger(raw) ? raw : -1;
  const slot = getSave().chests[index];
  if (!slot) { shell.toast('Bu yuvada sandık yok.', 'warn'); return; }
  if (chestReady(slot, now())) startOpen(index, false); else waitDialog(index);
}

/** Sandığı gerçekten açar: kilit → tek `update` → animasyon. */
function startOpen(index: number, useGems: boolean): void {
  const slot = getSave().chests[index];
  if (!slot) return;
  const release = lock.acquire('open:' + slot.uid);            // sandık kimliği benzersizdir: aynı sandık ikinci kez açılmaz
  if (!release) return;
  const r = update(s => openChest(s, index, rng, now(), useGems));
  if (!r.ok || !r.loot || !r.type) { release(); shell.toast(r.reason ?? 'Sandık açılamadı.', 'warn'); return; }
  playReveal(r, release);
}

/* ───────────── Bekleme penceresi ───────────── */
function waitDialog(index: number): void {
  const slot = getSave().chests[index];
  if (!slot) return;
  btModal(chestName(slot.type), close => {
    const timeEl = h('b', { class: 'bt-big num' });
    const actions = h('div', { class: 'bt-col' });
    const stop = liveTimer(timeEl, () => slot.readyAt, { prefix: 'Hazır olmasına: ', done: 'Hazır!', onDone: () => queueMicrotask(showMain) });
    const closeAll = (): void => { stop(); close(); };
    function showMain(): void {
      const cur = getSave().chests[index];
      if (!cur) { closeAll(); return; }
      const ready = chestReady(cur, now());
      const cost = chestSkipGems(cur, now());
      const poor = getSave().res.gems < cost;
      actions.replaceChildren(
        ready ? btn('AÇ', () => { closeAll(); startOpen(index, false); }, { kind: 'gold', xl: true, block: true })
          : btn('Mücevherle aç', () => (poor ? shell.toast('Yeterli mücevherin yok.', 'warn') : showConfirm(cost)), { kind: 'ember', block: true, icon: 'gem', sub: `${cost} mücevher`, soft: poor }),
        btn('Bekle', closeAll, { kind: 'steel', block: true }));
    }
    function showConfirm(cost: number): void {
      actions.replaceChildren(
        h('p', { class: 'bt-center' }, `${cost} mücevher harcanacak. Onaylıyor musun?`),
        h('div', { class: 'bt-row2' },
          btn('Vazgeç', showMain, { kind: 'steel' }),
          btn('Onayla', () => { closeAll(); startOpen(index, true); }, { kind: 'ember', icon: 'gem' })));
    }
    showMain();
    return [
      h('div', { class: 'bt-wait' }, chestImg(slot.type, false, 'bt-wait-img'), timeEl),
      h('p', { class: 'bt-muted bt-center' }, 'Sandık süre dolunca açılır. Beklemek ücretsizdir.'),
      actions,
    ];
  });
}

/* ───────────── Açılış animasyonu ───────────── */
function playReveal(r: OpenChestResult, release: () => void): void {
  const loot = r.loot!, type = r.type!;
  const discovered = new Set(r.discovered ?? []);
  const reduce = getSave().settings.reducedMotion;
  const timers: number[] = [];
  const later = (ms: number, fn: () => void): void => { if (reduce) fn(); else timers.push(window.setTimeout(fn, ms)); };
  const stopTimers = (): void => { timers.forEach(clearTimeout); timers.length = 0; };

  const items = h('div', { class: 'bt-fx-items' });
  const glow = h('div', { class: 'bt-fx-glow', 'aria-hidden': 'true' });
  const img = chestImg(type, false, 'bt-fx-chest');
  const wrap = h('div', { class: 'bt-fx-chestwrap' }, glow, img);
  const hint = h('p', { class: 'bt-muted bt-center bt-fx-hint' }, 'Dokun: hepsini göster');
  const footer = h('div', { class: 'bt-fx-footer' });
  const view = h('div', { class: `bt-full bt-scope bt-chestfx${calmClass()}` }, h('h2', { class: 'bt-fx-title' }, chestName(type)), wrap, items, hint, footer);
  const full = shell.fullscreen(view);
  let closed = false;
  const finish = (): void => {
    if (closed) return;
    closed = true; stopTimers(); full.close(); release();
  };

  // Gösterilecek satırlar: kaynaklar, sonra kartlar (yeni kart "YENİ" etiketli)
  const queue: (() => HTMLElement)[] = [];
  if (loot.gold) queue.push(() => resChip('gold', loot.gold, true));
  if (loot.gems) queue.push(() => resChip('gems', loot.gems, true));
  if (loot.essence) queue.push(() => resChip('essence', loot.essence, true));
  for (const c of loot.cards) {
    queue.push(() => {
      const label = (discovered.has(c.id) ? 'YENİ ' : '') + '×' + c.n;
      try { return h('div', { class: 'bt-fx-card' }, cardEl(c.id, { width: 84, tag: label })); }
      catch { return h('div', { class: 'bt-fx-card' }, h('b', null, label)); }
    });
  }
  let shown = 0;
  const showNext = (): void => {
    if (shown >= queue.length) return;
    const el = queue[shown++]();
    el.classList.add('bt-pop');
    items.appendChild(el);
    sfx(el.classList.contains('bt-chip') ? 'coin' : 'card');
  };
  const revealButton = (): void => {
    if (footer.childElementCount) return;
    hint.remove();
    footer.appendChild(btn('Devam', finish, { kind: 'gold', xl: true, block: true }));
  };
  const openLid = (): void => { wrap.classList.remove('is-shake'); wrap.classList.add('is-open'); img.src = getChestUrl(type, true); };
  const skip = (): void => { stopTimers(); openLid(); while (shown < queue.length) showNext(); revealButton(); };

  // zincir: sallanma → kapak açılır → öğeler sırayla → Devam
  wrap.classList.add('is-shake'); haptic([10, 30, 10]);
  later(850, () => { openLid(); sfx('chest'); haptic(25); });
  queue.forEach((_, i) => later(1250 + i * 320, showNext));
  later(1250 + queue.length * 320 + 250, revealButton);
  view.addEventListener('click', e => { if (!(e.target as HTMLElement).closest('button')) skip(); });
  if (reduce) skip();
}
