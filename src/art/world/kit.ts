// Gotik dünya çizim kiti: `src/iso/draw.ts` ilkellerinin üstüne ince sarmalayıcılar + Gotik parçalar
// (sivri kemer, mazgal, meşale, sancak, kristal…). Tekrarlı küçük parçalar TEK yola toplanarak çizilir (path işlemi tasarrufu).
import type { IsoCamera, Pt } from '../../iso/camera';
import {
  alpha, box, cone, cylinder, darken, dome, drawMesh, faceShade, lighten, lineWidth, mix, poly, prism,
  type Face, type V3,
} from '../../iso/draw';
import type { BuildingKind } from '../../../shared/types';
import { mulberry32 } from '../../../shared/rng';
import { INK_G, type GothicTheme } from './theme';
import type { BuildingDrawOpts } from './types';

export type Ctx = CanvasRenderingContext2D;
export interface Gfx { ctx: Ctx; cam: IsoCamera; th: GothicTheme; t: number }
export type Plane = 'x' | 'y';
export { alpha, darken, lighten, mix, faceShade };
export type { Pt, V3 };

/** Temel çizgi kalınlığı çarpanı ile. */
export const LW = (g: Gfx, m = 1): number => lineWidth(g.cam, m);
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/* ───────────── İlkel sarmalayıcılar (Gotik mürekkep) ───────────── */

export interface SO { z?: number; top?: string; lw?: number; ink?: string | null }
const inkOf = (o: SO): string | null => (o.ink === undefined ? INK_G : o.ink);

export function blk(g: Gfx, x: number, y: number, w: number, d: number, h: number, color: string, o: SO = {}): void {
  box(g.ctx, g.cam, x, y, w, d, h, color, { z: o.z, topColor: o.top, lw: o.lw, ink: inkOf(o) });
}
export function cyl(g: Gfx, cx: number, cy: number, r: number, h: number, color: string, o: SO & { rTop?: number } = {}): void {
  cylinder(g.ctx, g.cam, cx, cy, r, h, color, { z: o.z, rTop: o.rTop, topColor: o.top, lw: o.lw, ink: inkOf(o) });
}
export function spire(g: Gfx, cx: number, cy: number, r: number, h: number, color: string, o: SO = {}): void {
  cone(g.ctx, g.cam, cx, cy, r, h, color, { z: o.z, lw: o.lw, ink: inkOf(o) });
}
export function orb(g: Gfx, cx: number, cy: number, r: number, h: number, color: string, o: SO = {}): void {
  dome(g.ctx, g.cam, cx, cy, r, h, color, { z: o.z, lw: o.lw, ink: inkOf(o) });
}
export function slab(g: Gfx, ground: readonly [number, number][], h: number, color: string, o: SO = {}): void {
  prism(g.ctx, g.cam, ground, h, color, { z: o.z, topColor: o.top, lw: o.lw, ink: inkOf(o) });
}
export function mesh(g: Gfx, faces: readonly Face[], center: V3, o: SO = {}): void {
  drawMesh(g.ctx, g.cam, faces, center, { lw: o.lw, ink: inkOf(o) });
}

/** Tek çokgen (ekran uzayı noktalarından). */
export function pg(g: Gfx, pts: readonly Pt[], fill: string | null, stroke: string | null = INK_G, lwm = 0.8): void {
  poly(g.ctx, pts, fill, stroke, Math.max(1, LW(g) * lwm));
}
/** Çok sayıda çokgeni TEK yolda (tek dolgu + tek çizgi) çizer. */
export function polyBatch(g: Gfx, polys: readonly (readonly Pt[])[], fill: string | null, stroke: string | null = INK_G, lwm = 0.7): void {
  if (!polys.length) return;
  const { ctx } = g;
  ctx.beginPath();
  for (const pts of polys) { ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, LW(g) * lwm); ctx.stroke(); }
}

/* ───────────── Dikey düzlemde (x=sabit | y=sabit) şekiller ───────────── */

const P3 = (g: Gfx, plane: Plane, fixed: number, a: number, z: number): Pt => (plane === 'y' ? g.cam.project(a, fixed, z) : g.cam.project(fixed, a, z));

