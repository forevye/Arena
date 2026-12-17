// LANETLİ KALE (barn) GÖRSEL EVRİMİ — seviye atladıkça canlanan "giysi" (livery) sistemi.
// YALNIZCA görsel tanımlar içerir: denge, ekonomi, can, maliyet veya kayıt verisi YOKTUR. Oyun seviyesi
// (`BuildingDrawOpts.level`) tek seviye kaynağı olarak kalır; burada yalnız 1..4 aralığına sıkıştırılır.
// Tema paletleri (`GOTHIC`) DEĞİŞTİRİLMEZ: canlı renkler tema kimliğine göre burada türetilir ve yalnız kale çiziminde kullanılır.
import type { WorldStyle } from '../../../shared/contract/v3';
import type { ThemeId } from '../../../shared/types';
import { hipRoof } from '../../iso/draw';
import {
  type BCtx, type Pt, type V3, LW, alpha, archPts, band, cylCloth, darken, disc, faceLines, facePts, faceShade, glow, lighten, line3, mix, pg, polyBatch, rng,
} from './kit';
import { INK_G, type GothicTheme } from './theme';

/** Kalenin görsel kademesi = kale seviyesi (1..4). */
export type KeepTier = 1 | 2 | 3 | 4;
/** Seviyeyi tam sayıya yuvarlar ve 1..4 aralığına sıkıştırır; NaN/Infinity/0 çizim koduna sızmaz. */
export const keepTier = (lv: number): KeepTier => Math.max(1, Math.min(4, Math.floor(lv) || 1)) as KeepTier;

/** Seviye başına yeni açılan görsel parçalar (arayüzdeki "yeni açılanlar" listesi ve testler için tek kaynak). */
export const KEEP_EVOLUTION: readonly { tier: KeepTier; name: string; unlocks: readonly string[] }[] = [
  { tier: 1, name: 'Hisar', unlocks: ['Kızıl çatı', 'Tek sancak', 'Taş basamak'] },
  { tier: 2, name: 'Güçlendirilmiş Hisar', unlocks: ['Boyalı friz kuşağı', 'Çatı karo şeritleri', 'Kule sancakları', 'Boyalı kule kuşakları', 'Kapı söveleri', 'Basamak halısı'] },
  { tier: 3, name: 'Asil Şato', unlocks: ['Yaldızlı saçaklar', 'Zıt renkli merkez kule', 'Pencere ışımaları', 'Kule flamaları', 'Merkez kule sancakları', 'Altın kapı sövesi'] },
  { tier: 4, name: 'Kraliyet Şatosu', unlocks: ['Cilalı kraliyet taşı', 'Altın kornişler', 'Çift sıra sancak', 'Mücevher kristal', 'Altın mühür halkası', 'Işıltılar'] },
];

/* ───────────── Canlı renk takımları (tema kimliğine göre, seviye 4 = tam canlılık) ───────────── */

interface Colorway { roof: string; roofHi: string; roofLo: string; spire: string; spireBand: string; banner: string; trim: string; gem: string; stoneTint: string }
const WAYS: Record<ThemeId, Colorway> = {
  // Sisli Vadi: kırmızı çatı + kraliyet mavisi kule, mor sihir
  meadow: { roof: '#E0253F', roofHi: '#FF6F83', roofLo: '#9A1230', spire: '#2F86F2', spireBand: '#FFC83D', banner: '#E8345A', trim: '#FFC83D', gem: '#B88CFF', stoneTint: '#C9B8E8' },
  // Kül Düzlükleri: kor turuncusu çatı + gök turkuazı kule
  wheat: { roof: '#F2601E', roofHi: '#FFA060', roofLo: '#A5300C', spire: '#1FA9B8', spireBand: '#FFD23F', banner: '#F2601E', trim: '#FFD23F', gem: '#FFB347', stoneTint: '#E8CDB0' },
  // Lanetli Orman: zümrüt çatı + mor kule, zehirli yeşil ışık
  forest: { roof: '#12B07A', roofHi: '#5CF2B4', roofLo: '#0A6B4C', spire: '#9A5CF2', spireBand: '#FFD64A', banner: '#9A5CF2', trim: '#FFD64A', gem: '#6AF0A8', stoneTint: '#BFE3C8' },
  // Buzul Mezarlığı: kobalt mavisi çatı + buz turkuazı kule, gümüş-beyaz şerit
  snow: { roof: '#2F7DF0', roofHi: '#86BEFF', roofLo: '#1A4DB4', spire: '#7AE4FF', spireBand: '#FFFFFF', banner: '#3F6FE8', trim: '#F4F9FF', gem: '#7AE4FF', stoneTint: '#DCE8FA' },
  // Kızıl Taht: kan kırmızısı çatı + yaldızlı kule
  kingdom: { roof: '#E01E3E', roofHi: '#FF6B84', roofLo: '#8E0C28', spire: '#FFC93C', spireBand: '#C41F42', banner: '#D0203F', trim: '#FFC93C', gem: '#FF5A6E', stoneTint: '#EAD0D8' },
};
/** Seviye başına canlılık (0 = temanın mevcut sönük rengi, 1 = tam canlı renk) ve taşın yıkanma/cilalanma oranı. */
const VIVID = [0.4, 0.68, 0.9, 1] as const;
const STONE_WASH = [0, 0.25, 0.5, 0.8] as const;

