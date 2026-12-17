// Yapı durumları: hasar katmanı (hp01), yıkık (ruined), inşaat (constructing) ve isabet (hit) efektleri.
import { groundRect } from '../../iso/draw';
import {
  type Anatomy, type BCtx, type Pt, type V3, LW, alpha, blk, clamp01, cracks, crystal, cyl, darken, disc, embers, flame, glow, lighten, line3, lines3, mix, orb, pad, polyBatch, ring, rng, runeRing,
  skull3, smoke, spire, stoneBlock, warBanner,
} from './kit';
import { INK_G } from './theme';
import { barracksAnatomy, campAnatomy, clanAnatomy, keepAnatomy, Z0 } from './structures-core';
import { labAnatomy, mineAnatomy, vaultAnatomy } from './structures-eco';
import { boardAnatomy, towerAnatomy } from './structures-def';
import { archerAnatomy, mortarAnatomy, shrineAnatomy } from './structures-arms';
import { heightOf } from './heights';

const SOOT = '#2B2234';

/** Her yapının "anatomisi": çatlak yüzeyi (gövde) + duman/ateş çıkış noktası. */
export function anatomyOf(b: BCtx): Anatomy {
  const { x, y, lv, w, d } = b;
  switch (b.kind) {
    case 'barn': return keepAnatomy(x, y, lv);
    case 'shelter': return barracksAnatomy(x, y, lv);
    case 'camp': return campAnatomy(x, y);
    case 'goldfield': return mineAnatomy(x, y, lv);
    case 'storage': return vaultAnatomy(x, y);
    case 'lab': return labAnatomy(x, y, lv);
    case 'tower': return towerAnatomy(x, y, lv);
    case 'archer': return archerAnatomy(x, y, lv);
    case 'mortar': return mortarAnatomy(x, y, lv);
    case 'shrine': return shrineAnatomy(x, y, lv);
    case 'fence': return { mass: { x0: x + 0.38, y0: y + 0.38, x1: x + 0.62, y1: y + 0.62, h: 0.9, z: 0 }, vent: [x + 0.5, y + 0.5, 1.0] };
    case 'board': return boardAnatomy(x, y, w, d);
    case 'clanhouse': return clanAnatomy(x, y);
  }
}

/* ─────────────────────────── ortak yardımcılar ─────────────────────────── */

/** Bölgeye rastgele serpilmiş küçük taş kırıkları (tek yol). */
function chips(b: BCtx, n: number, x0: number, y0: number, x1: number, y1: number, z: number, rg: () => number, color: string): void {
  const c = b.cam, polys: Pt[][] = [];
  for (let i = 0; i < n; i++) {
    const px = x0 + (x1 - x0) * rg(), py = y0 + (y1 - y0) * rg(), s = 0.035 + rg() * 0.05, a = rg() * 6.28, h = s * (0.5 + rg() * 0.6);
    const pts: Pt[] = [];
    for (let k = 0; k < 4; k++) { const aa = a + (k * Math.PI) / 2 + (rg() - 0.5) * 0.6, rr = s * (0.8 + rg() * 0.5); pts.push(c.project(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr, z + (k === 0 ? h : 0))); }
    polys.push(pts);
  }
  polyBatch(b, polys, color, INK_G, 0.45);
}

/** Silindirik gövdede çatlaklar (kameraya bakan teğet yüzey). */
function roundCracks(b: BCtx, cx: number, cy: number, r: number, z0: number, z1: number, n: number, seed: number): void {
  const c = b.cam, ang = Math.atan2(c.cosYaw, c.sinYaw), rg = rng(seed), segs: [V3, V3][] = [], rr = r + 0.008;
  for (let i = 0; i < n; i++) {
    let phi = (rg() - 0.5) * 1.4, z = z1 - (z1 - z0) * (0.03 + rg() * 0.12);
    const steps = 3 + Math.floor(rg() * 2);
    for (let k = 0; k < steps; k++) {
      const nphi = phi + (rg() - 0.5) * 0.3, nz = z - (z1 - z0) * (0.1 + rg() * 0.14);
      if (nz < z0 + 0.04) break;
      segs.push([[cx + Math.cos(ang + phi) * rr, cy + Math.sin(ang + phi) * rr, z], [cx + Math.cos(ang + nphi) * rr, cy + Math.sin(ang + nphi) * rr, nz]]);
      phi = nphi; z = nz;
    }
  }
  lines3(b, segs, alpha(INK_G, 0.85), Math.max(1.2, LW(b) * 0.9));
}

