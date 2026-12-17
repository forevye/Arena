// Savunma silahları: Gölge Okçu Kulesi (archer) 1×1, Kor Havanı (mortar) 2×2, Rün Sunağı (shrine) 2×2 · 3 seviye.
// Gözetleme Kulesi (tower) ile aynı karanlık gotik dil: koyu taş, soluk altın şeritler, mor rün ve köz parıltısı.
import {
  type Anatomy, type BCtx, LW, alpha, band, brazier, crystal, cyl, cylWin, disc, embers, glow, lighten, merlonRing, mix, pad, pennant, runeRing, spire, torch,
} from './kit';
import { INK_G } from './theme';
import { Z0 } from './structures-core';

export const ARCHER_HEIGHT: readonly number[] = [2.0, 2.5, 3.0];
export const MORTAR_HEIGHT: readonly number[] = [1.7, 1.95, 2.2];
export const SHRINE_HEIGHT: readonly number[] = [2.0, 2.4, 2.8];

const lvl = (lv: number): number => Math.max(1, Math.min(3, Math.floor(lv) || 1));

export const archerAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const h = [1.5, 1.9, 2.3][lvl(lv) - 1];
  return { mass: { x0: x + 0.2, y0: y + 0.2, x1: x + 0.8, y1: y + 0.8, h, z: Z0 + 0.1 }, vent: [x + 0.5, y + 0.5, Z0 + 0.1 + h + 0.4], round: true };
};
export const mortarAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const h = 0.95 + lvl(lv) * 0.12;
  return { mass: { x0: x + 0.4, y0: y + 0.4, x1: x + 1.6, y1: y + 1.6, h, z: Z0 + 0.16 }, vent: [x + 1, y + 1, Z0 + 0.16 + h + 0.3], round: true };
};
export const shrineAnatomy = (x: number, y: number, lv: number): Anatomy => {
  const h = 1.1 + lvl(lv) * 0.25;
  return { mass: { x0: x + 0.7, y0: y + 0.7, x1: x + 1.3, y1: y + 1.3, h, z: Z0 + 0.12 }, vent: [x + 1, y + 1, Z0 + 0.12 + h + 0.4], round: true };
};

/* ═════════════════════ GÖLGE OKÇU KULESİ (archer) ═════════════════════ */
export function drawArcher(b: BCtx): void {
  const { th, x, y, t } = b, lv = lvl(b.lv), cx = x + 0.5, cy = y + 0.5;
  const H = [1.5, 1.9, 2.3][lv - 1], zb = Z0 + 0.1, zt = zb + H;
  const stone = lv >= 3 ? mix(th.stone, th.obsidian, 0.25) : th.stone;
  const rAt = (z: number): number => 0.3 - 0.06 * ((z - zb) / H);
  pad(b, x, y, 1, 1, { color: mix(th.stoneDark, th.dirtDark, 0.45) });
  cyl(b, cx, cy, 0.42, 0.1, th.stoneDark, { z: Z0, rTop: 0.38, lw: LW(b, 0.7) });
  cyl(b, cx, cy, 0.3, H, stone, { z: zb, rTop: 0.24, top: lighten(stone, 0.12), lw: LW(b, 0.9) });
  band(b, cx, cy, rAt(zb + H * 0.5) + 0.02, zb + H * 0.5, 0.06, lv >= 2 ? th.gold : th.stoneDark);
  // dar ok yuvaları (iki yön) + kapı
  cylWin(b, cx, cy, rAt(zb + 0.25), 0, zb, 0.16, 0.34, th.woodDark, INK_G, true);
  for (const phi of [-0.7, 0.7]) cylWin(b, cx, cy, rAt(zb + H * 0.72), phi, zb + H * 0.62, 0.06, 0.26, '#120A1A');
  // ahşap gözcü platformu + mazgal
  cyl(b, cx, cy, 0.44, 0.14, th.woodDark, { z: zt - 0.05, rTop: 0.46, top: lighten(th.woodDark, 0.1), lw: LW(b, 0.8) });
  merlonRing(b, cx, cy, 0.4, 7, zt + 0.09, 0.17, 0.14, 0.1, stone);
  if (lv === 1) pennant(b, cx, cy, zt + 0.09, 0.55, th.banner, 1);
  else if (lv === 2) { pennant(b, cx, cy, zt + 0.09, 0.7, th.banner, 2); torch(b, cx + 0.3, cy + 0.3, zt + 0.09, 0.3, 2, 0.8); }
  else {
    crystal(b, cx, cy, zt + 0.12 + Math.sin(t * 1.8) * 0.03, 0.42, 0.1, th.accent, 0.65);
    embers(b, cx, cy, zt + 0.1, 0.3, 4, b.seed % 13, th.accent, 1.2);
  }
  torch(b, cx + 0.42, cy + 0.46, Z0, 0.32, 3, 0.8);
}

