// Savaş Merkezi — ortak arayüz parçaları, ÇEKİRDEK (merkez ekranı kullanır). `bt-` önekli sınıflar src/styles/battle.css içindedir.
// Pencere/ödül parçaları (liveSheet, btModal, showLoot, çipler) ilk kullanımda yüklenen ui-pop.ts içindedir.
import { h, type Child } from '../../ui/dom';
import { icon, type IconName } from '../../ui/widgets';
import { sfx } from '../../app/audio';
import { getSave, now } from '../../app/store';
import { onTick } from '../../app/ticker';
import { fmtDur } from '../../ui/format';
import { getChestUrl } from '../../art';
import { cardEl } from '../../ui/card';
import { CHEST_MAP } from '../../../shared/rules/data';
import type { ChestType } from '../../../shared/types';

export type BtKind = 'gold' | 'ember' | 'steel' | 'ghost';
export interface BtnOpts {
  kind?: BtKind; xl?: boolean; sm?: boolean; block?: boolean; icon?: IconName; sub?: string;
  /** Gerçekten devre dışı (tıklanmaz). */ disabled?: boolean;
  /** Soluk görünür ama tıklanınca açıklama gösterilebilir (onClick içinde). */ soft?: boolean;
}

/** Düğme: ≥44 px dokunma alanı. Devre dışıyken tıklama yok sayılır; `soft` düğmede onClick çalışır (neden açıklanabilir). */
export function btn(label: Child, onClick: () => void, o: BtnOpts = {}): HTMLButtonElement {
  const cls = ['bt-btn', `bt-btn--${o.kind ?? 'steel'}`, o.xl ? 'bt-btn--xl' : '', o.sm ? 'bt-btn--sm' : '', o.block ? 'bt-btn--block' : '', o.soft ? 'is-soft' : '']
    .filter(Boolean).join(' ');
  const b = h('button', { class: cls, type: 'button', disabled: o.disabled || undefined, 'aria-disabled': o.soft ? 'true' : undefined },
    o.icon ? icon(o.icon) : null,
    o.sub ? h('span', { class: 'bt-btn-col' }, h('span', null, label), h('small', null, o.sub)) : label);
  b.addEventListener('click', () => { if (b.disabled) return; sfx('tap'); onClick(); });
  return b;
}

/** Bot etiketi: rakipler hiçbir yerde gerçek oyuncu gibi gösterilmez. */
export function botBadge(): HTMLSpanElement {
  return h('span', { class: 'bt-bot', title: 'Yapay zekâ rakibi — gerçek oyuncu değil', 'aria-label': 'Bot, yapay zekâ rakibi' }, icon('bot'), 'BOT');
}

export function chestImg(type: ChestType, open = false, cls = ''): HTMLImageElement {
  return h('img', { class: `bt-chest-img ${cls}`.trim(), src: getChestUrl(type, open), alt: CHEST_MAP[type]?.name ?? 'Sandık', draggable: 'false' });
}

export function progressBar(frac: number, label = '', tone: 'gold' | 'ember' | 'arcane' | 'venom' = 'gold'): HTMLElement {
  const pctv = Math.round(Math.max(0, Math.min(1, frac)) * 100);
  return h('div', { class: `bt-bar bt-bar--${tone}`, role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pctv) },
    h('i', { style: `width:${pctv}%` }), label ? h('span', null, label) : null);
}

/** Mini kart; bilinmeyen kimlikte ekran çökmez (yer tutucu gösterilir). */
export function miniCard(id: string, width = 56): HTMLElement {
  try { return cardEl(id, { width, mini: true }); } catch { return h('span', { class: 'bt-deck-empty', title: id }, '?'); }
}

export const dot = (): HTMLSpanElement => h('span', { class: 'bt-dot', 'aria-hidden': 'true' });
export function secTitle(text: string, right?: Child): HTMLElement {
  return h('div', { class: 'bt-sec' }, h('span', null, text), right ?? null);
}
/** Ayarlarda "hareketi azalt" açıksa animasyonlar kapanır (CSS: .bt-calm). */
export const calmClass = (): string => (getSave().settings.reducedMotion ? ' bt-calm' : '');
/** Bölge teması vurgu rengi → CSS değişkenleri. */
export const tintStyle = (hex: string): string => `--tint:${hex};--tint-soft:${hex}33;--tint-glow:${hex}77;`;

/**
 * Geri sayım metni. `widgets.countdown` öğe henüz DOM'a eklenmemişken oluşturulursa hemen durur; bu ekranlar ağacı önce kurup sonra
 * eklediği için burada öğenin bir kez bağlandığı görülene kadar (ya da 3 saniye) beklenir; bağlandıktan sonra çıkarsa durur.
 * Dönen işlev zamanlayıcıyı durdurur (ekranlar yeniden çizilirken ve kapanırken çağrılır).
 */
export function liveTimer(el: HTMLElement, endsAt: () => number, o: { prefix?: string; done?: string; onDone?: () => void } = {}): () => void {
  let finished = false, seen = false, idle = 0;
  const paint = (): void => {
    const left = (endsAt() - now()) / 1000;
    if (left <= 0) { el.textContent = o.done ?? '0sn'; if (!finished) { finished = true; o.onDone?.(); } }
    else el.textContent = (o.prefix ?? '') + fmtDur(left);
  };
  const stop = onTick(() => {
    if (el.isConnected) seen = true;
    else if (seen || ++idle > 3) { stop(); return; }
    paint();
  });
  paint();
  return stop;
}
