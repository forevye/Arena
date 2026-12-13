// Pencereler: kart ayrıntısı, deste, ordu ve yükseltme. Hepsi kayda abone olur; kayıt değişince yerinde yeniden çizilir.
// Pencereler kaplama katmanında açıldığı için uyarılar toast yerine pencere içindeki mesaj bandında gösterilir.
import type { SaveData } from '../../../shared/types';
import { B, CARD_MAP, DECK_SIZE, RARITIES } from '../../../shared/rules/data';
import { owns } from '../../../shared/rules/cards';
import { haptic, sfx, type Sfx } from '../../app/audio';
import { shell, type Handle } from '../../app/shell';
import { getSave, subscribe, update } from '../../app/store';
import { h, replace, type Child } from '../../ui/dom';
import { fmtNum } from '../../ui/format';
import { bar, icon, type IconName } from '../../ui/widgets';
import { ATTACK_LABEL, RAID_TARGET_LABEL, SPELL_ICON, TARGET_LABEL } from './copy';
import {
  DEFAULT_VIEW, armyTotals, collectionRows, deckAdd, deckAuto, deckRemove, deckReplace, deckReport, doUpgrade,
  raidSpellToggle, reserveAuto, reserveStep, saveSig, spellPower, upgradeView, visibleRows,
  type CardRow, type KindFilter, type OpResult,
} from './model';
import { chipBtn, ctBtn, dec, focusBack, focusKey, gauge, note, rarityPill, restoreFocus, safeCard, statTile, stepper, thumb } from './parts';
import { MAX_TROOPS, attackTypeOf, isTroop, troopStats } from './troop-api';

/* ───────────── Ortak çerçeve ───────────── */

type Tone = 'ok' | 'warn' | 'info';
interface Ctx { say(tone: Tone, text: string): void; close(): void; repaint(): void }
interface View { title: string; rarity?: string; aside?: Child; sub?: Child; body: Child[]; foot?: Child[] }

/** Yeni seviye atlayan kart: bir sonraki çizimde bir kez parlar. */
let forge: string | null = null;

const keyOf = (id: string): string => id.replace(/[^\w-]/g, '');
const nameOf = (id: string): string => CARD_MAP[id]?.name ?? 'Kart';

/** Alt sayfa çerçevesi: başlık, sabit alt başlık, mesaj bandı, kayan gövde, alt eylem çubuğu. */
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** Modal pencerede Tab/Shift+Tab odağı pencerenin içinde döndürür (arkadaki sayfaya kaçmaz). */
function trapTab(root: HTMLElement): void {
  root.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const list = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.getClientRects().length > 0);
    if (!list.length) { e.preventDefault(); root.focus(); return; }
    const first = list[0], last = list[list.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || at === root)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  });
}

function frame(label: string, tall: boolean, view: (ctx: Ctx) => View): Handle {
  const prev = document.activeElement as HTMLElement | null;
  const hd = h('div', { class: 'ct-hd' });
  const sub = h('div', { class: 'ct-sub' });
  const msg = h('div', { class: 'ct-msg', role: 'status', 'aria-live': 'polite' });
  const sc = h('div', { class: 'ct-sc' });
  const ft = h('div', { class: 'ct-ft' });
  const closeBtn = h('button', { type: 'button', class: 'ct-x', 'aria-label': 'Kapat' }, icon('close'));
  let timer = 0;
  let off: () => void = () => undefined;
  let sig = '';

  const handle = shell.sheet({
    body: [hd, sub, msg, sc, ft],
    cls: 'ct-sheet' + (tall ? ' ct-tall' : '') + (getSave().settings.reducedMotion ? ' ct-calm' : ''),
    onClose: () => { off(); window.clearTimeout(timer); focusBack(prev); },
  });
  closeBtn.addEventListener('click', () => { sfx('tap'); handle.close(); });
  handle.el.setAttribute('role', 'dialog');
  handle.el.setAttribute('aria-modal', 'true');
  handle.el.setAttribute('aria-label', label);
  handle.el.tabIndex = -1;
  trapTab(handle.el);

  const ctx: Ctx = {
    close: () => handle.close(),
    repaint: () => paint(true),
    say(tone, text) {
      window.clearTimeout(timer);
      msg.className = 'ct-msg ' + tone;
      replace(msg, icon(tone === 'ok' ? 'check' : tone === 'warn' ? 'warning' : 'info'), h('span', null, text));
      timer = window.setTimeout(() => { replace(msg); msg.className = 'ct-msg'; }, 4500);
    },
  };

  function paint(force = false): void {
    const k = saveSig(getSave());
    if (!force && k === sig) return;
    sig = k;
    const fk = focusKey(handle.el);
    const top = sc.scrollTop;
    const v = view(ctx);
    replace(hd, h('h2', { class: 'ct-title' + (v.rarity ? ' r-' + v.rarity : '') }, v.title), v.aside, closeBtn);
    replace(sub, v.sub);
    sub.hidden = !v.sub;
    replace(sc, ...v.body);
    sc.scrollTop = top;
    replace(ft, ...(v.foot ?? []));
    ft.hidden = !v.foot?.length;
    restoreFocus(handle.el, fk);
  }

  paint(true);
  off = subscribe(() => paint());
  handle.el.focus({ preventScroll: true });
  return handle;
}