/* ─────────────────────────── hasar katmanı (hp01 < 1) ─────────────────────────── */

/** Yapı çizildikten SONRA çağrılır. dmg = 1 − hp01: çatlak → enkaz → duman → ateş/kıvılcım (kademeli). */
export function drawDamage(b: BCtx, an: Anatomy): void {
  const dm = b.dmg;
  if (dm < 0.12) return;
  const { th, seed, x, y, w, d } = b, m = an.mass, nCr = 1 + Math.floor(dm * 5);
  if (m) {
    const z0 = m.z ?? Z0, z1 = z0 + m.h;
    if (an.round) roundCracks(b, (m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2, (m.x1 - m.x0) / 2, z0, z1, nCr + 1, seed);
    else { cracks(b, 'y', m.y1 + 0.008, m.x0, m.x1, z0, z1, nCr, seed); cracks(b, 'x', m.x1 + 0.008, m.y0, m.y1, z0, z1, Math.max(1, nCr - 1), seed + 7); }
  }
  if (dm >= 0.3) {
    const rg = rng(seed ^ 0x3b), n = Math.min(9, 2 + Math.floor(dm * 9)), col = mix(th.stone, th.stoneDark, 0.5);
    chips(b, Math.ceil(n / 2), x + 0.25, y + d - 0.4, x + w, y + d + 0.05, Z0, rg, col);
    chips(b, Math.floor(n / 2), x + w - 0.4, y + 0.2, x + w + 0.05, y + d, Z0, rg, col);
  }
  const [vx, vy, vz] = an.vent;
  if (dm >= 0.45) smoke(b, vx, vy, vz, 2 + Math.floor(dm * 4), seed, { size: 0.85 + dm * 0.9, rise: 1.0 + dm * 0.8, a: 0.3 + dm * 0.4, color: SOOT });
  if (dm >= 0.7) flame(b, vx + 0.1, vy - 0.06, vz - 0.1, 0.9 + dm * 0.9, seed + 3, th.flame, th.flameCore);
  if (dm >= 0.8) embers(b, vx, vy, vz, 0.45, 6, seed + 11, th.flame, 1.6);
}

/* ─────────────────────────── yıkık (ruined) ─────────────────────────── */

interface RuinSpec {
  stubs: readonly (readonly [number, number, number, number, number])[]; // x0,y0,w,d,h (yapıya göre)
  stumps?: readonly (readonly [number, number, number, number])[];        // cx,cy,r,h
  heaps: readonly (readonly [number, number, number])[];                  // cx,cy,ölçek
  beams: number;
  vent: readonly [number, number, number];
}
const RUINS: Partial<Record<string, RuinSpec>> = {
  barn: { stubs: [[0.4, 0.35, 2.2, 0.32, 0.75], [0.4, 0.35, 0.32, 1.7, 0.55], [2.3, 0.45, 0.3, 1.5, 0.45]], stumps: [[0.62, 2.35, 0.3, 0.55], [2.4, 2.3, 0.26, 0.4]], heaps: [[1.5, 1.3, 1.0], [0.95, 1.95, 0.5], [2.0, 1.9, 0.5]], beams: 6, vent: [1.5, 1.2, 0.5] },
  shelter: { stubs: [[0.35, 0.3, 2.2, 0.28, 0.6], [0.35, 0.3, 0.28, 1.3, 0.45], [2.3, 0.3, 0.28, 1.3, 0.35]], stumps: [[2.55, 2.2, 0.24, 0.4]], heaps: [[1.5, 1.0, 0.85], [1.0, 1.7, 0.5]], beams: 8, vent: [1.4, 0.95, 0.45] },
  camp: { stubs: [], heaps: [[0.95, 1.0, 0.65], [2.15, 1.25, 0.5]], beams: 6, vent: [1.55, 2.0, 0.25] },
  goldfield: { stubs: [[0.35, 0.3, 2.2, 0.5, 0.55], [0.3, 0.3, 0.45, 1.3, 0.4]], heaps: [[1.5, 1.2, 1.1], [0.9, 1.75, 0.6], [2.05, 1.7, 0.7]], beams: 4, vent: [1.4, 1.3, 0.5] },
  storage: { stubs: [[0.3, 0.35, 1.4, 0.3, 0.55], [0.3, 0.35, 0.3, 1.2, 0.4], [1.45, 0.4, 0.28, 1.1, 0.35]], heaps: [[1.0, 1.1, 0.5], [0.6, 1.6, 0.3]], beams: 3, vent: [1.0, 1.0, 0.4] },
  lab: { stubs: [], stumps: [[1.0, 0.9, 0.5, 0.65]], heaps: [[0.55, 1.5, 0.4], [1.55, 1.45, 0.4]], beams: 4, vent: [1.0, 0.9, 0.7] },
  tower: { stubs: [], stumps: [[1.0, 1.0, 0.52, 0.8]], heaps: [[0.45, 1.5, 0.4], [1.6, 1.55, 0.4], [1.5, 0.45, 0.32]], beams: 3, vent: [1.0, 1.0, 0.85] },
  archer: { stubs: [], stumps: [[0.5, 0.5, 0.3, 0.55]], heaps: [[0.2, 0.75, 0.22], [0.8, 0.8, 0.2]], beams: 2, vent: [0.5, 0.5, 0.6] },
  mortar: { stubs: [], stumps: [[1.0, 1.0, 0.55, 0.45]], heaps: [[0.5, 1.5, 0.4], [1.55, 1.5, 0.4], [1.5, 0.5, 0.3]], beams: 3, vent: [1.0, 1.0, 0.6] },
  shrine: { stubs: [], stumps: [[1.0, 1.0, 0.3, 0.6]], heaps: [[0.55, 1.45, 0.35], [1.5, 1.45, 0.4]], beams: 2, vent: [1.0, 1.0, 0.7] },
  board: { stubs: [], heaps: [], beams: 0, vent: [1, 0.5, 0.8] },
  clanhouse: { stubs: [[0.3, 0.4, 1.4, 0.28, 0.65], [0.3, 0.4, 0.28, 1.35, 0.5], [1.42, 0.4, 0.28, 1.35, 0.4]], heaps: [[1.0, 1.0, 0.55]], beams: 5, vent: [1.0, 1.0, 0.5] },
};

function stub(b: BCtx, x0: number, y0: number, w: number, d: number, h: number, color: string, rg: () => number, z = 0.05): void {
  const base = h * 0.6;
  blk(b, x0, y0, w, d, base, color, { z, lw: LW(b, 0.75) });
  const alongX = w >= d, n = Math.max(1, Math.round((alongX ? w : d) / 1.0));
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, hh = h * (0.12 + rg() * 0.42);
    const bw = alongX ? (w / n) * (0.6 + rg() * 0.3) : w, bd = alongX ? d : (d / n) * (0.6 + rg() * 0.3);
    blk(b, alongX ? x0 + f * w - bw / 2 : x0, alongX ? y0 : y0 + f * d - bd / 2, bw, bd, hh, darken(color, 0.04 + rg() * 0.1), { z: z + base, lw: LW(b, 0.6) });
  }
}
function stump(b: BCtx, cx: number, cy: number, r: number, h: number, color: string, rg: () => number, z = 0.05): void {
  cyl(b, cx, cy, r, h * 0.7, color, { z, rTop: r * 0.96, top: lighten(color, 0.05), lw: LW(b, 0.8) });
  for (let i = 0; i < 2; i++) { const a = rg() * 6.28; blk(b, cx + Math.cos(a) * r * 0.55 - 0.08, cy + Math.sin(a) * r * 0.55 - 0.08, 0.16, 0.16, h * (0.15 + rg() * 0.25), darken(color, 0.1), { z: z + h * 0.7, lw: LW(b, 0.55) }); }
}
function heap(b: BCtx, cx: number, cy: number, s: number, color: string, rg: () => number): void {
  orb(b, cx, cy, 0.3 * s, 0.2 * s, color, { z: 0.05, lw: LW(b, 0.7) });
  orb(b, cx + 0.22 * s, cy + 0.12 * s, 0.17 * s, 0.13 * s, lighten(color, 0.1), { z: 0.05, lw: LW(b, 0.6) });
  chips(b, 3 + Math.round(s * 2), cx - 0.45 * s, cy - 0.3 * s, cx + 0.5 * s, cy + 0.5 * s, 0.05, rg, darken(color, 0.1));
}

