// MÜHÜR BÜYÜCÜSÜ (sigil_mage) — yaşlı büyücü: devasa sivri şapka, uzun sakal, altın şeritli mor cüppe, parlayan küreli asa.
import { PAL, alpha, blob, cap, circ, darken, el, eye, flat, glow, hatch, poly, rr, shade, sheen, spec, stroke, trim, tube, type C, type Expr } from './kit';
import { FIST, HAND_B, part } from './skel';
import type { Slot, UnitDef } from './rig';

const ROBE = '#6A33B0', ROBE_D = '#3C1C6C', SKIN = '#E6B592', BEARD = '#F3EEF8', BEARD_D = '#B7AECA', WOOD = '#7A4C30';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const ORB: [number, number] = [FIST[0] + 2, -108];

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.5, -10, 4.4, 4), dm(ROBE_D, dim));
  shade(c, blob([[-2.6, -8], [8, -8.6], [13, -5.6], [20, -3.4], [19.4, 0.8], [-3.2, 0.8]], true, 0.5), dm('#5A3A2B', dim));
  trim(c, [[13, -5.2], [17.6, -2.4]], 1.4, dm(PAL.gold, dim), false);
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-10, -61], [-3, -65], [8, -65], [13.6, -59], [15.4, -44], [19.6, -24], [22, -9], [10, -4.6], [-5, -5], [-20, -8], [-19, -24], [-13.6, -44]], true, 0.8), ROBE,
    { tex: (cc, bb) => { hatch(cc, bb, '#000', 6, 1.35, 0.9, 0.1); stroke(cc, [[-8, -40], [-12, -22], [-14, -9]], 1.2, alpha(ROBE_D, 0.8), true); stroke(cc, [[6, -38], [9, -22], [8, -8]], 1.2, alpha(ROBE_D, 0.8), true); } });
  // etek şeridi (altın + üçgen desen)
  shade(c, poly([[-19.6, -11], [22.4, -11.4], [22, -7.4], [-20, -7.2]]), PAL.gold, { line: 1.8, hi: PAL.goldL, lo: PAL.goldD });
  for (let x = -17; x < 21; x += 6) flat(c, poly([[x, -10.6], [x + 3, -7.6], [x + 6, -10.8]]), PAL.purD, 0.9);
  trim(c, [[2, -62], [4.4, -44], [7.4, -22], [9.4, -9]], 2, PAL.gold, true);
  // yaka
  shade(c, blob([[-8, -64], [-4, -60], [10, -60], [14, -64], [5, -68]], true, 0.8), ROBE_D);
  trim(c, [[-9, -58], [-1, -62], [10, -62], [15, -57]], 1.8, PAL.gold);
  // kemer + mühür taşı
  shade(c, rr(-14.6, -42, 30, 6, 2.4), '#E8B535', { line: 2.2, hi: PAL.goldL, lo: PAL.goldD });
  glow(c, 3, -39, 9, PAL.glowP, 0.55);
  shade(c, poly([[3, -43.4], [6.6, -39], [3, -34.6], [-0.6, -39]]), PAL.pur, { line: 1.7, hi: PAL.purL, lo: PAL.purD });
  spec(c, 2, -40, 1, 0.8, -0.5, 0.9);
};
const front = (c: C): void => {
  shade(c, poly([[6, -36], [12, -36.4], [13.6, -20], [11, -15.4], [8, -20], [5, -14.6], [4, -22]]), PAL.crim, { hi: PAL.crimL, lo: PAL.crimD, line: 2 });
  flat(c, circ(9, -26, 2.3), PAL.gold, 1.2);
};
const back = (c: C): void => {
  shade(c, blob([[-3, -62], [-12, -60], [-18, -46], [-21, -26], [-18, -18], [-12, -24], [-6, -17], [-2, -30], [-1, -48]], true, 0.6), ROBE_D);
};
const armB = (c: C): void => {
  shade(c, cap(-8, -58, -3.5, -46, 5.4, 5), dm(ROBE, 0.2));
};
const foreB = (c: C): void => {
  shade(c, blob([[-3.6, -50], [3, -49], [10.4, -45.6], [11.6, -37], [4, -36], [-3.6, -40.4]], true, 0.7), dm(ROBE, 0.2));
  trim(c, [[9.2, -47], [10.4, -38]], 2, dm(PAL.gold, 0.2), false);
  shade(c, circ(HAND_B[0] + 3.6, HAND_B[1] + 0.4, 3.6), dm(SKIN, 0.12));
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 5.8, 5.2), ROBE);
  shade(c, blob([[1.8, -58], [4.4, -64.4], [11, -65.6], [16, -61.4], [16.2, -56], [10, -52], [3.6, -53]], true, 0.8), ROBE_D, { tex: sheen });
  trim(c, [[3.2, -57], [9.6, -54.4], [15, -57]], 1.5, PAL.gold);
};
const foreF = (c: C): void => {
  // asa: tahta gövde + altın halka + küre
  const sx = FIST[0] + 2;
  shade(c, poly([[sx - 1.8, -5], [sx + 1.8, -5], [sx + 2.4, -98], [sx - 2.4, -98]]), WOOD, { hi: '#B07A52', lo: '#46281A', line: 2.4 });
  for (const y of [-34, -66]) trim(c, [[sx - 2.6, y], [sx + 2.6, y]], 1.6, PAL.gold, false);
  shade(c, poly([[sx - 6, -97], [sx + 6, -97], [sx + 4, -101], [sx - 4, -101]]), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  glow(c, ORB[0], ORB[1], 22, PAL.glowP, 0.55);
  shade(c, circ(ORB[0], ORB[1], 8.2), '#B05CF5', { hi: '#E6BBFF', lo: '#5B2A9C', line: 2.6 });
  stroke(c, [[ORB[0] - 5, ORB[1] + 1], [ORB[0], ORB[1] - 3], [ORB[0] + 5, ORB[1] + 1]], 1.2, alpha('#fff', 0.7), true);
  spec(c, ORB[0] - 3, ORB[1] - 3.4, 2.6, 1.8, -0.7, 0.9);
  for (const a of [-2.3, -0.84, 0.7, 2.4]) { const x = ORB[0] + 9 * Math.cos(a), y = ORB[1] + 9 * Math.sin(a); shade(c, poly([[x, y], [x + 4 * Math.cos(a + 0.4), y + 4 * Math.sin(a + 0.4)], [x + 6.4 * Math.cos(a), y + 6.4 * Math.sin(a)], [x + 4 * Math.cos(a - 0.4), y + 4 * Math.sin(a - 0.4)]]), PAL.gold, { line: 1.5, hi: PAL.goldL, lo: PAL.goldD }); }
  shade(c, blob([[14, -52], [22, -49], [29, -50], [31, -57], [24, -58], [16, -56.4]], true, 0.7), ROBE);
  trim(c, [[27.6, -50], [28.6, -57]], 2.2, PAL.gold, false);
  shade(c, circ(FIST[0] + 3.4, FIST[1] + 0.6, 4.2), SKIN);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // yüz
  shade(c, blob([[0, -88], [9, -90], [19, -88], [24, -81], [24, -73], [20, -65], [12, -62], [3, -66], [-2, -74], [-2, -82]], true, 0.9), SKIN, { hi: '#FFD9BB', lo: '#A9704F' });
  // kulak + büyük burun
  shade(c, poly(tube([-1, -78], [-6, -80], [-9, -84], [-8, -90], 2.8, 0.4)), SKIN, { line: 2 });
  shade(c, blob([[19, -80], [27, -77], [29.6, -72], [25, -68.4], [19.4, -70]], true, 0.8), '#E9A084', { line: 2.2, hi: '#FFC6A6', lo: '#B2664F' });
  // gözler
  eye(c, 9, -79, 3.4, 3.9, e, { iris: '#4F7BE0', inner: 1, look: 0.6, lw: 1.4, lid: SKIN });
  eye(c, 18.2, -79.2, 2.8, 3.6, e, { iris: '#4F7BE0', inner: -1, look: 0.6, lw: 1.4, lid: SKIN });
  // kalın beyaz kaşlar
  const bt = e === 1 ? 2.6 : e === 2 ? -1.2 : e === 3 ? -2 : 0.4;
  shade(c, blob([[3.4, -86.4 + bt * 0.4], [9, -88.6 + bt * 0.2], [14.4, -84.6 - bt], [8, -83.4], [3.6, -83.2]], true, 0.7), BEARD, { line: 1.8, hi: '#fff', lo: BEARD_D });
  shade(c, blob([[16, -85.4 - bt], [21, -87 + bt * 0.2], [25, -85 + bt * 0.4], [21, -82.4], [16.6, -82.6]], true, 0.7), BEARD, { line: 1.8, hi: '#fff', lo: BEARD_D });
  // sakal + bıyık
  shade(c, blob([[-1.6, -76], [6, -68], [16, -69], [25, -73], [26, -64], [21, -52], [14, -41.6], [9, -37], [4, -44], [-2, -56], [-4, -68]], true, 0.8), BEARD,
    { hi: '#fff', lo: BEARD_D, tex: (cc) => { stroke(cc, [[12, -66], [11, -52], [11, -42]], 1.1, alpha(BEARD_D, 0.9), true); stroke(cc, [[5, -62], [3, -52], [5, -44]], 1.1, alpha(BEARD_D, 0.9), true); stroke(cc, [[19, -62], [20, -54], [16, -46]], 1.1, alpha(BEARD_D, 0.9), true); } });
  shade(c, blob([[6, -70], [14, -67.6], [23, -70], [26, -66.6], [19, -64], [10, -64.4]], true, 0.7), BEARD, { line: 1.9, hi: '#fff', lo: BEARD_D });
  if (e === 1 || e === 3) { flat(c, el(14.6, e === 3 ? -61.4 : -62.2, 3.4, e === 3 ? 3 : 2.2), '#4a1226', 1.4); }
  // şapka: kenar + koni (arkaya kıvrık uç)
  shade(c, el(7.6, -89, 27.6, 6.4, -0.06), PAL.purD, { hi: PAL.pur, lo: '#2A1250', line: 3 });
  shade(c, poly([...tube([-8, -92], [-10, -108], [-6, -124], [-24, -134], 14.6, 1.4)]), '#7B3FC9', { hi: '#A874EE', lo: '#3E1B72', line: 3, tex: (cc, bb) => hatch(cc, bb, '#000', 6, 0.5, 0.9, 0.08) });
  shade(c, blob([[-17, -128], [-26, -132], [-34, -126], [-31, -121], [-24, -124]], true, 0.7), '#7B3FC9', { line: 2.4 });
  shade(c, poly([[-7.4, -92.4], [22, -91], [21.6, -85.6], [-7.8, -87.4]]), PAL.gold, { line: 2.2, hi: PAL.goldL, lo: PAL.goldD });
  shade(c, poly([[8, -94], [11.4, -87], [8, -80.8], [4.6, -87]]), '#B05CF5', { line: 1.8, hi: '#E6BBFF', lo: '#5B2A9C' });
};

export const sigil_mage: UnitDef = {
  id: 'sigil_mage', name: 'Mühür Büyücüsü',
  order: ['back', 'armB', 'legB', 'legF', 'body', 'front', 'foreB', 'armF', 'head', 'foreF'] as Slot[],
  parts: {
    back: part('back', [-26, -66, 2, -14], back), armB: part('armB', [-16, -66, 2, -40], armB), legB: part('legB', [-14, -34, 14, 3], leg(-9, 0.22)),
    legF: part('legF', [-6, -34, 26, 3], leg(0, 0)), body: part('body', [-26, -72, 28, -2], body), front: part('front', [-4, -40, 18, -10], front),
    foreB: part('foreB', [-10, -56, 18, -32], foreB), armF: part('armF', [-2, -72, 24, -40], armF), head: part('head', [-44, -142, 36, -34], head, 4),
    foreF: part('foreF', [8, -128, 46, -2], foreF),
  },
  style: { gait: 1.5, stride: 0.38, bob: 2.4, lean: 0.04, swing: 0.28, weight: 0.3, atk: 'cast', kw: [-42, -8], ks: [-8, 38] },
  bounds: [-30, -134, 36, 2], portrait: [8, -80, 34], band: [8.8, -52.6, 9, 4.6],
  scale: 0.95, shadow: 21, cardExpr: 1, portraitKeep: ['foreF'],
  cardPose: p => { p.aF = -0.15; p.fF = 0.1; p.dw = 1; },
  live: L => {
    const c = L.c, [ox, oy] = L.pt('foreF', ORB[0], ORB[1]);
    const k = 0.5 + 0.35 * L.p.gl + (L.anim === 'attack' ? L.p.gl * 0.6 : 0);
    L.glow(ox, oy, 17 + 5 * k, PAL.glowP, 0.45 + 0.4 * k);
    const s = L.p.dw;
    if (s > 0.05 && (L.anim === 'attack' || L.card)) {
      // mühür halkası: dönen rün çemberi
      const cx = ox + 20, cy = oy + 6, R = 15 * (0.55 + 0.45 * s), rot = L.t * 2.4 + L.atk * 6;
      c.save(); c.translate(cx, cy); c.scale(0.55, 1); c.rotate(rot); c.globalAlpha = Math.min(1, s);
      c.lineWidth = 2.2; c.strokeStyle = alpha(PAL.glowP, 0.95); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 1.2; c.strokeStyle = alpha(PAL.goldL, 0.95); c.beginPath(); c.arc(0, 0, R * 0.74, 0, Math.PI * 2); c.stroke();
      c.fillStyle = alpha(PAL.goldL, 0.95); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.arc(R * 0.88 * Math.cos(a), R * 0.88 * Math.sin(a), 1.7, 0, Math.PI * 2); c.fill(); }
      c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; c.lineTo(R * 0.7 * Math.cos(a), R * 0.7 * Math.sin(a)); } c.closePath(); c.lineWidth = 1.3; c.strokeStyle = alpha('#fff', 0.8); c.stroke();
      c.restore();
    }
  },
};