/* ═════════════════════ KOR HAVANI (mortar) ═════════════════════ */
export function drawMortar(b: BCtx): void {
  const { th, x, y, t } = b, lv = lvl(b.lv), cx = x + 1, cy = y + 1;
  const H = 0.95 + lv * 0.12, zb = Z0 + 0.16, zt = zb + H;
  const barrel = mix(th.obsidian, th.stoneDark, 0.5);
  pad(b, x, y, 2, 2, { color: mix(th.stoneDark, th.dirtDark, 0.45) });
  if (lv >= 2) runeRing(b, cx, cy, Z0 + 0.006, 0.95, alpha(th.accent, 0.3 + Math.sin(t * 2) * 0.1), LW(b, 0.8), { speed: 0.15 });
  // taş kaide ve geniş, kısa namlu
  cyl(b, cx, cy, 0.82, 0.16, th.stoneDark, { z: Z0, rTop: 0.76, lw: LW(b, 0.7) });
  cyl(b, cx, cy, 0.6, H, barrel, { z: zb, rTop: 0.5, top: lighten(barrel, 0.1), lw: LW(b, 0.9) });
  for (const f of [0.3, 0.68]) band(b, cx, cy, 0.58 - f * 0.12, zb + H * f, 0.07, lv >= 2 ? th.gold : th.stoneDark);
  // ağız: dışa açılan halka ve içinden yükselen köz
  cyl(b, cx, cy, 0.66, 0.14, th.stoneDark, { z: zt - 0.06, rTop: 0.7, top: '#120A1A', lw: LW(b, 0.8) });
  glow(b, cx, cy, zt + 0.1, 0.5, th.flame, 0.5 + Math.sin(t * 3) * 0.1);
  embers(b, cx, cy, zt + 0.1, 0.35, 5, b.seed % 17, th.flame, 1.3);
  // gülle yığını
  for (const [dx, dy, z] of [[0.98, 0.5, 0.05], [1.18, 0.68, 0.05], [1.02, 0.86, 0.05], [1.08, 0.66, 0.2]] as const) disc(b, x + dx, y + dy, Z0 + z, 0.1, th.obsidian, INK_G);
  if (lv >= 3) brazier(b, cx - 0.9, cy + 0.2, Z0, 0.9, 2, th.accent, th.accentSoft);
  else torch(b, cx - 0.86, cy + 0.3, Z0, 0.4, 4, 0.85);
}

/* ═════════════════════ RÜN SUNAĞI (shrine) ═════════════════════ */
export function drawShrine(b: BCtx): void {
  const { th, x, y, t } = b, lv = lvl(b.lv), cx = x + 1, cy = y + 1;
  const H = 1.1 + lv * 0.25, zb = Z0 + 0.12;
  pad(b, x, y, 2, 2, { color: mix(th.stoneDark, th.dirtDark, 0.45) });
  cyl(b, cx, cy, 0.9, 0.12, th.stoneDark, { z: Z0, rTop: 0.86, top: lighten(th.stoneDark, 0.08), lw: LW(b, 0.7) });
  runeRing(b, cx, cy, zb + 0.004, 0.72, alpha(th.accent, 0.5 + Math.sin(t * 2) * 0.12), LW(b, 0.8), { speed: 0.25 });
  if (lv >= 2) runeRing(b, cx, cy, zb + 0.004, 0.5, alpha(th.accentSoft, 0.4), LW(b, 0.7), { speed: -0.3 });
  // yan sütunlar
  if (lv >= 2) for (const s of [-1, 1]) {
    cyl(b, cx + s * 0.66, cy - s * 0.22, 0.12, 0.55 + lv * 0.1, th.stone, { z: zb, rTop: 0.1, top: lighten(th.stone, 0.1), lw: LW(b, 0.7) });
    crystal(b, cx + s * 0.66, cy - s * 0.22, zb + 0.6 + lv * 0.1, 0.18, 0.06, th.accentSoft, 0.4);
  }
  // merkez dikilitaşı ve üstünde süzülen kristal
  spire(b, cx, cy, 0.3, H, mix(th.obsidian, th.stoneDark, 0.4), { z: zb, lw: LW(b, 0.9) });
  const hover = zb + H + 0.22 + Math.sin(t * 1.8) * 0.05;
  glow(b, cx, cy, hover, 0.5, th.accent, 0.3);
  crystal(b, cx, cy, hover, 0.36, 0.13, th.accent, 0.7);
  if (lv >= 3) embers(b, cx, cy, zb + 0.1, 0.7, 7, b.seed % 19, th.accent, 1.6);
  torch(b, cx + 0.78, cy + 0.72, Z0, 0.4, 5, 0.85);
}