export function facePts(g: Gfx, plane: Plane, fixed: number, pts: readonly (readonly [number, number])[], fill: string | CanvasGradient | null, stroke: string | null = INK_G, lwm = 0.8): void {
  poly(g.ctx, pts.map(([a, z]) => P3(g, plane, fixed, a, z)), fill, stroke, Math.max(1, LW(g) * lwm));
}
export function faceRect(g: Gfx, plane: Plane, fixed: number, a0: number, a1: number, z0: number, z1: number, fill: string | null, stroke: string | null = INK_G, lwm = 0.8): void {
  facePts(g, plane, fixed, [[a0, z0], [a1, z0], [a1, z1], [a0, z1]], fill, stroke, lwm);
}
export function faceCircle(g: Gfx, plane: Plane, fixed: number, a: number, z: number, r: number, fill: string | null, stroke: string | null = INK_G, lwm = 0.8, n = 14): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) { const f = (i / n) * Math.PI * 2; pts.push([a + Math.cos(f) * r, z + Math.sin(f) * r]); }
  facePts(g, plane, fixed, pts, fill, stroke, lwm);
}
/** Sivri (ogival) kemer çokgeni: (a0..a1) genişlik, z0 taban, z1 tepe. */
export function archPts(a0: number, a1: number, z0: number, z1: number, steps = 4): [number, number][] {
  const W = a1 - a0, zs = Math.max(z0, z1 - W * 0.866);
  const pts: [number, number][] = [[a0, z0], [a1, z0], [a1, zs]];
  for (let i = 1; i <= steps; i++) { const f = (i / steps) * (Math.PI / 3); pts.push([a0 + W * Math.cos(f), zs + W * Math.sin(f)]); }
  for (let i = 1; i <= steps; i++) { const f = Math.PI * 2 / 3 + (i / steps) * (Math.PI / 3); pts.push([a1 + W * Math.cos(f), zs + W * Math.sin(f)]); }
  return pts;
}
export function faceArch(g: Gfx, plane: Plane, fixed: number, a0: number, a1: number, z0: number, z1: number, fill: string | CanvasGradient | null, stroke: string | null = INK_G, lwm = 0.8): void {
  facePts(g, plane, fixed, archPts(a0, a1, z0, z1), fill, stroke, lwm);
}
/** Dikey düzlemde toplu çizgiler (tek yol). Parçalar [a,z]→[a,z]. */
export function faceLines(g: Gfx, plane: Plane, fixed: number, segs: readonly (readonly [readonly [number, number], readonly [number, number]])[], color: string, lw: number): void {
  if (!segs.length) return;
  const { ctx } = g; ctx.beginPath();
  for (const [p, q] of segs) { const A = P3(g, plane, fixed, p[0], p[1]), B = P3(g, plane, fixed, q[0], q[1]); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}
/** Taş örgü çizgileri (sıralar + kaydırmalı derzler), tek yol. */
export function courses(g: Gfx, plane: Plane, fixed: number, a0: number, a1: number, z0: number, z1: number, rows: number, color: string = alpha(INK_G, 0.32), bw = 0.42, lwm = 0.5): void {
  const segs: [[number, number], [number, number]][] = [];
  const rh = (z1 - z0) / rows;
  for (let r = 1; r < rows; r++) segs.push([[a0, z0 + rh * r], [a1, z0 + rh * r]]);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw * 0.5 + bw * 0.5;
    for (let a = a0 + off; a < a1 - 0.05; a += bw) segs.push([[a, z0 + rh * r], [a, z0 + rh * (r + 1)]]);
  }
  faceLines(g, plane, fixed, segs, color, Math.max(0.8, LW(g) * lwm));
}

/* ───────────── 3B çizgi / disk / parlama ───────────── */

export function line3(g: Gfx, a: V3, b: V3, color: string, lw: number): void {
  const p = g.cam.project(a[0], a[1], a[2]), q = g.cam.project(b[0], b[1], b[2]);
  const { ctx } = g; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}
export function lines3(g: Gfx, segs: readonly (readonly [V3, V3])[], color: string, lw: number): void {
  if (!segs.length) return;
  const { ctx } = g; ctx.beginPath();
  for (const [a, b] of segs) { const p = g.cam.project(a[0], a[1], a[2]), q = g.cam.project(b[0], b[1], b[2]); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}
export function disc(g: Gfx, x: number, y: number, z: number, r: number, fill: string, stroke: string | null = INK_G): void {
  const p = g.cam.project(x, y, z), { ctx } = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, r * g.cam.scale), 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, LW(g) * 0.8); ctx.stroke(); }
}
export function glow(g: Gfx, x: number, y: number, z: number, r: number, color: string, a: number): void {
  const p = g.cam.project(x, y, z), rr = Math.max(2, r * g.cam.scale), { ctx } = g;
  const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
  gr.addColorStop(0, alpha(color, a)); gr.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.fill();
}
/** Zeminde (z) yatay elips halka / dolu elips. */
export function ring(g: Gfx, cx: number, cy: number, z: number, r: number, stroke: string | null, lw: number, fill: string | null = null, dash: number[] | null = null): void {
  const p = g.cam.project(cx, cy, z), { ctx } = g;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * g.cam.scale, r * g.cam.scale * g.cam.sinElev, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { if (dash) ctx.setLineDash(dash.map(v => v * g.cam.scale)); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); if (dash) ctx.setLineDash([]); }
}