function ruinFence(b: BCtx, rg: () => number): void {
  const { th, x, y, seed } = b, cx = x + 0.5, cy = y + 0.5, wood = mix(th.woodDark, th.obsidian, 0.3);
  stump(b, cx, cy, 0.11, 0.42, wood, rg, 0);
  lines3(b, [[[cx + 0.14, cy - 0.04, 0], [cx + 0.3, cy + 0.08, 0.24]], [[cx - 0.14, cy + 0.06, 0], [cx - 0.3, cy - 0.02, 0.2]], [[cx + 0.04, cy + 0.16, 0], [cx + 0.2, cy + 0.34, 0.1]]], wood, Math.max(2.2, LW(b) * 1.6));
  chips(b, 4, x + 0.15, y + 0.15, x + 0.85, y + 0.85, 0.01, rg, mix(th.stone, th.stoneDark, 0.5));
  smoke(b, cx, cy, 0.3, 1, seed, { size: 0.5, rise: 0.7, a: 0.4, color: SOOT });
  disc(b, cx, cy, 0.44, 0.03, th.flame, null);
}

export function drawRuin(b: BCtx): void {
  const { th, x, y, w, d, kind, seed } = b, rg = rng(seed ^ 0x51ed);
  if (kind === 'fence') { ruinFence(b, rg); return; }
  const rock = mix(th.stoneDark, th.obsidian, 0.35), rockL = mix(th.stone, th.stoneDark, 0.4), sp = RUINS[kind] ?? RUINS.barn as RuinSpec;
  pad(b, x, y, w, d, { color: mix(th.stoneDark, th.obsidian, 0.6), h: 0.05, inset: 0.05 });
  ring(b, x + w / 2, y + d / 2, 0.056, Math.min(w, d) * 0.42, null, 0, alpha('#07030C', 0.5));
  const items: { k: number; f: () => void }[] = [];
  for (const [sx, sy, sw, sd, sh] of sp.stubs) items.push({ k: sx + sw / 2 + sy + sd / 2, f: () => stub(b, x + sx, y + sy, sw, sd, sh, rockL, rg) });
  for (const [cx, cy, r, h] of sp.stumps ?? []) items.push({ k: cx + cy, f: () => stump(b, x + cx, y + cy, r, h, rockL, rg) });
  for (const [cx, cy, s] of sp.heaps) items.push({ k: cx + cy, f: () => heap(b, x + cx, y + cy, s, rock, rg) });
  items.sort((p, q) => p.k - q.k);
  for (const it of items) it.f();
  // yanmış kirişler
  const bm: [V3, V3][] = [];
  for (let i = 0; i < sp.beams; i++) {
    const px = x + 0.3 + rg() * Math.max(0.1, w - 0.6), py = y + 0.3 + rg() * Math.max(0.1, d - 0.6), a = rg() * 6.28, L = 0.35 + rg() * 0.45, lift = 0.15 + rg() * 0.45;
    bm.push([[px, py, 0.05], [px + Math.cos(a) * L, py + Math.sin(a) * L, 0.05 + lift]]);
  }
  if (bm.length) lines3(b, bm, mix(th.woodDark, '#000000', 0.45), Math.max(2.4, LW(b) * 2));
  // yapıya özgü kalıntılar
  let smokeCol = SOOT;
  switch (kind) {
    case 'barn':
      warBanner(b, x + 0.42, y + 2.55, 0.05, 0.75, 0.3, darken(th.banner, 0.3), th.goldDark, 3);
      skull3(b, x + 2.45, y + 2.6, 0.05, 1);
      ring(b, x + 1.9, y + 2.15, 0.06, 0.13, th.gold, LW(b, 1.2));
      break;
    case 'shelter':
      disc(b, x + 0.7, y + 2.1, 0.06, 0.12, th.banner, INK_G); disc(b, x + 1.15, y + 2.35, 0.06, 0.11, mix(th.iron, th.ironLight, 0.3), INK_G);
      lines3(b, [[[x + 1.7, y + 2.05, 0.06], [x + 2.35, y + 2.45, 0.1]], [[x + 1.9, y + 1.9, 0.06], [x + 2.5, y + 2.1, 0.09]]], th.wood, Math.max(1.6, LW(b) * 1.2));
      break;
    case 'camp':
      spire(b, x + 0.95, y + 0.95, 0.75, 0.3, mix(th.woodDark, th.obsidian, 0.6), { z: 0.05, lw: LW(b, 0.8) });
      spire(b, x + 2.15, y + 1.25, 0.6, 0.25, mix(th.banner, th.obsidian, 0.65), { z: 0.05, lw: LW(b, 0.8) });
      ring(b, x + 1.55, y + 2.1, 0.06, 0.3, th.stoneDark, LW(b, 2.0));
      cyl(b, x + 2.45, y + 2.3, 0.16, 0.11, th.woodDark, { z: 0.05, lw: LW(b, 0.6) });
      skull3(b, x + 0.6, y + 2.3, 0.05, 1);
      break;
    case 'goldfield':
      lines3(b, [[[x + 1.2, y + 1.0, 0.05], [x + 1.9, y + 1.5, 0.55]], [[x + 1.1, y + 1.1, 0.05], [x + 1.6, y + 1.95, 0.42]]], th.wood, Math.max(2.4, LW(b) * 1.8));
      blk(b, x + 2.0, y + 2.1, 0.42, 0.3, 0.16, th.iron, { z: 0.05, lw: LW(b, 0.6) });
      for (let i = 0; i < 4; i++) disc(b, x + 0.9 + rg() * 1.4, y + 1.7 + rg() * 0.8, 0.08, 0.03, th.gold, null);
      smokeCol = mix(SOOT, th.dirtDark, 0.4);
      break;
    case 'storage':
      orb(b, x + 1.0, y + 1.0, 0.45, 0.22, th.goldDark, { z: 0.05, lw: LW(b, 0.7) });
      for (let i = 0; i < 6; i++) disc(b, x + 0.4 + rg() * 1.3, y + 1.2 + rg() * 0.7, 0.07, 0.04, th.gold, INK_G);
      break;
    case 'lab':
      crystal(b, x + 0.55, y + 1.5, 0.05, 0.3, 0.07, th.accent, 0.6); crystal(b, x + 1.5, y + 1.4, 0.05, 0.26, 0.06, th.accentSoft, 0.55); crystal(b, x + 1.1, y + 1.75, 0.05, 0.2, 0.05, th.accent, 0.5);
      ring(b, x + 1.5, y + 1.55, 0.058, 0.3, null, 0, alpha(th.accent, 0.35));
      smokeCol = mix(SOOT, th.accent, 0.3);
      break;
    case 'tower':
      for (const [mx, my] of [[0.4, 1.55], [1.55, 1.6], [1.6, 0.4]]) blk(b, x + mx, y + my, 0.2, 0.14, 0.14, rockL, { z: 0.05, lw: LW(b, 0.55) });
      break;
    case 'board': {
      const cx = x + w / 2, cy = y + d / 2;
      blk(b, cx - 0.4, cy - 0.4, 0.8, 0.8, 0.08, th.stoneDark, { z: 0.05, lw: LW(b, 0.7) });
      blk(b, cx - 0.3, cy - 0.3, 0.6, 0.6, 0.08, mix(th.stone, th.stoneDark, 0.4), { z: 0.13, lw: LW(b, 0.7) });
      stub(b, cx - 0.22, cy - 0.22, 0.44, 0.44, 0.7, mix(th.obsidian, th.stoneDark, 0.45), rg, 0.21);
      lines3(b, [[[cx + 0.3, cy + 0.35, 0.07], [cx + 0.85, cy + 0.55, 0.07]]], mix(th.obsidian, th.stoneDark, 0.45), Math.max(5, LW(b) * 4));
      disc(b, cx + 0.88, cy + 0.56, 0.08, 0.06, th.gold, INK_G);
      const pulse = 0.4 + Math.sin(b.t * 3) * 0.25;
      lines3(b, [[[cx + 0.0, cy + 0.23, 0.45], [cx + 0.07, cy + 0.23, 0.5]], [[cx + 0.07, cy + 0.23, 0.5], [cx + 0.02, cy + 0.23, 0.56]]], alpha(th.accentSoft, pulse), Math.max(1.4, LW(b)));
      smokeCol = mix(SOOT, th.accent, 0.2);
      break;
    }
    case 'clanhouse':
      orb(b, x + 1.0, y + 1.65, 0.17, 0.2, th.goldDark, { z: 0.05, lw: LW(b, 0.6) });
      crystal(b, x + 0.65, y + 1.4, 0.05, 0.22, 0.05, th.accent, 0.5); crystal(b, x + 1.4, y + 1.5, 0.05, 0.18, 0.05, th.accentSoft, 0.45);
      break;
  }
  // duman + kor
  const vx = x + sp.vent[0] * (kind === 'board' ? w / 2 : 1), vy = y + sp.vent[1] * (kind === 'board' ? d : 1), vz = sp.vent[2];
  smoke(b, vx, vy, vz, 3, seed, { size: 1.0, rise: 1.3, a: 0.5, color: smokeCol });
  flame(b, vx, vy, 0.12, 0.85, seed + 5, th.flame, th.flameCore);
  embers(b, vx, vy, vz, 0.6, 6, seed + 9, th.flame, 1.5);
}

