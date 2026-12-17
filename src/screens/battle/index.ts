// SAVAŞ MERKEZİ (Dark Fantasy). Kupa, bölge, Karanlık Arena, Hisar Baskını, Savunma Denemesi, sandıklar, günlük ödül ve görevler.
// Bu dosya savaş SAHNESİNİ çalıştırmaz: savaşlar `shell.open('startArena' | 'startRaid' | 'startDefense')` ile savaş başlatıcısına
// (src/app/battle-launch.ts) devredilir. Ödül/ekonomi hesabı shared/rules/progress.ts içindedir; burada yalnızca gösterilir ve çağrılır.
// Pencere adları (shell.registerOpener): 'chests' · 'chestOpen' {index} · 'daily' · 'quests' · 'achievements' · 'result' {result, rewards}
// · 'raidList' · 'raidPrep' {opponent}. Ağır pencereler ilk kullanımda ayrı parça olarak yüklenir (ana paket bütçesi için).
import { shell } from '../../app/shell';
import { sfx } from '../../app/audio';
import { getSave, now, subscribe, update } from '../../app/store';
import { h, replace } from '../../ui/dom';
import { icon, type IconName } from '../../ui/widgets';
import { fmtDur, fmtNum } from '../../ui/format';
import { B, CARD_MAP, DECK_SIZE, REGIONS, isTroop } from '../../../shared/rules/data';
import { garrisonTotal, setGarrisonCount } from '../../../shared/rules/army';
import type { ChestType, SaveData } from '../../../shared/types';
import { THEME_TINT, roman } from './lore';
import {
  ARMY_CAP, achievementViews, arenaReadiness, botLimit, chestSlotViews, dailyView, freeChestView, questViews, raidReadiness,
  regionProgress, winRate, type ChestSlotView,
} from './pure-core';
import { botBadge, btn, calmClass, chestImg, dot, liveTimer, miniCard, progressBar, secTitle, tintStyle } from './ui';
import { claimFreeChestAction, openCardsFlow, startArena, startDefense } from './actions';

/* ───────────── Kayıt: sekme + pencereler ───────────── */
type Mod<T> = () => Promise<T>;
const rewardsMod: Mod<typeof import('./rewards')> = () => import('./rewards');
const chestMod: Mod<typeof import('./chest')> = () => import('./chest');
const raidMod: Mod<typeof import('./raid')> = () => import('./raid');
const resultMod: Mod<typeof import('./result')> = () => import('./result');

function lazyOpener<T>(load: Mod<T>, call: (m: T, arg: unknown) => unknown): (arg?: unknown) => Promise<void> {
  return async (arg?: unknown): Promise<void> => {
    try { await call(await load(), arg); }
    catch (e) { console.error(e); shell.toast('Bölüm yüklenemedi. Bağlantını kontrol edip tekrar dene.', 'err'); }
  };
}

export function register(): void {
  shell.registerOpener('daily', lazyOpener(rewardsMod, m => m.openDaily()));
  shell.registerOpener('quests', lazyOpener(rewardsMod, m => m.openQuests()));
  shell.registerOpener('achievements', lazyOpener(rewardsMod, m => m.openAchievements()));
  shell.registerOpener('chests', lazyOpener(rewardsMod, m => m.openChests()));
  shell.registerOpener('chestOpen', lazyOpener(chestMod, (m, a) => m.openChestFlow(a)));
  shell.registerOpener('raidList', lazyOpener(raidMod, m => m.openRaidList()));
  shell.registerOpener('raidPrep', lazyOpener(raidMod, (m, a) => m.openRaidPrep(a)));
  shell.registerOpener('result', lazyOpener(resultMod, (m, a) => m.openResult(a)));
  shell.register('battle', mountCenter);
  // Çevrimdışı kullanım: ağır parçalar boşta kalınca önceden yüklenir (service worker önbelleğe alır).
  const idle = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  const warm = (): void => { void rewardsMod(); void chestMod(); void raidMod(); void resultMod(); void import('./sim-link').then(m => m.loadSim()); };
  if (idle) idle.call(window, warm, { timeout: 8000 }); else window.setTimeout(warm, 4000);
}