export interface KeepLivery {
  tier: KeepTier;
  roof: string; roofHi: string; roofLo: string;
  /** Merkez kule çatısı (ikinci renk) ve üzerindeki kuşakların rengi */
  spire: string; spireBand: string;
  banner: string; bannerTrim: string;
  /** Boyalı kuşak/söve rengi */
  trim: string;
  /** Altın (seviye ≥ 3) ya da yumuşak tema metali */
  metal: string;
  /** Pencere ışığı */
  glow: string;
  /** Mücevher/kristal rengi */
  gem: string;
  /** Gövde taşı (seviye arttıkça yıkanmış → cilalı) */
  stone: string;
}

/** Kale için seviye + tema + dünya stiline göre canlı renk giysisi. Saf fonksiyon: aynı girdi aynı sonuç. */
export function keepLivery(th: GothicTheme, lv: number, style?: WorldStyle): KeepLivery {
  const tier = keepTier(lv), i = tier - 1, v = VIVID[i];
  const w = WAYS[th.id] ?? WAYS.meadow, c = (h: string): string => (style === 'living' ? lighten(h, 0.08) : h);
  // Aynı tonun sönük hâlinden canlı hâline geçiş: tonlar arası karışım çamurlaşmasın, seviye arttıkça yalnız doygunluk artsın.
  const base = style === 'living' ? mix(w.roof, '#FFFFFF', 0.3) : mix(w.roof, '#3B2A33', 0.45);
  const roof = mix(base, c(w.roof), v), rich = mix(th.gold, '#FFD54A', 0.5);
  return {
    tier,
    roof,
    roofHi: mix(lighten(roof, 0.24), c(w.roofHi), v * 0.6),
    roofLo: mix(darken(roof, 0.25), c(w.roofLo), v * 0.8),
    spire: mix(th.roofAlt, c(w.spire), v),
    spireBand: c(w.spireBand),
    banner: mix(th.banner, c(w.banner), v),
    bannerTrim: tier >= 3 ? rich : th.bannerTrim,
    trim: mix(th.bannerTrim, c(w.trim), 0.5 + v * 0.5),
    metal: tier >= 3 ? rich : mix(th.ironLight, th.gold, 0.35),
    glow: lighten(th.windowGlow, i * 0.04),
    gem: c(w.gem),
    stone: mix(th.stone, mix(th.stoneLight, w.stoneTint, 0.35), STONE_WASH[i]),
  };
}

/* ───────────── Çizim yardımcıları (hepsi kale çizicisinin içinden, doğru boyama sırasında çağrılır) ───────────── */

const P = (b: BCtx, plane: 'x' | 'y', fixed: number, a: number, z: number): Pt => (plane === 'y' ? b.cam.project(a, fixed, z) : b.cam.project(fixed, a, z));

