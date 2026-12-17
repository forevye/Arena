// Çekirdek yapılar: Lanetli Kale (barn), Birlik Kışlası (shelter), Savaş Kampı (camp), Karanlık Klan Salonu (clanhouse).
import { hipRoof, gableRoof } from '../../iso/draw';
import {
  type Anatomy, type BCtx, LW, alpha, blk, brazier, cloth, courses, crown, cyl, disc, faceArch, faceCircle, faceLines, flame, gate, glow, lancet, lighten, darken, line3,
  lines3, merlons, mix, orb, pad, pennant, ring, skullFace, spire, stoneBlock, torch, warBanner, pg, rng, faceRect, facePts, slab, mesh, polyBatch, crystal, bat, embers, smoke, cracks, skull3, runeRing,
} from './kit';
import { INK_G } from './theme';
import { type KeepLivery, gateTrim, keepFrieze, keepHipRoof, keepLivery, lancetFrame, sparkles, spireDress, stepCarpet, turretDress, windowHalos } from './evolution';

export const Z0 = 0.07;   // taş döşeme platformunun üst yüzü

/** Silindirik kulelerde kameraya bakan ok yarığı. */
export function slit(b: BCtx, cx: number, cy: number, r: number, z: number, hh: number): void {
  const c = b.cam, p = c.project(cx + c.sinYaw * r, cy + c.cosYaw * r, z), zp = c.zPx;
  const { ctx } = b; ctx.beginPath(); ctx.moveTo(p.x, p.y - hh * zp / 2); ctx.lineTo(p.x, p.y + hh * zp / 2);
  ctx.strokeStyle = INK_G; ctx.lineWidth = Math.max(1.6, c.scale * 0.055); ctx.lineCap = 'round'; ctx.stroke();
}

/* ═════════════════════ LANETLİ KALE (barn) 3×3 · 4 seviye ═════════════════════ */

interface KeepSpec { ks: number; h: number; turH: number; upper: number; spire: number; wall: boolean; pin: boolean }
const KEEP: readonly KeepSpec[] = [
  { ks: 1.80, h: 1.40, turH: 0, upper: 0, spire: 0, wall: false, pin: false },
  { ks: 1.85, h: 1.55, turH: 0.55, upper: 0, spire: 0, wall: true, pin: false },
  { ks: 1.95, h: 1.70, turH: 0.80, upper: 0.65, spire: 1.0, wall: true, pin: true },
  { ks: 2.05, h: 1.85, turH: 1.05, upper: 0.80, spire: 1.3, wall: true, pin: true },
];
export const KEEP_HEIGHT: readonly number[] = [2.97, 3.2, 4.0, 4.6];

export const keepAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const s = KEEP[Math.max(1, Math.min(4, lv)) - 1], k = s.ks / 2, cx = x + 1.5, cy = y + 1.5;
  return { mass: { x0: cx - k, y0: cy - k, x1: cx + k, y1: cy + k, h: s.h, z: Z0 }, vent: [cx, cy, Z0 + s.h + s.upper + (s.spire ? 0.1 : 0.5)] };
};

function turret(b: BCtx, cx: number, cy: number, r: number, z: number, h: number, spireH: number, color: string, roofColor: string, gold: boolean, broken = false, L?: KeepLivery, side: 1 | -1 = 1): void {
  const th = b.th;
  cyl(b, cx, cy, r, h, color, { z, rTop: r * 1.06, lw: LW(b, 0.85) });
  if (L && !broken && L.tier >= 2) turretDress(b, L, cx, cy, r, z, h, side);
  cyl(b, cx, cy, r * 1.12, 0.07, L ? (L.tier >= 3 ? L.metal : L.trim) : gold ? th.gold : th.stoneDark, { z: z + h - 0.09, rTop: r * 1.16, lw: LW(b, 0.7) });
  if (broken) return;
  slit(b, cx, cy, r * 1.02, z + h * 0.55, 0.26);
  spire(b, cx, cy, r * 1.3, spireH, roofColor, { z: z + h + 0.01, lw: LW(b, 0.85) });
  if (!L || L.tier < 2) return;
  spireDress(b, cx, cy, r * 1.3, z + h + 0.01, spireH, L.tier >= 4 ? 3 : 2, L.tier >= 3 ? L.metal : L.roofHi, L.tier >= 3 ? L.metal : null);
  if (L.tier >= 3) pennant(b, cx, cy, z + h + 0.01 + spireH + 0.02, 0.32, L.banner, side > 0 ? 1 : 2);
}
function pinnacle(b: BCtx, px: number, py: number, z: number, gold: boolean, L?: KeepLivery): void {
  const th = b.th;
  cyl(b, px, py, 0.1, 0.2, L ? L.stone : th.stone, { z, rTop: 0.115, lw: LW(b, 0.7) });
  spire(b, px, py, 0.15, 0.55, L ? L.roof : th.roof, { z: z + 0.2, lw: LW(b, 0.7) });
  if (gold) disc(b, px, py, z + 0.78, 0.04, L ? L.metal : th.gold, INK_G);
}

