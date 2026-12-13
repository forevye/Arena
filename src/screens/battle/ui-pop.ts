// Savaş Merkezi — pencere ve ödül arayüzü parçaları. Yalnızca ilk kullanımda yüklenen modüller (rewards/chest/raid/result) içe aktarır;
// bu yüzden pop.css de (sheet/modal/tam ekran görünümleri) yalnızca o zaman yüklenir.
import './pop.css';
import { h, replace, type Child } from '../../ui/dom';
import { icon, type IconName } from '../../ui/widgets';
import { shell } from '../../app/shell';
import { sfx } from '../../app/audio';
import { subscribe } from '../../app/store';
import { CHEST_MAP } from '../../../shared/rules/data';
import type { ChestType } from '../../../shared/types';
import { fmtNum } from '../../ui/format';
import type { RewardPart } from './pure-core';
import { btn, calmClass, chestImg } from './ui';

const RES_LABEL = { gold: 'Altın', gems: 'Mücevher', essence: 'Öz', xp: 'XP', trophy: 'Kupa' } as const;
export type ResKind = keyof typeof RES_LABEL;
export const resLabel = (k: ResKind): string => RES_LABEL[k];
const RES_ICON: Record<ResKind, IconName> = { gold: 'gold', gems: 'gem', essence: 'essence', xp: 'xp', trophy: 'trophy' };

export const chestName = (type: ChestType): string => CHEST_MAP[type]?.name ?? 'Sandık';
export function fmtSigned(n: number): string { return (n > 0 ? '+' : n < 0 ? '−' : '') + fmtNum(Math.abs(n)); }

/** Kaynak çipi: ikon + sayı. `signed` ile + / − işareti gösterilir. */
export function resChip(kind: ResKind, n: number, signed = false): HTMLSpanElement {
  return h('span', { class: `bt-chip bt-chip--${kind}${signed && n < 0 ? ' is-neg' : ''}`, 'aria-label': `${resLabel(kind)} ${signed ? fmtSigned(n) : fmtNum(n)}` },
    icon(RES_ICON[kind]), h('b', { class: 'num' }, signed ? fmtSigned(n) : fmtNum(n)));
}
/** Ödül parçası çipi: altın / mücevher / sandık. */
export function partChip(p: RewardPart): HTMLElement {
  if (p.kind === 'chest' && p.chest) return h('span', { class: 'bt-chip bt-chip--chest' }, chestImg(p.chest, false, 'bt-chip-chest'), h('b', null, chestName(p.chest)));
  return resChip(p.kind === 'gems' ? 'gems' : 'gold', p.n);
}
/** Hisar gücü 1..5 göstergesi. */
export function powerPips(n: number): HTMLElement {
  const v = Math.max(0, Math.min(5, Math.round(n)));
  return h('span', { class: 'bt-power', role: 'img', 'aria-label': `Hisar gücü ${v}/5` }, ...[1, 2, 3, 4, 5].map(i => h('i', { class: i <= v ? 'on' : '' })));
}

/* ───────────── Pencereler ───────────── */
export interface LiveCtx { close(): void; own(stop: () => void): void; refresh(): void }

/** Kayıt değişince kendini yeniler; kapanınca abonelik ve geri sayımlar temizlenir. */
export function liveSheet(title: string, build: (c: LiveCtx) => Child[], cls = '', onClose?: () => void): { close(): void; body: HTMLElement; refresh(): void } {
  const body = h('div', { class: 'bt-sheet-body' });
  const stops: (() => void)[] = [];
  let off: () => void = () => undefined;
  const handle = shell.sheet({ title, body, cls: `bt-sheet bt-scope${calmClass()} ${cls}`.trim(), onClose: () => { off(); stops.splice(0).forEach(f => f()); onClose?.(); } });
  const render = (): void => { stops.splice(0).forEach(f => f()); replace(body, ...build(ctx)); };
  const ctx: LiveCtx = { close: handle.close, own: f => { stops.push(f); }, refresh: () => queueMicrotask(render) };
  off = subscribe(render);
  render();
  return { close: handle.close, body, refresh: render };
}

export function btModal(title: string, build: (close: () => void) => Child[], cls = ''): { close(): void } {
  let handle: { close(): void } | null = null;
  const close = (): void => handle?.close();
  const body = h('div', { class: 'bt-modal-body' }, ...build(close));
  handle = shell.modal({ title, body, cls: `bt-modal bt-scope${calmClass()} ${cls}`.trim() });
  return { close };
}

function lootRow(p: RewardPart): HTMLElement {
  if (p.kind === 'chest' && p.chest) {
    return h('div', { class: 'bt-loot-row' }, chestImg(p.chest, false, 'bt-loot-chest'), h('div', null, h('b', null, chestName(p.chest)), h('small', { class: 'bt-muted' }, 'Sandık yuvana eklendi')));
  }
  const k: ResKind = p.kind === 'gems' ? 'gems' : 'gold';
  return h('div', { class: 'bt-loot-row' }, icon(RES_ICON[k], 'bt-loot-icon'), h('div', null, h('b', { class: 'num' }, fmtSigned(p.n)), h('small', { class: 'bt-muted' }, resLabel(k))));
}
/** Küçük ödül penceresi (günlük ödül, görev ödülü). */
export function showLoot(title: string, parts: RewardPart[], sub?: string): void {
  sfx(parts.some(p => p.kind === 'chest') ? 'chest' : parts.some(p => p.kind === 'gems') ? 'gem' : 'coin');
  btModal(title, close => [
    h('div', { class: 'bt-loot' }, ...parts.map(lootRow)),
    sub ? h('p', { class: 'bt-muted bt-center' }, sub) : null,
    btn('Devam', close, { kind: 'gold', block: true }),
  ]);
}
