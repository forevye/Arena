// Ekranın DOM parçaları. Metinler yalnızca textContent ile eklenir (ui/dom.h); kart adı ve açıklamaları shared verisinden gelir.
import type { Rarity } from '../../../shared/types';
import { CARD_MAP, RARITIES } from '../../../shared/rules/data';
import { getCardArtUrl } from '../../art';
import { sfx } from '../../app/audio';
import { cardEl, type CardOpts } from '../../ui/card';
import { h, type Child } from '../../ui/dom';
import { fmtNum } from '../../ui/format';
import { icon, type IconName } from '../../ui/widgets';
import type { CardRow } from './model';

export const RARITY_ICON: Record<Rarity, IconName> = {
  normal: 'r-normal', ender: 'r-ender', destansi: 'r-destansi', efsanevi: 'r-efsanevi', ozel: 'r-ozel',
};

/** Ondalık sayı: tam sayıysa ondalıksız, değilse virgüllü (Türkçe). */
export const dec = (n: number): string => (Number.isInteger(Math.round(n * 10) / 10) ? String(Math.round(n * 10) / 10) : (Math.round(n * 10) / 10).toFixed(1).replace('.', ','));

/** Kit kartı; kimlik tanınmazsa ekran çökmesin diye sade bir yedek çizer. */
export function safeCard(id: string, o: CardOpts = {}): HTMLElement {
  try { return cardEl(id, o); } catch {
    return h('div', { class: 'card ct-ghost', role: 'img', 'aria-label': 'Bilinmeyen kart', style: o.width ? `--cw:${o.width}px` : undefined }, h('div', { class: 'nameband' }, '?'));
  }
}

/** Küçük yuvarlak kart görseli (ordu satırı, büyü yuvası). */
export function thumb(id: string, level?: number): HTMLElement {
  const def = CARD_MAP[id];
  return h('span', { class: 'ct-thumb r-' + (def?.rarity ?? 'normal'), 'aria-hidden': 'true' }, h('img', { src: getCardArtUrl(id, level), alt: '', draggable: 'false' }));
}

/** Parçalı sayaç: `cap` hücre, ilk `value` tanesi dolu. Geçersizse kırmızı, tamsa altın. */
export function gauge(value: number, cap: number, bad = false): HTMLElement {
  const g = h('div', { class: 'ct-gauge' + (bad ? ' bad' : value >= cap ? ' full' : ''), 'aria-hidden': 'true' });
  for (let i = 0; i < cap; i++) g.appendChild(h('i', { class: i < value ? 'on' : '' }));
  return g;
}

export interface ChipOpts { label: string; pressed: boolean; onClick: () => void; icon?: IconName; rarity?: Rarity; count?: number; key?: string; quiet?: boolean }
export function chipBtn(o: ChipOpts): HTMLButtonElement {
  const b = h('button', { type: 'button', class: 'ct-chip' + (o.rarity ? ' r-' + o.rarity : ''), 'aria-pressed': String(o.pressed), 'data-k': o.key },
    o.icon ? icon(o.icon) : null, h('span', null, o.label), h('i', { class: 'ct-ck', 'aria-hidden': 'true' }, icon('check')), o.count ? h('b', { class: 'ct-n num' }, String(o.count)) : null);
  b.addEventListener('click', () => { if (!o.quiet) sfx('tap'); o.onClick(); });
  return b;
}
export const setPressed = (b: HTMLElement, v: boolean): void => { b.setAttribute('aria-pressed', String(v)); };

export type BtnTone = 'gold' | 'arcane' | 'ghost' | 'blood';
export interface CtBtnOpts {
  tone?: BtnTone; icon?: IconName; sub?: string; off?: boolean; block?: boolean; key?: string;
  onClick: () => void;
  /** `off` iken dokunulursa (neden kapalı olduğunu açıklamak için) */
  onBlocked?: () => void;
}
/** Kapalı düğme `disabled` olmaz: dokununca nedenini söyler (aria-disabled). */
export function ctBtn(label: string, o: CtBtnOpts): HTMLButtonElement {
  const cls = ['ct-btn', o.tone ?? 'ghost', o.off ? 'off' : '', o.block ? 'block' : ''].filter(Boolean).join(' ');
  const b = h('button', { type: 'button', class: cls, 'aria-disabled': o.off ? 'true' : null, 'data-k': o.key },
    o.icon ? icon(o.icon) : null, h('span', null, label), o.sub ? h('small', null, o.sub) : null);
  b.addEventListener('click', () => { if (o.off) o.onBlocked?.(); else o.onClick(); });
  return b;
}