/* ─────────────────────────── inşaat (constructing) ─────────────────────────── */

function scaffoldBack(b: BCtx, H: number): void {
  const { th, x, y, w, d } = b, z0 = 0.05, e = 0.2, rails: [V3, V3][] = [];
  cyl(b, x + e, y + e, 0.045, H, th.woodDark, { z: z0, lw: LW(b, 0.6) });
  for (const f of [0.42, 0.82]) rails.push([[x + e, y + e, z0 + H * f], [x + w - e, y + e, z0 + H * f]], [[x + e, y + e, z0 + H * f], [x + e, y + d - e, z0 + H * f]]);
  lines3(b, rails, th.wood, Math.max(2.2, LW(b) * 1.6));
}
function scaffoldFront(b: BCtx, H: number): void {
  const { th, x, y, w, d } = b, z0 = 0.05, e = 0.2, rails: [V3, V3][] = [], braces: [V3, V3][] = [];
  for (const [px, py] of [[x + w - e, y + e], [x + e, y + d - e], [x + w - e, y + d - e]]) cyl(b, px, py, 0.045, H, th.woodDark, { z: z0, lw: LW(b, 0.6) });
  for (const f of [0.42, 0.82]) rails.push([[x + e, y + d - e, z0 + H * f], [x + w - e, y + d - e, z0 + H * f]], [[x + w - e, y + e, z0 + H * f], [x + w - e, y + d - e, z0 + H * f]]);
  braces.push([[x + e, y + d - e, z0], [x + w - e, y + d - e, z0 + H * 0.82]], [[x + w - e, y + e, z0], [x + w - e, y + d - e, z0 + H * 0.82]]);
  lines3(b, rails, th.wood, Math.max(2.2, LW(b) * 1.6));
  lines3(b, braces, mix(th.woodDark, th.wood, 0.5), Math.max(1.4, LW(b) * 0.9));
}