/** Kale çizicisi. Görsel evrim: seviye başına canlı renk giysisi `evolution.ts` içinde tanımlıdır (oyun verisi değişmez). */
export function drawKeep(b: BCtx): void {
  const { th, lv } = b, s = KEEP[lv - 1];
  const L = keepLivery(th, lv, b.o.style), tier = L.tier;
  const cx = b.x + 1.5, cy = b.y + 1.5, k = s.ks / 2;
  const x0 = cx - k, x1 = cx + k, y0 = cy - k, y1 = cy + k, H = s.h, zt = Z0 + H;
  const stone = L.stone, roof = L.roof, gold = tier >= 4;
  pad(b, b.x, b.y, 3, 3, { color: mix(th.stoneDark, th.dirtDark, 0.35) });
  if (tier >= 3) {
    const pulse = 0.55 + Math.sin(b.t * 2.2) * 0.2;
    ring(b, cx, cy, Z0 + 0.005, 1.4, alpha(L.gem, 0.35 * pulse + 0.2), LW(b, 0.9), null, [0.16, 0.12]);
  }
  if (tier >= 4) runeRing(b, cx, cy, Z0 + 0.007, 1.22, alpha(L.metal, 0.8), LW(b, 0.8), { dash: [0.1, 0.14], speed: -0.2 });
  // arka sur parçaları (iç yüzleri görünür)
  if (s.wall) {
    const wm = mix(stone, th.stoneDark, 0.5), wt = 0.2, wh = 0.48, e = 2.76;
    blk(b, b.x + 0.12, b.y + 0.12, wt, e, wh, wm, { z: Z0, lw: LW(b, 0.75) });
    blk(b, b.x + 0.12 + wt, b.y + 0.12, e - wt, wt, wh, wm, { z: Z0, lw: LW(b, 0.75) });
    merlons(b, b.x + 0.12, b.y + 0.12, 'y', e, Z0 + wh, wm, { size: wt, h: 0.15, skipEnds: false });
    merlons(b, b.x + 0.12 + wt, b.y + 0.12, 'x', e - wt, Z0 + wh, wm, { size: wt, h: 0.15 });
  }
  // gövde + kornişler
  // kaide gövdeden ÖNCE çizilir: üst yüzü duvarın alt yarısını düz renkle örtmesin (eski görsel hata)
  blk(b, x0 - 0.04, y0 - 0.04, k * 2 + 0.08, k * 2 + 0.08, 0.07, tier >= 4 ? mix(th.stoneDark, L.metal, 0.5) : th.stoneDark, { z: Z0, lw: LW(b, 0.7) });
  stoneBlock(b, x0, y0, k * 2, k * 2, H, stone, { z: Z0, rows: Math.round(H / 0.3) });
  const cornice = tier >= 4 ? L.metal : tier === 3 ? L.trim : lighten(stone, 0.1);
  blk(b, x0 - 0.05, y0 - 0.05, k * 2 + 0.1, k * 2 + 0.1, 0.08, cornice, { z: zt - 0.08, lw: LW(b, 0.7), top: tier >= 3 ? lighten(cornice, 0.2) : lighten(stone, 0.18) });
  const wz0 = Z0 + H * 0.5, wz1 = wz0 + 0.42 + lv * 0.02, wzm = (wz0 + wz1) / 2;
  if (tier >= 2) keepFrieze(b, L, x0, x1, y0, y1, Math.max(wz1 + 0.05, zt - 0.3), zt - 0.1);
  if (tier >= 3) windowHalos(b, L, [[cx - 0.62, y1 + 0.01, wzm], [cx + 0.62, y1 + 0.01, wzm], [x1 + 0.01, cy - 0.55, wzm], [x1 + 0.01, cy + 0.55, wzm], [x1 + 0.01, cy, Z0 + 0.575]]);

  // ön cephe (+y): kapı, pencereler, kafatası
  const gw = 0.32 + lv * 0.02, gz1 = Z0 + 0.88 + lv * 0.03;
  gate(b, 'y', y1, cx - gw, cx + gw, Z0, gz1, { glow: L.glow });
  if (tier >= 2) gateTrim(b, L, y1, cx, gw, Z0, gz1);
  if (lv >= 2) skullFace(b, 'y', y1 + 0.003, cx, gz1 + 0.2, 1);
  lancet(b, 'y', y1, cx - 0.72, cx - 0.52, wz0, wz1, L.glow);
  lancet(b, 'y', y1, cx + 0.52, cx + 0.72, wz0, wz1, L.glow);
  // sağ cephe (+x)
  lancet(b, 'x', x1, cy - 0.66, cy - 0.44, wz0, wz1, L.glow);
  lancet(b, 'x', x1, cy + 0.44, cy + 0.66, wz0, wz1, L.glow);
  lancet(b, 'x', x1, cy - 0.1, cy + 0.1, Z0 + 0.3, Z0 + 0.3 + 0.55, L.glow);
  if (tier >= 4) {
    lancetFrame(b, L.metal, 'y', y1, cx - 0.72, cx - 0.52, wz0, wz1); lancetFrame(b, L.metal, 'y', y1, cx + 0.52, cx + 0.72, wz0, wz1);
    lancetFrame(b, L.metal, 'x', x1, cy - 0.66, cy - 0.44, wz0, wz1); lancetFrame(b, L.metal, 'x', x1, cy + 0.44, cy + 0.66, wz0, wz1);
  }
  if (lv >= 3) cloth(b, 'x', x1 + 0.012, cy, zt - 0.08, 0.3, 0.72, L.banner, L.bannerTrim, 1);

  // tepe
  if (lv === 1) {
    keepHipRoof(b, L, x0, y0, k * 2, k * 2, 0.95, zt, 0.12);
    pennant(b, cx, cy, zt + 0.95, 0.55, L.banner, 1);
  } else {
    merlons(b, x0, y0, 'x', k * 2, zt, stone, { size: 0.2, h: 0.24 });
    merlons(b, x0, y0, 'y', k * 2, zt, stone, { size: 0.2, h: 0.24, skipEnds: true });
    if (s.pin) pinnacle(b, x0 + 0.1, y0 + 0.1, zt + 0.24, tier >= 3, L);
    if (lv === 2) {
      keepHipRoof(b, L, cx - 0.5, cy - 0.5, 1.0, 1.0, 0.9, zt, 0.1);
      pennant(b, cx, cy, zt + 0.9, 0.55, L.banner, 1);
    } else {
      const u = s.upper, uk = lv >= 4 ? 0.6 : 0.52;
      stoneBlock(b, cx - uk, cy - uk, uk * 2, uk * 2, u, stone, { z: zt, rows: 3 });
      blk(b, cx - uk - 0.04, cy - uk - 0.04, uk * 2 + 0.08, uk * 2 + 0.08, 0.07, tier >= 4 ? L.metal : L.trim, { z: zt + u - 0.07, lw: LW(b, 0.6) });
      lancet(b, 'y', cy + uk, cx - 0.12, cx + 0.12, zt + 0.16, zt + u - 0.12, L.glow);
      lancet(b, 'x', cx + uk, cy - 0.12, cy + 0.12, zt + 0.16, zt + u - 0.12, L.glow);
      cloth(b, 'y', cy + uk + 0.012, cx - 0.34, zt + u - 0.1, 0.2, u * 0.78, L.banner, L.bannerTrim, 3);
      cloth(b, 'x', cx + uk + 0.012, cy - 0.34, zt + u - 0.1, 0.2, u * 0.78, L.banner, L.bannerTrim, 4);
      if (tier >= 4) {
        cloth(b, 'y', cy + uk + 0.012, cx + 0.34, zt + u - 0.1, 0.2, u * 0.78, L.banner, L.bannerTrim, 5);
        cloth(b, 'x', cx + uk + 0.012, cy + 0.34, zt + u - 0.1, 0.2, u * 0.78, L.banner, L.bannerTrim, 6);
      }
      spire(b, cx, cy, uk * 1.2, s.spire, L.spire, { z: zt + u, lw: LW(b, 0.95) });
      spireDress(b, cx, cy, uk * 1.2, zt + u, s.spire, tier >= 4 ? 3 : 2, L.spireBand, null);
      if (gold) crystal(b, cx, cy, zt + u + s.spire - 0.02, 0.42, 0.12, L.gem, 0.6);
      else pennant(b, cx, cy, zt + u + s.spire, 0.6, L.banner, 2);
    }
    merlons(b, x0, y1 - 0.2, 'x', k * 2, zt, stone, { size: 0.2, h: 0.24 });
    merlons(b, x1 - 0.2, y0, 'y', k * 2, zt, stone, { size: 0.2, h: 0.24, skipEnds: true });
    if (s.pin) pinnacle(b, x1 - 0.1, y1 - 0.1, zt + 0.24, tier >= 3, L);
  }
  // yan kuleler (sol, sağ)
  if (s.turH > 0) {
    const tr = lv >= 4 ? 0.34 : 0.3, tH = H + s.turH, tSpire = 0.7 + lv * 0.12;
    turret(b, x0, y1, tr, Z0, tH, tSpire, stone, roof, gold, false, L, 1);
    turret(b, x1, y0, tr, Z0, tH, tSpire, stone, roof, gold, false, L, -1);
  }
  // ön: basamak + halı + meşale / mangal
  blk(b, cx - 0.55, y1, 1.1, 0.32, 0.05, th.stoneLight, { z: Z0, lw: LW(b, 0.6) });
  if (tier >= 2) stepCarpet(b, L, cx, y1, Z0 + 0.05, Z0, b.y + 2.97);
  if (lv >= 3) {
    brazier(b, cx - 0.82, y1 + 0.2, Z0, 1.05, 1, L.gem, lighten(L.gem, 0.5));
    brazier(b, cx + 0.82, y1 + 0.2, Z0, 1.05, 2, L.gem, lighten(L.gem, 0.5));
  } else {
    torch(b, cx - 0.72, y1 + 0.16, Z0, 0.5, 1);
    torch(b, cx + 0.72, y1 + 0.16, Z0, 0.5, 2);
  }
  if (lv >= 4) {
    const top = zt + s.upper + s.spire;
    embers(b, cx, cy, zt, 1.2, 9, b.seed % 97, L.gem, 1.6);
    bat(b, cx + Math.cos(b.t * 0.9) * 1.35, cy + Math.sin(b.t * 0.9) * 1.35, top - 0.5 + Math.sin(b.t * 1.7) * 0.15, 1, 0);
    bat(b, cx + Math.cos(b.t * 0.9 + 3.1) * 1.5, cy + Math.sin(b.t * 0.9 + 3.1) * 1.5, top - 0.9, 0.85, 2);
    if (b.dmg < 0.5) sparkles(b, cx, cy, zt + 0.2, 1.25, 7, b.seed % 89, lighten(L.metal, 0.35));
  }
}

