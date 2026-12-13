// BATAKLIK GOBLİNİ (miregoblin) — küçük, hızlı, kurnaz: dev kulaklar, sarı gözler, sivri dişli sırıtış, çivili sopa.
import { PAL, INK, alpha, blob, cap, circ, darken, el, eye, flat, hatch, poly, rr, shade, sheen, spec, stroke, trim, tube, xf, type C, type Expr } from './kit';
import { FIST, HAND_B, ORDER, part } from './skel';
import type { UnitDef } from './rig';

const GREEN = '#8DBB4A', GREEN_L = '#BEE06E', GREEN_D = '#4E7B2C', LEATH = '#6B4A33', LEATH_D = '#432C20', CLOTH = '#8B7650', PATCH = '#6B3FA3', WOOD = '#8A5A36';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const CL = xf(FIST[0], FIST[1], -1.28);   // sopa ekseni

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -29, 5.2, -13, 5.6, 4.8), dm(GREEN, dim));
  shade(c, cap(5.2, -14, 6, -5.4, 4.6, 4), dm(GREEN, dim));
  shade(c, blob([[-3, -6], [8, -7], [14, -4.4], [19.4, -2.6], [19, 0.9], [-3.4, 0.9]], true, 0.5), dm(GREEN_D, dim));
  for (const x of [12.6, 15.6, 18.2]) stroke(c, [[x, -3.6], [x + 0.4, 0.6]], 1.1, alpha(INK, 0.7));
  shade(c, poly([[-1.6, -17.4], [11, -17.8], [10, -11.6], [7, -9.6], [4, -12], [0.6, -9.4], [-1, -12]]), dm(CLOTH, dim));
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-10, -34], [-12, -46], [-9, -58], [-2, -62], [7, -62.4], [12, -57], [13.4, -46], [10.6, -33], [0, -29]], true, 0.9), GREEN, { hi: GREEN_L, lo: GREEN_D });
  // deri yelek + yama
  shade(c, blob([[-10.6, -36], [-12.6, -48], [-9.4, -59], [-2, -62], [3, -62], [4, -48], [3, -36]], true, 0.8), LEATH, { tex: (cc, bb) => hatch(cc, bb, '#000', 4, 0.6, 0.8, 0.14) });
  shade(c, poly([[-8, -53], [-1, -54], [-0.6, -46], [-7.6, -45]]), PATCH, { line: 1.4 }); stroke(c, [[-7, -52], [-2, -47]], 0.9, alpha('#fff', 0.5));
  // diş kolyesi
  stroke(c, [[-6, -61.8], [0.4, -55.6], [8, -61.4]], 1.4, '#3a2a20', true);
  for (const [x, y] of [[-3.4, -58.6], [0.6, -56.4], [4.6, -58]] as const) flat(c, poly([[x - 1.2, y], [x + 1.2, y], [x, y + 3.6]]), '#F7EFD5', 1);
  // ip kemer
  shade(c, rr(-11, -38, 23.4, 4.4, 1.8), '#C9A66B', { line: 1.8 });
  shade(c, poly([[3, -40], [7.6, -40], [7.6, -34], [3, -34]]), PAL.gold, { line: 1.6, hi: PAL.goldL, lo: PAL.goldD });
};
const front = (c: C): void => {
  shade(c, poly([[-8, -34.4], [10.4, -34.8], [11.6, -21], [7.4, -17.4], [3.4, -22], [-0.6, -16.4], [-5, -21.6], [-9.4, -18]]), CLOTH, { tex: (cc, bb) => hatch(cc, bb, '#000', 4, 0.9, 0.8, 0.12) });
  shade(c, poly([[-1, -32], [6, -32.4], [6.6, -25], [-0.6, -25]]), PATCH, { line: 1.4 });
};
const back = (c: C): void => {
  shade(c, blob([[-6, -60], [-14, -58], [-18, -44], [-14, -34], [-6, -38], [-2, -48]], true, 0.8), LEATH_D);
  shade(c, blob([[-16, -52], [-22, -48], [-22, -38], [-16, -33], [-10, -38], [-10, -48]], true, 0.8), '#A58257', { tex: (cc, bb) => hatch(cc, bb, '#000', 4, 0.5, 0.8, 0.14) });
  trim(c, [[-18, -50], [-14, -47.4], [-11, -50]], 1.6, '#3a2a20', true);
  flat(c, circ(-17.6, -51, 2.6), PAL.gold, 1.2);
};
const armB = (c: C): void => { shade(c, cap(-8, -58, -3.5, -46, 3.8, 3.4), dm(GREEN, 0.22)); };
const foreB = (c: C): void => {
  shade(c, cap(-3.5, -45, 7.6, -41, 3.4, 3.2), dm(GREEN, 0.22));
  // küçük ahşap kalkan
  shade(c, circ(12.6, -40, 10), '#8F5F39', { hi: '#C28A57', lo: '#4D2F1C', line: 2.8, tex: (cc, bb) => { stroke(cc, [[bb[0], -40], [bb[2], -40]], 1, alpha(INK, 0.5)); stroke(cc, [[12.6, bb[1]], [12.6, bb[3]]], 1, alpha(INK, 0.5)); } });
  flat(c, circ(12.6, -40, 3.4), '#9A9AB8', 1.6); spec(c, 11.6, -41, 1, 0.8, 0, 0.9);
  shade(c, circ(HAND_B[0] + 6, HAND_B[1] + 1.6, 3), dm(GREEN, 0.15));
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 4.6, 4.2), GREEN, { hi: GREEN_L, lo: GREEN_D });
  shade(c, blob([[3, -57], [5, -63], [11, -64], [15, -60], [14.6, -55.6], [9, -53.4], [4.4, -54]], true, 0.8), LEATH, { tex: sheen });
  for (const [x, y] of [[6.4, -59.6], [12, -59.6]] as const) flat(c, poly([[x - 1.6, y + 1], [x, y - 3.6], [x + 1.6, y + 1]]), '#B9B8D0', 1);
};
const foreF = (c: C): void => {
  // çivili sopa
  shade(c, poly(CL([[-6, -2.6], [28, -3.4], [28, 3.4], [-6, 2.6]])), WOOD, { hi: '#B7824F', lo: '#4A2C18', line: 2.6 });
  shade(c, poly(tube(CL([[24, 0]])[0], CL([[32, -7]])[0], CL([[42, -9]])[0], CL([[54, 0]])[0], 3.6, 9.6)), WOOD, { hi: '#B7824F', lo: '#4A2C18', line: 3 });
  for (const [x, y] of [[40, -6], [47, -3], [37, 4], [45, 5], [51, 0]] as const) { const [px, py] = CL([[x, y]])[0]; flat(c, poly(CL([[x - 1.8, y + 0.6], [x + 5, y - 0.6], [x - 1.8, y - 2.4]]).map(p => p)), '#B9B8D0', 1.1); void px; void py; }
  trim(c, CL([[8, -3.4], [8, 3.4]]), 2.2, '#7A6A55', false);
  shade(c, cap(14.5, -47.5, 28.4, -54, 4, 3.8), GREEN, { hi: GREEN_L, lo: GREEN_D });
  shade(c, circ(FIST[0] + 0.6, FIST[1] + 0.2, 4.6), GREEN, { hi: GREEN_L, lo: GREEN_D });
  stroke(c, [[FIST[0] - 2, FIST[1] - 3.2], [FIST[0] - 2.6, FIST[1] + 2.4]], 1.1, alpha(INK, 0.55), true);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // uzak kulak (arkada), yakın kulak (büyük, sivri)
  shade(c, poly(tube([18, -90], [26, -96], [36, -100], [46, -96], 6.4, 0.6)), GREEN_D, { line: 2.6 });
  shade(c, poly(tube([-4, -86], [-14, -92], [-28, -96], [-42, -86], 9, 0.8)), GREEN, { hi: GREEN_L, lo: GREEN_D, line: 2.8 });
  shade(c, poly(tube([-6, -87], [-14, -91], [-26, -93], [-37, -86], 5.2, 0.4)), '#E39A9A', { line: 1.4, hi: '#FFC2C2', lo: '#B46A72' });
  flat(c, circ(-17, -80.6, 2.1), PAL.gold, 1.2);
  // büyük yuvarlak kafa
  shade(c, blob([[-2, -88], [9, -95], [22, -93], [29.4, -84], [29.8, -73], [25, -64.4], [16, -60.4], [6, -61.6], [-2, -68], [-5, -78]], true, 0.9), GREEN, { hi: GREEN_L, lo: GREEN_D });
  // burun
  shade(c, blob([[24, -82], [34, -78], [35.4, -73], [29.6, -71], [24, -73.6]], true, 0.8), '#9CCB58', { line: 2.4, hi: GREEN_L, lo: GREEN_D });
  flat(c, circ(31.6, -76.8, 1.1), '#2d4a1a', 0.8); flat(c, circ(28.6, -81, 1.4), '#6B8E2F', 1);
  // gözler: iri sarı, dikey bebekli
  eye(c, 10.4, -81, 5.6, 6.4, e, { sclera: '#FFE35A', iris: '#E8B923', pupil: '#2a1a05', inner: 1, look: 0.7, lw: 1.7, lid: GREEN_D });
  eye(c, 22, -81.4, 4.4, 5.8, e, { sclera: '#FFE35A', iris: '#E8B923', pupil: '#2a1a05', inner: -1, look: 0.7, lw: 1.7, lid: GREEN_D });
  // ağız: geniş sırıtış + dişler
  if (e === 0) { stroke(c, [[8, -69], [16, -66.2], [26, -69.4]], 2, INK, true); for (const x of [11, 22]) flat(c, poly([[x - 1.6, -67.6], [x + 1.6, -67.6], [x, -63.6]]), '#F7EFD5', 1.1); }
  else if (e === 2) { flat(c, el(17, -67, 3.4, 4), '#4a1226', 1.5); }
  else {
    flat(c, blob([[7, -70.6], [16, -66.6], [27, -70.4], [24, -63], [16, -60.4], [9, -64]], true, 0.8), '#4a1226', 1.8);
    c.save(); c.beginPath(); blob([[7, -70.6], [16, -66.6], [27, -70.4], [24, -63], [16, -60.4], [9, -64]], true, 0.8)(c); c.clip();
    c.fillStyle = '#F7EFD5'; for (const x of [10, 14.6, 19.4, 24]) { c.beginPath(); c.moveTo(x - 2, -71); c.lineTo(x + 2, -71); c.lineTo(x, -65.4); c.closePath(); c.fill(); }
    c.fillStyle = '#E26A8C'; c.beginPath(); c.ellipse(16.6, -61, 5, 3, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }
  for (const x of [8.6, 24.4]) flat(c, poly([[x - 1.8, -63.4], [x + 1.8, -63.4], [x, -69.4]]), '#F7EFD5', 1.3);
  // saç tutamı + yama bandana
  shade(c, blob([[0, -90], [8, -99], [20, -98], [27, -90], [18, -92], [8, -91]], true, 0.7), PATCH, { line: 2.2, hi: '#9B66D6', lo: '#3E1F6C' });
  for (const [x, y] of [[6, -100], [12, -103], [18, -100]] as const) stroke(c, [[x, y + 3], [x + 1.4, y - 3]], 2.2, '#2B1B3C');
};

export const miregoblin: UnitDef = {
  id: 'miregoblin', name: 'Bataklık Goblini', order: ORDER,
  parts: {
    back: part('back', [-28, -64, 2, -28], back), armB: part('armB', [-14, -64, 2, -40], armB), legB: part('legB', [-16, -34, 12, 3], leg(-9, 0.22)),
    body: part('body', [-18, -68, 20, -26], body), legF: part('legF', [-6, -34, 26, 3], leg(0, 0)), front: part('front', [-14, -38, 18, -12], front),
    foreB: part('foreB', [-10, -56, 28, -26], foreB), armF: part('armF', [-2, -70, 24, -40], armF), head: part('head', [-54, -112, 50, -56], head, 4),
    foreF: part('foreF', [6, -116, 90, -20], foreF),
  },
  style: { gait: 2.5, stride: 0.62, bob: 2.6, lean: 0.12, swing: 0.7, weight: 0.1, atk: 'club', crouch: 3, kw: [-70, -150], ks: [20, 62] },
  bounds: [-46, -112, 60, 2], portrait: [-3, -80, 46], band: [8.4, -52.4, 9, 4.6],
  scale: 0.8, shadow: 18, cardExpr: 3,
  cardPose: p => { p.aF = -0.1; p.fF = -0.25; p.br = 0.05; },
};
