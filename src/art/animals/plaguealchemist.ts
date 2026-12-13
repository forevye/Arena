// VEBA SİMYACISI (plaguealchemist) — gagalı maske, camlı gözlük, geniş şapka, sırtında kaynayan zehir tankları; yeşil şişe fırlatır.
import { PAL, INK, alpha, blob, cap, circ, darken, el, eye, flat, glow, hatch, poly, rivet, rr, shade, sheen, spec, stroke, trim, tube, type C, type Expr } from './kit';
import { FIST, HAND_B, part } from './skel';
import type { Slot, UnitDef } from './rig';

const COAT = '#5C2B4B', COAT_D = '#33172A', COAT_L = '#8D4B74', LEATH = '#8B6540', LEATH_D = '#4F3722', GLASS = '#8BE05C', GLASS_D = '#3F8A28';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const FL: [number, number] = [FIST[0] + 3, FIST[1] - 11];     // şişe merkezi

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.6, -12, 4.6, 4.2), dm(COAT_D, dim));
  shade(c, blob([[-1, -20], [10, -20], [9.2, -6.4], [7, -4.2], [0.4, -4.2], [-0.4, -7]], true, 0.6), dm(LEATH, dim));
  trim(c, [[-0.6, -17], [5, -15], [10, -17]], 1.8, dm(PAL.gold, dim)); trim(c, [[-0.2, -11], [5, -9.4], [9.6, -11]], 1.6, dm(PAL.gold, dim));
  shade(c, blob([[-3.4, -7.6], [8, -8.2], [13, -5.4], [18, -2.4], [17.4, 0.9], [-4, 0.9]], true, 0.5), dm(LEATH_D, dim));
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-12, -64], [-3, -67], [8, -67], [14, -61], [16, -46], [20, -26], [22, -14], [8, -10], [-6, -11.4], [-21, -13], [-18, -28], [-14, -46]], true, 0.8), COAT, { tex: (cc, bb) => { hatch(cc, bb, '#000', 6, 1.3, 0.9, 0.1); stroke(cc, [[-7, -40], [-11, -24], [-12, -12]], 1.2, alpha(COAT_D, 0.9), true); stroke(cc, [[8, -38], [12, -24], [12, -11]], 1.2, alpha(COAT_D, 0.9), true); } });
  trim(c, [[-20, -13], [-6, -11.6], [8, -11], [21, -14]], 1.8, PAL.gold, true);
  // yüksek yaka
  shade(c, blob([[-9, -68], [-6, -60], [10, -60], [14, -68], [4, -72]], true, 0.8), COAT_D);
  // düğmeler
  for (let i = 0; i < 4; i++) rivet(c, 6, -54 + i * 8, 1.7, PAL.goldL);
  // flakon kuşağı (çapraz)
  stroke(c, [[-11, -62], [0, -50], [12, -36]], 5.6, INK); stroke(c, [[-11, -62], [0, -50], [12, -36]], 3.6, LEATH);
  for (const [x, y, col] of [[-5.4, -56, GLASS], [-0.6, -50.6, '#B05CF5'], [4.2, -45.4, '#FF6A5C'], [9, -40.6, GLASS]] as const) {
    shade(c, rr(x - 1.8, y - 3.4, 3.8, 7, 1.4), col, { line: 1.3, hi: '#fff', lo: darken(col, 0.4) }); flat(c, rr(x - 1.2, y - 5.2, 2.6, 2.2, 0.6), '#A07040', 0.9);
  }
  shade(c, rr(-14, -40, 30, 6, 2.2), LEATH_D);
  shade(c, rr(-12, -41.6, 8, 8, 2), LEATH, { line: 1.8 }); shade(c, poly([[5, -42], [11, -42], [11, -35.4], [5, -35.4]]), PAL.gold, { line: 1.6, hi: PAL.goldL, lo: PAL.goldD });
};
const front = (c: C): void => {
  shade(c, poly([[-14, -36], [14, -36.4], [18, -20], [8, -16], [0, -20], [-8, -15], [-16, -19]]), COAT_L, { line: 2, tex: (cc, bb) => hatch(cc, bb, '#000', 6, 1.3, 0.9, 0.1) });
  trim(c, [[-15, -19.6], [-8, -16], [0, -20.4], [8, -16.6], [17, -20]], 1.5, PAL.gold, false);
};
const back = (c: C): void => {
  shade(c, blob([[-8, -66], [-15, -64], [-25, -56], [-27, -36], [-22, -28], [-12, -32], [-6, -44]], true, 0.6), LEATH, { tex: (cc, bb) => hatch(cc, bb, '#000', 5, 0.6, 0.8, 0.14) });
  trim(c, [[-24, -58], [-14, -64]], 2, LEATH_D, false);
  // zehir tankları
  for (const [x, h] of [[-21, 26], [-12.4, 20]] as const) {
    glow(c, x, -66, 15, PAL.glowG, 0.4);
    shade(c, rr(x - 4.6, -62 - h, 9.2, h + 4, 4), alpha(GLASS, 0.55), { line: 2.6, hi: '#E8FFD0', lo: GLASS_D, flat: false });
    shade(c, rr(x - 4, -62 - h * 0.62, 8, h * 0.62 + 3.2, 3.6), GLASS, { line: 0, hi: '#CFFF9E', lo: GLASS_D });
    flat(c, rr(x - 5.4, -64 - h, 10.8, 3.6, 1.4), PAL.gold, 1.6);
    for (const [bx, by, br] of [[x - 1.4, -70, 1.4], [x + 1.4, -78, 1.1], [x, -84, 1.5]] as const) flat(c, circ(bx, by + (h - 24) * 0.0, br), alpha('#fff', 0.7), 0.7, alpha(INK, 0.4));
    spec(c, x - 2.2, -72 - h * 0.2, 0.9, 4, 0, 0.7);
  }
  stroke(c, [[-16, -90], [-4, -76], [2, -64]], 3, INK, true); stroke(c, [[-16, -90], [-4, -76], [2, -64]], 1.6, PAL.gold, true);
};
const armB = (c: C): void => { shade(c, cap(-8, -58, -3.5, -46, 4.8, 4.2), dm(COAT, 0.2)); };
const foreB = (c: C): void => {
  shade(c, cap(-3.5, -45, 7.6, -40.8, 4, 3.6), dm(COAT, 0.2));
  trim(c, [[1.4, -45], [2.4, -38.6]], 1.6, dm(PAL.gold, 0.2), false);
  shade(c, circ(HAND_B[0] + 0.6, HAND_B[1] + 0.4, 3.6), dm(LEATH_D, 0.05));
  // küçük mor şişe
  shade(c, rr(HAND_B[0] + 2.4, HAND_B[1] - 8.4, 6.4, 9.6, 2.4), alpha('#B05CF5', 0.9), { line: 1.8, hi: '#E6BBFF', lo: '#5B2A9C' }); flat(c, rr(HAND_B[0] + 3.8, HAND_B[1] - 11, 3.6, 3, 0.8), '#A07040', 1);
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 5.2, 4.6), COAT);
  shade(c, blob([[1.8, -58], [4, -64.6], [11, -65.8], [16, -61.6], [16, -56], [10, -52.4], [3.6, -53]], true, 0.8), COAT_D, { tex: sheen });
  trim(c, [[3, -57], [9.6, -54.6], [15.2, -57]], 1.5, PAL.gold);
};
const foreF = (c: C, v = 0): void => {
  shade(c, cap(14.5, -47.5, 28.4, -54, 4.6, 4.2), COAT);
  trim(c, [[20, -53.4], [21.6, -46.8]], 1.6, PAL.gold, false);
  if (v === 0) { // yuvarlak tabanlı şişe: cam + yeşil zehir + mantar
    glow(c, FL[0], FL[1], 17, PAL.glowG, 0.55);
    shade(c, circ(FL[0], FL[1] + 2.4, 8.2), alpha(GLASS, 0.5), { line: 2.6, hi: '#E8FFD0', lo: GLASS_D });
    c.save(); c.beginPath(); c.arc(FL[0], FL[1] + 2.4, 7.4, 0, Math.PI * 2); c.clip();
    c.fillStyle = GLASS; c.fillRect(FL[0] - 9, FL[1] + 1, 18, 12); c.fillStyle = alpha('#fff', 0.5); c.fillRect(FL[0] - 9, FL[1] + 0.2, 18, 1.4); c.restore();
    shade(c, rr(FL[0] - 2.6, FL[1] - 9.4, 5.2, 7.6, 1.4), alpha(GLASS, 0.5), { line: 2.2, hi: '#E8FFD0', lo: GLASS_D });
    shade(c, rr(FL[0] - 3, FL[1] - 12.6, 6, 4, 1.2), '#A9774B', { line: 1.8 });
    spec(c, FL[0] - 3.2, FL[1] - 0.6, 1.4, 2.8, 0.4, 0.85);
  }
  shade(c, circ(FIST[0] + 0.4, FIST[1] + 0.4, 4.8), LEATH_D);
  if (v === 0) shade(c, blob([[FIST[0] - 3.6, FIST[1] - 3.4], [FIST[0] + 4, FIST[1] - 4.6], [FIST[0] + 5, FIST[1] - 0.6], [FIST[0] - 3, FIST[1] - 0.4]], true, 0.7), LEATH_D);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // gaga (yüzün önünde, aşağı kıvrık)
  shade(c, poly(tube([14, -77], [26, -80], [38, -72], [46, -58], 8.6, 0.9)), '#8B6B4A', { hi: '#C49A68', lo: '#4E3A26', line: 2.8 });
  stroke(c, [[16, -80], [28, -80.6], [38, -73], [44, -62]], 1.4, alpha('#fff', 0.35), true);
  for (const [x, y] of [[22, -78.4], [30, -76.2], [37.4, -69.6]] as const) rivet(c, x, y, 1.3, PAL.goldL);
  // yüz tabanı (maske)
  shade(c, blob([[-1, -86], [10, -90], [21, -88], [27, -80], [26, -70], [19, -63], [9, -62], [1, -68], [-3, -77]], true, 0.9), '#9C7650', { hi: '#D2A76F', lo: '#5E4128', line: 2.8 });
  // gözlük kayışı
  stroke(c, [[-2, -82], [-8, -83], [-13, -88]], 3.8, INK); stroke(c, [[-2, -82], [-8, -83], [-13, -88]], 2.2, LEATH_D);
  // gözlük camları (içinde karikatür gözler)
  for (const [x, y, r, inn, look] of [[8, -80, 7.4, 1, 0.5], [20.6, -80.6, 6.4, -1, 0.5]] as const) {
    flat(c, circ(x, y, r + 2), PAL.gold, 2.2);
    flat(c, circ(x, y, r), '#FFEFC4', 1.8);
    c.save(); c.beginPath(); c.arc(x, y, r - 0.4, 0, Math.PI * 2); c.clip();
    eye(c, x, y + 0.4, r * 0.7, r * 0.78, e, { iris: '#C9741A', inner: inn as 1 | -1, look, lw: 1.3, lid: '#5E4128' });
    c.fillStyle = alpha('#FFB347', 0.22); c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
    spec(c, x - r * 0.45, y - r * 0.5, r * 0.28, r * 0.18, -0.7, 0.8);
    for (let i = 0; i < 6; i++) rivet(c, x + (r + 2) * Math.cos(i * Math.PI / 3), y + (r + 2) * Math.sin(i * Math.PI / 3), 0.9, PAL.goldL);
  }
  flat(c, rr(13.4, -83, 3.6, 5, 1.2), PAL.gold, 1.4);
  // geniş kenarlı şapka
  shade(c, el(7, -90.6, 29, 6.4, -0.05), '#35283B', { hi: '#5E4966', lo: '#1B1220', line: 3 });
  shade(c, blob([[-10, -90], [-10, -102], [-2, -112], [10, -114], [20, -108], [22, -96], [22, -90]], true, 0.8), '#43324A', { hi: '#6E5878', lo: '#241A2A', line: 3 });
  shade(c, poly([[-10.6, -96], [22.6, -96.6], [22.6, -91.4], [-10.6, -91]]), LEATH, { line: 2.2 });
  shade(c, rr(5.4, -98.2, 9.4, 8.6, 1.8), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  flat(c, rr(7.6, -95.8, 5, 4, 0.8), '#43324A', 1);
};

export const plaguealchemist: UnitDef = {
  id: 'plaguealchemist', name: 'Veba Simyacısı',
  order: ['back', 'armB', 'legB', 'legF', 'body', 'front', 'foreB', 'armF', 'head', 'foreF'] as Slot[],
  parts: {
    back: part('back', [-38, -112, 2, -24], back), armB: part('armB', [-16, -64, 2, -40], armB), legB: part('legB', [-16, -34, 12, 3], leg(-9, 0.22)),
    legF: part('legF', [-6, -34, 26, 3], leg(0, 0)), body: part('body', [-28, -76, 30, -6], body), front: part('front', [-20, -40, 24, -10], front),
    foreB: part('foreB', [-10, -60, 22, -30], foreB), armF: part('armF', [-2, -72, 24, -40], armF), head: part('head', [-26, -124, 62, -56], head, 4),
    foreF: { ...part('foreF', [8, -88, 46, -36], foreF), vars: 2 },
  },
  style: { gait: 1.6, stride: 0.42, bob: 2.2, lean: 0.07, swing: 0.4, weight: 0.4, atk: 'throw' },
  bounds: [-30, -116, 56, 2], portrait: [10, -82, 38], band: [8.8, -52.4, 9, 4.6],
  scale: 0.9, shadow: 20, cardExpr: 1, portraitKeep: [],
  cardPose: p => { p.aF = -0.1; p.fF = -0.3; p.br = 0.04; },
  live: L => {
    const gl = L.p.gl;
    L.at('back'); L.glow(-16, -78, 24, PAL.glowG, 0.28 + 0.14 * gl);
    if (L.p.fv === 0) {
      const [fx, fy] = L.pt('foreF', FL[0], FL[1] + 2);
      L.glow(fx, fy, 14, PAL.glowG, 0.35 + 0.2 * gl);
      const c = L.c;
      for (let i = 0; i < 3; i++) { const ph = (L.t * 0.9 + i / 3) % 1; c.beginPath(); c.arc(fx - 2 + i * 2 + Math.sin(ph * 9 + i) * 1.2, fy - 6 - ph * 9, 1 + 0.8 * (1 - ph), 0, Math.PI * 2); c.fillStyle = alpha('#E8FFD0', 0.85 * (1 - ph)); c.fill(); }
    }
  },
};
