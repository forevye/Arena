// HESAP 04 — Tarla ve Pazar pencerelerinin ortak DOM parçaları (çerçeve, eşya ikonu, ödül yazısı).
// Bu dosya yalnızca tarayıcıda çalışır; saf mantık model.ts / scope.ts içindedir.
import '../../styles/garden.css';
import { shell } from '../../app/shell';
import { getSave, subscribe } from '../../app/store';
import { sfx } from '../../app/audio';
import { btn, chip, icon } from '../../ui/widgets';
import { h } from '../../ui/dom';
import { itemIconUrl } from '../../art/garden';
import { ITEM_NAMES, type ItemId } from '../../../shared/contract/v3';
import { createScope, type Scope } from './scope';
import type { NeedLine } from '../market/model';

/** Eşya ikonu henüz çizilmediyse (adres boş) görünen yedek simgeler. */
const GLYPH: Record<ItemId, string> = {
  ash_wheat: '🌾', bone_pumpkin: '🎃', moon_mushroom: '🍄', blood_rose: '🌹', shadow_grape: '🍇',
  flour: '🧺', bread: '🍞', potion: '🧪', feed: '🌽', cheese: '🧀', egg: '🥚', milk: '🥛', wool: '🧶', honey: '🍯',
  cherry: '🍒', apple: '🍎', peach: '🍑', pear: '🍐', orange: '🍊', plum: '🫐', lavender: '💜', fruit_juice: '🧃', fruit_jam: '🍯', lavender_sachet: '🪻', fresh_fish: '🐟',
};
export function itemIcon(id: ItemId, cls = ''): HTMLSpanElement {
  const el = h('span', { class: 'gd-ico ' + cls, title: ITEM_NAMES[id] });
  const url = itemIconUrl(id);
  if (url) el.appendChild(h('img', { src: url, alt: '', draggable: 'false' }));
  else el.appendChild(h('span', { class: 'gd-glyph', 'aria-hidden': 'true' }, GLYPH[id]));
  return el;
}

export interface WinCtl {
  /** Pencerenin kökü. */ root: HTMLElement;
  /** Kaydırılabilir gövde; ekran içeriği buraya eklenir. */ body: HTMLElement;
  /** Başlık çubuğunun sağ tarafına eklenecek düğmeler için kap. */ tools: HTMLElement;
  /** Kapanınca temizlenecekler: zamanlayıcı, dinleyici, geçici zamanlayıcılar. */ scope: Scope;
  close(): void;
}
const opened = new Map<string, WinCtl>();

/** Tam ekran pencere açar. Aynı kimlikli pencere açıksa onu geri verir (çift açılmaz). */
export function openWindow(o: { id: string; title: string; cls: string }): WinCtl {
  const open = opened.get(o.id);
  if (open) return open;
  const scope = createScope();
  const goldChip = chip('gold', getSave().res.gold);
  const tools = h('div', { class: 'gd-tools row' });
  const body = h('div', { class: 'gd-body scroll' });
  const root = h('div', { class: `gd-win ${o.cls}`, role: 'dialog', 'aria-label': o.title });
  let full: { close(): void } | null = null;
  const ctl: WinCtl = {
    root, body, tools, scope,
    close() {
      if (!opened.has(o.id)) return;
      opened.delete(o.id);
      scope.dispose();
      full?.close(); full = null;
    },
  };
  const back = btn(icon('back'), { kind: 'wood', size: 'sm', round: true, onClick: () => ctl.close() });
  back.setAttribute('aria-label', 'Kapat');
  root.append(h('header', { class: 'gd-head' }, back, h('h2', { class: 'gd-title txt-outline-sm' }, o.title), h('div', { class: 'grow' }), tools, goldChip), body);
  const sync = (): void => {
    goldChip.set(getSave().res.gold);
    root.classList.toggle('gd-calm', getSave().settings.reducedMotion);
  };
  sync();
  scope.add(subscribe(sync));
  // Esc: açık bir pencere/alt sayfa varsa kabuk onu kapatır; yoksa bu pencere kapanır (yakalama aşaması: kabuktan önce çalışır).
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape' && shell.el.over.childElementCount === 0) ctl.close(); };
  document.addEventListener('keydown', onKey, true);
  scope.add(() => document.removeEventListener('keydown', onKey, true));
  full = shell.fullscreen(root);
  opened.set(o.id, ctl);
  return ctl;
}

/** Hücrenin üstünde yükselip kaybolan kısa yazı (kazanç). Zamanlayıcı kapsamda tutulur. */
export function floatText(host: HTMLElement, scope: Scope, text: string, cls = ''): void {
  const el = h('span', { class: 'gd-float ' + cls }, text);
  host.appendChild(el);
  let off = (): void => {};
  const id = window.setTimeout(() => { el.remove(); off(); }, 900);
  off = scope.add(() => { clearTimeout(id); el.remove(); });
}

/** Gereken eşya satırı: ikon + elimizdeki/gereken. Eksikse kırmızı. */
export function needChips(lines: readonly NeedLine[]): HTMLElement {
  return h('div', { class: 'gd-needs' }, ...lines.map(l =>
    h('span', { class: 'gd-need' + (l.ok ? '' : ' bad'), title: l.name }, itemIcon(l.item, 'sm'), h('b', { class: 'num' }, `${l.have}/${l.need}`))));
}

/** Hata durumunda hücre/kart için kısa kırmızı titreme. */
export function shake(el: HTMLElement): void {
  el.classList.remove('gd-shake'); void el.offsetWidth; el.classList.add('gd-shake');
}
export const tapSfx = (): void => sfx('tap');