/* ═════════════════════ BİRLİK KIŞLASI (shelter) 3×3 · 3 seviye ═════════════════════ */

const BARRACKS_H = [0.95, 1.05, 1.15], BARRACKS_HR = [0.8, 0.9, 1.0];
export const BARRACKS_HEIGHT: readonly number[] = [1.95, 2.2, 2.75];
export const barracksAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const i = Math.max(1, Math.min(3, lv)) - 1;
  return { mass: { x0: x + 0.3, y0: y + 0.25, x1: x + 2.55, y1: y + 1.6, h: BARRACKS_H[i], z: Z0 }, vent: [x + 1.5, y + 0.9, Z0 + BARRACKS_H[i] + BARRACKS_HR[i] * 0.7] };
};

function weaponRack(b: BCtx, x: number, y: number): void {
  const th = b.th, lw = LW(b, 0.6);
  cyl(b, x, y, 0.03, 0.6, th.woodDark, { z: Z0, lw }); cyl(b, x + 0.55, y, 0.03, 0.6, th.woodDark, { z: Z0, lw });
  line3(b, [x, y, Z0 + 0.5], [x + 0.55, y, Z0 + 0.5], th.wood, Math.max(1.5, LW(b) * 1.1));
  const segs: [[number, number, number], [number, number, number]][] = [], tips = [];
  for (let i = 0; i < 4; i++) { const a = x + 0.08 + i * 0.13; segs.push([[a, y + 0.03, Z0 + 0.04], [a + 0.04, y, Z0 + 0.88]]); tips.push([b.cam.project(a + 0.04 - 0.03, y, Z0 + 0.86), b.cam.project(a + 0.04 + 0.03, y, Z0 + 0.86), b.cam.project(a + 0.04, y, Z0 + 1.0)]); }
  lines3(b, segs, th.ironLight, Math.max(1.3, LW(b) * 0.7));
  polyBatch(b, tips, th.bone, INK_G, 0.45);
}
function dummy(b: BCtx, x: number, y: number): void {
  const th = b.th, lw = LW(b, 0.6);
  cyl(b, x, y, 0.05, 0.78, th.woodDark, { z: Z0, lw });
  line3(b, [x - 0.24, y, Z0 + 0.52], [x + 0.24, y, Z0 + 0.52], th.wood, Math.max(1.6, LW(b) * 1.2));
  orb(b, x, y, 0.13, 0.15, th.bone, { z: Z0 + 0.68, lw: LW(b, 0.6) });
  blk(b, x - 0.09, y - 0.05, 0.18, 0.1, 0.22, th.banner, { z: Z0 + 0.34, lw: LW(b, 0.55) });
}
function shields(b: BCtx, x: number, y: number, n: number): void {
  const th = b.th;
  line3(b, [x - 0.1, y, Z0 + 0.22], [x + n * 0.34 - 0.1, y, Z0 + 0.22], th.woodDark, Math.max(1.4, LW(b)));
  for (let i = 0; i < n; i++) {
    const a = x + 0.08 + i * 0.34;
    faceCircle(b, 'y', y, a, Z0 + 0.27, 0.15, i % 2 ? th.banner : th.stoneDark, INK_G, 0.7, 12);
    faceCircle(b, 'y', y, a, Z0 + 0.27, 0.05, th.gold, INK_G, 0.45, 8);
  }
}
/** Sivri kazık sırası (düzlemde üçgenler, tek yol). */
function stakes(b: BCtx, plane: 'x' | 'y', fixed: number, a0: number, a1: number, h: number, n: number, color: string): void {
  const polys = [], step = (a1 - a0) / Math.max(1, n - 1), c = b.cam, hw = Math.min(0.06, step * 0.35);
  for (let i = 0; i < n; i++) {
    const a = a0 + i * step, hh = h * (0.85 + ((i * 37) % 5) * 0.06);
    const P = (aa: number, z: number) => (plane === 'y' ? c.project(aa, fixed, z) : c.project(fixed, aa, z));
    polys.push([P(a - hw, Z0), P(a + hw, Z0), P(a + hw * 0.6, Z0 + hh * 0.8), P(a, Z0 + hh), P(a - hw * 0.6, Z0 + hh * 0.8)]);
  }
  polyBatch(b, polys, color, INK_G, 0.5);
}

