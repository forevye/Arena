// Sosyal ekranların (klan, profil, ayarlar) ortak Dark Fantasy arayüz parçaları.
// Tüm sınıflar `sx-` önekli ve src/styles/social.css içinde tanımlıdır. Kullanıcı metni her zaman textContent ile eklenir (h()).
import { h, type Child } from '../../ui/dom';
import { icon, type IconName } from '../../ui/widgets';
import { sfx, haptic } from '../../app/audio';
import { now } from '../../app/store';
import { onTick } from '../../app/ticker';
import { fmtDur } from '../../ui/format';

export type BtnTone = 'gold' | 'crimson' | 'violet' | 'ghost' | 'danger';
export interface SxBtnOpts {
  tone?: BtnTone; icon?: IconName; disabled?: boolean; block?: boolean; small?: boolean;
  /** Ekran okuyucu adı (yalnızca metinsiz simge düğmelerinde gerekir). */
  label?: string;
  /** Düğmenin altındaki küçük açıklama (örn. "Yakında"). */
  sub?: string;
  title?: string; class?: string;
  onClick?: (b: HTMLButtonElement) => void;
}

export function sxBtn(text: Child, o: SxBtnOpts = {}): HTMLButtonElement {
  const cls = ['sx-btn', 'sx-btn--' + (o.tone ?? 'crimson'), o.block ? 'sx-btn--block' : '', o.small ? 'sx-btn--sm' : '', o.sub ? 'sx-btn--col' : '', text ? '' : 'sx-btn--icon', o.class ?? ''].filter(Boolean).join(' ');
  const b = h('button', { class: cls, type: 'button', 'aria-label': o.label, title: o.title },
    o.icon ? icon(o.icon) : null,
    text ? h('span', { class: 'sx-btn-t' }, text) : null,
    o.sub ? h('small', { class: 'sx-btn-sub' }, o.sub) : null);
  if (o.disabled) b.disabled = true;
  b.addEventListener('click', () => { if (b.disabled) return; sfx('tap'); haptic(8); o.onClick?.(b); });
  return b;
}

/** Ekran başlığı: üstte altın küçük başlık, altında büyük ad, sağda isteğe bağlı eylem. */
export function sxHeader(eyebrow: string, title: string, right?: Child): HTMLElement {
  return h('div', { class: 'sx-head' },
    h('div', { class: 'sx-head-text' }, h('span', { class: 'sx-eyebrow' }, eyebrow), h('h1', { class: 'sx-title' }, title)),
    right ? h('div', { class: 'sx-head-right' }, right) : null);
}

export interface SxPanelOpts { title?: Child; aside?: Child; class?: string }
export function sxPanelWith(o: SxPanelOpts, ...children: Child[]): HTMLElement {
  return h('section', { class: 'sx-panel ' + (o.class ?? '') },
    o.title ? h('header', { class: 'sx-panel-title' }, h('span', { class: 'sx-panel-gem', 'aria-hidden': 'true' }), h('span', { class: 'sx-panel-name' }, o.title), o.aside ? h('span', { class: 'sx-panel-aside' }, o.aside) : null) : null,
    h('div', { class: 'sx-panel-body' }, ...children));
}
export const sxPanel = (title: Child, ...children: Child[]): HTMLElement => sxPanelWith({ title }, ...children);

export type NoteKind = 'demo' | 'info' | 'warn' | 'bad';
export function sxNote(kind: NoteKind, ...children: Child[]): HTMLElement {
  const ic: IconName = kind === 'warn' || kind === 'bad' ? 'warning' : kind === 'demo' ? 'eye' : 'info';
  return h('div', { class: `sx-note sx-note--${kind}`, role: kind === 'bad' || kind === 'warn' ? 'alert' : 'note' }, icon(ic), h('div', { class: 'sx-note-t' }, ...children));
}

export type TagTone = 'demo' | 'soon' | 'self' | 'ok';
export const sxTag = (text: string, tone: TagTone = 'demo'): HTMLElement => h('span', { class: 'sx-tag sx-tag--' + tone }, text);

export interface SxTabItem<T extends string> { id: T; label: string; icon?: IconName }
export interface SxTabs<T extends string> { el: HTMLElement; select(id: T): void; setDot(id: T, on: boolean): void }
/** Sekme/segment şeridi. `cls` ile görünüm değişir ('sx-tabs' | 'sx-seg'). */
export function sxTabs<T extends string>(items: SxTabItem<T>[], value: T, onChange: (id: T) => void, cls = 'sx-tabs'): SxTabs<T> {
  const el = h('div', { class: cls, role: 'tablist' });
  const btns = new Map<T, HTMLButtonElement>();
  const select = (id: T): void => {
    for (const [k, b] of btns) { b.classList.toggle('on', k === id); b.setAttribute('aria-selected', String(k === id)); }
  };
  for (const it of items) {
    const b = h('button', { class: 'sx-tab', type: 'button', role: 'tab', 'aria-selected': String(it.id === value), dataset: { tab: it.id } }, it.icon ? icon(it.icon) : null, h('span', null, it.label));
    b.classList.toggle('on', it.id === value);
    b.addEventListener('click', () => { if (b.classList.contains('on')) return; sfx('tap'); select(it.id); onChange(it.id); });
    btns.set(it.id, b); el.appendChild(b);
  }
  const setDot = (id: T, on: boolean): void => {
    const b = btns.get(id); if (!b) return;
    const has = b.querySelector('.sx-dot');
    if (on && !has) b.appendChild(h('span', { class: 'sx-dot', role: 'img', 'aria-label': 'Yeni' }));
    else if (!on && has) has.remove();
  };
  return { el, select, setDot };
}