/** Dörtgen kalçalı çatı: `hipRoof` ile birebir aynı geometri + karo şeritleri, saçak şeridi ve kalçalık parıltısı. */
export function keepHipRoof(b: BCtx, L: KeepLivery, x: number, y: number, w: number, d: number, hr: number, z: number, over: number): void {
  hipRoof(b.ctx, b.cam, x, y, w, d, hr, L.roof, { z, over, ink: INK_G, lw: LW(b, 0.9) });
  if (L.tier < 2) return;
  const x0 = x - over, x1 = x + w + over, y0 = y - over, y1 = y + d + over;
  const W = x1 - x0, D = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const [ax, ay, bx, by] = W >= D ? [x0 + D / 2, cy, x1 - D / 2, cy] : [cx, y0 + W / 2, cx, y1 - W / 2];
  const top = z + hr, run = Math.min(W, D) / 2, nl = Math.hypot(hr, run) || 1;
  const nF: V3 = [0, hr / nl, run / nl], nR: V3 = [hr / nl, 0, run / nl];
  const c = b.cam;
  const at = (p: V3, q: V3, u: number): Pt => c.project(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u);
  const F0: V3 = [x0, y1, z], F1: V3 = [x1, y1, z], Fa: V3 = [ax, ay, top], Fb: V3 = [bx, by, top], R0: V3 = [x1, y0, z];
  const strip = (u0: number, u1: number, col: string): void => {
    pg(b, [at(F0, Fa, u0), at(F1, Fb, u0), at(F1, Fb, u1), at(F0, Fa, u1)], faceShade(col, nF), null);
    pg(b, [at(R0, Fb, u0), at(F1, Fb, u0), at(F1, Fb, u1), at(R0, Fb, u1)], faceShade(col, nR), null);
  };
  const rows = L.tier === 2 ? 4 : 6, u0 = 0.1, span = 0.84;
  strip(0, u0, L.tier >= 3 ? L.metal : L.roofLo);
  for (let i = 1; i < rows; i += 2) strip(u0 + (span * i) / rows, u0 + (span * (i + 1)) / rows, L.roofHi);
  const { ctx } = b;
  ctx.beginPath();
  for (let i = 0; i <= rows; i++) {
    const u = u0 + (span * i) / rows;
    const f0 = at(F0, Fa, u), f1 = at(F1, Fb, u), r0 = at(R0, Fb, u);
    ctx.moveTo(f0.x, f0.y); ctx.lineTo(f1.x, f1.y); ctx.moveTo(r0.x, r0.y); ctx.lineTo(f1.x, f1.y);
  }
  ctx.strokeStyle = alpha(INK_G, 0.3); ctx.lineWidth = Math.max(1, LW(b, 0.45)); ctx.lineJoin = 'round'; ctx.stroke();
  line3(b, F1, Fb, lighten(L.roofHi, 0.3), Math.max(1.2, LW(b, 0.8)));
}

/** Koni çatıda renkli kuşaklar + uçta altın top. `bands` adet, taban yarıçapı r, yükseklik h. */
export function spireDress(b: BCtx, cx: number, cy: number, r: number, z: number, h: number, bands: number, color: string, tip: string | null): void {
  for (let i = 0; i < bands; i++) {
    const f0 = 0.14 + (0.6 * i) / Math.max(1, bands), f1 = f0 + 0.06;
    band(b, cx, cy, r * (1 - f0), z + f0 * h, (f1 - f0) * h, color, r * (1 - f1));
  }
  if (tip) disc(b, cx, cy, z + h + 0.03, 0.048, tip, INK_G);
}

/** Boyalı kuşak (friz): ön (+y) ve sağ (+x) cephede, ana renk + elmas dizisi. */
export function keepFrieze(b: BCtx, L: KeepLivery, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
  const faces: { plane: 'x' | 'y'; fixed: number; a0: number; a1: number; n: V3 }[] = [
    { plane: 'y', fixed: y1 + 0.004, a0: x0, a1: x1, n: [0, 1, 0] },
    { plane: 'x', fixed: x1 + 0.004, a0: y0, a1: y1, n: [1, 0, 0] },
  ];
  for (const f of faces) {
    facePts(b, f.plane, f.fixed, [[f.a0, z0], [f.a1, z0], [f.a1, z1], [f.a0, z1]], faceShade(L.banner, f.n), null);
    const len = f.a1 - f.a0, n = Math.max(3, Math.floor(len / 0.3)), step = len / n, zc = (z0 + z1) / 2, hh = (z1 - z0) * 0.34, hw = Math.min(step * 0.3, 0.085);
    const polys: Pt[][] = [];
    for (let i = 0; i < n; i++) { const a = f.a0 + step * (i + 0.5); polys.push([P(b, f.plane, f.fixed, a - hw, zc), P(b, f.plane, f.fixed, a, zc + hh), P(b, f.plane, f.fixed, a + hw, zc), P(b, f.plane, f.fixed, a, zc - hh)]); }
    polyBatch(b, polys, faceShade(L.tier >= 3 ? L.metal : L.trim, f.n), null);
    faceLines(b, f.plane, f.fixed, [[[f.a0, z0], [f.a1, z0]], [[f.a0, z1], [f.a1, z1]]], alpha(INK_G, 0.6), Math.max(1, LW(b, 0.5)));
    if (L.tier >= 3) faceLines(b, f.plane, f.fixed, [[[f.a0, z1 - 0.014], [f.a1, z1 - 0.014]]], alpha(L.metal, 0.95), Math.max(1, LW(b, 0.4)));
  }
}

/** Kule gövdesi süsü: boyalı kuşak, dış yüze asılı sancak ve (seviye ≥ 3) altın kuşak. `side`: +1 sol kule, -1 sağ kule. */
export function turretDress(b: BCtx, L: KeepLivery, cx: number, cy: number, r: number, z: number, h: number, side: 1 | -1): void {
  band(b, cx, cy, r * 1.05, z + h - 0.34, 0.13, L.banner, r * 1.055);
  if (L.tier >= 3) band(b, cx, cy, r * 1.055, z + h - 0.205, 0.035, L.metal, r * 1.057);
  cylCloth(b, cx, cy, r, side * 0.62, z + h - 0.42, L.tier >= 4 ? 0.24 : 0.2, L.tier >= 4 ? 0.7 : 0.6, L.banner, L.bannerTrim, side > 0 ? 1 : 2);
}

