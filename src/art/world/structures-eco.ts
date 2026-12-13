// Ekonomi yapıları: Altın Madeni (goldfield), Hazine Mahzeni (storage), Rün Laboratuvarı (lab).
import { gableRoof } from '../../iso/draw';
import {
  type Anatomy, type BCtx, LW, alpha, archPts, band as bandRing, blk, brazier, clamp01, crystal, cyl, cylWin, darken, disc, embers, faceArch, faceCircle, faceLines, faceRect, facePts, flame, glow, lancet,
  lighten, line3, lines3, mix, orb, pad, pg, polyBatch, rng, runeRing, slab, smoke, spire, stoneBlock, torch, skull3,
} from './kit';
import { INK_G } from './theme';
import { Z0 } from './structures-core';

/** Dikey ışık sütunu (yukarı doğru sönen). */
function beam(b: BCtx, x: number, y: number, z0: number, z1: number, wBot: number, wTop: number, color: string, a: number): void {
  const { ctx, cam } = b, p0 = cam.project(x, y, z0), p1 = cam.project(x, y, z1), k = cam.scale;
  const gr = ctx.createLinearGradient(0, p0.y, 0, p1.y);
  gr.addColorStop(0, alpha(color, a)); gr.addColorStop(1, alpha(color, 0));
  ctx.beginPath(); ctx.moveTo(p0.x - wBot * k, p0.y); ctx.lineTo(p0.x + wBot * k, p0.y); ctx.lineTo(p1.x + wTop * k, p1.y); ctx.lineTo(p1.x - wTop * k, p1.y); ctx.closePath();
  ctx.fillStyle = gr; ctx.fill();
}
/** Yörüngede dönen parlayan küreler (tek tek disk + parıltı). Dönen ellips: yarıçap R, merkez (cx,cy,z). */
function orbiters(b: BCtx, cx: number, cy: number, z: number, R: number, n: number, color: string, core: string, speed = 1.1, phase = 0): V3s {
  const out: V3s = [];
  for (let i = 0; i < n; i++) {
    const a = b.t * speed + phase + (i / n) * Math.PI * 2, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R, pz = z + Math.sin(a * 1.7 + i) * 0.08;
    glow(b, px, py, pz, 0.28, color, 0.5);
    disc(b, px, py, pz, 0.055, core, INK_G);
    out.push([px, py, pz]);
  }
  return out;
}
type V3s = [number, number, number][];

/* ═════════════════════ ALTIN MADENİ (goldfield) 3×3 · 5 seviye ═════════════════════ */

export const MINE_HEIGHT: readonly number[] = [1.95, 3.0, 3.15, 3.35, 3.95];
export const mineAnatomy = (x: number, y: number, lv: number): Anatomy => ({
  mass: { x0: x + 0.3, y0: y + 0.25, x1: x + 2.5, y1: y + 1.5, h: 0.95, z: Z0 },
  vent: [x + 1.45, y + 0.78, Z0 + (lv >= 2 ? 2.35 : 1.75)],
});

function orePile(b: BCtx, px: number, py: number, s: number, rock: string): void {
  const th = b.th;
  orb(b, px, py, 0.2 * s, 0.17 * s, rock, { z: Z0, lw: LW(b, 0.6) });
  orb(b, px + 0.17 * s, py + 0.1 * s, 0.13 * s, 0.11 * s, mix(rock, th.stoneLight, 0.3), { z: Z0, lw: LW(b, 0.55) });
  disc(b, px - 0.05 * s, py + 0.16 * s, Z0 + 0.1 * s, 0.025 * s, th.gold, null);
  disc(b, px + 0.1 * s, py + 0.2 * s, Z0 + 0.06 * s, 0.022 * s, th.gold, null);
}