/* ───────────── Alev, meşale, mangal ───────────── */

export function flame(g: Gfx, x: number, y: number, z: number, s: number, seed: number, outer: string, inner: string, withGlow = true): void {
  const t = g.t, f = Math.sin(t * 9 + seed * 3.1) * 0.5 + Math.sin(t * 13.7 + seed) * 0.3;
  cone(g.ctx, g.cam, x, y, 0.15 * s, (0.34 + f * 0.07) * s, outer, { z, ink: null });
  cone(g.ctx, g.cam, x + f * 0.012 * s, y, 0.08 * s, (0.24 + f * 0.05) * s, inner, { z, ink: null });
  if (withGlow) glow(g, x, y, z + 0.18 * s, 0.85 * s, outer, 0.3 + f * 0.05);
}
export function torch(g: Gfx, x: number, y: number, z: number, h: number, seed: number, s = 1): void {
  const th = g.th;
  cyl(g, x, y, 0.035 * s, h, th.iron, { z, lw: LW(g, 0.6) });
  cyl(g, x, y, 0.07 * s, 0.07 * s, th.ironLight, { z: z + h - 0.02, rTop: 0.1 * s, lw: LW(g, 0.6) });
  flame(g, x, y, z + h + 0.03, s, seed, th.flame, th.flameCore);
}
export function brazier(g: Gfx, x: number, y: number, z: number, s: number, seed: number, outer?: string, inner?: string): void {
  const th = g.th;
  cyl(g, x, y, 0.07 * s, 0.34 * s, th.iron, { z, rTop: 0.05 * s, lw: LW(g, 0.7) });
  cyl(g, x, y, 0.12 * s, 0.16 * s, th.ironLight, { z: z + 0.3 * s, rTop: 0.2 * s, top: '#2A1620', lw: LW(g, 0.7) });
  flame(g, x, y, z + 0.44 * s, 1.15 * s, seed, outer ?? th.flame, inner ?? th.flameCore);
}

/* ───────────── Sancak, kristal, kuru kafa ───────────── */