export function drawBarracks(b: BCtx): void {
  const { th, lv, x, y } = b, i = lv - 1, H = BARRACKS_H[i], hr = BARRACKS_HR[i], zt = Z0 + H;
  const x0 = x + 0.3, x1 = x + 2.55, y0 = y + 0.25, y1 = y + 1.6 + (lv >= 2 ? 0.05 : 0);
  const wall = lv >= 3 ? mix(th.stone, th.stoneDark, 0.2) : th.stone;
  pad(b, x, y, 3, 3, { color: mix(th.stoneDark, th.dirtDark, 0.5) });
  // gövde
  stoneBlock(b, x0, y0, x1 - x0, y1 - y0, H, wall, { z: Z0, rows: 3 });
  blk(b, x0 - 0.03, y0 - 0.03, x1 - x0 + 0.06, y1 - y0 + 0.06, 0.07, th.stoneDark, { z: Z0, lw: LW(b, 0.7) });
  // ön cephe: kapı + pencereler
  const dc = x0 + 0.78;
  gate(b, 'y', y1, dc - 0.27, dc + 0.27, Z0, Z0 + 0.72, { glow: th.windowGlow });
  lancet(b, 'y', y1, x0 + 1.45, x0 + 1.65, Z0 + 0.3, Z0 + 0.74);
  lancet(b, 'y', y1, x0 + 1.9, x0 + 2.1, Z0 + 0.3, Z0 + 0.74);
  cloth(b, 'y', y1 + 0.012, x0 + 0.2, zt - 0.06, 0.2, 0.5, th.banner, th.bannerTrim, 3);
  lancet(b, 'x', x1, (y0 + y1) / 2 - 0.1, (y0 + y1) / 2 + 0.1, Z0 + 0.3, Z0 + 0.78);
  // çatı: koyu arduvaz + kızıl mahya
  gableRoof(b.ctx, b.cam, x0, y0, x1 - x0, y1 - y0, hr, mix(th.iron, th.stoneDark, 0.35), { z: zt, ridge: 'x', over: 0.14, end: th.stoneDark, ink: INK_G, lw: LW(b, 0.9) });
  const ym = (y0 + y1) / 2, ov = 0.14;
  const rs: [[number, number, number], [number, number, number]][] = [];
  for (const f of [0.33, 0.66]) rs.push([[x0 - ov, y1 + ov - (y1 + ov - ym) * f, zt + hr * f], [x1 + ov, y1 + ov - (y1 + ov - ym) * f, zt + hr * f]]);
  lines3(b, rs, alpha(INK_G, 0.4), Math.max(1, LW(b) * 0.5));
  line3(b, [x0 - ov, ym, zt + hr], [x1 + ov, ym, zt + hr], th.roof, Math.max(2.2, LW(b) * 1.7));
  if (lv >= 2) {
    blk(b, x0 + 0.55, ym - 0.35, 0.22, 0.22, 0.5, th.stoneDark, { z: zt + hr * 0.45, lw: LW(b, 0.6) });
    smoke(b, x0 + 0.66, ym - 0.24, zt + hr * 0.45 + 0.5, 4, b.seed % 53, { size: 0.9, rise: 1.0, a: 0.5 });
  }
  if (lv >= 3) {
    // gözcü kulesi (sağ-arka)
    turret(b, x1 + 0.08, y0 + 0.38, 0.3, Z0, H + 0.75, 0.8, th.stone, th.roof, false);
  }
  // avlu: eğitim malzemeleri
  weaponRack(b, x + 0.45, y + 2.3);
  dummy(b, x + 1.75, y + 2.35);
  if (lv >= 2) shields(b, x + 2.05, y + 2.78, lv >= 3 ? 3 : 2);
  if (lv >= 3) {
    stakes(b, 'y', y + 2.9, x + 1.8, x + 2.75, 0.5, 4, th.woodDark);
    stakes(b, 'x', x + 2.9, y + 1.9, y + 2.7, 0.5, 4, th.woodDark);
    warBanner(b, x + 0.3, y + 2.75, Z0, 0.75, 0.34, th.banner, th.bannerTrim, 1);
  }
  torch(b, dc - 0.55, y1 + 0.18, Z0, 0.5, 3);
  torch(b, dc + 0.55, y1 + 0.18, Z0, 0.5, 4);
}

