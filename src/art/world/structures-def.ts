// Savunma / görev yapıları: Gözetleme Kulesi (tower), Savunma Duvarı (fence), Görev Dikilitaşı (board).
import type { Face } from '../../iso/draw';
import {
  type Anatomy, type BCtx, LW, alpha, band, bat, blk, brazier, crystal, cyl, cylCloth, cylWin, darken, disc, embers, faceLines, faceRect, glow, lighten, line3, lines3, merlonRing, mesh, mix, pad, pg, pennant,
  polyBatch, runeRing, spire, torch, type Pt, courses,
} from './kit';
import { INK_G } from './theme';
import { Z0 } from './structures-core';

/* ═════════════════════ GÖZETLEME KULESİ (tower) 2×2 · 5 seviye ═════════════════════ */

const TW: readonly { r: number; h: number }[] = [{ r: 0.5, h: 1.5 }, { r: 0.54, h: 1.85 }, { r: 0.56, h: 2.15 }, { r: 0.6, h: 2.4 }, { r: 0.62, h: 2.55 }];
export const TOWER_HEIGHT: readonly number[] = [2.2, 2.65, 3.3, 3.85, 4.7];
export const towerAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const s = TW[Math.max(1, Math.min(5, lv)) - 1];
  return { mass: { x0: x + 1 - s.r, y0: y + 1 - s.r, x1: x + 1 + s.r, y1: y + 1 + s.r, h: s.h, z: Z0 + 0.1 }, vent: [x + 1, y + 1, Z0 + 0.1 + s.h + 0.45], round: true };
};

/** Dışa eğik sivri kazıklar (yalnız kameraya bakan yarım halka). */
function baseSpikes(b: BCtx, cx: number, cy: number, R: number, n: number, h: number, color: string): void {
  const c = b.cam, a0 = Math.atan2(c.cosYaw, c.sinYaw), polys: Pt[][] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + 0.5) / n - 0.5) * Math.PI * 1.3, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R, tx = -Math.sin(a) * 0.045, ty = Math.cos(a) * 0.045;
    polys.push([c.project(px - tx, py - ty, Z0), c.project(px + tx, py + ty, Z0), c.project(px + Math.cos(a) * 0.1, py + Math.sin(a) * 0.1, Z0 + h)]);
  }
  polyBatch(b, polys, color, INK_G, 0.5);
}