/** İşlemi kayıt üzerinde uygular; sonucu mesaj bandına yazar, ses/titreşim verir. */
function act(ctx: Ctx, fn: (s: SaveData) => OpResult, good: Sfx = 'card'): boolean {
  const r = update(fn);
  ctx.say(r.ok ? 'ok' : 'warn', r.msg);
  if (r.ok) { sfx(good); haptic(10); } else { sfx('error'); haptic([18, 36, 18]); }
  return r.ok;
}

const section = (title: string, ...kids: Child[]): HTMLElement => h('section', { class: 'ct-sec' }, h('h4', { class: 'ct-h' }, title), ...kids);
const countChip = (n: number, cap: number, bad: boolean): HTMLElement =>
  h('span', { class: 'ct-count num' + (bad ? ' bad' : n >= cap ? ' full' : ''), 'aria-label': `${n}/${cap}` }, `${n}/${cap}`);
const rowOf = (s: SaveData, id: string): CardRow => {
  const r = collectionRows(s).find(x => x.id === id);
  if (!r) throw new Error('Kart satırı yok: ' + id);
  return r;
};

/* ───────────── Geliştirme paneli (kart penceresi ve tek başına pencere) ───────────── */

const cost = (ic: IconName, n: number, ok: boolean, name: string): HTMLElement =>
  h('span', { class: 'ct-cost ' + (ok ? 'ok' : 'no'), 'aria-label': `${name}: ${fmtNum(n)} gerekli, ${ok ? 'yeterli' : 'yetersiz'}` },
    icon(ic), h('b', { class: 'num' }, fmtNum(n)), icon(ok ? 'check' : 'cross'));

function upgradeNow(ctx: Ctx, id: string): void {
  const r = update(st => doUpgrade(st, id));
  if (!r.ok) { ctx.say('warn', r.msg); sfx('error'); haptic([18, 36, 18]); return; }
  forge = id;
  sfx('upgrade'); haptic([14, 30, 14]);
  const extra = r.achievements.map(a => `${a.name} (+${a.gems} elmas)`).join(', ');
  ctx.say('ok', `${nameOf(id)} seviye ${r.toLevel} oldu.${extra ? ` Başarım: ${extra}.` : ''}`);
  ctx.repaint();
}