/* ═════════════════════ SAVAŞ KAMPI (camp) 3×3 · 1 seviye ═════════════════════ */

export const CAMP_HEIGHT = 2.0;
export const campAnatomy = (x: number, y: number): Anatomy => ({ vent: [x + 1.45, y + 2.1, Z0 + 0.7] });

function tent(b: BCtx, cx: number, cy: number, r: number, h: number, hide: string, trim: string, seed: number): void {
  const th = b.th, c = b.cam;
  spire(b, cx, cy, r, h, hide, { z: Z0, lw: LW(b, 0.9) });
  const dx = c.sinYaw, dy = c.cosYaw, px = -dy, py = dx;
  const P = (f: number, sh: number) => c.project(cx + (dx + px * sh) * r * (1 - f), cy + (dy + py * sh) * r * (1 - f), Z0 + h * f);
  // pelerin şeritleri
  const ls: [[number, number, number], [number, number, number]][] = [];
  for (const a of [-0.75, -0.4, 0.4, 0.75]) ls.push([[cx, cy, Z0 + h * 0.98], [cx + (dx + px * a) * r * 0.96, cy + (dy + py * a) * r * 0.96, Z0 + 0.02]]);
  lines3(b, ls, trim, Math.max(1.3, LW(b) * 0.95));
  // kapı
  pg(b, [P(0, -0.32), P(0, 0.32), P(0.6, 0)], '#1E1118', INK_G, 0.75);
  pg(b, [P(0, -0.32), P(0.6, 0), P(0, -0.04)], mix(hide, '#000000', 0.25), INK_G, 0.5);
  glow(b, cx + dx * r * 0.7, cy + dy * r * 0.7, Z0 + 0.2, r * 0.5, th.flame, 0.22);
  // tepe: kazık + boynuzlar
  cyl(b, cx, cy, 0.025, 0.3, th.woodDark, { z: Z0 + h - 0.05, lw: LW(b, 0.5) });
  lines3(b, [[[cx, cy, Z0 + h + 0.18], [cx - 0.14, cy + 0.0, Z0 + h + 0.3]], [[cx, cy, Z0 + h + 0.18], [cx + 0.14, cy, Z0 + h + 0.3]]], th.bone, Math.max(1.6, LW(b) * 1.1));
  void seed;
}