export function drawMine(b: BCtx): void {
  const { th, lv, x, y, t } = b, f = b.fill;
  const P = (pts: [number, number][]): [number, number][] => pts.map(([a, c]) => [x + a, y + c]);
  const rockA = mix(th.stoneDark, th.obsidian, 0.45), rockB = mix(th.stone, th.obsidian, 0.4), rockC = mix(th.stone, th.obsidian, 0.2);
  const gold = lv >= 4;
  pad(b, x, y, 3, 3, { color: mix(th.dirtDark, th.obsidian, 0.35) });
  // ── kayalık tepe (3 kat) + sivri kayalar
  slab(b, P([[0.25, 0.2], [2.55, 0.2], [2.62, 1.0], [2.45, 1.55], [0.35, 1.5], [0.18, 0.9]]), 0.95, rockA, { z: Z0, lw: LW(b, 0.85) });
  slab(b, P([[0.55, 0.3], [2.25, 0.3], [2.32, 0.95], [2.1, 1.35], [0.72, 1.32], [0.5, 0.85]]), 0.5, rockB, { z: Z0 + 0.95, lw: LW(b, 0.85) });
  slab(b, P([[0.95, 0.38], [1.95, 0.38], [2.0, 0.85], [1.65, 1.15], [1.05, 1.1]]), 0.42, rockC, { z: Z0 + 1.45, lw: LW(b, 0.85) });
  spire(b, x + 0.42, y + 1.3, 0.22, 0.62, rockB, { z: Z0 + 0.95, lw: LW(b, 0.7) });
  spire(b, x + 2.4, y + 1.2, 0.2, 0.5, rockB, { z: Z0 + 0.95, lw: LW(b, 0.7) });
  spire(b, x + 0.75, y + 0.6, 0.16, 0.5, rockC, { z: Z0 + 1.45, lw: LW(b, 0.65) });
  // altın damarları (ön + sağ yüz): geniş silik + ince parlak
  const veins: [[number, number], [number, number]][] = [[[0.8, 0.82], [0.95, 0.5]], [[0.95, 0.5], [1.12, 0.62]], [[1.9, 0.78], [2.05, 0.4]], [[2.05, 0.4], [2.2, 0.55]], [[0.5, 0.36], [0.62, 0.62]]];
  const vf = veins.map(([p, q]) => [[x + p[0], Z0 + p[1] * 0.95 - 0.02], [x + q[0], Z0 + q[1] * 0.95 - 0.02]] as [[number, number], [number, number]]);
  const vr: [[number, number], [number, number]][] = [[[y + 0.42, Z0 + 0.25], [y + 0.58, Z0 + 0.62]], [[y + 0.58, Z0 + 0.62], [y + 0.8, Z0 + 0.5]]];
  if (gold) {
    faceLines(b, 'y', y + 1.53, vf, alpha(th.gold, 0.35), Math.max(3, LW(b) * 2.6));
    faceLines(b, 'x', x + 2.6, vr, alpha(th.gold, 0.35), Math.max(3, LW(b) * 2.6));
  }
  faceLines(b, 'y', y + 1.53, vf, th.gold, Math.max(1.4, LW(b) * (gold ? 1.1 : 0.8)));
  faceLines(b, 'x', x + 2.6, vr, th.gold, Math.max(1.4, LW(b) * (gold ? 1.1 : 0.8)));

  // ── dikili baş çerçevesi (L2+): tepe üzerinde
  if (lv >= 2) {
    const cx = x + 1.45, cy = y + 0.75, zb = Z0 + 1.87, ap = zb + 1.15;
    const legs: [[number, number, number], [number, number, number]][] = [];
    for (const sx of [-0.34, 0.34]) for (const sy of [-0.17, 0.17]) legs.push([[cx + sx, cy + sy, zb - 0.02], [cx, cy, ap]]);
    lines3(b, legs, th.woodDark, Math.max(2.6, LW(b) * 2.0));
    lines3(b, [[[cx - 0.2, cy - 0.1, zb + 0.5], [cx + 0.2, cy - 0.1, zb + 0.5]], [[cx - 0.2, cy + 0.1, zb + 0.5], [cx + 0.2, cy + 0.1, zb + 0.5]], [[cx + 0.2, cy - 0.1, zb + 0.5], [cx + 0.2, cy + 0.1, zb + 0.5]]], th.wood, Math.max(1.8, LW(b) * 1.4));
    // çark (x düzleminde) + dönen kollar
    const wz = ap - 0.12, wr = 0.24, rot = t * (0.6 + f);
    faceCircle(b, 'x', cx + 0.01, cy, wz, wr, gold ? th.goldDark : th.wood, INK_G, 0.8, 16);
    const spokes: [[number, number], [number, number]][] = [];
    for (let i = 0; i < 4; i++) { const a = rot + (i * Math.PI) / 2; spokes.push([[cy - Math.cos(a) * wr, wz - Math.sin(a) * wr], [cy + Math.cos(a) * wr, wz + Math.sin(a) * wr]]); }
    faceLines(b, 'x', cx + 0.012, spokes, th.woodDark, Math.max(1.2, LW(b) * 0.7));
    faceCircle(b, 'x', cx + 0.014, cy, wz, 0.05, gold ? th.gold : th.ironLight, INK_G, 0.5, 8);
    // halat
    line3(b, [cx + 0.012, cy + 0.2, wz - 0.1], [cx + 0.012, cy + 0.4, zb - 0.1], th.bone, Math.max(1, LW(b) * 0.5));
    if (lv >= 3) torch(b, cx + 0.36, cy + 0.2, zb, 0.4, 5, 0.9);
  }

  // ── giriş ağzı (portal)
  const ax = x + 1.2, bx = x + 1.7, pz = Z0, ph = 0.58;
  blk(b, x + 0.9, y + 1.2, 1.1, 0.5, 0.85, mix(th.stone, th.stoneDark, 0.45), { z: Z0, lw: LW(b, 0.75) });
  const yf = y + 1.7, frame = gold ? th.gold : th.wood, frameD = gold ? th.goldDark : th.woodDark;
  if (lv >= 4) {
    facePts(b, 'y', yf, archPts(ax - 0.14, bx + 0.14, pz, pz + ph + 0.3, 4), frame, INK_G, 0.8);
    facePts(b, 'y', yf, archPts(ax, bx, pz, pz + ph + 0.1, 4), '#150B1C', INK_G, 0.75);
  } else {
    faceRect(b, 'y', yf, ax - 0.09, ax, pz, pz + ph + 0.06, frame, INK_G, 0.7);
    faceRect(b, 'y', yf, bx, bx + 0.09, pz, pz + ph + 0.06, frame, INK_G, 0.7);
    faceRect(b, 'y', yf, ax, bx, pz, pz + ph, '#150B1C', INK_G, 0.7);
    faceRect(b, 'y', yf, ax - 0.13, bx + 0.13, pz + ph, pz + ph + 0.1, frameD, INK_G, 0.7);
  }
  faceRect(b, 'y', yf + 0.002, ax + 0.05, bx - 0.05, pz, pz + 0.22, alpha(th.flame, 0.22 + Math.sin(t * 3) * 0.04), null);
  // raylar + traversler
  const rl: [[number, number, number], [number, number, number]][] = [[[x + 1.33, y + 1.72, Z0 + 0.01], [x + 1.33, y + 3.0, Z0 + 0.01]], [[x + 1.57, y + 1.72, Z0 + 0.01], [x + 1.57, y + 3.0, Z0 + 0.01]]];
  const sl: [[number, number, number], [number, number, number]][] = [];
  for (let yy = 1.82; yy < 2.95; yy += 0.2) sl.push([[x + 1.25, y + yy, Z0 + 0.008], [x + 1.65, y + yy, Z0 + 0.008]]);
  lines3(b, sl, th.woodDark, Math.max(1.6, LW(b) * 1.1));
  lines3(b, rl, th.ironLight, Math.max(1.4, LW(b) * 0.8));
  // meşaleler
  torch(b, x + 0.78, y + 1.82, Z0, 0.55, 1);
  torch(b, x + 2.0, y + 1.82, Z0, 0.55, 2);
  // maden arabası + altın
  const cx = x + 1.45, cy = y + 2.35, gl = 0.5 + f * 0.5;
  blk(b, cx - 0.21, cy - 0.25, 0.42, 0.5, 0.2, th.iron, { z: Z0 + 0.06, top: '#2A1620', lw: LW(b, 0.7) });
  disc(b, cx + 0.22, cy - 0.15, Z0 + 0.09, 0.055, th.ironLight, INK_G);
  disc(b, cx + 0.22, cy + 0.15, Z0 + 0.09, 0.055, th.ironLight, INK_G);
  orb(b, cx, cy, 0.2 + 0.09 * f, 0.1 + 0.2 * f, th.gold, { z: Z0 + 0.24, lw: LW(b, 0.6) });
  glow(b, cx, cy, Z0 + 0.42, 0.45 + gl * 0.5, th.gold, 0.12 + 0.22 * f);
  if (f > 0.35) {
    const sp = Math.max(1, Math.round(f * 3));
    for (let i = 0; i < sp; i++) if (Math.sin(t * 4.2 + i * 2.1) > 0.15) disc(b, cx - 0.12 + i * 0.12, cy - 0.05 + (i % 2) * 0.1, Z0 + 0.46 + 0.07 * f, 0.026, '#FFFFFF', null);
  }
  // sol ön: cevher yığınları, kazma ve kafatası direği
  orePile(b, x + 0.45, y + 2.45, 1.0, rockB);
  orePile(b, x + 0.78, y + 2.7, 0.75, rockC);
  cyl(b, x + 0.35, y + 2.0, 0.035, 0.85, th.woodDark, { z: Z0, lw: LW(b, 0.55) });
  skull3(b, x + 0.35, y + 2.0, Z0 + 0.85, 1.0);
  lines3(b, [[[x + 0.78, y + 2.1, Z0 + 0.02], [x + 0.9, y + 2.0, Z0 + 0.6]], [[x + 0.82, y + 2.04, Z0 + 0.55], [x + 1.02, y + 2.02, Z0 + 0.5]]], th.ironLight, Math.max(1.6, LW(b) * 1.1));

  // ── ezme/işleme barakası (L3+)
  if (lv >= 3) {
    const sx = x + 2.12, sy = y + 1.85, sw = 0.66, sd = 0.66, sh = 0.5;
    blk(b, sx, sy, sw, sd, sh, th.wood, { z: Z0, lw: LW(b, 0.75) });
    faceRect(b, 'y', sy + sd, sx + 0.1, sx + 0.3, Z0, Z0 + 0.3, '#150B1C', INK_G, 0.5);
    gableRoof(b.ctx, b.cam, sx, sy, sw, sd, 0.38, mix(th.iron, th.stoneDark, 0.3), { z: Z0 + sh, ridge: 'y', over: 0.08, end: th.woodDark, ink: INK_G, lw: LW(b, 0.8) });
    blk(b, sx + 0.08, sy + 0.1, 0.16, 0.16, 0.55, th.stoneDark, { z: Z0 + sh + 0.1, lw: LW(b, 0.55) });
    smoke(b, sx + 0.16, sy + 0.18, Z0 + sh + 0.7, 4, b.seed % 41, { size: 0.8, rise: 0.9, a: 0.5 });
    for (let i = 0; i < 3; i++) blk(b, x + 2.2 + i * 0.16, y + 2.62, 0.14, 0.09, 0.07, th.gold, { z: Z0, top: lighten(th.gold, 0.25), lw: LW(b, 0.45) });
  }
  // ── L4: mangallar; L5: ışık sütunu + yüzen sikkeler + tepe tacı
  if (lv >= 4) {
    brazier(b, x + 0.95, y + 1.95, Z0, 0.9, 3, th.flame, th.flameCore);
    embers(b, x + 1.45, y + 0.8, Z0 + 1.9, 0.5, 6, b.seed % 31, th.gold, 1.4);
  }
  if (lv >= 5) {
    const bx0 = x + 1.45, by0 = y + 0.75, top = Z0 + 3.0;
    beam(b, bx0, by0, Z0 + 1.0, top + 1.0, 0.24, 0.05, th.gold, 0.36 + Math.sin(t * 2.4) * 0.07);
    glow(b, bx0, by0, Z0 + 1.9, 1.2, th.gold, 0.25);
    const r = rng(b.seed);
    for (let i = 0; i < 5; i++) {
      const ph = (((t * 0.2 + i / 5 + r() * 0.1) % 1) + 1) % 1, a = i * 2.4 + t * 0.5;
      disc(b, bx0 + Math.cos(a) * 0.35, by0 + Math.sin(a) * 0.35, Z0 + 1.5 + ph * 1.8, 0.04, '#FFF0A6', null);
    }
  }
}