/** Temel + yükselen taş kütle + iskele + çekiç. progress 0..1. */
export function drawConstruction(b: BCtx, progress: number): void {
  const { th, x, y, w, d, t, seed } = b, p = clamp01(progress), cx = x + w / 2, cy = y + d / 2;
  pad(b, x, y, w, d, { color: mix(th.dirtDark, th.stoneDark, 0.5), h: 0.05, inset: 0.04 });
  if (w * d <= 1.01) {
    const mh = 0.08 + p * 0.45;
    blk(b, cx - 0.17, cy - 0.17, 0.34, 0.34, mh, mix(th.stone, th.stoneDark, 0.3), { z: 0.05, lw: LW(b, 0.7) });
    cyl(b, x + 0.18, y + 0.18, 0.03, 0.8, th.woodDark, { z: 0.05, lw: LW(b, 0.5) });
    cyl(b, x + 0.82, y + 0.82, 0.03, 0.8, th.woodDark, { z: 0.05, lw: LW(b, 0.5) });
    lines3(b, [[[x + 0.18, y + 0.18, 0.6], [x + 0.82, y + 0.82, 0.6]]], th.wood, Math.max(2, LW(b) * 1.4));
    const sw = Math.sin(t * 7) * 0.5, hz = 0.05 + mh + 0.28;
    line3(b, [cx + 0.1, cy + 0.1, hz], [cx + 0.1 + Math.cos(sw + 0.8) * 0.2, cy + 0.1, hz + Math.sin(sw + 0.8) * 0.2], th.woodDark, Math.max(2, LW(b) * 1.4));
    return;
  }
  runeRing(b, cx, cy, 0.056, Math.min(w, d) * 0.46, alpha(th.accent, 0.4 + 0.3 * p), LW(b, 0.7), { speed: 0.35 });
  const H = Math.min(2.2, 0.7 + (w + d) * 0.28), mh = 0.1 + p * H * 0.75;
  scaffoldBack(b, H);
  stoneBlock(b, x + 0.35, y + 0.35, w - 0.7, d - 0.7, mh, mix(th.stone, th.stoneDark, 0.25), { z: 0.05, rows: Math.max(2, Math.round(mh / 0.3)) });
  glow(b, cx, cy, 0.05 + mh, 0.45 * Math.min(w, d), th.accent, 0.12 + 0.2 * p);
  scaffoldFront(b, H);
  // büyülü ustalar: yüzen taş bloklar + kıvılcım
  for (let i = 0; i < 2; i++) {
    const a = t * 0.8 + i * Math.PI, bx = cx + Math.cos(a) * 0.55, by = cy + Math.sin(a) * 0.55, bz = 0.05 + mh + 0.3 + Math.sin(t * 2 + i * 2) * 0.08;
    blk(b, bx - 0.07, by - 0.07, 0.14, 0.14, 0.12, th.stoneLight, { z: bz, lw: LW(b, 0.5) });
  }
  embers(b, cx, cy, 0.05 + mh, 0.4, 5, seed, th.accent, 0.8);
  smoke(b, x + w - 0.3, y + d - 0.3, 0.2, 2, seed + 4, { size: 0.5, rise: 0.5, a: 0.28, color: '#7A6E86' });
  const sw = Math.sin(t * 7) * 0.5, hx = cx + 0.25, hy = cy + 0.25, hz = 0.05 + mh + 0.45;
  const tx = hx + Math.cos(sw + 0.8) * 0.3, tz = hz + Math.sin(sw + 0.8) * 0.3;
  line3(b, [hx, hy, hz], [tx, hy, tz], th.woodDark, Math.max(2.2, LW(b) * 1.6));
  disc(b, tx, hy, tz, 0.06, th.ironLight, INK_G);
}