export function drawCamp(b: BCtx): void {
  const { th, x, y } = b;
  pad(b, x, y, 3, 3, { color: mix(th.dirtDark, th.stoneDark, 0.4), h: 0.05 });
  // ateş çukuru (orta-ön)
  const fx = x + 1.55, fy = y + 2.0;
  cyl(b, fx, fy, 0.42, 0.13, th.stoneDark, { z: Z0 - 0.02, rTop: 0.4, top: '#2A1620', lw: LW(b, 0.8) });
  // arka çadırlar
  tent(b, x + 0.95, y + 0.95, 0.82, 1.45, mix(th.woodDark, th.obsidian, 0.5), mix(th.bone, th.woodDark, 0.55), 1);
  tent(b, x + 2.1, y + 1.2, 0.68, 1.15, th.banner, darken(th.banner, 0.42), 2);
  // totem direği + kafatası
  cyl(b, x + 0.35, y + 1.95, 0.05, 1.05, th.woodDark, { z: Z0, lw: LW(b, 0.6) });
  skull3(b, x + 0.35, y + 1.95, Z0 + 1.05, 1.1);
  lines3(b, [[[x + 0.35, y + 1.95, Z0 + 0.8], [x + 0.2, y + 1.95, Z0 + 0.95]], [[x + 0.35, y + 1.95, Z0 + 0.8], [x + 0.5, y + 1.95, Z0 + 0.95]]], th.bone, Math.max(1.5, LW(b)));
  weaponRack(b, x + 0.55, y + 2.45);
  // ateş
  flame(b, fx, fy, Z0 + 0.1, 2.2, 5, th.flame, th.flameCore);
  flame(b, fx - 0.14, fy + 0.05, Z0 + 0.1, 1.3, 7, th.flame, th.flameCore, false);
  embers(b, fx, fy, Z0 + 0.3, 0.3, 7, 3, th.flameCore, 1.2);
  // davul
  cyl(b, x + 2.4, y + 2.35, 0.22, 0.3, th.woodDark, { z: Z0, rTop: 0.2, top: th.bone, lw: LW(b, 0.7) });
  cyl(b, x + 2.4, y + 2.35, 0.225, 0.07, th.banner, { z: Z0 + 0.1, lw: LW(b, 0.5) });
  // sivri kazık çit
  stakes(b, 'y', y + 2.88, x + 1.05, x + 2.0, 0.5, 5, th.woodDark);
  stakes(b, 'x', x + 2.88, y + 1.95, y + 2.75, 0.5, 4, th.woodDark);
  warBanner(b, x + 2.55, y + 1.85, Z0, 0.85, 0.34, th.banner, th.bannerTrim, 2);
}