/* ═════════════════════ HAZİNE MAHZENİ (storage) 2×2 · 4 seviye ═════════════════════ */

export const VAULT_HEIGHT: readonly number[] = [1.85, 2.4, 2.95, 3.45];
export const vaultAnatomy = (x: number, y: number): Anatomy => ({ mass: { x0: x + 0.25, y0: y + 0.3, x1: x + 1.75, y1: y + 1.7, h: 0.95, z: Z0 }, vent: [x + 1, y + 1, Z0 + 1.35] });

function pylon(b: BCtx, px: number, py: number, seed: number): void {
  const th = b.th;
  blk(b, px - 0.09, py - 0.09, 0.18, 0.18, 0.18, th.stoneDark, { z: Z0, lw: LW(b, 0.6) });
  blk(b, px - 0.06, py - 0.06, 0.12, 0.12, 0.85, th.stone, { z: Z0 + 0.18, lw: LW(b, 0.6) });
  blk(b, px - 0.09, py - 0.09, 0.18, 0.18, 0.07, th.gold, { z: Z0 + 1.0, lw: LW(b, 0.55) });
  crystal(b, px, py, Z0 + 1.12 + Math.sin(b.t * 2 + seed) * 0.03, 0.26, 0.07, th.accent, 0.45);
}

export function drawVault(b: BCtx): void {
  const { th, lv, x, y, t } = b, f = b.fill;
  const x0 = x + 0.25, x1 = x + 1.75, y0 = y + 0.3, y1 = y + 1.7, H = 0.95, zt = Z0 + H, cx = (x0 + x1) / 2;
  const stone = lv >= 4 ? mix(th.stone, th.obsidian, 0.25) : th.stone;
  const gold = lv >= 2;
  pad(b, x, y, 2, 2, { color: mix(th.stoneDark, th.obsidian, 0.3) });
  if (lv >= 4) {
    const pulse = 0.55 + Math.sin(t * 2) * 0.2;
    runeRing(b, cx, (y0 + y1) / 2, Z0 + 0.006, 1.05, alpha(th.gold, 0.35 + pulse * 0.3), LW(b, 0.9), { speed: 0.12 });
  }
  // ── gövde
  stoneBlock(b, x0, y0, x1 - x0, y1 - y0, H, stone, { z: Z0, rows: 3 });
  blk(b, x0 - 0.04, y0 - 0.04, x1 - x0 + 0.08, y1 - y0 + 0.08, 0.07, th.stoneDark, { z: Z0, lw: LW(b, 0.7) });
  blk(b, x0 - 0.05, y0 - 0.05, x1 - x0 + 0.1, y1 - y0 + 0.1, 0.09, gold ? th.gold : th.ironLight, { z: zt - 0.09, top: lighten(gold ? th.gold : th.ironLight, 0.2), lw: LW(b, 0.7) });
  // yan payandalar
  blk(b, x0 - 0.06, y1 - 0.1, 0.2, 0.18, H, th.stoneLight, { z: Z0, lw: LW(b, 0.6) });
  blk(b, x1 - 0.14, y1 - 0.1, 0.2, 0.18, H, th.stoneLight, { z: Z0, lw: LW(b, 0.6) });
  // ── ön cephe: kasa kapısı
  const dz = Z0 + 0.42;
  faceArch(b, 'y', y1, cx - 0.4, cx + 0.4, Z0, Z0 + 0.88, th.stoneLight, INK_G, 0.8);
  faceArch(b, 'y', y1 + 0.003, cx - 0.33, cx + 0.33, Z0, Z0 + 0.8, '#1B1226', INK_G, 0.6);
  faceCircle(b, 'y', y1 + 0.006, cx, dz, 0.29, th.iron, INK_G, 0.85, 18);
  faceCircle(b, 'y', y1 + 0.008, cx, dz, 0.21, mix(th.iron, th.ironLight, 0.45), INK_G, 0.55, 16);
  const sp: [[number, number], [number, number]][] = [], bolts: [[number, number], [number, number]][] = [];
  const rot = Math.sin(t * 0.7) * 0.0;
  for (let i = 0; i < 3; i++) { const a = rot + (i * Math.PI) / 3 + 0.3; sp.push([[cx - Math.cos(a) * 0.21, dz - Math.sin(a) * 0.21], [cx + Math.cos(a) * 0.21, dz + Math.sin(a) * 0.21]]); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; bolts.push([[cx + Math.cos(a) * 0.25, dz + Math.sin(a) * 0.25], [cx + Math.cos(a) * 0.25 + 0.002, dz + Math.sin(a) * 0.25]]); }
  faceLines(b, 'y', y1 + 0.01, sp, th.ironLight, Math.max(1.4, LW(b) * 0.9));
  faceLines(b, 'y', y1 + 0.01, bolts, lighten(th.ironLight, 0.2), Math.max(2.4, LW(b) * 1.5));
  faceCircle(b, 'y', y1 + 0.012, cx, dz, 0.07, gold ? th.gold : th.ironLight, INK_G, 0.5, 10);
  // zincir + asma kilit
  lines3(b, [[[cx - 0.26, y1 + 0.02, dz + 0.18], [cx + 0.26, y1 + 0.02, dz - 0.18]]], th.ironLight, Math.max(1.4, LW(b) * 0.8));
  // sağ yüz: ızgaralı dar pencereler
  lancet(b, 'x', x1, y0 + 0.4, y0 + 0.58, Z0 + 0.4, Z0 + 0.8, th.gold);
  lancet(b, 'x', x1, y1 - 0.58, y1 - 0.4, Z0 + 0.4, Z0 + 0.8, th.gold);
  // ── tepe: kubbe
  const dr = 0.74, dh = lv === 1 ? 0.42 : lv === 2 ? 0.55 : 0.62;
  const domeCol = lv === 1 ? mix(th.iron, th.stoneDark, 0.3) : lv === 2 ? mix(th.gold, th.goldDark, 0.35) : th.gold;
  cyl(b, cx, (y0 + y1) / 2, dr * 1.0, 0.08, th.stoneDark, { z: zt - 0.01, rTop: dr * 0.98, top: darken(stone, 0.15), lw: LW(b, 0.65) });
  orb(b, cx, (y0 + y1) / 2, dr * 0.96, dh, domeCol, { z: zt + 0.06, lw: LW(b, 0.9) });
  const ct = zt + 0.06 + dh;
  if (lv <= 2) { spire(b, cx, (y0 + y1) / 2, 0.07, 0.34, gold ? th.gold : th.ironLight, { z: ct - 0.02, lw: LW(b, 0.6) }); disc(b, cx, (y0 + y1) / 2, ct + 0.34, 0.05, th.accent, INK_G); }
  else crystal(b, cx, (y0 + y1) / 2, ct + 0.02 + Math.sin(t * 2.2) * 0.02, lv >= 4 ? 0.5 : 0.36, lv >= 4 ? 0.13 : 0.1, lv >= 4 ? th.accent : th.gold, 0.5);
  // ── L3+: direkler
  if (lv >= 3) { pylon(b, x + 0.12, y + 1.88, 1); pylon(b, x + 1.9, y + 1.88, 2); }
  // ── hazine: sikke yığınları + sandık
  const pile = 0.5 + 0.5 * f;
  orb(b, x + 1.55, y + 1.92, 0.2 * pile + 0.06, 0.12 * pile + 0.05, th.gold, { z: Z0, lw: LW(b, 0.55) });
  orb(b, x + 1.72, y + 1.8, 0.12 * pile + 0.04, 0.09 * pile + 0.03, th.goldDark, { z: Z0, lw: LW(b, 0.5) });
  blk(b, x + 0.34, y + 1.88, 0.3, 0.2, 0.15, th.woodDark, { z: Z0, top: th.wood, lw: LW(b, 0.55) });
  blk(b, x + 0.33, y + 1.87, 0.32, 0.22, 0.04, th.gold, { z: Z0 + 0.1, lw: LW(b, 0.45) });
  if (lv >= 4) {
    glow(b, cx, (y0 + y1) / 2, Z0 + 1.3, 1.6, th.gold, 0.2 + Math.sin(t * 2) * 0.05);
    orbiters(b, cx, (y0 + y1) / 2, Z0 + 1.2, 1.0, 4, th.gold, '#FFF0A6', 0.9);
  } else if (f > 0.9) glow(b, cx, (y0 + y1) / 2, Z0 + 0.9, 1.1, th.gold, 0.14 + Math.sin(t * 3) * 0.04);
  torch(b, cx - 0.62, y1 + 0.2, Z0, 0.5, 3);
  torch(b, cx + 0.62, y1 + 0.2, Z0, 0.5, 4);
}