export function drawTower(b: BCtx): void {
  const { th, lv, x, y, t } = b, s = TW[lv - 1], r = s.r, H = s.h, cx = x + 1, cy = y + 1;
  const stone = lv >= 4 ? mix(th.stone, th.obsidian, 0.22) : th.stone, gold = lv >= 4;
  const zb = Z0 + 0.1, zt = zb + H, rAt = (z: number): number => r * (1 - 0.08 * ((z - zb) / H));
  pad(b, x, y, 2, 2, { color: mix(th.stoneDark, th.dirtDark, 0.45) });
  if (lv >= 5) runeRing(b, cx, cy, Z0 + 0.006, 0.95, alpha(th.accent, 0.4 + Math.sin(t * 2) * 0.12), LW(b, 0.8), { speed: 0.18 });
  // gövde
  cyl(b, cx, cy, r + 0.12, 0.1, th.stoneDark, { z: Z0, rTop: r + 0.07, lw: LW(b, 0.7) });
  cyl(b, cx, cy, r, H, stone, { z: zb, rTop: r * 0.92, top: lighten(stone, 0.12), lw: LW(b, 0.9) });
  for (const f of lv >= 3 ? [0.33, 0.66] : [0.5]) band(b, cx, cy, rAt(zb + H * f) + 0.03, zb + H * f, 0.07, gold ? th.gold : th.stoneDark);
  // kapı + pencereler
  cylWin(b, cx, cy, rAt(zb + 0.3), 0, zb, 0.28, 0.5, lv === 1 ? th.woodDark : '#1B1226', INK_G, true);
  const wz = zb + H * 0.5 + 0.1;
  if (lv === 1) cylWin(b, cx, cy, rAt(wz), 0, wz, 0.09, 0.3, '#120A1A');
  else { cylWin(b, cx, cy, rAt(wz), -0.62, wz, 0.12, 0.34, th.windowGlow, INK_G, true); cylWin(b, cx, cy, rAt(wz), 0.62, wz, 0.12, 0.34, th.windowGlow, INK_G, true); }
  if (lv >= 3) cylCloth(b, cx, cy, rAt(zt - 0.4), 0, zt - 0.12, 0.3, 0.64, th.banner, th.bannerTrim, 1);
  // tepe: machicolation + mazgal
  const rt = rAt(zt);
  let ztop = zt;
  if (lv >= 2) {
    cyl(b, cx, cy, rt * 1.2, 0.17, th.stoneDark, { z: zt - 0.15, rTop: rt * 1.25, top: lighten(stone, 0.12), lw: LW(b, 0.7) });
    ztop = zt + 0.03;
    const cs: [[number, number, number], [number, number, number]][] = [], a0 = Math.atan2(b.cam.cosYaw, b.cam.sinYaw);
    for (let i = 0; i < 7; i++) { const a = a0 + ((i + 0.5) / 7 - 0.5) * Math.PI * 1.1; cs.push([[cx + Math.cos(a) * rt * 1.18, cy + Math.sin(a) * rt * 1.18, zt - 0.14], [cx + Math.cos(a) * rt * 1.18, cy + Math.sin(a) * rt * 1.18, zt - 0.3]]); }
    lines3(b, cs, th.stoneDark, Math.max(2, LW(b) * 1.4));
    merlonRing(b, cx, cy, rt * 1.13, 9, ztop, 0.22, 0.22, 0.14, stone);
  } else merlonRing(b, cx, cy, rt * 0.8, 7, zt, 0.2, 0.2, 0.13, stone);
  // seviyeye göre tepe donanımı
  if (lv === 1) pennant(b, cx, cy, ztop, 0.75, th.banner, 1);
  else if (lv === 2) torch(b, cx, cy, ztop, 0.5, 1, 1.05);
  else if (lv === 3) brazier(b, cx, cy, ztop, 1.2, 1, th.flame, th.flameCore);
  else {
    const tr = 0.33, t2 = lv >= 5 ? 0.75 : 0.55;
    cyl(b, cx, cy, tr, t2, stone, { z: ztop, rTop: tr * 0.95, top: lighten(stone, 0.1), lw: LW(b, 0.8) });
    band(b, cx, cy, tr * 1.04, ztop + t2 - 0.12, 0.07, th.gold);
    cylWin(b, cx, cy, tr * 0.96, 0, ztop + 0.14, 0.1, 0.3, th.windowGlow, INK_G, true);
    if (lv === 4) {
      merlonRing(b, cx, cy, 0.25, 6, ztop + t2, 0.16, 0.16, 0.1, stone);
      brazier(b, cx, cy, ztop + t2, 1.0, 2, th.accent, th.accentSoft);
    } else {
      spire(b, cx, cy, tr * 1.28, 0.82, th.roof, { z: ztop + t2, lw: LW(b, 0.9) });
      const ez = ztop + t2 + 0.82 + 0.16 + Math.sin(t * 2) * 0.03;
      const ang = t * 0.75, ex = cx, ey = cy, L = 2.3;
      const pr = (px: number, py: number, pz: number): Pt => b.cam.project(px, py, pz);
      pg(b, [pr(ex, ey, ez), pr(ex + Math.cos(ang - 0.16) * L, ey + Math.sin(ang - 0.16) * L, Z0), pr(ex + Math.cos(ang + 0.16) * L, ey + Math.sin(ang + 0.16) * L, Z0)], alpha(th.accent, 0.13), null);
      crystal(b, ex, ey, ez - 0.12, 0.28, 0.1, th.accent, 0.7);
      embers(b, cx, cy, ztop + t2, 0.45, 6, b.seed % 19, th.accent, 1.4);
      bat(b, cx + Math.cos(t * 0.8) * 1.0, cy + Math.sin(t * 0.8) * 1.0, ztop + 0.7 + Math.sin(t * 1.5) * 0.1, 1, 0);
      bat(b, cx + Math.cos(t * 0.8 + 3.2) * 1.15, cy + Math.sin(t * 0.8 + 3.2) * 1.15, ztop + 0.4, 0.85, 2);
    }
  }
  if (lv >= 3) baseSpikes(b, cx, cy, r + 0.34, 6, 0.3, th.woodDark);
  torch(b, cx + 0.62, cy + 0.74, Z0, 0.45, 3, 0.9);
}

/* ═════════════════════ SAVUNMA DUVARI (fence) 1×1 · 3 seviye ═════════════════════ */

export const FENCE_HEIGHT: readonly number[] = [0.85, 1.1, 1.4];
const FP = [0.8, 1.0, 1.22], FW = [0.5, 0.64, 0.8], FT = [0.14, 0.19, 0.21];