/* ═════════════════════ KARANLIK KLAN SALONU (clanhouse) 2×2 · 1 seviye ═════════════════════ */

export const CLAN_HEIGHT = 3.3;
export const clanAnatomy = (x: number, y: number): Anatomy => ({ mass: { x0: x + 0.3, y0: y + 0.3, x1: x + 1.7, y1: y + 1.7, h: 1.35, z: Z0 }, vent: [x + 1.0, y + 1.0, Z0 + 2.0] });

export function drawClanhouse(b: BCtx): void {
  const { th, x, y } = b;
  const x0 = x + 0.3, x1 = x + 1.65, y0 = y + 0.4, y1 = y + 1.75, H = 1.3, zt = Z0 + H, cx = (x0 + x1) / 2;
  pad(b, x, y, 2, 2, { color: mix(th.stoneDark, th.dirtDark, 0.35) });
  // çan kulesi (arka-sağ), gövdeden önce çizilir
  const tx = x + 1.55, ty = y + 0.5;
  stoneBlock(b, tx - 0.24, ty - 0.24, 0.48, 0.48, 2.0, th.stone, { z: Z0, rows: 6 });
  blk(b, tx - 0.28, ty - 0.28, 0.56, 0.56, 0.08, th.stoneDark, { z: Z0 + 1.9, lw: LW(b, 0.6) });
  lancet(b, 'y', ty + 0.24, tx - 0.08, tx + 0.08, Z0 + 1.35, Z0 + 1.75);
  spire(b, tx, ty, 0.42, 1.2, th.roof, { z: Z0 + 1.98, lw: LW(b, 0.85) });
  // gövde (nef)
  stoneBlock(b, x0, y0, x1 - x0, y1 - y0, H, th.stone, { z: Z0, rows: 4 });
  blk(b, x0 - 0.03, y0 - 0.03, x1 - x0 + 0.06, y1 - y0 + 0.06, 0.07, th.stoneDark, { z: Z0, lw: LW(b, 0.7) });
  // ön cephe (+y): kapı + vitray
  gate(b, 'y', y1, cx - 0.25, cx + 0.25, Z0, Z0 + 0.66, { glow: th.windowGlow });
  lancet(b, 'y', y1, cx - 0.17, cx + 0.17, Z0 + 0.8, Z0 + 1.25, th.accent);
  lancet(b, 'y', y1, x0 + 0.1, x0 + 0.26, Z0 + 0.5, Z0 + 1.0);
  lancet(b, 'y', y1, x1 - 0.26, x1 - 0.1, Z0 + 0.5, Z0 + 1.0);
  skullFace(b, 'y', y1 + 0.003, cx, Z0 + 0.8, 0.8);
  // yan cephe (+x): üç uzun pencere
  for (const a of [y0 + 0.32, (y0 + y1) / 2, y1 - 0.32]) lancet(b, 'x', x1, a - 0.09, a + 0.09, Z0 + 0.42, Z0 + 1.05);
  // payandalar
  for (const px of [x0 - 0.1, x1 - 0.06]) blk(b, px, y1 - 0.02, 0.16, 0.14, 0.9, th.stoneLight, { z: Z0, lw: LW(b, 0.6) });
  // çatı (mahya y boyunca) — ön alınlık görünür
  gableRoof(b.ctx, b.cam, x0, y0, x1 - x0, y1 - y0, 0.9, th.roofAlt, { z: zt, ridge: 'y', over: 0.12, end: mix(th.stone, th.stoneDark, 0.35), ink: INK_G, lw: LW(b, 0.9) });
  // alınlıkta gül pencere
  faceCircle(b, 'y', y1 + 0.12, cx, zt + 0.3, 0.17, th.windowGlow, INK_G, 0.7, 14);
  faceLines(b, 'y', y1 + 0.12, [[[cx - 0.17, zt + 0.3], [cx + 0.17, zt + 0.3]], [[cx, zt + 0.13], [cx, zt + 0.47]], [[cx - 0.12, zt + 0.18], [cx + 0.12, zt + 0.42]], [[cx - 0.12, zt + 0.42], [cx + 0.12, zt + 0.18]]], alpha(INK_G, 0.7), Math.max(1, LW(b) * 0.4));
  line3(b, [cx, y0 - 0.12, zt + 0.9], [cx, y1 + 0.12, zt + 0.9], th.roof, Math.max(2.2, LW(b) * 1.7));
  // ön: sancak + mangallar
  warBanner(b, x + 0.28, y + 1.85, Z0, 1.0, 0.36, th.banner, th.bannerTrim, 2);
  brazier(b, cx - 0.5, y1 + 0.2, Z0, 0.95, 1, th.accent, th.accentSoft);
  brazier(b, cx + 0.5, y1 + 0.2, Z0, 0.95, 2, th.accent, th.accentSoft);
  blk(b, cx - 0.35, y1, 0.7, 0.24, 0.05, th.stoneLight, { z: Z0, lw: LW(b, 0.55) });
}