function upgradeSection(ctx: Ctx, id: string, s: SaveData): HTMLElement {
  const v = upgradeView(s, id);
  const def = CARD_MAP[id];
  const sec = h('section', { class: 'ct-sec ct-up' + (v.ready ? ' ready' : '') }, h('h4', { class: 'ct-h' }, 'Geliştirme'));
  if (!v.owned) { sec.append(note('hint', 'Bu kartı koleksiyonuna ekleyince geliştirebilirsin.')); return sec; }
  if (v.maxed) { sec.append(h('p', { class: 'ct-maxed' }, icon('crown'), `En yüksek seviyedesin (Sv ${v.level}).`)); return sec; }
  sec.append(
    h('div', { class: 'ct-lvrow' }, h('b', { class: 'num' }, `Sv ${v.level}`), icon('chevron-right'), h('b', { class: 'num to' }, `Sv ${v.toLevel}`)),
    h('div', { class: 'ct-line' }, h('span', { class: 'ct-k' }, 'Kopya'), bar(Math.min(1, v.have / Math.max(1, v.need)), `${v.have}/${v.need}`, v.copiesOk ? 'gold' : 'blue')),
    h('div', { class: 'ct-line' }, h('span', { class: 'ct-k' }, 'Bedel'), h('div', { class: 'ct-costs' },
      v.gold > 0 ? cost('gold', v.gold, v.goldOk, 'Altın') : null,
      v.essence > 0 ? cost('essence', v.essence, v.essenceOk, 'Büyü özü') : null)),
  );
  if (v.diffs.length) {
    sec.append(h('div', { class: 'ct-diffs' }, ...v.diffs.map(d =>
      h('div', { class: 'ct-diff' },
        h('span', { class: 'ct-k' }, d.label),
        h('b', { class: 'num' }, `${fmtNum(d.from)}${d.unit}`), icon('chevron-right'),
        h('b', { class: 'num up' }, `${fmtNum(d.to)}${d.unit}`),
        h('em', null, `+${fmtNum(d.to - d.from)}${d.unit}`)))));
  } else if (!isTroop(def)) {
    sec.append(note('hint', 'Bu büyünün gücü seviyeyle artmıyor.'));
  }
  sec.append(ctBtn('Geliştir', {
    tone: 'gold', icon: 'upgrade', block: true, off: !v.ready, key: 'up-' + keyOf(id),
    onClick: () => upgradeNow(ctx, id),
    onBlocked: () => { ctx.say('warn', v.blockers[0] ?? 'Şimdi geliştirilemez.'); sfx('error'); haptic([18, 36, 18]); },
  }));
  for (const b of v.blockers) sec.append(note('hint', b));
  return sec;
}

/* ───────────── Kart ayrıntısı ───────────── */

export function openCard(id: string): Handle | undefined {
  if (!CARD_MAP[id]) { shell.toast('Bu kart bulunamadı.', 'warn'); return undefined; }
  return frame(nameOf(id), true, ctx => cardView(id, ctx));
}

