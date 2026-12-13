// GÖLGE SUİKASTÇISI (shadeassassin) — hızlı, narin, öldürücü: sivri kapüşon, maskeli yüz, parlayan gözler, çift hançer, uçuşan kızıl eşarp.
import { PAL, INK, alpha, blob, cap, circ, darken, flat, glowEye, hatch, poly, rr, shade, sheen, stroke, trim, tube, xf, type C, type Expr } from './kit';
import { FIST, HAND_B, ORDER, part } from './skel';
import type { UnitDef } from './rig';

const CL = '#43336B', CL_D = '#1F1535', CL_L = '#8C76CC', LIN = '#9A5CE6', SC = '#CE2E4B', SC_D = '#7E1630', SC_L = '#F0647E', LEATH = '#3D3052', STEEL = '#D2D1E8', EYE = '#FF5C84';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const DG = xf(FIST[0], FIST[1], -1.32);          // ön hançer
const DB = xf(HAND_B[0] + 1, HAND_B[1], 0.5);    // arka hançer (ters tutuş, öne-aşağı)

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.5, -13, 4.4, 3.8), dm(CL, dim));
  shade(c, blob([[-0.8, -19], [9, -19], [8.2, -6], [6.4, -3.6], [0.4, -3.6], [-0.2, -6.4]], true, 0.6), dm(LEATH, dim));
  for (const y of [-16, -12, -8]) stroke(c, [[-0.4, y], [9, y + 0.8]], 1.2, dm(SC, dim * 0.5));
  shade(c, blob([[-3, -6.4], [8, -7], [13, -4.6], [18, -2.2], [17.4, 0.8], [-3.6, 0.8]], true, 0.5), dm('#1B1526', dim));
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-10, -34], [-11.4, -46], [-8.6, -58], [-1.6, -62.6], [6.6, -63], [11.4, -57], [12.6, -46], [10.4, -33], [0, -29.6]], true, 0.9), CL, { l: 3.2, tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.1) });
  // çapraz kayışlar + bıçaklar
  for (const [a, b] of [[[-9, -62], [10, -38]], [[10, -62], [-8, -38]]] as const) { stroke(c, [a, b], 4.6, INK); stroke(c, [a, b], 2.8, LEATH); }
  for (const [x, y] of [[-3, -53], [1.6, -49.4], [5.4, -45]] as const) flat(c, poly([[x - 1.2, y - 2.4], [x + 1.2, y - 2.4], [x + 0.8, y + 3.4], [x - 0.8, y + 3.4]]), STEEL, 0.9);
  shade(c, rr(-11.6, -38.4, 24, 5.4, 2), SC, { hi: SC_L, lo: SC_D });
  shade(c, poly([[8, -38], [13, -38.4], [14.6, -26], [10.6, -27], [9, -22]]), SC, { hi: SC_L, lo: SC_D, line: 2 });
  shade(c, blob([[-5, -64], [-3, -59], [8, -59], [10, -64], [3, -67]], true, 0.8), CL_D);
};
const front = (c: C): void => {
  shade(c, poly([[-9, -35], [11, -35.4], [13.4, -20], [6, -24], [0, -17], [-6, -23], [-11.4, -19]]), CL_D, { line: 2 });
  trim(c, [[-10, -20.6], [-6, -23], [0, -17.4], [6, -24], [12.4, -21]], 1.4, LIN, false);
};
const back = (c: C): void => {
  // uçuşan eşarp kuyrukları (uzun) + kısa pelerin
  shade(c, poly(tube([-3, -60], [-14, -64], [-26, -58], [-40, -62], 4.2, 0.5, 12)), SC, { hi: SC_L, lo: SC_D, line: 2.6 });
  shade(c, poly(tube([-3, -56], [-12, -54], [-24, -46], [-38, -48], 3.6, 0.4, 12)), SC_D, { hi: SC, lo: '#4A0E22', line: 2.4 });
  shade(c, blob([[-3, -62], [-11, -60], [-17, -46], [-18, -30], [-13, -26], [-10, -32], [-6, -26], [-3, -38]], true, 0.5), CL_D, { line: 2.4 });
  trim(c, [[-6, -58], [-12.4, -44], [-14, -30]], 1.2, LIN, true);
};
const armB = (c: C): void => { shade(c, cap(-8, -58, -3.5, -46, 3.6, 3.2), dm(CL, 0.2)); };
const foreB = (c: C): void => {
  shade(c, poly(DB([[-1, -2.2], [20, -3], [28, 0.4], [20, 2.8], [-1, 2.2]])), dm(STEEL, 0.15), { hi: '#fff', lo: '#7B7AA0', line: 2 });
  stroke(c, DB([[2, 0], [20, 0]]), 1.1, alpha(PAL.glowP, 0.9));
  shade(c, cap(-3.5, -45, 7.6, -41, 3.4, 3), dm(CL, 0.2)); trim(c, [[2, -44.6], [3, -39]], 1.4, dm(SC, 0.2), false);
  shade(c, circ(HAND_B[0] + 0.4, HAND_B[1] + 0.4, 3.4), dm(LEATH, 0.05));
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 4.2, 3.8), CL);
  shade(c, blob([[3, -57.4], [5, -62.6], [11, -63.4], [14.6, -60], [14.4, -55.6], [9.4, -52.6], [4.2, -53.4]], true, 0.8), LEATH, { tex: sheen });
};
const foreF = (c: C): void => {
  // eğri hançer
  shade(c, poly(tube(DG([[2, 0]])[0], DG([[12, -3]])[0], DG([[26, -4.4]])[0], DG([[46, 7]])[0], 4, 0.3, 12)), STEEL, { hi: '#fff', lo: '#6F6E98', line: 2.4 });
  stroke(c, [DG([[6, -0.4]])[0], DG([[16, -2]])[0], DG([[28, -2.4]])[0], DG([[42, 4.6]])[0]], 1.4, alpha(PAL.glowP, 0.95), true);
  shade(c, poly(DG([[-2, -6], [3, -6.4], [3, 6.4], [-2, 6]])), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  shade(c, poly(DG([[-9, -2.2], [-2, -2.2], [-2, 2.2], [-9, 2.2]])), SC, { line: 1.8, hi: SC_L, lo: SC_D });
  shade(c, cap(14.5, -47.5, 28.4, -54, 3.8, 3.4), CL); trim(c, [[20.2, -53], [21.6, -47]], 1.4, SC, false);
  shade(c, circ(FIST[0] + 0.4, FIST[1] + 0.4, 4.2), LEATH);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // sivri kapüşon ucu (arkaya)
  shade(c, poly(tube([-6, -90], [-16, -96], [-28, -96], [-40, -84], 7.2, 0.6)), CL, { hi: CL_L, lo: CL_D, line: 2.8 });
  // kapüşon dışı
  shade(c, blob([[-9, -70], [-13, -84], [-8, -98], [4, -105], [17, -101], [25, -92], [26, -80], [22, -66], [10, -60], [-2, -61]], true, 0.85), CL, { hi: CL_L, lo: CL_D, l: 3.6, tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.1) });
  // yüz boşluğu (gölge) + maske
  shade(c, blob([[1, -88], [9, -92], [20, -90], [25.4, -83], [25.4, -73], [20, -65], [10, -62.6], [2, -68], [-0.6, -78]], true, 0.85), '#120B1E', { flat: true, line: 2.2 });
  shade(c, blob([[1.6, -74.6], [9, -73], [18, -74], [25.2, -75.6], [24.6, -70], [19, -63.6], [10, -62.2], [3, -66.6]], true, 0.7), CL_D, { line: 2, hi: '#3C2E5C', lo: '#0B0614' });
  stroke(c, [[12, -72], [18, -73]], 1.1, alpha(LIN, 0.8), true);
  // gözler
  glowEye(c, 9.6, -80.4, 4.4, 3.2, e === 0 ? 1 : e, EYE, 1);
  glowEye(c, 19.8, -80.8, 3.8, 3, e === 0 ? 1 : e, EYE, -1);
  // kapüşon ön kenarı (alın gölgesi)
  shade(c, blob([[-2, -86], [4, -93], [14, -95], [24.6, -92], [24, -86.6], [14, -87.4], [3, -85]], true, 0.7), CL, { line: 2.2, hi: CL_L, lo: CL_D });
  trim(c, [[-1, -86], [5, -92.6], [14, -94.6], [23.8, -91.6]], 1.4, LIN, true);
  // boyun eşarbı
  shade(c, blob([[-3, -66], [6, -62], [20, -63], [24, -67], [17, -57.6], [4, -56.6]], true, 0.7), SC, { hi: SC_L, lo: SC_D, line: 2.4 });
};

