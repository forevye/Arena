// KEMİK ÇAĞIRAN (bonecaller) — destek: kambur cüppeli kemik rahip. Kuru kafa maskesi, geyik boynuzları, kafatasılı asa, mor alev.
import { INK, alpha, blob, cap, circ, darken, el, flat, glow, glowEye, hatch, poly, rr, shade, sheen, stroke, trim, tube, type C, type Expr } from './kit';
import { FIST, HAND_B, part } from './skel';
import type { Slot, UnitDef } from './rig';

const ROBE = '#4A2A66', ROBE_D = '#271238', ROBE_L = '#7A4FA0', BONE = '#EDE2C6', BONE_D = '#B5A683', BONE_S = '#8C7D5E', FLAME = '#C07CFF';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const SK: [number, number] = [FIST[0] + 1, -104];     // asa kafatası

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.5, -10, 4.2, 3.8), dm(ROBE_D, dim));
  shade(c, blob([[-2.6, -8], [8, -8.6], [13, -5.6], [19, -3], [18.4, 0.8], [-3.2, 0.8]], true, 0.5), dm('#3A2A33', dim));
  for (const x of [5, 10, 15]) stroke(c, [[x, -7], [x + 1, 0]], 1, alpha(INK, 0.5));
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-11, -60], [-3, -65], [8, -65], [14, -58], [15.4, -44], [19, -26], [21, -9], [8, -6.4], [-6, -8], [-19, -7], [-19, -24], [-13.6, -44]], true, 0.8), ROBE,
    { tex: (cc, bb) => { hatch(cc, bb, '#000', 6, 1.3, 0.9, 0.12); stroke(cc, [[-8, -40], [-12, -22], [-14, -9]], 1.2, alpha(ROBE_D, 0.9), true); stroke(cc, [[6, -38], [10, -22], [9, -8]], 1.2, alpha(ROBE_D, 0.9), true); } });
  // yırtık etek
  for (let x = -18; x < 20; x += 6.3) shade(c, poly([[x, -9], [x + 6.3, -9.4], [x + 3.4, -2 - ((x * 7) % 3)]]), ROBE_D, { line: 1.8, flat: true });
  // kaburga zırhı
  for (let i = 0; i < 3; i++) { const y = -58 + i * 6.8; shade(c, blob([[-10 + i, y], [0, y - 3.2], [11 - i, y - 1.4], [12 - i, y + 2.4], [0, y + 3.4], [-9 + i, y + 2.8]], true, 0.8), BONE, { line: 2, hi: '#fff', lo: BONE_D }); }
  stroke(c, [[1, -62], [1.4, -38]], 3.4, INK); stroke(c, [[1, -62], [1.4, -38]], 1.8, BONE);
  trim(c, [[-9, -38], [3, -36], [15, -38]], 2.6, '#2E1A3F', true);
  shade(c, rr(-14, -41, 29, 5.4, 2), '#3B2B36');
  shade(c, circ(2, -38.4, 4.4), BONE, { line: 1.8, hi: '#fff', lo: BONE_D }); flat(c, el(0.8, -38.6, 0.9, 1.1), INK, 0.4, INK); flat(c, el(3.4, -38.6, 0.9, 1.1), INK, 0.4, INK);
};
const front = (c: C): void => {
  shade(c, poly([[4, -37], [13, -37.4], [14.4, -22], [11, -17], [8, -22], [5, -16], [3.6, -24]]), ROBE_L, { line: 2 });
  for (let i = 0; i < 3; i++) flat(c, circ(6 + i * 3, -30 + i * 1.4, 1.4), BONE, 0.9);
};
const back = (c: C): void => {
  shade(c, blob([[-4, -64], [-14, -62], [-22, -50], [-24, -32], [-19, -22], [-14, -29], [-9, -21], [-5, -30], [-2, -46]], true, 0.5), ROBE_D);
  for (const [x, y, a] of [[-12, -66, -2.4], [-6, -70, -1.9], [-17, -60, -2.8]] as const) shade(c, poly(tube([x, y], [x + 2 * Math.cos(a), y + 2 * Math.sin(a)], [x + 6 * Math.cos(a), y + 6 * Math.sin(a)], [x + 11 * Math.cos(a), y + 11 * Math.sin(a)], 2.8, 0.2)), BONE, { line: 2, hi: '#fff', lo: BONE_D });
};
const armB = (c: C): void => {
  shade(c, cap(-8, -58, -3.5, -46, 4.8, 4.2), dm(ROBE, 0.2));
  shade(c, blob([[-14, -59], [-10, -66], [-3, -66.4], [-1.4, -60], [-5, -55], [-12, -55]], true, 0.8), dm(BONE, 0.18), { tex: sheen });
};
const foreB = (c: C): void => {
  shade(c, blob([[-3.6, -50], [3, -49], [10, -45.6], [11, -38], [4, -36.8], [-3.6, -40.4]], true, 0.7), dm(ROBE, 0.2));
  // kemik el
  shade(c, circ(HAND_B[0] + 3, HAND_B[1] + 0.4, 3.2), dm(BONE, 0.1));
  for (let i = 0; i < 3; i++) stroke(c, [[HAND_B[0] + 4.4, HAND_B[1] - 1.4 + i * 1.8], [HAND_B[0] + 9.6, HAND_B[1] - 2.6 + i * 2.4]], 1.7, dm(BONE, 0.1));
  glow(c, HAND_B[0] + 9, HAND_B[1], 8, FLAME, 0.35);
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 5.2, 4.6), ROBE);
  shade(c, blob([[1.8, -58], [4.4, -65], [11, -66.2], [16, -62], [16.2, -56], [10, -52], [3.6, -53]], true, 0.8), BONE, { tex: sheen, hi: '#fff', lo: BONE_D });
  for (const [x, y] of [[5.4, -61], [10.6, -62.4], [14.4, -58.6]] as const) flat(c, poly([[x - 1.4, y + 2.6], [x, y - 3.4], [x + 1.4, y + 2.6]]), BONE_D, 1);
};
const foreF = (c: C): void => {
  const sx = SK[0];
  // asa: bükülmüş kemik/ahşap
  shade(c, poly([[sx - 1.8, -8], [sx + 1.8, -8], [sx + 2.4, -94], [sx - 2.4, -94]]), '#5B4B3C', { hi: '#8C7A63', lo: '#33291F', line: 2.4 });
  for (const y of [-26, -44, -62]) { shade(c, circ(sx, y, 3), BONE, { line: 1.6, hi: '#fff', lo: BONE_D }); }
  // kafatası
  glow(c, SK[0], SK[1] - 4, 24, FLAME, 0.5);
  shade(c, blob([[sx - 8, -101], [sx - 7, -110], [sx, -113.4], [sx + 7, -110], [sx + 8, -101], [sx + 5, -95.4], [sx - 5, -95.4]], true, 0.8), BONE, { line: 2.6, hi: '#fff', lo: BONE_D });
  flat(c, el(sx - 3, -105, 2.6, 3.2), '#2A1238', 1); flat(c, el(sx + 3.4, -105, 2.6, 3.2), '#2A1238', 1);
  glow(c, sx - 3, -105, 4.6, FLAME, 0.9); glow(c, sx + 3.4, -105, 4.6, FLAME, 0.9);
  stroke(c, [[sx - 3, -98.4], [sx - 3, -96]], 1.2, INK); stroke(c, [[sx, -98.4], [sx, -96]], 1.2, INK); stroke(c, [[sx + 3, -98.4], [sx + 3, -96]], 1.2, INK);
  // alev
  shade(c, blob([[sx - 5, -112], [sx - 6, -121], [sx - 1, -126], [sx + 1, -119], [sx + 5, -123], [sx + 7, -113]], true, 0.7), FLAME, { line: 2, hi: '#F2D6FF', lo: '#6A2FB0' });
  shade(c, cap(14.5, -47.5, 28.4, -54, 4.4, 4), ROBE);
  shade(c, circ(FIST[0] + 0.4, FIST[1], 4.4), BONE, { hi: '#fff', lo: BONE_D });
  for (const x of [-2.2, 0.4, 3]) stroke(c, [[FIST[0] + x, FIST[1] - 3.4], [FIST[0] + x - 0.4, FIST[1] + 2.4]], 1, alpha(INK, 0.6));
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // geyik boynuzları
  for (const [x, y, s] of [[20, -98, 1], [-4, -97, -1]] as const) {
    shade(c, poly(tube([x, y], [x + 4 * s, y - 10], [x + 10 * s, y - 14], [x + 16 * s, y - 24], 3, 0.5)), BONE, { line: 2.4, hi: '#fff', lo: BONE_D });
    shade(c, poly(tube([x + 6 * s, y - 11], [x + 12 * s, y - 12], [x + 18 * s, y - 14], [x + 24 * s, y - 12], 1.8, 0.3)), BONE, { line: 2, hi: '#fff', lo: BONE_D });
  }
  // kapüşon
  shade(c, blob([[-10, -68], [-14, -84], [-8, -98], [5, -105], [18, -101], [26, -92], [27, -80], [22, -66], [10, -60], [-2, -60]], true, 0.85), ROBE, { tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.12) });
  shade(c, blob([[1, -86], [9, -91], [20, -90], [25.4, -82], [25.6, -72], [20, -63.4], [11, -61.4], [3, -66], [-1, -76]], true, 0.85), '#1B0E26', { flat: true, line: 2.2 });
  // maske: kafatası yüzü
  shade(c, blob([[2.4, -88], [10, -91.4], [19.4, -90], [24.6, -83], [24.4, -73], [20, -65.4], [14, -62], [8, -63.4], [3.4, -70], [1.6, -80]], true, 0.85), BONE, { hi: '#fff', lo: BONE_D, tex: (cc) => { stroke(cc, [[6, -87], [12, -83.4], [10, -80]], 0.9, alpha(BONE_S, 0.8), true); } });
  flat(c, el(10.4, -79, 5.2, 5.8, -0.1), '#1A0C26', 1.8, INK); flat(c, el(20, -79.4, 4.4, 5.2, 0.1), '#1A0C26', 1.8, INK);
  glowEye(c, 10.4, -78.6, 3, 3.2, e, FLAME, 1); glowEye(c, 20, -79, 2.6, 3, e, FLAME, -1);
  flat(c, poly([[16, -74], [14.2, -69.4], [17.8, -69.6]]), '#1A0C26', 1.2, INK);
  // diş sırası + çene
  shade(c, poly([[7, -66.6], [19.6, -66.4], [18.4, -62.6], [8.2, -62.8]]), BONE, { line: 1.8, hi: '#fff', lo: BONE_D });
  for (const x of [10, 12.8, 15.6, 18.2]) stroke(c, [[x, -66.4], [x, -62.8]], 1, alpha(INK, 0.8));
  if (e === 1 || e === 3) flat(c, poly([[8.6, -66.2], [18.6, -66], [17.4, -61], [9.4, -61.2]]), '#1A0C26', 1.2);
  // kapüşon çerçevesi + kemik taç
  trim(c, [[-4, -88], [3, -95.6], [14, -97.6], [24.4, -93]], 2, BONE_D, true);
  for (const x of [4, 10, 16, 22]) shade(c, poly([[x - 1.6, -95.6], [x, -101.6], [x + 1.6, -95.6]]), BONE, { line: 1.4, hi: '#fff', lo: BONE_D });
};