function cardView(id: string, ctx: Ctx): View {
  const s = getSave();
  const def = CARD_MAP[id];
  const row = rowOf(s, id);
  const lv = Math.max(1, row.level);
  const burst = forge === id;
  if (burst) forge = null;

  const body: Child[] = [];
  body.push(h('section', { class: 'ct-hero' },
    h('div', { class: 'ct-hero-card' + (burst ? ' ct-forge' : '') },
      safeCard(id, { width: 124, locked: !row.owned, level: row.owned ? row.level : undefined, copies: row.owned ? { have: row.copies, need: row.need } : undefined })),
    h('div', { class: 'ct-hero-info' },
      h('div', { class: 'ct-pills' }, rarityPill(def.rarity), h('span', { class: 'ct-pill' }, row.troop ? 'Birlik' : 'Büyü'),
        isTroop(def) ? h('span', { class: 'ct-pill' }, ATTACK_LABEL[attackTypeOf(def)]) : null),
      h('p', { class: 'ct-role' }, def.role),
      h('p', { class: 'ct-desc' }, def.desc),
      row.owned
        ? h('p', { class: 'ct-lvline num' }, `Seviye ${row.level}/${B.maxCardLevel}`)
        : h('p', { class: 'ct-lock' }, icon('lock'), row.lock ?? ''))));

  if (isTroop(def)) {
    const st = troopStats(def, lv);
    body.push(section('Özellikler',
      h('div', { class: 'ct-stats' },
        statTile('Can', fmtNum(st.hp), 'heart'), statTile('Hasar', fmtNum(st.dmg), 'sword'),
        statTile('Saniyelik hasar', dec(st.dmg / def.atkInterval), 'bolt'), statTile('Saldırı aralığı', `${dec(def.atkInterval)} sn`, 'clock'),
        statTile('Menzil', `${dec(def.range)} kare`, 'target'), statTile('Hız', `${dec(def.speed)} kare/sn`, 'speed'),
        statTile('Enerji', String(def.cost), 'energy')),
      h('dl', { class: 'ct-kv' },
        h('dt', null, 'Hedef'), h('dd', null, TARGET_LABEL[def.target]),
        h('dt', null, 'Baskında hedef'), h('dd', null, RAID_TARGET_LABEL[def.raidTarget])),
      h('p', { class: 'ct-fine' }, `Değerler seviye ${lv} içindir.`)));
    body.push(h('section', { class: 'ct-sec ct-box' }, h('h4', { class: 'ct-h' }, icon('star'), def.ability.name), h('p', { class: 'ct-desc' }, def.ability.desc)));
  } else {
    const p = spellPower(def, lv);
    body.push(section('Etki',
      h('div', { class: 'ct-stats' },
        statTile('Enerji', String(def.cost), 'energy'),
        statTile('Alan', `${dec(def.spell.radius)} kare`, 'target'),
        def.spell.duration > 0 ? statTile('Süre', `${dec(def.spell.duration)} sn`, 'clock') : null,
        statTile(p.label, `${fmtNum(p.value)}${p.unit}`, SPELL_ICON[def.spell.fx])),
      h('p', { class: 'ct-desc' }, def.spell.text),
      h('p', { class: 'ct-fine' }, `Değerler seviye ${lv} içindir.`)));
  }

  body.push(upgradeSection(ctx, id, s));

  if (row.owned && row.troop) {
    const n = s.army.reserve[id] ?? 0;
    if (row.inDeck) {
      body.push(section('Baskın ordusu',
        h('div', { class: 'ct-armyrow' },
          h('p', null, `Bu birlikten ${n} adet taşıyorsun. Ordu: ${deckReport(s).total}/${MAX_TROOPS}.`),
          stepper({
            value: n, label: def.name, key: 'r-' + keyOf(id), canDec: n > 1, canInc: deckReport(s).total < MAX_TROOPS,
            onDec: () => act(ctx, st => reserveStep(st, id, -1), 'tap'), onInc: () => act(ctx, st => reserveStep(st, id, 1), 'tap'),
          }))));
    } else {
      body.push(section('Baskın ordusu', note('hint', 'Ordunda yer alması için önce bu birliği desteye ekle.')));
    }
  }
  if (row.owned && !isTroop(def)) {
    const slots = B.raid.spellSlots;
    body.push(section('Baskın büyü yuvası', ctBtn(row.inRaid ? 'Yuvadan çıkar' : 'Yuvaya koy', {
      tone: row.inRaid ? 'ghost' : 'arcane', icon: SPELL_ICON[def.spell.fx], block: true, sub: `${s.raidSpells.length}/${slots} yuva dolu`, key: 'raid',
      onClick: () => act(ctx, st => raidSpellToggle(st, id), 'spell'),
    })));
  }

  return {
    title: def.name, rarity: def.rarity, body,
    foot: [deckToggle(ctx, row, s)],
  };
}

function deckToggle(ctx: Ctx, row: CardRow, s: SaveData): HTMLElement {
  if (!row.owned) {
    return ctBtn('Koleksiyonunda yok', { tone: 'ghost', icon: 'lock', block: true, off: true, key: 'deck', onClick: () => undefined, onBlocked: () => ctx.say('info', row.lock ?? 'Bu kart henüz açılmadı.') });
  }
  if (row.inDeck) {
    return ctBtn('Desteden çıkar', { tone: 'blood', icon: 'minus', block: true, key: 'deck', onClick: () => act(ctx, st => deckRemove(st, row.id)) });
  }
  if (s.deck.length >= DECK_SIZE) {
    return ctBtn('Desteye ekle', { tone: 'gold', icon: 'deck', block: true, sub: 'Deste dolu: yerine koyacağın kartı seç', key: 'deck', onClick: () => { ctx.close(); openDeck(row.id); } });
  }
  return ctBtn('Desteye ekle', { tone: 'gold', icon: 'plus', block: true, key: 'deck', onClick: () => act(ctx, st => deckAdd(st, row.id)) });
}

/* ───────────── Yalnızca geliştirme ───────────── */