/** Duvara/direğe asılı sancak bezi (swallow-tail). plane/fixed düzleminde a = orta, zTop = üst kenar. */
export function cloth(g: Gfx, plane: Plane, fixed: number, a: number, zTop: number, w: number, h: number, color: string, trim: string, seed = 0): void {
  const sw = Math.sin(g.t * 2.3 + seed * 2) * w * 0.07, sw2 = Math.sin(g.t * 2.3 + seed * 2 - 0.7) * w * 0.09;
  const a0 = a - w / 2, a1 = a + w / 2;
  facePts(g, plane, fixed, [[a0, zTop], [a1, zTop], [a1 + sw, zTop - h * 0.92], [a + sw2, zTop - h * 0.66], [a0 + sw, zTop - h * 0.92]], color, INK_G, 0.7);
  // altın şerit ve eşkenar dörtgen amblem
  facePts(g, plane, fixed, [[a0 + w * 0.08, zTop - h * 0.06], [a1 - w * 0.08, zTop - h * 0.06], [a1 - w * 0.08 + sw * 0.3, zTop - h * 0.14], [a0 + w * 0.08 + sw * 0.3, zTop - h * 0.14]], trim, null);
  const cz = zTop - h * 0.42, rr = Math.min(w, h) * 0.17;
  facePts(g, plane, fixed, [[a + sw * 0.5, cz + rr * 1.2], [a + rr + sw * 0.5, cz], [a + sw * 0.5, cz - rr * 1.2], [a - rr + sw * 0.5, cz]], trim, INK_G, 0.45);
}
/** Dikili sancak: direk + enine çubuk + bez + mızrak uçlu tepelik. */
export function warBanner(g: Gfx, x: number, y: number, z: number, h: number, w: number, color: string, trim: string, seed = 0): void {
  const th = g.th, top = z + h;
  cyl(g, x, y, 0.03, h + 0.1, th.woodDark, { z, lw: LW(g, 0.55) });
  line3(g, [x - w / 2 - 0.04, y, top], [x + w / 2 + 0.04, y, top], th.woodDark, Math.max(1.4, LW(g) * 1.2));
  cloth(g, 'y', y, x, top - 0.01, w, h * 0.42, color, trim, seed);
  cone(g.ctx, g.cam, x, y, 0.045, 0.16, th.gold, { z: top + 0.02, lw: LW(g, 0.5), ink: INK_G });
}
/** Klasik dalgalanan flama (direk + üçgen-kesik bez). */
export function pennant(g: Gfx, x: number, y: number, z: number, h: number, color: string, seed = 0): void {
  cyl(g, x, y, 0.03, h, g.th.woodDark, { z, lw: LW(g, 0.55) });
  const w = Math.sin(g.t * 3 + seed * 2 + x * 2) * 0.05, top = z + h, bot = top - 0.3;
  pg(g, [g.cam.project(x, y, top), g.cam.project(x + 0.5, y + 0.1 + w, top - 0.1), g.cam.project(x + 0.34, y + 0.07 - w, top - 0.17), g.cam.project(x + 0.5, y + 0.04, bot), g.cam.project(x, y, bot)], color, INK_G, 0.75);
  disc(g, x, y, top + 0.02, 0.05, g.th.gold, INK_G);
}
/** Sekizyüzlü parlayan kristal. */
export function crystal(g: Gfx, cx: number, cy: number, z: number, h: number, r: number, color: string, glowA = 0.45): void {
  const zm = z + h * 0.42, top: V3 = [cx, cy, z + h], bot: V3 = [cx, cy, z];
  const ring4: V3[] = [[cx - r, cy, zm], [cx, cy - r, zm], [cx + r, cy, zm], [cx, cy + r, zm]];
  const faces: Face[] = [];
  for (let i = 0; i < 4; i++) {
    const a = ring4[i], b = ring4[(i + 1) % 4];
    faces.push({ pts: [a, b, top], color: lighten(color, 0.1) });
    faces.push({ pts: [b, a, bot], color: darken(color, 0.15) });
  }
  glow(g, cx, cy, zm, r * 3.2, color, glowA);
  mesh(g, faces, [cx, cy, zm], { lw: LW(g, 0.7) });
  const p = g.cam.project(cx - r * 0.3, cy + r * 0.1, zm + h * 0.2);
  g.ctx.beginPath(); g.ctx.arc(p.x, p.y, Math.max(1, r * g.cam.scale * 0.14), 0, Math.PI * 2); g.ctx.fillStyle = alpha('#FFFFFF', 0.8); g.ctx.fill();
}
export function skullFace(g: Gfx, plane: Plane, fixed: number, a: number, z: number, s: number): void {
  faceCircle(g, plane, fixed, a, z, 0.1 * s, g.th.bone, INK_G, 0.6, 10);
  facePts(g, plane, fixed, [[a - 0.065 * s, z - 0.085 * s], [a + 0.065 * s, z - 0.085 * s], [a + 0.05 * s, z - 0.15 * s], [a - 0.05 * s, z - 0.15 * s]], g.th.bone, INK_G, 0.5);
  faceCircle(g, plane, fixed, a - 0.04 * s, z + 0.01 * s, 0.028 * s, INK_G, null, 0, 6);
  faceCircle(g, plane, fixed, a + 0.04 * s, z + 0.01 * s, 0.028 * s, INK_G, null, 0, 6);
}
export function skull3(g: Gfx, x: number, y: number, z: number, s: number): void {
  orb(g, x, y, 0.1 * s, 0.13 * s, g.th.bone, { z: z + 0.02 * s, lw: LW(g, 0.55) });
  cyl(g, x, y + 0.02 * s, 0.06 * s, 0.06 * s, g.th.bone, { z, lw: LW(g, 0.5) });
  disc(g, x - 0.04 * s, y + 0.09 * s, z + 0.1 * s, 0.025 * s, INK_G, null);
  disc(g, x + 0.04 * s, y + 0.09 * s, z + 0.1 * s, 0.025 * s, INK_G, null);
}

/* ───────────── Efektler: duman, kıvılcım, yarasa, çatlak ───────────── */

