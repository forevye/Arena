import { h, type Child } from '../ui/dom';
import { getSave } from '../app/store';
import { fmtNum } from '../ui/format';

export function page(root: HTMLElement, eyebrow: string, heading: string, desc = ''): HTMLElement {
  const sc = h('div', { class: 'scroll page-pad' });
  sc.append(
    h('div', { class: 'page-heading' },
      h('div', { class: 'eyebrow' }, eyebrow),
      h('h1', null, heading),
      desc ? h('p', { class: 'page-desc' }, desc) : null,
    ),
  );
  root.appendChild(sc);
  return sc;
}

export function panel(title: string, ...children: Child[]): HTMLElement {
  return h('section', { class: 'arena-panel' },
    h('div', { class: 'arena-panel-title' }, title),
    h('div', { class: 'arena-panel-content' }, ...children),
  );
}

export function stat(label: string, value: string | number): HTMLElement {
  return h('div', { class: 'stat-tile' }, h('span', null, label), h('b', null, typeof value === 'number' ? fmtNum(value) : value));
}

export function action(label: string, onClick: () => void, kind: 'primary' | 'secondary' | 'danger' = 'primary', disabled = false): HTMLButtonElement {
  const b = h('button', { class: `arena-button ${kind}`, type: 'button', disabled: disabled || undefined }, label);
  b.addEventListener('click', onClick);
  return b;
}

export function currencyRow(): HTMLElement {
  const s = getSave();
  return h('div', { class: 'resource-strip' },
    h('span', null, `🪙 ${fmtNum(s.res.gold)}`),
    h('span', null, `💎 ${fmtNum(s.res.gems)}`),
    h('span', null, `✨ ${fmtNum(s.res.essence)}`),
  );
}

export function empty(text: string): HTMLElement { return h('div', { class: 'empty-state' }, text); }