export function openUpgrade(id: string): Handle | undefined {
  if (!CARD_MAP[id]) { shell.toast('Bu kart bulunamadı.', 'warn'); return undefined; }
  return frame(`${nameOf(id)}: geliştirme`, false, ctx => {
    const s = getSave();
    const row = rowOf(s, id);
    const burst = forge === id;
    if (burst) forge = null;
    return {
      title: nameOf(id), rarity: CARD_MAP[id].rarity,
      body: [
        h('div', { class: 'ct-hero mini' },
          h('div', { class: 'ct-hero-card' + (burst ? ' ct-forge' : '') },
            safeCard(id, { width: 88, locked: !row.owned, level: row.owned ? row.level : undefined })),
          h('div', { class: 'ct-hero-info' }, h('div', { class: 'ct-pills' }, rarityPill(CARD_MAP[id].rarity)), h('p', { class: 'ct-role' }, CARD_MAP[id].role))),
        upgradeSection(ctx, id, s),
      ],
    };
  });
}

/* ───────────── Arena destesi ───────────── */

export function openDeck(pick?: string): Handle {
  const s0 = getSave();
  let pending: string | null = pick && CARD_MAP[pick] && owns(s0, pick) && !s0.deck.includes(pick) ? pick : null;
  let sel: string | null = null;
  let kind: KindFilter = 'all';

  return frame('Arena destesi', true, ctx => {
    const s = getSave();
    const rep = deckReport(s);
    const rows = collectionRows(s);
    const full = s.deck.length >= DECK_SIZE;
    if (pending && !rows.some(r => r.id === pending && r.owned && !r.inDeck)) pending = null;
    if (sel && !s.deck.includes(sel)) sel = null;

    const onSlot = (id: string | null): void => {
      if (pending) {
        const incoming = pending;
        pending = null;
        if (id) act(ctx, st => deckReplace(st, id, incoming)); else act(ctx, st => deckAdd(st, incoming));
        ctx.repaint();
        return;
      }
      if (!id) { ctx.say('info', 'Boş yuva. Aşağıdaki koleksiyondan bir kart seç.'); return; }
      sel = sel === id ? null : id;
      ctx.repaint();
    };
    const onPick = (id: string): void => {
      if (sel) {
        const out = sel;
        sel = null;
        act(ctx, st => deckReplace(st, out, id));
        ctx.repaint();
        return;
      }
      if (!full) { act(ctx, st => deckAdd(st, id)); return; }
      pending = pending === id ? null : id;
      sfx('tap');
      ctx.repaint();
    };

    /* yuvalar */
    const slots = h('div', { class: 'ct-slots', role: 'group', 'aria-label': `Deste yuvaları, ${s.deck.length}/${DECK_SIZE}` });
    for (let i = 0; i < DECK_SIZE; i++) {
      const id = s.deck[i] as string | undefined;
      if (id) {
        const r = rows.find(x => x.id === id);
        const b = h('button', {
          type: 'button', class: 'ct-slot' + (sel === id ? ' sel' : '') + (pending ? ' target' : ''), 'aria-pressed': String(sel === id),
          'aria-label': `${nameOf(id)}, seviye ${r?.level ?? 1}${pending ? '. Yerine koymak için dokun' : ''}`, 'data-k': 's-' + keyOf(id),
        }, safeCard(id, { level: r?.level }));
        b.addEventListener('click', () => { sfx('tap'); onSlot(id); });
        slots.appendChild(b);
      } else {
        const b = h('button', { type: 'button', class: 'ct-slot empty' + (pending ? ' target' : ''), 'aria-label': `Boş yuva ${i + 1}`, 'data-k': 'e-' + i }, icon('plus'));
        b.addEventListener('click', () => { sfx('tap'); onSlot(null); });
        slots.appendChild(b);
      }
    }

    /* yönerge */
    const hint = pending
      ? (full ? `${nameOf(pending)} seçildi. Yerine koyacağın kartın yuvasına dokun.` : `${nameOf(pending)} seçildi. Eklemek için bir boş yuvaya dokun.`)
      : sel ? `${nameOf(sel)} seçili. Yerine koymak için aşağıdan bir kart seç ya da desteden çıkar.`
        : full ? 'Deste dolu. Değiştirmek için bir yuvaya, sonra yerine koyacağın karta dokun.'
          : 'Eklemek için aşağıdan bir karta dokun.';
    const hintBar = h('div', { class: 'ct-hint' }, h('p', { role: 'status' }, hint));
    if (pending) hintBar.append(ctBtn('Vazgeç', { tone: 'ghost', key: 'cancel', onClick: () => { pending = null; ctx.repaint(); } }));
    if (sel) {
      const out = sel;
      hintBar.append(
        ctBtn('Ayrıntı', { tone: 'ghost', key: 'detail', onClick: () => { openCard(out); } }),
        ctBtn('Çıkar', { tone: 'blood', icon: 'minus', key: 'remove', onClick: () => { sel = null; act(ctx, st => deckRemove(st, out)); ctx.repaint(); } }),
        ctBtn('Vazgeç', { tone: 'ghost', key: 'cancel', onClick: () => { sel = null; ctx.repaint(); } }));
    }

    /* seçici */
    const pool = visibleRows(rows, { ...DEFAULT_VIEW, kind, sort: 'level' }).filter(r => r.owned && !r.inDeck);
    const picker = h('div', { class: 'ct-slots pick', role: 'group', 'aria-label': 'Koleksiyondan kart seç' });
    for (const r of pool) {
      const on = pending === r.id;
      const b = h('button', {
        type: 'button', class: 'ct-slot pick' + (on ? ' sel' : ''), 'aria-pressed': String(on), 'data-k': 'p-' + keyOf(r.id),
        'aria-label': `${r.def.name}, ${RARITIES[r.def.rarity].name}, seviye ${r.level}. ${sel ? 'Seçili yuvaya koy' : full ? 'Seç' : 'Desteye ekle'}`,
      }, safeCard(r.id, { level: r.level }));
      b.addEventListener('click', () => onPick(r.id));
      picker.appendChild(b);
    }
    const kinds: [KindFilter, string][] = [['all', 'Tümü'], ['troop', 'Birlikler'], ['spell', 'Büyüler']];

    const body: Child[] = [
      slots, hintBar,
      h('div', { class: 'ct-stats three' }, statTile('Birlik', String(rep.troops), 'sword'), statTile('Büyü', String(rep.spells), 'bolt'), statTile('Ort. enerji', dec(rep.avgCost), 'energy')),
      ...rep.issues.map(i => note('bad', i.text)),
      !rep.deckOk && s.deck.length < DECK_SIZE
        ? ctBtn('Otomatik tamamla', { tone: 'arcane', icon: 'refresh', block: true, key: 'auto', onClick: () => act(ctx, deckAuto, 'ok') })
        : null,
      h('div', { class: 'ct-pickhd' },
        h('h4', { class: 'ct-h' }, 'Koleksiyon'),
        h('div', { class: 'ct-chips tight', role: 'toolbar', 'aria-label': 'Kart türü' },
          ...kinds.map(([k, t]) => chipBtn({ label: t, pressed: kind === k, key: 'k-' + k, onClick: () => { kind = k; ctx.repaint(); } })))),
      pool.length ? picker : h('p', { class: 'ct-dim' }, kind === 'all' ? 'Sahip olduğun tüm kartlar destede.' : 'Bu türde destede olmayan kartın yok.'),
    ];
    return { title: 'Arena destesi', aside: countChip(rep.count, DECK_SIZE, !rep.deckOk), body };
  });
}