/** Sivri kazık sırası (düzlemde batch çokgen; zemin z=0). */
function palisade(b: BCtx, plane: 'x' | 'y', fixed: number, a0: number, a1: number, h: number, n: number): void {
  const c = b.cam, polys: Pt[][] = [], step = (a1 - a0) / n;
  const P = (a: number, z: number): Pt => (plane === 'y' ? c.project(a, fixed, z) : c.project(fixed, a, z));
  for (let i = 0; i < n; i++) {
    const a = a0 + step * (i + 0.5), hh = h * (0.9 + ((i * 53) % 5) * 0.05), hw = step * 0.44;
    polys.push([P(a - hw, 0.02), P(a + hw, 0.02), P(a + hw, hh * 0.8), P(a, hh), P(a - hw, hh * 0.8)]);
  }
  polyBatch(b, polys, mix(b.th.woodDark, b.th.obsidian, 0.35), INK_G, 0.5);
}
/** Duvar üstü demir dikenler. */
function wallSpikes(b: BCtx, plane: 'x' | 'y', fixed: number, a0: number, a1: number, z: number, n: number, color: string): void {
  const c = b.cam, polys: Pt[][] = [], step = (a1 - a0) / n;
  const P = (a: number, zz: number): Pt => (plane === 'y' ? c.project(a, fixed, zz) : c.project(fixed, a, zz));
  for (let i = 0; i < n; i++) { const a = a0 + step * (i + 0.5); polys.push([P(a - 0.035, z), P(a + 0.035, z), P(a, z + 0.16)]); }
  polyBatch(b, polys, color, INK_G, 0.45);
}

export function drawFence(b: BCtx): void {
  const { th, lv, x, y, t } = b, i = lv - 1;
  const n = b.o.fence ?? { px: false, nx: false, py: false, ny: false };
  const lone = !n.px && !n.nx && !n.py && !n.ny;
  const cx = x + 0.5, cy = y + 0.5, hp = FP[i], hw = FW[i], tk = FT[i];
  const wall = lv === 1 ? th.woodDark : lv === 2 ? mix(th.stone, th.stoneDark, 0.25) : mix(th.obsidian, th.stoneDark, 0.3);
  const seg = (dir: 'nx' | 'px' | 'ny' | 'py', len: number): void => {
    const alongX = dir === 'nx' || dir === 'px';
    const x0 = dir === 'nx' ? x + 0.5 - len : dir === 'px' ? cx : cx - tk / 2, y0 = dir === 'ny' ? y + 0.5 - len : dir === 'py' ? cy : cy - tk / 2;
    const w = alongX ? len : tk, d = alongX ? tk : len;
    if (lv === 1) {
      blk(b, x0, y0, w, d, 0.1, th.woodDark, { lw: LW(b, 0.6) });
      if (alongX) palisade(b, 'y', cy + tk / 2, x0, x0 + w, hw, Math.max(3, Math.round(w / 0.1)));
      else palisade(b, 'x', cx + tk / 2, y0, y0 + d, hw, Math.max(3, Math.round(d / 0.1)));
      line3(b, alongX ? [x0, cy + tk / 2, hw * 0.4] : [cx + tk / 2, y0, hw * 0.4], alongX ? [x0 + w, cy + tk / 2, hw * 0.4] : [cx + tk / 2, y0 + d, hw * 0.4], th.wood, Math.max(1.4, LW(b) * 0.9));
    } else if (lv === 2) {
      blk(b, x0, y0, w, d, hw, wall, { top: lighten(wall, 0.12), lw: LW(b, 0.65) });
      if (alongX) wallSpikes(b, 'y', cy, x0, x0 + w, hw, Math.max(2, Math.round(w / 0.14)), th.ironLight);
      else wallSpikes(b, 'x', cx, y0, y0 + d, hw, Math.max(2, Math.round(d / 0.14)), th.ironLight);
    } else {
      blk(b, x0, y0, w, d, hw, wall, { top: th.gold, lw: LW(b, 0.65) });
      const a0 = alongX ? x0 : y0, a1 = a0 + len, zr = hw * 0.5, pulse = 0.65 + Math.sin(t * 2.4) * 0.2;
      const zz: [[number, number], [number, number]][] = [];
      for (let a = a0 + 0.06; a < a1 - 0.08; a += 0.12) zz.push([[a, zr - 0.07], [a + 0.06, zr + 0.07]], [[a + 0.06, zr + 0.07], [a + 0.12, zr - 0.07]]);
      faceLines(b, alongX ? 'y' : 'x', alongX ? cy + tk / 2 : cx + tk / 2, zz, alpha(th.accent, pulse), Math.max(1.3, LW(b) * 0.8));
    }
  };
  if (n.nx || lone) seg('nx', lone ? 0.38 : 0.5);
  if (n.ny) seg('ny', 0.5);
  // sütun
  if (lv === 1) {
    cyl(b, cx, cy, 0.1, hp, mix(th.woodDark, th.obsidian, 0.3), { rTop: 0.085, lw: LW(b, 0.7) });
    spire(b, cx, cy, 0.1, 0.2, mix(th.woodDark, th.obsidian, 0.3), { z: hp - 0.01, lw: LW(b, 0.6) });
    disc(b, cx, cy, hp + 0.15, 0.03, th.flame, null);
  } else if (lv === 2) {
    blk(b, cx - 0.12, cy - 0.12, 0.24, 0.24, hp, mix(th.stone, th.stoneDark, 0.15), { lw: LW(b, 0.7) });
    blk(b, cx - 0.155, cy - 0.155, 0.31, 0.31, 0.07, th.stoneDark, { z: hp - 0.02, top: lighten(th.stone, 0.1), lw: LW(b, 0.6) });
    spire(b, cx, cy, 0.075, 0.24, th.ironLight, { z: hp + 0.05, lw: LW(b, 0.6) });
  } else {
    blk(b, cx - 0.13, cy - 0.13, 0.26, 0.26, hp, mix(th.obsidian, th.stoneDark, 0.2), { lw: LW(b, 0.7) });
    blk(b, cx - 0.17, cy - 0.17, 0.34, 0.34, 0.07, th.gold, { z: hp - 0.02, top: lighten(th.gold, 0.2), lw: LW(b, 0.6) });
    glow(b, cx, cy, hp + 0.2, 0.4, th.accent, 0.4 + Math.sin(t * 2.4) * 0.1);
    disc(b, cx, cy, hp + 0.2, 0.06, th.accentSoft, INK_G);
  }
  if (n.px || lone) seg('px', lone ? 0.38 : 0.5);
  if (n.py) seg('py', 0.5);
  void courses; void darken;
}