export const shadeassassin: UnitDef = {
  id: 'shadeassassin', name: 'Gölge Suikastçısı', order: ORDER,
  parts: {
    back: part('back', [-50, -76, 2, -20], back), armB: part('armB', [-14, -64, 2, -40], armB), legB: part('legB', [-16, -34, 12, 3], leg(-9, 0.22)),
    body: part('body', [-18, -72, 20, -26], body), legF: part('legF', [-6, -34, 26, 3], leg(0, 0)), front: part('front', [-16, -38, 20, -12], front),
    foreB: part('foreB', [-10, -56, 36, -26], foreB), armF: part('armF', [-2, -70, 24, -40], armF), head: part('head', [-52, -112, 38, -54], head, 4),
    foreF: part('foreF', [6, -108, 80, -30], foreF),
  },
  style: { gait: 2.7, stride: 0.66, bob: 2.2, lean: 0.17, swing: 0.75, weight: 0.05, atk: 'stab', crouch: 2.5, kw: [78, -50], ks: [-8, -18] },
  bounds: [-44, -110, 50, 2], portrait: [6, -80, 36], band: [8.8, -52.4, 9, 4.6],
  scale: 0.9, shadow: 18, cardExpr: 1, portraitKeep: [],
  cardPose: p => { p.br = 0.14; p.aF = -0.2; p.fF = -0.2; p.aB = -0.5; p.fB = -0.1; p.lF = -0.3; p.lB = 0.25; },
  live: L => { L.at('head'); L.glow(10, -80.4, 9, EYE, 0.25 + 0.2 * L.p.gl); L.glow(19.8, -80.8, 8, EYE, 0.2 + 0.2 * L.p.gl); },
};