export const bonecaller: UnitDef = {
  id: 'bonecaller', name: 'Kemik Çağıran',
  order: ['back', 'armB', 'legB', 'legF', 'body', 'front', 'foreB', 'armF', 'head', 'foreF'] as Slot[],
  parts: {
    back: part('back', [-34, -86, 2, -16], back), armB: part('armB', [-18, -70, 2, -40], armB), legB: part('legB', [-14, -34, 14, 3], leg(-9, 0.22)),
    legF: part('legF', [-6, -34, 26, 3], leg(0, 0)), body: part('body', [-26, -72, 28, -2], body), front: part('front', [-2, -40, 18, -12], front),
    foreB: part('foreB', [-10, -56, 28, -30], foreB), armF: part('armF', [-2, -72, 24, -40], armF), head: part('head', [-40, -132, 44, -56], head, 4),
    foreF: part('foreF', [8, -140, 52, -2], foreF),
  },
  style: { gait: 1.35, stride: 0.34, bob: 2.4, lean: 0.1, swing: 0.3, weight: 0.4, atk: 'thrust', kw: [60, -30], ks: [-18, 32] },
  bounds: [-30, -128, 42, 2], portrait: [6, -84, 36], band: [8.8, -52.6, 9, 4.6],
  scale: 0.95, shadow: 21, cardExpr: 1, portraitKeep: [],
  cardPose: p => { p.aF = -0.1; p.fF = 0.05; p.br = 0.03; },
  live: L => {
    const [fx, fy] = L.pt('foreF', SK[0], SK[1] - 6), k = 0.55 + 0.45 * Math.sin(L.t * 7);
    L.glow(fx, fy, 15, FLAME, 0.5 + 0.2 * k);
    if (!L.card && L.anim !== 'die') { // iyileştirme aurası: zeminde yayılan mor halkalar
      const c = L.c;
      for (let i = 0; i < 2; i++) { const ph = (L.t * 0.6 + i * 0.5) % 1; c.beginPath(); c.ellipse(0, 0.5, 14 + 22 * ph, 4 + 6 * ph, 0, 0, Math.PI * 2); c.lineWidth = 1.6; c.strokeStyle = alpha(FLAME, 0.42 * (1 - ph)); c.stroke(); }
    }
  },
};