/* ═════════════════════ GÖREV DİKİLİTAŞI (board) 2×1 · 1 seviye ═════════════════════ */

export const BOARD_HEIGHT = 2.55;
export const boardAnatomy = (x: number, y: number, w: number, d: number): Anatomy => ({ mass: { x0: x + w / 2 - 0.25, y0: y + d / 2 - 0.25, x1: x + w / 2 + 0.25, y1: y + d / 2 + 0.25, h: 1.4, z: Z0 + 0.2 }, vent: [x + w / 2, y + d / 2, Z0 + 2.0] });

/** Rün işaretleri: [u0, v0, u1, v1] (u: -1..1 yatay, v: 0..1 dikey). */
const GLYPHS: readonly (readonly [number, number, number, number][])[] = [
  [[0, 0, 0, 1], [-0.7, 0.65, 0.7, 0.65]],
  [[-0.7, 1, 0, 0], [0, 0, 0.7, 1], [0, 0.35, 0, 1]],
  [[0, 0, 0.7, 0.5], [0.7, 0.5, 0, 1], [0, 1, -0.7, 0.5], [-0.7, 0.5, 0, 0]],
  [[-0.7, 0, 0.7, 0.33], [0.7, 0.33, -0.7, 0.66], [-0.7, 0.66, 0.7, 1]],
];