/* ───────────── Merkez ekranı ───────────── */
function mountCenter(root: HTMLElement): () => void {
  const sc = h('div', { class: `scroll bt-page bt-scope${calmClass()}` });
  root.appendChild(sc);
  const stops: (() => void)[] = [];
  const render = (): void => {
    stops.splice(0).forEach(f => f());
    const s = getSave(), t = now();
    const top = sc.scrollTop;
    const p = regionProgress(s.res.trophies);
    sc.setAttribute('style', tintStyle(THEME_TINT[p.region.theme] ?? THEME_TINT.kingdom));
    replace(sc, hero(s), arenaCard(s), raidCard(s), defenseCard(), chestSection(s, t, stops, () => queueMicrotask(render)), shortcuts(s, t), statsRow(s), honestyNote(s, t));
    sc.scrollTop = top;
  };
  render();
  const off = subscribe(render);
  return () => { off(); stops.splice(0).forEach(f => f()); };
}

function hero(s: SaveData): HTMLElement {
  const p = regionProgress(s.res.trophies);
  return h('section', { class: 'bt-hero', 'aria-label': 'Bölge ve kupa' },
    h('div', { class: 'bt-hero-top' },
      h('div', { class: 'bt-sigil', 'aria-hidden': 'true' }, h('b', null, roman(p.region.id))),
      h('div', { class: 'bt-hero-text' },
        h('span', { class: 'bt-eyebrow' }, `BÖLGE ${roman(p.region.id)} / ${roman(REGIONS.length)}`),
        h('h1', { class: 'bt-h1' }, p.name),
        h('p', { class: 'bt-tag' }, p.tag))),
    h('div', { class: 'bt-trophy-row' },
      h('div', { class: 'bt-trophy', 'aria-label': `${fmtNum(s.res.trophies)} kupa` }, icon('trophy', 'bt-trophy-icon'), h('b', { class: 'num' }, fmtNum(s.res.trophies))),
      h('small', { class: 'bt-muted' }, `Rekor ${fmtNum(s.res.bestTrophies)}`)),
    progressBar(p.frac, p.next ? `${p.nextName}: ${fmtNum(p.remaining)} kupa kaldı` : 'En üst bölgedesin', 'arcane'));
}

function cardHead(ic: IconName, title: string, sub: string, right?: HTMLElement): HTMLElement {
  return h('header', { class: 'bt-card-head' },
    h('span', { class: 'bt-card-icon', 'aria-hidden': 'true' }, icon(ic)),
    h('div', { class: 'bt-card-title' }, h('h2', { class: 'bt-h2' }, title), h('p', { class: 'bt-sub' }, sub)),
    right ?? null);
}

function arenaCard(s: SaveData): HTMLElement {
  const r = arenaReadiness(s);
  const slots = Array.from({ length: DECK_SIZE }, (_, i) => s.deck[i]);
  const deck = h('button', { class: 'bt-deck', type: 'button', 'aria-label': 'Desteyi düzenle' },
    ...slots.map(id => (id ? miniCard(id, 58) : h('span', { class: 'bt-deck-empty' }, '+'))));
  deck.addEventListener('click', () => { sfx('tap'); openCardsFlow('deck'); });
  const rival = h('span', { class: 'bt-rival' }, h('span', { class: 'bt-rival-t' }, 'Rakip:'), botBadge());
  return h('section', { class: 'bt-card bt-card--arena' },
    cardHead('m-arena', 'Karanlık Arena', `İki koridor · ${DECK_SIZE} kartlık deste · en çok ${ARMY_CAP} birlik`, rival),
    deck,
    h('p', { class: `bt-ready ${r.ok ? 'is-ok' : 'is-warn'}`, role: 'status' }, icon(r.ok ? 'check' : 'warning'),
      h('span', null, r.ok ? `Deste ${r.deckCount}/${r.deckSize} · Ordu ${r.armyCount}/${r.armyCap} — savaşa hazır` : (r.errors[0] ?? 'Deste ya da ordu hazır değil.'))),
    btn('SAVAŞ', () => { startArena(); }, { kind: 'ember', xl: true, block: true, icon: 'm-arena' }),
    h('div', { class: 'bt-row2' },
      btn('Deste', () => openCardsFlow('deck'), { kind: 'steel', sm: true, icon: 'deck' }),
      btn('Ordu', () => openCardsFlow('army'), { kind: 'steel', sm: true, icon: 'army' })));
}

