import { reportFrame } from '../app/perf';
// Çok küçük DOM yardımcıları (framework yok). Metinler HER ZAMAN textContent ile eklenir (XSS güvenli).
export type Child = Node | string | number | null | undefined | false | Child[];
export interface Props {
  class?: string;
  style?: string | Partial<CSSStyleDeclaration>;
  /** Güvenilir (kod içindeki) SVG/HTML için. Kullanıcı verisi ASLA buraya konmaz. */
  html?: string;
  text?: string;
  dataset?: Record<string, string>;
  [attr: string]: unknown;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style') { if (typeof v === 'string') el.setAttribute('style', v); else Object.assign(el.style, v); }
      else if (k === 'html') el.innerHTML = String(v);
      else if (k === 'text') el.textContent = String(v);
      else if (k === 'dataset') Object.assign(el.dataset, v as Record<string, string>);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  append(el, children);
  return el;
}

export function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: Element): void { while (el.firstChild) el.removeChild(el.firstChild); }
export function replace(el: Element, ...children: Child[]): void { clear(el); append(el, children); }
export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null => root.querySelector<T>(sel);
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] => Array.from(root.querySelectorAll<T>(sel));

/** Dokunma/tık için tek kısayol (parmak kaydırmasında tetiklenmez, çift tetiklenmez). */
export function tap(el: HTMLElement, fn: (e: Event) => void): void {
  el.addEventListener('click', fn);
}

/**
 * requestAnimationFrame döngüsü; dönen fonksiyon durdurur. dt saniye, 0..0.1 aralığında.
 * - İlk karenin rAF zaman damgası döngü kurulduğu andan ÖNCE olabilir: dt/t eksiye düşmesin (eksi zaman dizi indekslerini bozuyordu).
 * - Sonraki kare, `fn` çalışmadan ÖNCE planlanır ve `fn` hataları yakalanır: tek bir hata döngüyü sonsuza dek öldürüp ekranı dondurmasın.
 */
export function loop(fn: (dt: number, t: number) => void): () => void {
  let raf = 0, last = performance.now(), t0 = last, on = true, errors = 0;
  const f = (now: number): void => {
    if (!on) return;
    raf = requestAnimationFrame(f);
    reportFrame(now - last, now);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    try { fn(dt, Math.max(0, (now - t0) / 1000)); }
    catch (e) { if (errors++ < 5) console.error(e); }   // günlük taşmasın: ilk 5 hata
  };
  raf = requestAnimationFrame(f);
  return () => { on = false; cancelAnimationFrame(raf); };
}

/** HiDPI canvas: CSS boyutunu kapsayıcıdan alır ve piksel ölçeğini ayarlar. */
export function fitCanvas(cv: HTMLCanvasElement, maxDpr = 2): { w: number; h: number; dpr: number } {
  const r = cv.getBoundingClientRect();
  const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width)), hh = Math.max(1, Math.round(r.height));
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
  return { w, h: hh, dpr };
}