export function drawBoard(b: BCtx): void {
  const { th, x, y, w, d, t } = b, cx = x + w / 2, cy = y + d / 2, rotated = w < d;
  const stoneCol = mix(th.obsidian, th.stoneDark, 0.45);
  pad(b, x, y, w, d, { color: mix(th.stoneDark, th.obsidian, 0.3) });
  runeRing(b, cx, cy, Z0 + 0.006, 0.62, alpha(th.accent, 0.5 + Math.sin(t * 2) * 0.15), LW(b, 0.7), { speed: 0.2 });
  blk(b, cx - 0.4, cy - 0.4, 0.8, 0.8, 0.1, th.stoneDark, { z: Z0, top: lighten(th.stoneDark, 0.08), lw: LW(b, 0.7) });
  blk(b, cx - 0.3, cy - 0.3, 0.6, 0.6, 0.1, mix(th.stone, th.stoneDark, 0.4), { z: Z0 + 0.1, lw: LW(b, 0.7) });
  // dikilitaş
  const zb = Z0 + 0.2, zm = Z0 + 1.55, za = Z0 + 1.98, r0 = 0.24, r1 = 0.145;
  const B: [number, number][] = [[cx - r0, cy - r0], [cx + r0, cy - r0], [cx + r0, cy + r0], [cx - r0, cy + r0]];
  const M: [number, number][] = [[cx - r1, cy - r1], [cx + r1, cy - r1], [cx + r1, cy + r1], [cx - r1, cy + r1]];
  const faces: Face[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.push({ pts: [[B[i][0], B[i][1], zb], [B[j][0], B[j][1], zb], [M[j][0], M[j][1], zm], [M[i][0], M[i][1], zm]], color: stoneCol });
    faces.push({ pts: [[M[i][0], M[i][1], zm], [M[j][0], M[j][1], zm], [cx, cy, za]], color: th.gold });
  }
  mesh(b, faces, [cx, cy, (zb + za) / 2], { lw: LW(b, 0.85) });
  blk(b, cx - r1 - 0.025, cy - r1 - 0.025, r1 * 2 + 0.05, r1 * 2 + 0.05, 0.05, th.gold, { z: zm - 0.03, lw: LW(b, 0.5) });
  // parlayan rünler (iki görünür yüz)
  const rr = (z: number): number => r0 + (r1 - r0) * ((z - zb) / (zm - zb));
  const segY: [[number, number, number], [number, number, number]][] = [], segX: [[number, number, number], [number, number, number]][] = [];
  for (let k = 0; k < 5; k++) {
    const z0 = zb + 0.17 + k * 0.255, gh = 0.15, gw = 0.052;
    for (const [u0, v0, u1, v1] of GLYPHS[(k + (b.seed % 3)) % 4]) { const za0 = z0 + v0 * gh, za1 = z0 + v1 * gh; segY.push([[cx + u0 * gw, cy + rr(za0), za0], [cx + u1 * gw, cy + rr(za1), za1]]); }
    for (const [u0, v0, u1, v1] of GLYPHS[(k + 1 + (b.seed % 3)) % 4]) { const za0 = z0 + v0 * gh, za1 = z0 + v1 * gh; segX.push([[cx + rr(za0), cy + u0 * gw, za0], [cx + rr(za1), cy + u1 * gw, za1]]); }
  }
  const pulse = 0.6 + Math.sin(t * 2.2) * 0.25;
  for (const sg of [segY, segX]) { lines3(b, sg, alpha(th.accent, 0.35 * pulse), Math.max(3, LW(b) * 2.4)); lines3(b, sg, th.accentSoft, Math.max(1.2, LW(b) * 0.75)); }
  // yüzen kristal
  crystal(b, cx, cy, za + 0.16 + Math.sin(t * 1.8) * 0.05, 0.36, 0.1, th.accent, 0.55);
  // kürsü + parşömen
  const lx = rotated ? x + 0.5 : x + w - 0.42, ly = rotated ? y + d - 0.42 : y + d - 0.28;
  blk(b, lx - 0.1, ly - 0.08, 0.2, 0.16, 0.36, th.woodDark, { z: Z0, lw: LW(b, 0.6) });
  faceRect(b, 'y', ly + 0.085, lx - 0.15, lx + 0.15, Z0 + 0.3, Z0 + 0.6, th.bone, INK_G, 0.6);
  faceLines(b, 'y', ly + 0.09, [[[lx - 0.1, Z0 + 0.52], [lx + 0.1, Z0 + 0.52]], [[lx - 0.1, Z0 + 0.46], [lx + 0.08, Z0 + 0.46]], [[lx - 0.1, Z0 + 0.4], [lx + 0.04, Z0 + 0.4]]], alpha(INK_G, 0.6), Math.max(1, LW(b) * 0.5));
  disc(b, lx + 0.1, ly + 0.09, Z0 + 0.36, 0.03, th.banner, INK_G);
  // meşale + mangal
  brazier(b, rotated ? x + 0.5 : x + 0.38, rotated ? y + 0.38 : y + 0.5, Z0, 1.0, 2, th.accent, th.accentSoft);
  torch(b, rotated ? x + 0.82 : x + w - 0.2, rotated ? y + d - 0.2 : y + 0.28, Z0, 0.5, 3);
  embers(b, cx, cy, zm, 0.3, 5, b.seed % 17, th.accent, 1.0);
  void darken; void glow;
}