/* ─────────────────────────── isabet (hit) ─────────────────────────── */

/** Yapıdan ÖNCE: zemin beyaz parlaması. */
export function hitUnder(b: BCtx, h: number): void {
  groundRect(b.ctx, b.cam, b.x - 0.08, b.y - 0.08, b.w + 0.16, b.d + 0.16, alpha('#FFFFFF', clamp01(h) * 0.32));
}
/** Yapıdan SONRA: parıltı + yıldız kıvılcımları. */
export function hitOver(b: BCtx, h: number): void {
  const hh = clamp01(h), H = heightOf(b.kind, b.lv), cx = b.x + b.w / 2, cy = b.y + b.d / 2, big = Math.max(b.w, b.d);
  glow(b, cx, cy, H * 0.45, big * 0.85, '#FFFFFF', 0.5 * hh);
  const { ctx, cam } = b, p = cam.project(cx, cy, H * 0.5), k = cam.scale;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.35, r1 = (0.22 + 0.2 * (1 - hh)) * k * big * 0.6, r2 = r1 + (0.3 + 0.3 * hh) * k;
    ctx.moveTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1 * 0.8); ctx.lineTo(p.x + Math.cos(a) * r2, p.y + Math.sin(a) * r2 * 0.8);
  }
  ctx.strokeStyle = alpha('#FFF1C4', 0.85 * hh); ctx.lineWidth = Math.max(2, LW(b, 1.6)); ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
}