/** Yükselen duman kümesi (animasyonlu). */
export function smoke(g: Gfx, x: number, y: number, z: number, n: number, seed: number, o: { size?: number; rise?: number; a?: number; color?: string; speed?: number } = {}): void {
  const size = o.size ?? 1, rise = o.rise ?? 1.1, a = o.a ?? 0.5, col = o.color ?? '#3A2F45', sp = o.speed ?? 0.3, { ctx, cam } = g;
  for (let i = 0; i < n; i++) {
    const ph = (((g.t * sp + i / n + seed * 0.137) % 1) + 1) % 1;
    const dx = Math.sin(seed * 3.7 + i * 1.9 + ph * 2.5) * 0.08 + ph * 0.22, dy = Math.cos(seed + i * 2.3) * 0.05 + ph * 0.1;
    const p = cam.project(x + dx, y + dy, z + ph * rise), r = Math.max(1, (0.07 + ph * 0.2) * size * cam.scale);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = alpha(col, a * (1 - ph) * Math.min(1, ph * 6)); ctx.fill();
  }
}
/** Yükselen kıvılcım/köz parçacıkları (tek yol). */
export function embers(g: Gfx, x: number, y: number, z: number, spread: number, n: number, seed: number, color: string, rise = 1.4): void {
  const { ctx, cam } = g; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const ph = (((g.t * (0.22 + (i % 3) * 0.05) + i * 0.618 + seed * 0.31) % 1) + 1) % 1, ang = i * 2.399 + seed;
    const px = x + Math.cos(ang) * spread * (0.3 + ph * 0.7) + Math.sin(g.t * 1.5 + i) * 0.05, py = y + Math.sin(ang) * spread * (0.3 + ph * 0.7);
    const p = cam.project(px, py, z + ph * rise), r = Math.max(0.7, cam.scale * 0.024 * (1 - ph * 0.85));
    ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  }
  ctx.fillStyle = color; ctx.fill();
}
/** Kanat çırpan yarasa silueti (ekran uzayı). */
export function bat(g: Gfx, x: number, y: number, z: number, s: number, phase: number): void {
  const p = g.cam.project(x, y, z), k = g.cam.scale * 0.2 * s, f = Math.sin(g.t * 11 + phase), { ctx } = g;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - k * 0.1);
  ctx.quadraticCurveTo(p.x - k * 0.7, p.y - k * (0.75 + f * 0.45), p.x - k * 1.45, p.y - k * (0.3 + f * 0.7));
  ctx.quadraticCurveTo(p.x - k * 0.95, p.y + k * 0.05, p.x - k * 0.7, p.y + k * 0.25);
  ctx.quadraticCurveTo(p.x - k * 0.35, p.y + k * 0.05, p.x, p.y + k * 0.4);
  ctx.quadraticCurveTo(p.x + k * 0.35, p.y + k * 0.05, p.x + k * 0.7, p.y + k * 0.25);
  ctx.quadraticCurveTo(p.x + k * 0.95, p.y + k * 0.05, p.x + k * 1.45, p.y - k * (0.3 + f * 0.7));
  ctx.quadraticCurveTo(p.x + k * 0.7, p.y - k * (0.75 + f * 0.45), p.x, p.y - k * 0.1);
  ctx.fillStyle = INK_G; ctx.fill();
}
/** Dikey düzlemde rastgele çatlaklar (hasar). */
export function cracks(g: Gfx, plane: Plane, fixed: number, a0: number, a1: number, z0: number, z1: number, n: number, seed: number): void {
  const r = rng(seed), segs: [[number, number], [number, number]][] = [];
  for (let i = 0; i < n; i++) {
    let a = a0 + (a1 - a0) * (0.12 + r() * 0.76), z = z1 - (z1 - z0) * (0.02 + r() * 0.12);
    const steps = 4 + Math.floor(r() * 3);
    for (let k = 0; k < steps; k++) {
      const na = a + (r() - 0.5) * 0.24, nz = Math.max(z0 + 0.04, z - (z1 - z0) * (0.1 + r() * 0.12));
      segs.push([[a, z], [na, nz]]);
      if (r() < 0.3) segs.push([[na, nz], [na + (r() - 0.5) * 0.3, nz - 0.1]]);
      a = na; z = nz; if (z <= z0 + 0.05) break;
    }
  }
  faceLines(g, plane, fixed, segs, INK_G, Math.max(1.4, LW(g) * 0.95));
}

/* ───────────── Mazgal (tek yola toplu) ───────────── */