export interface StepperOpts { value: number; label: string; key: string; canDec: boolean; canInc: boolean; onDec: () => void; onInc: () => void }
/** − n + kontrolü. Sınırdayken görünüşte kapalıdır ama dokunuşu yine de açıklama üretir. */
export function stepper(o: StepperOpts): HTMLElement {
  const mk = (kind: 'dec' | 'inc', ic: IconName, can: boolean, fn: () => void): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: 'ct-step ' + kind, 'aria-label': `${o.label}: ${kind === 'dec' ? 'azalt' : 'artır'}`, 'aria-disabled': can ? null : 'true', 'data-k': `${o.key}-${kind}` }, icon(ic));
    b.addEventListener('click', fn);
    return b;
  };
  return h('div', { class: 'ct-stepper', role: 'group', 'aria-label': o.label },
    mk('dec', 'minus', o.canDec, o.onDec),
    h('output', { class: 'ct-val num', 'aria-live': 'polite' }, String(o.value)),
    mk('inc', 'plus', o.canInc, o.onInc));
}

export function resPill(name: IconName, n: number, label: string): HTMLElement {
  return h('span', { class: 'ct-res', title: label, 'aria-label': `${label}: ${fmtNum(n)}` }, icon(name), h('b', { class: 'num' }, fmtNum(n)));
}

export function statTile(label: string, value: string, ic?: IconName): HTMLElement {
  return h('div', { class: 'ct-stat' }, h('span', { class: 'ct-k' }, ic ? icon(ic) : null, label), h('b', { class: 'num' }, value));
}

export type NoteKind = 'bad' | 'hint' | 'ok';
export function note(kind: NoteKind, text: string, extra?: Child): HTMLElement {
  const ic: IconName = kind === 'bad' ? 'warning' : kind === 'ok' ? 'check' : 'info';
  return h('div', { class: 'ct-note ' + kind, role: 'status' }, icon(ic), h('span', null, text), extra);
}

export function rarityPill(rarity: Rarity): HTMLElement {
  return h('span', { class: 'ct-pill r-' + rarity }, icon(RARITY_ICON[rarity]), RARITIES[rarity].name);
}

export function emptyState(text: string, action?: HTMLElement): HTMLElement {
  return h('div', { class: 'ct-empty' }, icon('search'), h('p', null, text), action);
}

/** Izgara hücresi: kit kartı + işaretler. Erişilebilir ad tüm durumu söyler. */
export function cell(row: CardRow, onOpen: () => void): HTMLButtonElement {
  const { def } = row;
  const label = [
    def.name, RARITIES[def.rarity].name, row.troop ? 'birlik' : 'büyü',
    row.owned ? `seviye ${row.level}` : `kilitli, ${row.lock ?? ''}`,
    row.inDeck ? 'destede' : '', row.troop && row.reserve > 0 ? `orduda ${row.reserve} adet` : '',
    row.inRaid ? 'baskın yuvasında' : '', row.upgradable ? 'yükseltilebilir' : '',
  ].filter(Boolean).join(', ');

  const cap = h('span', { class: 'ct-cap' });
  if (!row.owned) cap.append(icon('lock'), h('span', null, row.lock ?? ''));
  else {
    if (row.inDeck) cap.append(h('span', { class: 'ct-tag deck' }, icon('deck'), 'Destede'));
    if (row.troop && row.reserve > 0) cap.append(h('span', { class: 'ct-tag army', title: 'Baskın ordusundaki adet' }, '×' + row.reserve));
    if (!row.troop && row.inRaid) cap.append(h('span', { class: 'ct-tag raid' }, icon('m-raid'), 'Baskın'));
  }

  const b = h('button', { type: 'button', class: 'ct-cell' + (row.owned ? '' : ' locked') + (row.upgradable ? ' up' : '') + (row.inDeck ? ' indeck' : ''), 'aria-label': label, 'data-k': 'c-' + row.id.replace(/[^\w-]/g, '') },
    safeCard(row.id, { locked: !row.owned, level: row.owned ? row.level : undefined, copies: row.owned ? { have: row.copies, need: row.need } : undefined }),
    row.upgradable ? h('span', { class: 'ct-flag', 'aria-hidden': 'true' }, icon('upgrade')) : null,
    cap);
  b.addEventListener('click', () => { sfx('card'); onOpen(); });
  return b;
}

/* ───────────── Odak koruma: yeniden çizimden sonra aynı düğmeye dön ───────────── */
export function focusKey(root: HTMLElement): string | null {
  const a = document.activeElement as HTMLElement | null;
  return a && root.contains(a) ? a.getAttribute('data-k') : null;
}
export function restoreFocus(root: HTMLElement, key: string | null): void {
  if (!key) return;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-k]'))) {
    if (el.getAttribute('data-k') === key) { el.focus({ preventScroll: true }); return; }
  }
}

/** Pencere kapanınca odağı açan düğmeye geri verir; düğme yeniden çizildiyse aynı anahtarlı olanı bulur. */
export function focusBack(prev: HTMLElement | null): void {
  if (!prev) return;
  if (prev.isConnected) { prev.focus({ preventScroll: true }); return; }
  const key = prev.getAttribute('data-k');
  if (!key) return;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-k]'))) {
    if (el.getAttribute('data-k') === key) { el.focus({ preventScroll: true }); return; }
  }
}
