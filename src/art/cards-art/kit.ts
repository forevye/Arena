// Dark Fantasy çizim araç takımı — büyü, sandık, amblem, çerçeve ve etki sanatının ortak ilkelleri.
// Her şey kodla çizilir (görsel dosya yok). Rastgelelik yalnızca shared/rng.ts (tohumlu) ile; Math.random YOK.
import { INK, alpha, darken, lighten } from '../palette';

export type Ctx = CanvasRenderingContext2D;
export { INK, alpha, darken, lighten };
export const TAU = Math.PI * 2;

export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const smooth = (v: number): number => { const x = clamp(v); return x * x * (3 - 2 * x); };
export const frac = (v: number): number => v - Math.floor(v);

/** Ana renkten ışık / orta / gölge / derin gölge (gölgeler sıcak koyu mora kayar). */
export interface Tone { hi: string; mid: string; lo: string; dk: string }
export const tone = (base: string): Tone => ({ hi: lighten(base, 0.5), mid: base, lo: darken(base, 0.32), dk: darken(base, 0.62) });

/* ───────────── yol (path) yardımcıları ───────────── */
export function poly(c: Ctx, p: readonly number[], close = true): void {
  c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  if (close) c.closePath();
}
export function rrect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k); c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k); c.arcTo(x, y, x + w, y, k); c.closePath();
}
export function disc(c: Ctx, x: number, y: number, r: number): void { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); }
export function oval(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}

/** Dolgu + kalın koyu mürekkep dış çizgi. */
export function ink(c: Ctx, fill: string | CanvasGradient | null, lw = 6, stroke: string = INK): void {
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw > 0) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
}
export function fillWith(c: Ctx, fill: string | CanvasGradient): void { c.fillStyle = fill; c.fill(); }

/* ───────────── degradeler ───────────── */
export function lin(c: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  const n = stops.length - 1;
  stops.forEach((s, i) => g.addColorStop(n ? i / n : 0, s));
  return g;
}
/** Sol-üstten sağ-alta: ışık → ana → gölge (ışık sol-üstten kuralı). */
export function body(c: Ctx, x0: number, y0: number, x1: number, y1: number, base: string): CanvasGradient {
  const t = tone(base);
  return lin(c, x0, y0, x1, y1, t.hi, t.mid, t.lo);
}

/* ───────────── ışık ve parıltı ───────────── */
/** Yumuşak ışık lekesi (toplamsal karışım). */
export function glow(c: Ctx, x: number, y: number, r: number, color: string, a = 1, add = true): void {
  const g = c.createRadialGradient(x, y, 0, x, y, Math.max(0.01, r));
  g.addColorStop(0, alpha(color, a)); g.addColorStop(0.45, alpha(color, a * 0.38)); g.addColorStop(1, alpha(color, 0));
  c.save(); if (add) c.globalCompositeOperation = 'lighter';
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}
/** Dört uçlu eğri parıltı yıldızı. */
export function spark(c: Ctx, x: number, y: number, r: number, fill: string, lw = 0): void {
  const k = r * 0.2;
  c.beginPath(); c.moveTo(x, y - r);
  c.quadraticCurveTo(x + k, y - k, x + r, y); c.quadraticCurveTo(x + k, y + k, x, y + r);
  c.quadraticCurveTo(x - k, y + k, x - r, y); c.quadraticCurveTo(x - k, y - k, x, y - r); c.closePath();
  ink(c, fill, lw);
}
/** Çok yüzlü kristal (altıgen kesim): sol-üst yüz açık, sağ-alt yüz koyu, tepe parıltısı. */
export function gem(c: Ctx, x: number, y: number, r: number, base: string, lw = Math.max(2, r * 0.24)): void {
  const t = tone(base), s = 0.86;
  poly(c, [x, y - r, x + r * s, y - r * 0.5, x + r * s, y + r * 0.5, x, y + r, x - r * s, y + r * 0.5, x - r * s, y - r * 0.5]);
  ink(c, lin(c, x - r, y - r, x + r, y + r, t.hi, t.mid, t.lo), lw);
  c.fillStyle = alpha(t.hi, 0.9); poly(c, [x, y - r * 0.92, x - r * 0.78, y - r * 0.46, x, y - r * 0.02]); c.fill();
  c.fillStyle = alpha(t.dk, 0.5); poly(c, [x, y + r * 0.92, x + r * 0.78, y + r * 0.46, x + r * 0.78, y - r * 0.4, x, y - r * 0.02]); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)'; disc(c, x - r * 0.34, y - r * 0.42, Math.max(1, r * 0.14)); c.fill();
}

/* ───────────── zemin ve rün çemberleri ───────────── */
/** Zemin gölgesi (yumuşak koyu elips). */
export function groundShadow(c: Ctx, x: number, y: number, rx: number, ry: number, a = 0.4): void {
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, alpha(INK, a)); g.addColorStop(0.7, alpha(INK, a * 0.7)); g.addColorStop(1, alpha(INK, 0));
  c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
}
/**
 * Rün çemberi: çift halka + aralarında dönen rün işaretleri (elips = zemin düzlemi).
 * rot: radyan; n: işaret sayısı. Tek yol / tek fırça darbesiyle çizilir (ucuz).
 */
export function runeRing(c: Ctx, x: number, y: number, rx: number, ry: number, col: string, rot = 0, n = 10, lw = 3): void {
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.stroke();
  c.beginPath(); c.arc(0, 0, rx * 0.8, 0, TAU); c.setLineDash([lw * 2.4, lw * 1.7]); c.stroke(); c.setLineDash([]);
  c.beginPath();
  for (let k = 0; k < n; k++) {
    const a = rot + (k * TAU) / n, ca = Math.cos(a), sa = Math.sin(a);
    const r1 = rx * 0.84, r2 = rx * 0.97, m = (r1 + r2) / 2, w = (r2 - r1) * 0.42;
    const tx = -sa, ty = ca;            // teğet
    if (k % 3 === 0) { c.moveTo(ca * r1, sa * r1); c.lineTo(ca * r2, sa * r2); }                                   // düz çubuk
    else if (k % 3 === 1) {                                                                                         // çatal (Y)
      c.moveTo(ca * r1, sa * r1); c.lineTo(ca * m, sa * m);
      c.lineTo(ca * r2 + tx * w * 1.3, sa * r2 + ty * w * 1.3); c.moveTo(ca * m, sa * m); c.lineTo(ca * r2 - tx * w * 1.3, sa * r2 - ty * w * 1.3);
    } else {                                                                                                        // baklava
      c.moveTo(ca * r1, sa * r1); c.lineTo(ca * m + tx * w, sa * m + ty * w); c.lineTo(ca * r2, sa * r2);
      c.lineTo(ca * m - tx * w, sa * m - ty * w); c.closePath();
    }
  }
  c.stroke(); c.restore();
}

/** Bulut / sis / duman: dairelerin birleşimi; önce kalın mürekkep sonra dolgu → tek dış hat. p = x,y,r üçlüleri. */
export function puffs(c: Ctx, p: readonly number[], fill: string | CanvasGradient, lw: number): void {
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < p.length; i += 3) { c.moveTo(p[i] + p[i + 2], p[i + 1]); c.arc(p[i], p[i + 1], Math.max(0, p[i + 2]), 0, TAU); }
  c.lineWidth = lw * 2; c.strokeStyle = INK; c.stroke();
  c.fillStyle = fill; c.fill();
}

/** Kendi özelliği mi? ('constructor' gibi prototip adlarına karşı güvenli arama). */
export const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