function raidCard(s: SaveData): HTMLElement {
  const r = raidReadiness(s);
  return h('section', { class: 'bt-card bt-card--raid' },
    cardHead('m-raid', 'Hisar Baskını', 'Bot hisarlarını incele, savunmaları aş, ganimeti topla.', botBadge()),
    h('div', { class: 'bt-meta' },
      h('span', { class: 'bt-pill' }, icon('army'), `Ordu ${r.armyCount}/${r.armyCap}`),
      h('span', { class: 'bt-pill' }, icon('bolt'), `Büyü ${s.raidSpells.length}/${B.raid.spellSlots}`),
      h('span', { class: 'bt-pill' }, icon('clock'), `${fmtDur(B.raid.durationSec)} süre`)),
    r.ok ? null : h('p', { class: 'bt-ready is-warn', role: 'status' }, icon('warning'), h('span', null, r.errors[0] ?? 'Ordunu hazırla.')),
    btn('RAKİP BUL', () => { shell.open('raidList'); }, { kind: 'gold', xl: true, block: true, icon: 'm-raid' }));
}

function defenseCard(): HTMLElement {
  const save = getSave(), assigned = garrisonTotal(save.army.garrison ?? {});
  return h('section', { class: 'bt-card bt-card--defense' },
    cardHead('m-test', 'Savunma Denemesi', 'Garnizonuna birlik ata; bot saldırdığında onlar da otomatik karşılık verir.', botBadge()),
    h('div', { class: 'bt-meta' }, h('span', { class: 'bt-pill' }, icon('army'), `Garnizon ${assigned}/6`)),
    btn('GARNİZONU DÜZENLE', () => { openGarrisonEditor(); }, { kind: 'ghost', block: true, icon: 'army' }),
    btn('DENEMEYİ BAŞLAT', () => { startDefense(); }, { kind: 'steel', block: true, icon: 'tower' }));
}

function openGarrisonEditor(): void {
  const save = getSave();
  const troops = Object.entries(save.army.reserve).filter(([id, n]) => n > 0 && CARD_MAP[id] && isTroop(CARD_MAP[id]));
  const body = h('div', { class: 'bt-garrison-editor' },
    h('p', { class: 'bt-muted' }, 'En fazla 6 birliği savunmaya ayırabilirsin. Garnizona atanan birlikler baskın ordusundan çıkarılır.'));
  for (const [id] of troops) {
    const count = h('b', { class: 'num' }, String(getSave().army.garrison?.[id] ?? 0));
    const row = h('div', { class: 'bt-meta bt-garrison-row' },
      h('span', { class: 'grow' }, CARD_MAP[id].name),
      btn('−', () => change(-1), { kind: 'ghost', sm: true }), count,
      btn('+', () => change(1), { kind: 'ghost', sm: true }));
    function change(step: number): void {
      const n = getSave().army.garrison?.[id] ?? 0;
      let result: { ok: boolean; reason?: string } = { ok: false };
      update(s => { result = setGarrisonCount(s, id, Math.max(0, n + step)); });
      count.textContent = String(getSave().army.garrison?.[id] ?? 0);
      if (!result.ok) shell.toast(result.reason ?? 'Garnizon değiştirilemedi.', 'warn');
    }
    body.appendChild(row);
  }
  if (!troops.length) body.appendChild(h('p', { class: 'bt-muted' }, 'Önce birlik kartlarından orduya asker ekle.'));
  shell.sheet({ title: 'Garnizon düzeni', body, cls: 'bt-sheet', actions: [{ label: 'Tamam', kind: 'yellow' }] });
}