/* ───────────── Baskın ordusu ───────────── */

export function openArmy(): Handle {
  return frame('Baskın ordusu', true, ctx => {
    const s = getSave();
    const rep = deckReport(s);
    const rows = collectionRows(s);
    const tot = armyTotals(s);
    const troops = rows.filter(r => r.inDeck && r.troop);
    const slotsN = B.raid.spellSlots;

    const list = h('div', { class: 'ct-rows' });
    for (const r of troops) {
      const n = s.army.reserve[r.id] ?? 0;
      const st = r.def && isTroop(r.def) ? troopStats(r.def, Math.max(1, r.level)) : { hp: 0, dmg: 0 };
      const open = h('button', { type: 'button', class: 'ct-link', 'data-k': 'o-' + keyOf(r.id) }, r.def.name);
      open.addEventListener('click', () => { sfx('card'); openCard(r.id); });
      list.appendChild(h('div', { class: 'ct-row' },
        thumb(r.id),
        h('div', { class: 'ct-row-main' },
          h('div', { class: 'ct-row-t' }, open, h('span', { class: 'ct-lvtag num' }, `Sv ${r.level}`)),
          h('div', { class: 'ct-meta num' }, h('span', null, icon('heart'), fmtNum(st.hp)), h('span', null, icon('sword'), fmtNum(st.dmg)))),
        stepper({
          value: n, label: r.def.name, key: 'r-' + keyOf(r.id), canDec: n > 1, canInc: rep.total < MAX_TROOPS,
          onDec: () => act(ctx, x => reserveStep(x, r.id, -1), 'tap'), onInc: () => act(ctx, x => reserveStep(x, r.id, 1), 'tap'),
        })));
    }

    /* baskın büyü yuvaları */
    const rslots = h('div', { class: 'ct-rslots', role: 'group', 'aria-label': `Baskın büyü yuvaları, ${s.raidSpells.length}/${slotsN}` });
    for (let i = 0; i < slotsN; i++) {
      const id = s.raidSpells[i] as string | undefined;
      const def = id ? CARD_MAP[id] : undefined;
      if (id && def && !isTroop(def)) {
        const b = h('button', { type: 'button', class: 'ct-rslot on r-' + def.rarity, 'aria-label': `${def.name}. Yuvadan çıkarmak için dokun`, 'data-k': 'rs-' + keyOf(id) }, icon(SPELL_ICON[def.spell.fx]), h('span', null, def.name));
        b.addEventListener('click', () => act(ctx, x => raidSpellToggle(x, id), 'tap'));
        rslots.appendChild(b);
      } else {
        rslots.appendChild(h('div', { class: 'ct-rslot', role: 'img', 'aria-label': `Boş büyü yuvası ${i + 1}` }, icon('plus')));
      }
    }
    const spellRows = rows.filter(r => !r.troop && r.owned);
    const spellChips = spellRows.length
      ? h('div', { class: 'ct-chips wrap', role: 'group', 'aria-label': 'Sahip olunan büyüler' }, ...spellRows.map(r =>
        chipBtn({
          label: r.def.name, pressed: r.inRaid, quiet: true, key: 'sp-' + keyOf(r.id),
          icon: r.def && !isTroop(r.def) ? SPELL_ICON[r.def.spell.fx] : undefined, rarity: r.def.rarity,
          onClick: () => act(ctx, x => raidSpellToggle(x, r.id), 'spell'),
        })))
      : h('p', { class: 'ct-dim' }, 'Henüz büyün yok. Büyü kartları sandıklardan çıkar.');

    const body: Child[] = [
      troops.length ? list : h('p', { class: 'ct-dim' }, 'Destende birlik yok. Önce desteye bir birlik ekle.'),
      ctBtn('Otomatik dağıt', { tone: 'arcane', icon: 'refresh', block: true, key: 'auto', onClick: () => act(ctx, reserveAuto, 'ok') }),
      h('div', { class: 'ct-stats' }, statTile('Toplam can', fmtNum(tot.hp), 'heart'), statTile('Saniyelik hasar', fmtNum(Math.round(tot.dps)), 'bolt')),
      ...rep.issues.map(i => note('bad', i.text)),
      ...rep.hints.map(i => note('hint', i.text)),
      section(`Baskın büyüleri (${s.raidSpells.length}/${slotsN})`, rslots, spellChips),
    ];
    return {
      title: 'Baskın ordusu',
      aside: countChip(rep.total, MAX_TROOPS, !rep.armyOk),
      sub: h('div', { class: 'ct-meter' }, gauge(rep.total, MAX_TROOPS, !rep.armyOk), h('p', null, `Bir savaşta en fazla ${MAX_TROOPS} birlik taşırsın. Seviye bu sınırı değiştirmez.`)),
      body,
    };
  });
}