/** Bir kenar boyunca mazgal dişleri. axis='x': x ekseninde uzanır; (x0,y0) başlangıç köşesi (diş tabanı sol-üst). */
export function merlons(g: Gfx, x0: number, y0: number, axis: Plane, len: number, z: number, color: string, o: { size?: number; h?: number; skipEnds?: boolean } = {}): void {
  const s = o.size ?? 0.2, h = o.h ?? 0.22, zt = z + h;
  const n = Math.max(2, Math.floor((len - s) / (s * 2.05)) + 1), pitch = (len - s) / (n - 1);
  const tops: Pt[][] = [], fx: Pt[][] = [], fy: Pt[][] = [], c = g.cam;
  for (let i = o.skipEnds ? 1 : 0; i < (o.skipEnds ? n - 1 : n); i++) {
    const bx = axis === 'x' ? x0 + i * pitch : x0, by = axis === 'y' ? y0 + i * pitch : y0;
    tops.push([c.project(bx, by, zt), c.project(bx + s, by, zt), c.project(bx + s, by + s, zt), c.project(bx, by + s, zt)]);
    fx.push([c.project(bx + s, by, z), c.project(bx + s, by + s, z), c.project(bx + s, by + s, zt), c.project(bx + s, by, zt)]);
    fy.push([c.project(bx, by + s, z), c.project(bx + s, by + s, z), c.project(bx + s, by + s, zt), c.project(bx, by + s, zt)]);
  }
  polyBatch(g, fy, faceShade(color, [0, 1, 0]), INK_G, 0.6);
  polyBatch(g, fx, faceShade(color, [1, 0, 0]), INK_G, 0.6);
  polyBatch(g, tops, faceShade(color, [0, 0, 1]), INK_G, 0.6);
}
/** Dikdörtgen kenarlı tepe için dört kenar mazgalı (arka kenarlar önce). */
export function crown(g: Gfx, x0: number, y0: number, x1: number, y1: number, z: number, color: string, o: { size?: number; h?: number } = {}): void {
  const s = o.size ?? 0.2;
  merlons(g, x0, y0, 'x', x1 - x0, z, color, o);
  merlons(g, x0, y0, 'y', y1 - y0, z, color, { ...o, skipEnds: true });
  merlons(g, x1 - s, y0, 'y', y1 - y0, z, color, { ...o, skipEnds: true });
  merlons(g, x0, y1 - s, 'x', x1 - x0, z, color, o);
}
/** Dairesel tepe için mazgal halkası; yüz renkleri gruplanarak toplu çizilir. */
export function merlonRing(g: Gfx, cx: number, cy: number, R: number, n: number, z: number, h: number, wT: number, wR: number, color: string, phase = 0.2): void {
  const c = g.cam, zt = z + h;
  const view: V3 = [c.sinYaw * c.cosElev, c.cosYaw * c.cosElev, c.sinElev];
  const groups = new Map<string, Pt[][]>(); const tops: Pt[][] = [];
  const items: { a: number; k: number }[] = [];
  for (let i = 0; i < n; i++) { const a = phase + (i / n) * Math.PI * 2; items.push({ a, k: Math.cos(a) * c.sinYaw + Math.sin(a) * c.cosYaw }); }
  items.sort((p, q) => p.k - q.k);
  for (const { a } of items) {
    const ux = Math.cos(a), uy = Math.sin(a), tx = -uy, ty = ux;
    const mx = cx + ux * R, my = cy + uy * R;
    const C: [number, number][] = [[mx - ux * wR / 2 - tx * wT / 2, my - uy * wR / 2 - ty * wT / 2], [mx + ux * wR / 2 - tx * wT / 2, my + uy * wR / 2 - ty * wT / 2], [mx + ux * wR / 2 + tx * wT / 2, my + uy * wR / 2 + ty * wT / 2], [mx - ux * wR / 2 + tx * wT / 2, my - uy * wR / 2 + ty * wT / 2]];
    tops.push(C.map(p => c.project(p[0], p[1], zt)));
    for (let k = 0; k < 4; k++) {
      const p = C[k], q = C[(k + 1) % 4];
      const nx = q[1] - p[1], ny = -(q[0] - p[0]); const len = Math.hypot(nx, ny) || 1;
      const nn: V3 = [nx / len, ny / len, 0];
      // dışa bakan normal: merkeze göre
      const mcx = (p[0] + q[0]) / 2 - mx, mcy = (p[1] + q[1]) / 2 - my;
      const sgn = nn[0] * mcx + nn[1] * mcy >= 0 ? 1 : -1; nn[0] *= sgn; nn[1] *= sgn;
      if (nn[0] * view[0] + nn[1] * view[1] <= 0.001) continue;
      const col = faceShade(color, nn);
      const arr = groups.get(col) ?? []; arr.push([c.project(p[0], p[1], z), c.project(q[0], q[1], z), c.project(q[0], q[1], zt), c.project(p[0], p[1], zt)]); groups.set(col, arr);
    }
  }
  for (const [col, polys] of groups) polyBatch(g, polys, col, INK_G, 0.55);
  polyBatch(g, tops, faceShade(color, [0, 0, 1]), INK_G, 0.55);
}

/* ───────────── Platform / zemin parçaları ───────────── */

