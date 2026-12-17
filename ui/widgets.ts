// Ortak arayüz parçaları (ahşap tema). Hepsi saf DOM üretir.
import { h, type Child } from './dom';
import { icon as iconSvg, type IconName } from '../art';
import { onTick } from '../app/ticker';
import { sfx } from '../app/audio';
import { fmtDur, fmtNum } from './format';

export type { IconName };

export function icon(name: IconName, cls = ''): HTMLSpanElement {
  return h('span', { class: 'icon ' + cls, html: iconSvg(name), 'aria-hidden': 'true' });
}

export type BtnKind = 'green' | 'yellow' | 'red' | 'blue' | 'purple' | 'wood';
export interface BtnOpts {
  kind?: BtnKind; size?: 'sm' | 'md' | 'lg'; block?: boolean; round?: boolean;
  icon?: IconName; sub?: string; disabled?: boolean; class?: string; sound?: boolean;
  onClick?: (e: Event, el: HTMLButtonElement) => void;
}
export function btn(label: Child, o: BtnOpts = {}): HTMLButtonElement {
  const cls = ['btn', o.kind && o.kind !== 'green' ? 'btn-' + o.kind : '', o.size === 'sm' ? 'btn-sm' : o.size === 'lg' ? 'btn-lg' : '',
    o.block ? 'btn-block' : '', o.round ? 'btn-round' : '', o.sub ? 'btn-col' : '', o.class ?? ''].filter(Boolean).join(' ');
  const inner: Child[] = [];
  if (o.icon) inner.push(icon(o.icon));
  if (o.sub) inner.push(h('span', null, label), h('span', { class: 'sub' }, o.sub));
  else inner.push(label);
  const b = h('button', { class: cls, type: 'button' }, ...inner);
  if (o.disabled) { b.classList.add('is-disabled'); b.setAttribute('aria-disabled', 'true'); }
  b.addEventListener('click', e => {
    if (b.classList.contains('is-disabled')) { e.preventDefault(); return; }
    if (o.sound !== false) sfx('tap');
    o.onClick?.(e, b);
  });
  return b;
}
export function setDisabled(b: HTMLElement, v: boolean): void {
  b.classList.toggle('is-disabled', v);
  if (v) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
}

/** Kaynak çipi: ikon + sayı. `chipSet(el, n)` ile güncellenir ve artışta zıplar. */
export function chip(name: IconName, value: number | string, cls = ''): HTMLDivElement & { set: (v: number | string) => void } {
  const txt = h('span', { class: 'num' }, typeof value === 'number' ? fmtNum(value) : value);
  const el = h('div', { class: 'chip ' + cls }, icon(name), txt) as HTMLDivElement & { set: (v: number | string) => void };
  let prev = typeof value === 'number' ? value : NaN;
  el.set = (v: number | string): void => {
    txt.textContent = typeof v === 'number' ? fmtNum(v) : v;
    if (typeof v === 'number' && prev === prev && v > prev) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    prev = typeof v === 'number' ? v : NaN;
  };
  return el;
}

/** İlerleme çubuğu. frac 0..1. */
export function bar(frac: number, label = '', kind: '' | 'gold' | 'blue' | 'purple' | 'red' = ''): HTMLDivElement {
  const el = h('div', { class: 'bar ' + (kind ? 'bar-' + kind : '') }, h('i'), label ? h('span', null, label) : null);
  setBar(el, frac, label);
  return el;
}
export function setBar(el: HTMLElement, frac: number, label?: string): void {
  el.style.setProperty('--p', Math.max(0, Math.min(1, frac)) * 100 + '%');
  if (label != null) { const s = el.querySelector('span'); if (s) s.textContent = label; }
}

export function panel(body: Child, title?: string): HTMLDivElement {
  return h('div', { class: 'panel' }, title ? h('div', { class: 'banner txt-outline-sm', style: 'margin:-18px auto 6px;display:flex;width:max-content;max-width:90%' }, title) : null, h('div', { class: 'panel-body' }, body));
}

export function segmented<T extends string>(opts: { id: T; label: string; badge?: boolean }[], value: T, onChange: (v: T) => void): HTMLDivElement {
  const root = h('div', { class: 'seg' });
  for (const o of opts) {
    const b = h('button', { type: 'button', class: o.id === value ? 'on' : '' }, o.label, o.badge ? h('span', { class: 'dot', style: 'top:-2px;right:2px;min-width:12px;height:12px;font-size:0;padding:0' }) : null);
    b.addEventListener('click', () => {
      sfx('tap');
      root.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      onChange(o.id);
    });
    root.appendChild(b);
  }
  return root;
}

/** Geri sayım metni: `endsAt` (ms) anına kadar her saniye günceller. Dönen fonksiyon durdurur. Element DOM'dan çıkınca kendiliğinden durur. */
export function countdown(el: HTMLElement, endsAt: () => number, now: () => number, o: { done?: string; onDone?: () => void; prefix?: string } = {}): () => void {
  let finished = false;
  const upd = (): void => {
    if (!el.isConnected && stop) { stop(); return; }
    const left = (endsAt() - now()) / 1000;
    if (left <= 0) { el.textContent = o.done ?? '0sn'; if (!finished) { finished = true; o.onDone?.(); } }
    else el.textContent = (o.prefix ?? '') + fmtDur(left);
  };
  const stop = onTick(upd);
  upd();
  return stop;
}

export function pillRarity(text: string, cls = ''): HTMLSpanElement { return h('span', { class: 'pill ' + cls }, text); }
export function botTag(): HTMLSpanElement { return h('span', { class: 'bot-tag' }, 'BOT'); }
export function demoTag(label = 'ÖRNEK'): HTMLSpanElement { return h('span', { class: 'demo-tag' }, label); }

/** Kaynak miktarı satırı: [ikon 120] [ikon 5] ... */
export function costRow(items: { icon: IconName; n: number; ok?: boolean }[]): HTMLDivElement {
  return h('div', { class: 'row gap-12 wrap' }, ...items.filter(i => i.n > 0).map(i =>
    h('span', { class: 'row gap-4', style: i.ok === false ? 'color:#b8352f' : '' }, icon(i.icon), h('b', { class: 'num' }, fmtNum(i.n)))));
}