/* ═════════════════════ RÜN LABORATUVARI (lab) 2×2 · 3 seviye ═════════════════════ */

const LAB_H = [1.3, 1.5, 1.65], LAB_RH = [0.95, 1.1, 1.25];
export const LAB_HEIGHT: readonly number[] = [2.5, 2.95, 3.75];
export const labAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const i = Math.max(1, Math.min(3, lv)) - 1;
  return { mass: { x0: x + 0.48, y0: y + 0.35, x1: x + 1.52, y1: y + 1.37, h: LAB_H[i], z: Z0 }, vent: [x + 1.0, y + 0.86, Z0 + LAB_H[i] + LAB_RH[i] * 0.6], round: true };
};

export function drawLab(b: BCtx): void {
  const { th, lv, x, y, t } = b, f = b.fill, i = lv - 1;
  const tx = x + 1.0, ty = y + 0.86, r = 0.52, H = LAB_H[i], RH = LAB_RH[i], zt = Z0 + H;
  const wall = mix(th.stone, th.roofAlt, 0.3), band = mix(th.stoneDark, th.roofAlt, 0.3);
  pad(b, x, y, 2, 2, { color: mix(th.stoneDark, th.obsidian, 0.35) });
  // zemin rünleri
  const pulse = 0.5 + Math.sin(t * 2) * 0.25;
  runeRing(b, tx, ty + 0.1, Z0 + 0.006, 0.9, alpha(th.accent, 0.45 + pulse * 0.25), LW(b, 0.8), { speed: 0.2 });
  if (lv >= 2) runeRing(b, tx, ty + 0.1, Z0 + 0.006, 0.7, alpha(th.accentSoft, 0.4 + pulse * 0.2), LW(b, 0.6), { dash: [0.08, 0.08], speed: -0.3 });
  // ── ek bina (L2+): sol-ön
  if (lv >= 2) {
    blk(b, x + 0.1, y + 1.22, 0.6, 0.55, 0.5, wall, { z: Z0, lw: LW(b, 0.75) });
    lancet(b, 'y', y + 1.77, x + 0.28, x + 0.42, Z0 + 0.14, Z0 + 0.42, th.accent);
    gableRoof(b.ctx, b.cam, x + 0.1, y + 1.22, 0.6, 0.55, 0.32, th.roofAlt, { z: Z0 + 0.5, ridge: 'y', over: 0.07, end: band, ink: INK_G, lw: LW(b, 0.8) });
    blk(b, x + 0.5, y + 1.3, 0.12, 0.12, 0.45, th.stoneDark, { z: Z0 + 0.5, lw: LW(b, 0.5) });
    smoke(b, x + 0.56, y + 1.36, Z0 + 0.95, 3, b.seed % 29, { size: 0.7, rise: 0.8, a: 0.5, color: mix('#3A2F45', th.accent, 0.25) });
  }
  // ── kule gövdesi
  cyl(b, tx, ty, r + 0.05, 0.1, th.stoneDark, { z: Z0, lw: LW(b, 0.7) });
  cyl(b, tx, ty, r, H, wall, { z: Z0 + 0.06, rTop: r * 0.96, lw: LW(b, 0.9) });
  bandRing(b, tx, ty, r * 0.98 + 0.03, Z0 + H * 0.5, 0.07, band);
  cyl(b, tx, ty, r * 1.12, 0.1, band, { z: zt - 0.06, rTop: r * 1.1, lw: LW(b, 0.65) });
  cylWin(b, tx, ty, r, 0, Z0 + 0.06, 0.3, 0.52, '#1B1226', INK_G);
  cylWin(b, tx, ty, r, -0.62, Z0 + 0.62, 0.15, 0.3, th.windowGlow, INK_G, true);
  cylWin(b, tx, ty, r, 0.62, Z0 + 0.62, 0.15, 0.3, th.accent, INK_G, true);
  if (lv >= 2) cylWin(b, tx, ty, r * 0.97, 0, zt - 0.56, 0.17, 0.34, th.accentSoft, INK_G, true);
  // ── koni çatı
  spire(b, tx, ty, r * 1.4, RH, th.roofAlt, { z: zt, lw: LW(b, 0.95) });
  const rb: [[number, number, number], [number, number, number]][] = [];
  for (let k = 0; k < 3; k++) { const a = 0.9 + k * 0.4, rr = r * 1.4 * 0.62; rb.push([[tx + Math.cos(a) * r * 1.4, ty + Math.sin(a) * r * 1.4, zt + 0.03], [tx + Math.cos(a) * rr * 0.4, ty + Math.sin(a) * rr * 0.4, zt + RH * 0.62]]); }
  lines3(b, rb, alpha(INK_G, 0.4), Math.max(1, LW(b) * 0.5));
  const tip = zt + RH;
  disc(b, tx, ty, tip + 0.03, 0.05, th.gold, INK_G);
  // ── kazan (ön sağ)
  const kx = x + 1.52, ky = y + 1.5;
  glow(b, kx, ky, Z0 + 0.28, 0.9, th.accent, 0.18 + 0.2 * f);
  cyl(b, kx, ky, 0.2, 0.22, th.iron, { z: Z0, rTop: 0.24, top: mix(th.accent, th.accentSoft, 0.3), lw: LW(b, 0.75) });
  for (const sx of [-0.14, 0.14]) cyl(b, kx + sx, ky + 0.05, 0.025, 0.07, th.woodDark, { z: Z0, lw: LW(b, 0.4) });
  for (let k = 0; k < 3; k++) {
    const ph = (((t * 0.55 + k / 3) % 1) + 1) % 1;
    disc(b, kx - 0.08 + k * 0.08, ky + 0.02 + ((k * 7) % 3) * 0.03, Z0 + 0.23 + ph * (0.25 + f * 0.25), 0.03 * (1 - ph * 0.5), th.accentSoft, null);
  }
  // şişeler
  for (let k = 0; k < 3; k++) {
    const bx = x + 1.05 + k * 0.14, by = y + 1.78;
    cyl(b, bx, by, 0.045, 0.12, k === 1 ? th.accent : th.flowerB, { z: Z0, lw: LW(b, 0.45) });
    cyl(b, bx, by, 0.02, 0.07, th.bone, { z: Z0 + 0.12, lw: LW(b, 0.4) });
  }
  // ── L3: büyük kristal, yörünge küreleri, şimşek
  if (lv >= 3) {
    const cz = tip + 0.22 + Math.sin(t * 1.6) * 0.06;
    crystal(b, tx, ty, cz, 0.62, 0.17, th.accent, 0.6);
    const orbs = orbiters(b, tx, ty, zt + 0.35, 0.85, 3, th.accent, th.accentSoft, 1.3);
    const segs: [[number, number, number], [number, number, number]][] = [];
    const o = orbs[0];
    let px = o[0], py = o[1], pz = o[2];
    for (let k = 1; k <= 4; k++) { const q = k / 4, nx = o[0] + (tx - o[0]) * q + Math.sin(t * 21 + k * 3) * 0.05, ny = o[1] + (ty - o[1]) * q + Math.cos(t * 19 + k) * 0.05, nz = o[2] + (cz + 0.3 - o[2]) * q + Math.sin(t * 17 + k * 2) * 0.05; segs.push([[px, py, pz], [nx, ny, nz]]); px = nx; py = ny; pz = nz; }
    if (Math.sin(t * 6) > -0.3) lines3(b, segs, th.accentSoft, Math.max(1.2, LW(b) * 0.8));
    embers(b, tx, ty, tip, 0.5, 7, b.seed % 23, th.accent, 1.2);
  } else if (lv === 2) {
    orbiters(b, tx, ty, zt + 0.25, 0.8, 2, th.accent, th.accentSoft, 1.0);
  }
}