export interface SxAvatarOpts { size?: number; level?: number | string; emblem?: string; alt?: string; ring?: 'gold' | 'violet' | 'iron' }
/** Süslü halkalı yuvarlak portre; köşede seviye rozeti ve arma (amblem) olabilir. */
export function sxAvatar(url: string, o: SxAvatarOpts = {}): HTMLElement {
  return h('div', { class: `sx-avatar sx-avatar--${o.ring ?? 'gold'}`, style: o.size ? `--s:${o.size}px` : undefined },
    h('div', { class: 'sx-avatar-in' }, h('img', { src: url, alt: o.alt ?? '', draggable: 'false' })),
    o.level != null ? h('span', { class: 'sx-lvl' }, String(o.level)) : null,
    o.emblem ? h('img', { class: 'sx-emblem-badge', src: o.emblem, alt: '', draggable: 'false' }) : null);
}

export function sxBar(frac: number, label = '', tone: 'violet' | 'gold' = 'violet'): HTMLElement {
  const f = Math.max(0, Math.min(1, frac));
  const el = h('div', { class: `sx-bar sx-bar--${tone}`, role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(f * 100)) }, h('i'), label ? h('span', null, label) : null);
  el.style.setProperty('--p', f * 100 + '%');
  return el;
}

export function sxStatTile(ic: IconName, label: string, value: string): HTMLElement {
  return h('div', { class: 'sx-stat' }, h('span', { class: 'sx-stat-ic' }, icon(ic)), h('b', { class: 'sx-stat-v num' }, value), h('span', { class: 'sx-stat-l' }, label));
}

export function sxChip(ic: IconName, value: string, label?: string): HTMLElement {
  return h('span', { class: 'sx-chip', title: label, 'aria-label': label ? `${label}: ${value}` : undefined }, icon(ic), h('b', { class: 'num' }, value));
}

export interface SxSwitchOpts { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }
export function sxSwitch(o: SxSwitchOpts): HTMLLabelElement {
  const input = h('input', { type: 'checkbox', class: 'sx-switch-in', role: 'switch' }) as HTMLInputElement;
  input.checked = o.checked; input.disabled = !!o.disabled;
  input.addEventListener('change', () => { sfx('tap'); o.onChange(input.checked); });
  return h('label', { class: 'sx-row sx-switch' },
    h('span', { class: 'sx-row-text' }, h('b', null, o.label), o.desc ? h('small', null, o.desc) : null),
    input, h('span', { class: 'sx-switch-ui', 'aria-hidden': 'true' }));
}

export const sxEmpty = (text: Child): HTMLElement => h('div', { class: 'sx-empty' }, text);

export function sxSheetHeader(title: string, onClose: () => void): HTMLElement {
  return h('div', { class: 'sx-sheet-head' }, h('span', { class: 'sx-panel-gem', 'aria-hidden': 'true' }), h('b', { class: 'sx-sheet-title' }, title),
    sxBtn(null, { icon: 'close', tone: 'ghost', small: true, label: 'Kapat', onClick: onClose }));
}

/** Panoya kopyala; güvenli olmayan bağlamda (http) eski yönteme düşer. */
export async function copyText(text: string): Promise<boolean> {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; } } catch { /* yedek yönteme düş */ }
  try {
    const ta = h('textarea', { 'aria-hidden': 'true', readonly: true, style: 'position:fixed;top:-200px;left:0;opacity:0' }) as HTMLTextAreaElement;
    ta.value = text; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

/** Metni dosya olarak indirir (bağlantı, indirme başlamadan iptal edilmesin diye gecikmeli bırakılır). */
export function downloadText(name: string, text: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = h('a', { href: url, download: name, style: 'display:none' });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Her saniye güncellenen geri sayım metni. Öğe DOM'a eklenmeden de ilk metni yazar; DOM'a eklendikten sonra
 * çıkarılırsa (ekran değişti/yeniden çizildi) kendiliğinden durur. Süre dolunca `done` metni yazılır ve `onDone` bir kez çağrılır.
 */
export function sxCountdown(el: HTMLElement, endsAt: number, o: { done?: string; prefix?: string; onDone?: () => void } = {}): void {
  let seen = false, idle = 0, finished = false;
  const stop = onTick(() => upd());
  function upd(): void {
    if (el.isConnected) seen = true; else if (seen || ++idle > 4) { stop(); return; }
    const left = (endsAt - now()) / 1000;
    if (left <= 0) { el.textContent = o.done ?? '0sn'; if (!finished) { finished = true; stop(); o.onDone?.(); } return; }
    el.textContent = (o.prefix ?? '') + fmtDur(left);
  }
  upd();
}
