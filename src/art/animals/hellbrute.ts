// CEHENNEM CELLADI (hellbrute) — dev kızıl iblis: kavisli kara boynuzlar, alev yelesi, çivili zırh bilezikleri, dev satır baltası.
import { PAL, INK, alpha, blob, cap, circ, darken, el, eye, flat, hatch, poly, rivet, rr, shade, sheen, stroke, trim, tube, xf, type C, type Expr } from './kit';
import { FIST, HAND_B, ORDER, part } from './skel';
import type { UnitDef } from './rig';

const SK = '#C9472F', SK_L = '#F27E54', SK_D = '#7B1E24', HORN = '#2D2433', IRON = '#55506A', IRON_D = '#2F2B40', LEATH = '#34252B', FL1 = '#FF8A2E', FL2 = '#FFD65A';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const AX = xf(FIST[0] + 0.6, FIST[1], -1.36);   // satır ekseni

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 5.4, -14, 8, 6.6), dm(SK, dim), { hi: dm(SK_L, dim), lo: dm(SK_D, dim) });
  shade(c, cap(5.4, -15, 6.6, -5.4, 6.2, 5.2), dm(SK, dim), { hi: dm(SK_L, dim), lo: dm(SK_D, dim) });
  shade(c, rr(-0.4, -11, 13.4, 5.4, 1.8), dm(IRON, dim), { tex: sheen }); for (const x of [2.6, 9.4]) flat(c, poly([[x - 1.6, -11], [x, -15.4], [x + 1.6, -11]]), dm(IRON, dim), 1.2);
  shade(c, blob([[-3.6, -5.6], [9.4, -6.2], [16, -4.2], [21, -1.4], [20.4, 1], [-4, 1]], true, 0.5), dm(SK_D, dim));
  for (const x of [15.6, 18.6, 21]) flat(c, poly([[x - 1.2, -1.6], [x + 3.6, -0.4], [x - 0.4, 1.4]]), '#EFE6D0', 1);
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-14, -35], [-19.4, -49], [-16, -63], [-5, -68], [9, -68], [19.6, -62], [21.6, -49], [15.4, -35], [0, -30]], true, 0.9), SK, { hi: SK_L, lo: SK_D,
    tex: (cc) => { stroke(cc, [[-14, -56], [-7, -52.4], [2, -54]], 1.6, alpha(SK_D, 0.8), true); stroke(cc, [[4, -54], [12, -52], [19, -56]], 1.6, alpha(SK_D, 0.8), true); stroke(cc, [[3, -52], [3.2, -36]], 1.4, alpha(SK_D, 0.7), true); for (const y of [-47, -42, -37.6]) { stroke(cc, [[-2, y], [8, y + 0.6]], 1.3, alpha(SK_D, 0.7)); } } });
  // çapraz kayış + kafatası tokası
  stroke(c, [[-12, -64], [3, -50], [16, -36]], 6, INK); stroke(c, [[-12, -64], [3, -50], [16, -36]], 4, LEATH);
  stroke(c, [[17, -64], [3, -50], [-12, -37]], 6, INK); stroke(c, [[17, -64], [3, -50], [-12, -37]], 4, LEATH);
  shade(c, circ(3, -50, 5.2), '#E9DFC5', { line: 2.2, hi: '#fff', lo: '#A89B79' }); flat(c, el(1.4, -50.6, 1.2, 1.5), INK, 0.4, INK); flat(c, el(4.8, -50.6, 1.2, 1.5), INK, 0.4, INK);
  // kemer + çiviler
  shade(c, rr(-15.6, -39.6, 33, 8, 2.4), LEATH); for (let x = -12; x < 16; x += 6.4) flat(c, poly([[x - 1.8, -39.4], [x, -43.6], [x + 1.8, -39.4]]), IRON, 1.2);
  shade(c, rr(1, -40.6, 9, 9.4, 2.2), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
};
const front = (c: C): void => {
  shade(c, poly([[-12, -33.6], [14, -34], [16.6, -14], [8, -9.6], [0, -16], [-8, -9], [-14, -15]]), LEATH, { tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1, 0.8, 0.12) });
  trim(c, [[-13, -15.6], [-8, -10.4], [0, -16.6], [8, -10.6], [15, -15]], 1.6, SK_D, true);
  shade(c, poly([[-3, -33], [7, -33.4], [8, -22], [2, -18], [-3.6, -22]]), '#8A1D2C', { line: 2, hi: '#C3364A', lo: '#4A0E1A' }); rivet(c, 2, -28, 1.4, PAL.goldL);
};
const back = (c: C): void => {
  shade(c, blob([[-4, -64], [-14, -62], [-23, -50], [-27, -32], [-22, -22], [-17, -29], [-13, -19], [-8, -28], [-4, -22], [-1.6, -40]], true, 0.5), '#4A2B30', { line: 2.6, tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.3, 0.8, 0.12) });
  for (const [x, y, a] of [[-14, -60, -2.3], [-8, -64, -1.9], [-19, -54, -2.7]] as const) shade(c, poly([[x - 3, y + 3], [x + 12 * Math.cos(a), y + 12 * Math.sin(a)], [x + 3, y - 3]]), IRON, { line: 2.2, hi: '#9A95B8', lo: IRON_D });
};
const armB = (c: C): void => {
  shade(c, cap(-8, -58, -3.5, -45.5, 6.8, 6), dm(SK, 0.22), { hi: dm(SK_L, 0.22), lo: dm(SK_D, 0.22) });
  shade(c, blob([[-17, -58], [-14, -66], [-5, -68], [-2, -60], [-5, -53], [-14, -53]], true, 0.8), dm(SK, 0.22));
};
const foreB = (c: C): void => {
  shade(c, cap(-3.5, -45, 7.6, -40.8, 5.6, 5.2), dm(SK, 0.22), { hi: dm(SK_L, 0.22), lo: dm(SK_D, 0.22) });
  shade(c, rr(1.4, -48, 8, 10, 2), dm(IRON, 0.18), { tex: sheen }); flat(c, poly([[3, -48], [5.4, -52.4], [7.6, -48]]), dm(IRON, 0.18), 1.2);
  shade(c, circ(HAND_B[0] + 1.6, HAND_B[1] + 0.6, 5.2), dm(SK, 0.2), { hi: dm(SK_L, 0.2), lo: dm(SK_D, 0.2) });
  for (const x of [-1, 1.6, 4.2]) stroke(c, [[HAND_B[0] + x + 1, HAND_B[1] - 3], [HAND_B[0] + x + 1.6, HAND_B[1] + 2]], 1, alpha(INK, 0.6));
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 7, 6.2), SK, { hi: SK_L, lo: SK_D });
  shade(c, blob([[1.4, -58], [3.4, -66], [11, -68.4], [17.4, -63], [17, -56], [11, -52], [4, -52.6]], true, 0.8), IRON, { tex: sheen });
  trim(c, [[2.6, -57.4], [9.4, -54.2], [16.4, -57.4]], 1.8, PAL.gold);
  for (const [x, y, a] of [[6, -66, -2.2], [12.6, -68, -1.5], [17, -63, -0.7]] as const) shade(c, poly([[x - 2.6, y + 2], [x + 10 * Math.cos(a), y + 10 * Math.sin(a)], [x + 2.6, y + 2]]), '#9A95B8', { line: 2.2 });
};
const foreF = (c: C): void => {
  // dev satır baltası: sap + yatay geniş bıçak
  shade(c, poly(AX([[-9, -2.4], [58, -2.6], [58, 2.6], [-9, 2.4]])), '#4A3328', { hi: '#8A6244', lo: '#241812', line: 2.4 });
  for (const x of [-4, 2, 8]) trim(c, AX([[x, -2.6], [x, 2.6]]), 1.3, '#1E1418', false);
  shade(c, poly(AX([[24, 2], [26, 24], [50, 26], [60, 20], [58, 2]])), '#5E586F', { line: 3.2, hi: '#B3AED0', lo: '#2A2638', tex: sheen });
  shade(c, poly(AX([[26, 22.4], [26.4, 24.4], [50, 26.4], [60, 20.4], [59.4, 17.6], [50, 22.4]])), '#E8E6F6', { line: 1.4, hi: '#fff', lo: '#B5B2D0' });
  flat(c, circ(...AX([[36, 12]])[0], 3.6), '#241B30', 1.6);
  for (const x of [32, 40, 48]) flat(c, poly(AX([[x, 1.8], [x + 2, -1], [x + 4, 1.8]])), IRON, 1);
  shade(c, poly(AX([[56, -2.6], [66, 0], [56, 2.6]])), '#B3AED0', { line: 2.2 });
  stroke(c, AX([[28, 6], [36, 8]]), 1.3, alpha(FL1, 0.95)); stroke(c, AX([[44, 16], [52, 18]]), 1.3, alpha(FL1, 0.95));
  // koldaki çivili bilezik + yumruk
  shade(c, cap(14.5, -47.5, 28.4, -54, 6.2, 5.6), SK, { hi: SK_L, lo: SK_D });
  shade(c, rr(18.4, -60.4, 8, 12.6, 2), IRON, { tex: sheen }); for (const y of [-58, -53]) flat(c, poly([[26, y - 1.6], [29.6, y], [26, y + 1.6]]), IRON, 1.1);
  shade(c, circ(FIST[0] + 0.8, FIST[1] + 0.6, 6.2), SK, { hi: SK_L, lo: SK_D });
  for (const x of [-2.4, 0.6, 3.6]) stroke(c, [[FIST[0] + x, FIST[1] - 4.4], [FIST[0] + x - 0.4, FIST[1] + 3]], 1.1, alpha(INK, 0.6), true);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // alev yelesi
  for (const [x, y, h, w] of [[-6, -94, 22, 6], [2, -100, 28, 7.6], [11, -102, 30, 7.6], [20, -98, 24, 6.4]] as const) {
    shade(c, blob([[x - w, y + 2], [x - w * 0.5, y - h * 0.5], [x + 1, y - h], [x + w * 0.6, y - h * 0.46], [x + w, y + 2]], true, 0.8), FL1, { line: 2.4, hi: FL2, lo: '#D4491B' });
    flat(c, blob([[x - w * 0.4, y + 1], [x, y - h * 0.58], [x + w * 0.4, y + 1]], true, 0.8), FL2, 0.8, alpha(INK, 0.3));
  }
  // boynuzlar
  shade(c, poly(tube([19, -90], [30, -94], [38, -102], [34, -118], 4.6, 0.5)), HORN, { hi: '#6B5A78', lo: '#120D17', line: 2.6 });
  shade(c, poly(tube([-3, -88], [-12, -92], [-20, -100], [-18, -116], 4.8, 0.5)), HORN, { hi: '#6B5A78', lo: '#120D17', line: 2.6 });
  for (const [x, y] of [[26.4, -95.4], [-9.4, -91.4]] as const) trim(c, [[x - 3, y - 3.4], [x + 3, y + 3.4]], 2, PAL.gold, false);
  // kafa
  shade(c, blob([[-3, -88], [8, -93], [20, -91], [27, -83], [27.6, -74], [24, -65], [16, -59.4], [6, -60], [-1, -66], [-5, -76]], true, 0.9), SK, { hi: SK_L, lo: SK_D });
  // kaş kemeri
  shade(c, poly([[-2, -84.6], [12, -86.4], [26, -88], [26, -83], [14, -80.4], [-1, -80]]), SK_D, { line: 2.4, flat: true });
  eye(c, 9.6, -79, 4.6, 4.4, e, { glow: FL2, inner: 1, lid: SK_D, lw: 1.6 });
  eye(c, 20.4, -79.4, 3.8, 4.2, e, { glow: FL2, inner: -1, lid: SK_D, lw: 1.6 });
  // burun halkası + burun delikleri
  flat(c, blob([[23, -76], [29, -73.4], [27.6, -69.6], [22.4, -71]], true, 0.8), SK_D, 1.6);
  shade(c, el(26.4, -69, 2.4, 2.6), '#00000000', { line: 1.6, flat: true }); flat(c, el(26.4, -69, 2.2, 2.4), null, 1.7, PAL.gold);
  // ağız + dişler + dişliler (azı)
  if (e === 0) { stroke(c, [[6, -65.6], [16, -63.6], [25, -66]], 2.2, INK, true); }
  else if (e === 2) flat(c, el(15, -64.6, 3.6, 3.8), '#3A0C14', 1.6);
  else { flat(c, blob([[5, -67], [15, -64.4], [26, -67.4], [22, -60], [14, -58], [8, -61]], true, 0.8), '#3A0C14', 1.8);
    c.fillStyle = '#F4EAD2'; for (const x of [8.6, 13.4, 18.4, 23]) { c.beginPath(); c.moveTo(x - 1.9, -66.6); c.lineTo(x + 1.9, -66.4); c.lineTo(x, -61.6); c.closePath(); c.fill(); } }
  for (const x of [7.4, 22.6]) shade(c, poly([[x - 2.6, -62.6], [x + 2.4, -62.4], [x + (x < 15 ? -1 : 2), -73]]), '#F4EAD2', { line: 1.8, hi: '#fff', lo: '#B5A98A' });
};