/* ── Sandıklar ── */
function chestSection(s: SaveData, t: number, stops: (() => void)[], onReady: () => void): HTMLElement {
  const slots = chestSlotViews(s, t);
  const free = freeChestView(s, t);
  const tile = (v: ChestSlotView): HTMLElement => {
    if (v.state === 'empty' || !v.type) return h('div', { class: 'bt-chest is-empty', role: 'img', 'aria-label': 'Boş sandık yuvası' }, h('span', { class: 'bt-chest-void', 'aria-hidden': 'true' }, '◇'), h('small', null, 'Boş'));
    const label = h('small', { class: 'bt-chest-time' });
    if (v.state === 'ready') label.textContent = 'AÇ';
    else stops.push(liveTimer(label, () => v.readyAt, { done: 'AÇ', onDone: onReady }));
    const b = h('button', { class: `bt-chest ${v.state === 'ready' ? 'is-ready' : 'is-locked'}`, type: 'button', 'aria-label': `${v.name}: ${v.state === 'ready' ? 'açmaya hazır' : 'kilitli'}` },
      chestImg(v.type, v.state === 'ready'), label);
    b.addEventListener('click', () => { sfx('tap'); shell.open('chestOpen', { index: v.index }); });
    return b;
  };
  const freeTime = h('small', { class: 'bt-muted' });
  if (free.ready) freeTime.textContent = free.slotFree ? 'Hazır!' : 'Hazır — ama yuvaların dolu';
  else stops.push(liveTimer(freeTime, () => free.readyAt, { prefix: 'Hazır olmasına: ', done: 'Hazır!', onDone: onReady }));
  const freeBtn = btn(free.ready ? (free.slotFree ? 'AL' : 'Yuvalar dolu') : 'Bekle', free.ready && free.slotFree ? claimFreeChestAction : () => { shell.toast(free.ready ? 'Önce bir sandık aç; yuvaların dolu.' : 'Ücretsiz sandık henüz hazır değil.', 'warn'); },
    { kind: 'gold', sm: true, soft: !(free.ready && free.slotFree) });
  return h('section', { class: 'bt-card bt-card--chests' },
    secTitle('Sandıklar', btn('Tümü', () => { shell.open('chests'); }, { kind: 'ghost', sm: true })),
    h('div', { class: 'bt-chests' }, ...slots.map(tile)),
    h('div', { class: 'bt-free' }, chestImg(B.freeChest.type as ChestType, free.ready && free.slotFree, 'bt-free-img'),
      h('div', { class: 'bt-free-text' }, h('b', null, 'Ücretsiz Sandık'), freeTime), freeBtn));
}

/* ── Kısayollar ── */
function shortcut(ic: IconName, label: string, sub: string, name: string, badge: boolean): HTMLElement {
  const b = h('button', { class: 'bt-short', type: 'button' }, icon(ic, 'bt-short-icon'), h('b', null, label), h('small', null, sub), badge ? dot() : null);
  b.addEventListener('click', () => { sfx('tap'); shell.open(name); });
  return b;
}
function shortcuts(s: SaveData, t: number): HTMLElement {
  const d = dailyView(s, t), q = questViews(s), a = achievementViews(s);
  const claimable = q.filter(x => x.done && !x.claimed).length, claimed = q.filter(x => x.claimed).length;
  return h('section', { class: 'bt-shorts' },
    shortcut('daily', 'Günlük Ödül', d.canClaim ? 'Hazır!' : `Seri ${d.streak}`, 'daily', d.canClaim),
    shortcut('quest', 'Görevler', claimable ? `${claimable} ödül hazır` : `${claimed}/${q.length} tamam`, 'quests', claimable > 0),
    shortcut('achievement', 'Başarımlar', `${a.filter(x => x.done).length}/${a.length}`, 'achievements', false),
    // Dünya haritası: rakip araziler ve BOT üsleri (Savaş'ın içinde; alt gezinmede ayrı sekme değildir).
    shell.hasOpener('worldMap') ? shortcut('target', 'Harita', 'Rakip araziler', 'worldMap', false) : null);
}

function statsRow(s: SaveData): HTMLElement {
  const tile = (label: string, value: string): HTMLElement => h('div', { class: 'bt-stat' }, h('small', null, label), h('b', { class: 'num' }, value));
  return h('section', { class: 'bt-stats', 'aria-label': 'İstatistikler' },
    tile('Savaş', fmtNum(s.stats.battles)), tile('Zafer', fmtNum(s.stats.wins)), tile('Kazanma', `%${winRate(s)}`), tile('Yıldız', fmtNum(s.stats.stars)));
}

function honestyNote(s: SaveData, t: number): HTMLElement {
  const lim = botLimit(s, t);
  return h('section', { class: 'bt-note' },
    h('div', { class: 'bt-note-head' }, botBadge(), h('b', null, 'Rakipler şimdilik BOT\'tur')),
    h('p', null, 'Bu sürümde gerçek oyunculu eşleşme yok. Botlar yapay zekâ rakibidir; gerçek oyuncu gibi gösterilmez, sıralamaya ve oyuncu sayısına katılmaz. Ödül kötüye kullanımını önlemek için bot ödülleri günlük sınırlıdır.'),
    progressBar(Math.min(1, lim.wins / Math.max(1, lim.limit)), `Bugünkü bot zaferi: ${lim.wins}/${lim.limit}`, lim.over ? 'ember' : 'venom'),
    h('small', { class: 'bt-muted' }, lim.over ? 'Sınır aşıldı: yeni bot zaferleri yarım ödül verir.' : `İlk ${lim.limit} zafer tam ödül verir; sonrası yarım ödül.`));
}