/** Kapı sövesi: sivri kemer çevresinde boyalı (seviye ≥ 3: altın) ince çerçeve. */
export function gateTrim(b: BCtx, L: KeepLivery, y1: number, cx: number, gw: number, z0: number, z1: number): void {
  facePts(b, 'y', y1 + 0.006, archPts(cx - gw - 0.1, cx + gw + 0.1, z0, z1 + 0.18, 3), null, L.tier >= 3 ? L.metal : L.trim, 1.15);
}

/** Sivri kemerli pencereye ince çerçeve (seviye 4: altın). Pencerenin ÜSTÜNE, aynı düzlemde çizilir. */
export function lancetFrame(b: BCtx, color: string, plane: 'x' | 'y', fixed: number, a0: number, a1: number, z0: number, z1: number): void {
  facePts(b, plane, fixed + 0.004, archPts(a0 - 0.028, a1 + 0.028, z0 - 0.02, z1 + 0.03, 3), null, color, 0.8);
}

/** Pencerelerin duvara vuran yumuşak ışıması (pencerelerin ARKASINA, duvar çizildikten sonra çağrılır). */
export function windowHalos(b: BCtx, L: KeepLivery, spots: readonly V3[]): void {
  const a = L.tier >= 4 ? 0.3 : 0.2;
  for (const [x, y, z] of spots) glow(b, x, y, z, 0.36, L.glow, a);
}

/** Basamak üstüne serilen halı (basamak üstü + yan yüz + sahanlık). */
export function stepCarpet(b: BCtx, L: KeepLivery, cx: number, y1: number, zStep: number, zPad: number, padEdgeY: number): void {
  const c = b.cam, hw = L.tier >= 3 ? 0.24 : 0.2, yb = y1 + 0.32, col = mix(L.banner, '#2A0E1A', 0.12);
  pg(b, [c.project(cx - hw, y1, zStep), c.project(cx + hw, y1, zStep), c.project(cx + hw, yb, zStep), c.project(cx - hw, yb, zStep)], faceShade(col, [0, 0, 1]), null);
  pg(b, [c.project(cx - hw, yb, zStep), c.project(cx + hw, yb, zStep), c.project(cx + hw, yb, zPad), c.project(cx - hw, yb, zPad)], faceShade(col, [0, 1, 0]), null);
  pg(b, [c.project(cx - hw, yb, zPad), c.project(cx + hw, yb, zPad), c.project(cx + hw, padEdgeY, zPad), c.project(cx - hw, padEdgeY, zPad)], faceShade(col, [0, 0, 1]), null);
  if (L.tier >= 3) {
    const w = Math.max(1, LW(b, 0.5));
    line3(b, [cx - hw, y1, zStep], [cx - hw, yb, zStep], L.metal, w); line3(b, [cx + hw, y1, zStep], [cx + hw, yb, zStep], L.metal, w);
    line3(b, [cx - hw, yb, zPad], [cx - hw, padEdgeY, zPad], L.metal, w); line3(b, [cx + hw, yb, zPad], [cx + hw, padEdgeY, zPad], L.metal, w);
  }
}

/** Seviye 4: tepe çevresinde yanıp sönen dört köşeli ışıltılar (sayısı sınırlı, tohumlu: Math.random yok). */
export function sparkles(b: BCtx, cx: number, cy: number, z: number, spread: number, n: number, seed: number, color: string): void {
  const r = rng(seed), c = b.cam, { ctx } = b;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rad = (0.3 + r() * 0.7) * spread, hz = r() * 0.8, ph = r() * 6.28;
    const tw = Math.max(0, Math.sin(b.t * 2.4 + ph));
    if (tw < 0.2) continue;
    const p = c.project(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, z + hz), s = (0.03 + 0.032 * tw) * c.scale;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.7); ctx.lineTo(p.x + s * 0.34, p.y - s * 0.34); ctx.lineTo(p.x + s * 1.7, p.y); ctx.lineTo(p.x + s * 0.34, p.y + s * 0.34);
    ctx.lineTo(p.x, p.y + s * 1.7); ctx.lineTo(p.x - s * 0.34, p.y + s * 0.34); ctx.lineTo(p.x - s * 1.7, p.y); ctx.lineTo(p.x - s * 0.34, p.y - s * 0.34);
    ctx.closePath(); ctx.fillStyle = alpha(color, 0.3 + 0.6 * tw); ctx.fill();
  }
  ctx.restore();
}