/** Kabartma taş döşeme platformu (yapının tabanı). Üst yüzde kaldırım derzleri. */
export function pad(g: Gfx, x: number, y: number, w: number, d: number, o: { inset?: number; color?: string; h?: number; seed?: number } = {}): number {
  const th = g.th, ins = o.inset ?? 0.03, h = o.h ?? 0.07, col = o.color ?? mix(th.stoneDark, th.dirtDark, 0.45);
  blk(g, x + ins, y + ins, w - ins * 2, d - ins * 2, h, col, { top: lighten(col, 0.07), lw: LW(g, 0.7) });
  // derzler
  const segs: [V3, V3][] = [];
  for (let i = 1; i < Math.round(w); i++) segs.push([[x + i, y + ins, h], [x + i, y + d - ins, h]]);
  for (let j = 1; j < Math.round(d); j++) segs.push([[x + ins, y + j, h], [x + w - ins, y + j, h]]);
  lines3(g, segs, alpha(INK_G, 0.3), Math.max(0.8, LW(g) * 0.45));
  return h;
}
/** Gövde: taş blok + örgü çizgileri + ön kenar parıltısı. */
export function stoneBlock(g: Gfx, x: number, y: number, w: number, d: number, h: number, color: string, o: SO & { rows?: number; rim?: boolean; bw?: number } = {}): void {
  const z = o.z ?? 0;
  blk(g, x, y, w, d, h, color, o);
  const rows = o.rows ?? Math.max(2, Math.round(h / 0.34));
  courses(g, 'y', y + d, x, x + w, z, z + h, rows, undefined, o.bw);
  courses(g, 'x', x + w, y, y + d, z, z + h, rows, undefined, o.bw);
  if (o.rim !== false) lines3(g, [[[x, y + d, z + h], [x + w, y + d, z + h]], [[x + w, y + d, z + h], [x + w, y, z + h]]], alpha(lighten(color, 0.55), 0.55), Math.max(1, LW(g) * 0.55));
}

/** Pencere: sivri kemer, parlayan iç + orta çıta. */
export function lancet(g: Gfx, plane: Plane, fixed: number, a0: number, a1: number, z0: number, z1: number, glowColor?: string): void {
  const col = glowColor ?? g.th.windowGlow, fl = 0.9 + Math.sin(g.t * 5 + a0 * 7) * 0.08;
  facePts(g, plane, fixed, archPts(a0, a1, z0, z1, 3), mix(col, '#FFFFFF', 0.0 + (1 - fl) * 0.5), INK_G, 0.75);
  const am = (a0 + a1) / 2;
  faceLines(g, plane, fixed, [[[am, z0], [am, z1 - (a1 - a0) * 0.2]], [[a0, (z0 + z1) / 2 - 0.03], [a1, (z0 + z1) / 2 - 0.03]]], alpha(INK_G, 0.75), Math.max(1, LW(g) * 0.5));
}
/** Kapı: sivri kemer, koyu iç, demir şeritler. */
export function gate(g: Gfx, plane: Plane, fixed: number, a0: number, a1: number, z0: number, z1: number, o: { door?: string; glow?: string } = {}): void {
  const th = g.th, am = (a0 + a1) / 2;
  facePts(g, plane, fixed, archPts(a0 - 0.05, a1 + 0.05, z0, z1 + 0.06, 3), th.stoneLight, INK_G, 0.8);
  facePts(g, plane, fixed, archPts(a0, a1, z0, z1, 4), o.door ?? '#2A1824', INK_G, 0.75);
  if (o.glow) facePts(g, plane, fixed, archPts(a0 + (a1 - a0) * 0.2, a1 - (a1 - a0) * 0.2, z0, z0 + (z1 - z0) * 0.55, 3), alpha(o.glow, 0.55), null);
  faceLines(g, plane, fixed, [[[am, z0], [am, z1 - (a1 - a0) * 0.45]], [[a0, z0 + (z1 - z0) * 0.3], [a1, z0 + (z1 - z0) * 0.3]], [[a0, z0 + (z1 - z0) * 0.6], [a1, z0 + (z1 - z0) * 0.6]]], th.ironLight, Math.max(1, LW(g) * 0.6));
}