export const hellbrute: UnitDef = {
  id: 'hellbrute', name: 'Cehennem Celladı', order: ORDER,
  parts: {
    back: part('back', [-34, -80, 2, -16], back), armB: part('armB', [-24, -76, 2, -38], armB), legB: part('legB', [-18, -36, 14, 3], leg(-9, 0.22)),
    body: part('body', [-28, -76, 30, -26], body), legF: part('legF', [-8, -36, 28, 3], leg(0, 0)), front: part('front', [-18, -38, 22, -6], front),
    foreB: part('foreB', [-10, -60, 22, -32], foreB), armF: part('armF', [-6, -80, 28, -40], armF), head: part('head', [-34, -132, 46, -54], head, 4),
    foreF: part('foreF', [6, -120, 88, -22], foreF),
  },
  style: { gait: 1.45, stride: 0.5, bob: 2.6, lean: 0.1, swing: 0.45, weight: 0.85, atk: 'overhead' },
  bounds: [-34, -120, 56, 2], portrait: [6, -86, 36], band: [8.8, -52.4, 9.6, 5],
  scale: 1.15, shadow: 25, cardExpr: 1, portraitKeep: [],
  cardPose: p => { p.aF = 0.12; p.fF = -0.25; p.br = 0.05; p.hr = -0.04; },
  live: L => {
    const k = 0.5 + 0.5 * Math.sin(L.t * 6.4);
    L.at('head'); L.glow(9.6, -79, 8, FL2, 0.3 + 0.2 * k); L.glow(20.4, -79.4, 7, FL2, 0.3 + 0.2 * k); L.glow(8, -108, 20, FL1, 0.35 + 0.2 * k);
    if (L.anim === 'attack') { const a = Math.max(0, 1 - Math.abs(L.atk - 0.52) * 5); if (a > 0.02) { const [x, y] = L.pt('foreF', ...AX([[44, 18]])[0]); L.base(); L.glow(x, y, 20, FL1, 0.7 * a); } }
  },
};
