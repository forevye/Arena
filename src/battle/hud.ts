// Savaş ekranlarının ortak DOM parçaları: uyarı satırı, orta afiş, onay penceresi.
// Not: kabuğun bildirimleri (shell.toast) tam ekran katmanının ALTINDA kaldığı için savaş içinde kendi satırımız var.
import { h, replace } from '../ui/dom';
import { shell, type Handle } from '../app/shell';
import type { BattleResult } from '../../shared/types';

export interface BattleViewOpts {
  quality: 'auto' | 'low' | 'medium' | 'high';
  reducedMotion: boolean;
  /** true: geçici test simülasyonu bağlı (ekranda açıkça etiketlenir) */
  mock: boolean;
  onEnd(result: BattleResult): void;
}

export class Notice {
  readonly el = h('div', { class: 'bv-notice', role: 'status', 'aria-live': 'polite' });
  private timer = 0;
  show(text: string, ms = 1600): void {
    this.el.textContent = text;
    this.el.classList.remove('on'); void this.el.offsetWidth; this.el.classList.add('on');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.el.classList.remove('on'), ms);
  }
  destroy(): void { clearTimeout(this.timer); }
}

export class Banner {
  readonly el = h('div', { class: 'bv-banner', 'aria-live': 'assertive' });
  private timer = 0;
  show(title: string, o: { sub?: string; kind?: 'count' | 'win' | 'lose' | 'info'; ms?: number } = {}): void {
    clearTimeout(this.timer);
    replace(this.el, h('b', null, title), o.sub ? h('span', null, o.sub) : null);
    this.el.className = 'bv-banner on ' + (o.kind ?? 'info');
    if (o.ms) this.timer = window.setTimeout(() => this.hide(), o.ms);
  }
  hide(): void { clearTimeout(this.timer); this.el.className = 'bv-banner'; }
  destroy(): void { clearTimeout(this.timer); }
}

export function battleConfirm(o: { title: string; text: string; yes: string; onYes: () => void }): Handle {
  return shell.modal({
    title: o.title,
    body: h('p', { class: 'center', style: 'margin:6px 0;font-weight:700' }, o.text),
    actions: [{ label: 'Vazgeç', kind: 'wood' }, { label: o.yes, kind: 'red', onClick: () => { o.onYes(); } }],
  });
}

/** `?debug=1` ya da geliştirme sunucusu (store.ts ile aynı koşul). */
export const isDebug = (): boolean =>
  /[?&]debug=1/.test(location.search) || !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV;