/** Silindirik gövde üzerinde, kameraya bakan yönden `phi` rad kaydırılmış sivri kemerli pencere/kapı (teğet düzlemde çokgen). */
export function cylWin(g: Gfx, cx: number, cy: number, r: number, phi: number, z: number, w: number, h: number, fill: string, stroke: string | null = INK_G, bars = false): void {
  const c = g.cam, th = Math.atan2(c.cosYaw, c.sinYaw) + phi;
  const px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r, tx = -Math.sin(th), ty = Math.cos(th);
  const pts = archPts(-w / 2, w / 2, z, z + h, 3).map(([a, zz]) => c.project(px + tx * a, py + ty * a, zz));
  pg(g, pts, fill, stroke, 0.7);
  if (bars) {
    const q0 = c.project(px, py, z), q1 = c.project(px, py, z + h - w * 0.5), q2 = c.project(px - tx * w / 2, py - ty * w / 2, z + h * 0.45), q3 = c.project(px + tx * w / 2, py + ty * w / 2, z + h * 0.45);
    const { ctx } = g; ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.moveTo(q2.x, q2.y); ctx.lineTo(q3.x, q3.y);
    ctx.strokeStyle = alpha(INK_G, 0.7); ctx.lineWidth = Math.max(1, LW(g) * 0.45); ctx.stroke();
  }
}
/** Gövdeyi saran ince halka (kuşak): yalnız ön yarım elips şerit çizilir, üst yüz boyanmaz (cyl'in aksine gövdeyi örtmez). */
export function band(g: Gfx, cx: number, cy: number, r: number, z: number, h: number, color: string, rTop?: number): void {
  const c = g.cam, { ctx } = g, pb = c.project(cx, cy, z), pt = c.project(cx, cy, z + h), rb = r * c.scale, rt = (rTop ?? r) * c.scale, se = c.sinElev;
  ctx.beginPath();
  ctx.ellipse(pb.x, pb.y, rb, rb * se, 0, 0, Math.PI, false);
  ctx.lineTo(pt.x - rt, pt.y);
  ctx.ellipse(pt.x, pt.y, rt, rt * se, 0, Math.PI, 0, true);
  ctx.closePath();
  const gr = ctx.createLinearGradient(pb.x - rb, 0, pb.x + rb, 0);
  gr.addColorStop(0, lighten(color, 0.08)); gr.addColorStop(0.5, color); gr.addColorStop(1, darken(color, 0.28));
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = INK_G; ctx.lineWidth = Math.max(1, LW(g) * 0.55); ctx.lineJoin = 'round'; ctx.stroke();
}
/** Silindirik gövdede asılı sancak bezi (teğet düzlemde; cloth ile aynı biçim). */
export function cylCloth(g: Gfx, cx: number, cy: number, r: number, phi: number, zTop: number, w: number, h: number, color: string, trim: string, seed = 0): void {
  const c = g.cam, th = Math.atan2(c.cosYaw, c.sinYaw) + phi, off = r + 0.012;
  const px = cx + Math.cos(th) * off, py = cy + Math.sin(th) * off, tx = -Math.sin(th), ty = Math.cos(th);
  const sw = Math.sin(g.t * 2.3 + seed * 2) * w * 0.07, sw2 = Math.sin(g.t * 2.3 + seed * 2 - 0.7) * w * 0.09;
  const P = (a: number, z: number): Pt => c.project(px + tx * a, py + ty * a, z);
  pg(g, [P(-w / 2, zTop), P(w / 2, zTop), P(w / 2 + sw, zTop - h * 0.92), P(sw2, zTop - h * 0.66), P(-w / 2 + sw, zTop - h * 0.92)], color, INK_G, 0.7);
  pg(g, [P(-w * 0.42, zTop - h * 0.06), P(w * 0.42, zTop - h * 0.06), P(w * 0.42 + sw * 0.3, zTop - h * 0.14), P(-w * 0.42 + sw * 0.3, zTop - h * 0.14)], trim, null);
  const cz = zTop - h * 0.42, rr = Math.min(w, h) * 0.17;
  pg(g, [P(sw * 0.5, cz + rr * 1.2), P(rr + sw * 0.5, cz), P(sw * 0.5, cz - rr * 1.2), P(-rr + sw * 0.5, cz)], trim, INK_G, 0.45);
}
/** Zeminde kayan kesikli rün halkası (animasyon `t` ile). */
export function runeRing(g: Gfx, cx: number, cy: number, z: number, r: number, color: string, lw: number, o: { dash?: number[]; speed?: number } = {}): void {
  g.ctx.lineDashOffset = -g.t * (o.speed ?? 0.25) * g.cam.scale;
  ring(g, cx, cy, z, r, color, lw, null, o.dash ?? [0.14, 0.1]);
  g.ctx.lineDashOffset = 0;
}

/* ───────────── Rastgele ───────────── */

/** Tohumlu rastgele (çizim süslemesi için). `Math.random` KULLANILMAZ; proje RNG'si (`shared/rng`) kullanılır. */
export const rng = (seed: number): (() => number) => mulberry32(seed);
export function seedOf(x: number, y: number, n = 0): number { return (Math.imul(Math.round(x * 7 + 13), 73856093) ^ Math.imul(Math.round(y * 7 + 29), 19349663) ^ Math.imul(n + 1, 83492791)) >>> 0; }

/* ───────────── Yapı bağlamı ───────────── */

/** Bir yapı çizicisine verilen bağlam. `dmg` 0..1 hasar (1 - hp01); `fill` 0..1 doluluk. */
export interface BCtx extends Gfx {
  kind: BuildingKind;
  x: number; y: number; w: number; d: number;
  lv: number;
  o: BuildingDrawOpts;
  dmg: number;
  fill: number;
  seed: number;
}
/** Hasar/yıkıntı katmanlarının kullandığı yapı anatomisi: gövde (cephe çatlakları) ve duman/alev çıkış noktası. */
export interface Anatomy { mass?: { x0: number; y0: number; x1: number; y1: number; h: number; z?: number }; vent: V3; round?: boolean }
