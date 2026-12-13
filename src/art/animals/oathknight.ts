// YEMİNLİ ŞÖVALYE (oathknight) — ağır zırhlı tank: gümüş plaka, kızıl armalı tabard, kapalı büyük miğfer, kule kalkanı, savaş çekici.
import { PAL, INK, alpha, blob, cap, circ, darken, flat, glow, glowEye, hatch, poly, rivet, rr, shade, sheen, spec, stroke, trim, xf, type C, type Expr } from './kit';
import { FIST, ORDER, part } from './skel';
import type { UnitDef } from './rig';

const ST = '#8E8CAD', ST_D = '#53507A', ST_L = '#DAD8F2', CR = '#B5263D', CR_D = '#701329', CR_L = '#EE6479';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const HM = xf(FIST[0] + 0.6, FIST[1], -1.36);   // çekiç ekseni

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.6, -15, 7.6, 6.8), dm(ST_D, dim), { tex: sheen });
  shade(c, blob([[-2.4, -22], [11.6, -22], [10.4, -7.4], [7.6, -4.6], [0.2, -4.6], [-1.4, -8]], true, 0.6), dm(ST, dim), { tex: sheen });
  shade(c, circ(5.2, -19.6, 6.4), dm(ST_L, dim)); flat(c, circ(5.2, -19.6, 2.6), dm(PAL.gold, dim), 1.3);
  shade(c, poly([[8.4, -24], [13.4, -26], [10.6, -19.4]]), dm(ST_L, dim), { line: 1.8 });
  shade(c, blob([[-4.2, -9], [9, -9.6], [14.4, -6.4], [19.4, -2.8], [18.8, 1], [-5, 1]], true, 0.55), dm(ST_D, dim), { tex: sheen });
  trim(c, [[13.6, -6.6], [16.6, -2.4]], 1.5, dm(PAL.gold, dim), false);
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-16, -35], [-18.4, -48], [-14.4, -60.4], [-4, -65.4], [9, -65.6], [17.4, -60], [19.6, -48], [16.6, -34], [0, -29]], true, 0.9), ST, { tex: (cc, bb) => { sheen(cc, bb); hatch(cc, bb, '#000', 6, -0.8, 0.8, 0.07); } });
  shade(c, blob([[-8, -67.6], [-5, -61], [10, -61], [14, -67.6], [4, -71]], true, 0.8), ST_D, { tex: sheen });
  trim(c, [[-14.6, -59.6], [-3, -64], [9.6, -64], [17.4, -59]], 2.2, PAL.gold);
  stroke(c, [[3.4, -62], [4, -50], [3.4, -38]], 1.5, alpha(INK, 0.5), true);
  shade(c, rr(-17.6, -38.6, 36, 7.6, 2.6), '#4A2C33');
  shade(c, rr(5.4, -39.6, 10.4, 9.6, 2.2), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  glow(c, 10.6, -34.8, 7, PAL.glowP, 0.5); flat(c, poly([[10.6, -38], [13.4, -34.8], [10.6, -31.6], [7.8, -34.8]]), PAL.pur, 1.2);
};
const front = (c: C): void => {
  shade(c, poly([[-4, -34], [15.6, -34.4], [16.6, -12], [10.4, -7.6], [4, -12], [-2.6, -9], [-3.6, -14]]), CR, { hi: CR_L, lo: CR_D, tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.09) });
  trim(c, [[-3.4, -13.4], [3.6, -10.6], [10.4, -9], [16, -12.6]], 1.6, PAL.gold, true);
  // arma: altın güneş
  shade(c, circ(6.6, -24, 6.4), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD }); flat(c, circ(6.6, -24, 2.8), CR_D, 1.2);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; stroke(c, [[6.6 + 7.4 * Math.cos(a), -24 + 7.4 * Math.sin(a)], [6.6 + 9.4 * Math.cos(a), -24 + 9.4 * Math.sin(a)]], 1.4, PAL.gold); }
  shade(c, poly([[-12, -34.6], [-3, -35], [-3.4, -26], [-8, -22], [-12.6, -26]]), ST_D, { tex: sheen });
};
const back = (c: C): void => {
  shade(c, blob([[-3, -64], [-14, -62], [-22, -48], [-26, -28], [-23, -14], [-17, -18], [-13, -10], [-9, -19], [-5, -12], [-2, -26], [-0.6, -44]], true, 0.5), CR, { hi: CR_L, lo: CR_D, tex: (cc, bb) => { hatch(cc, bb, '#000', 6, 1.3, 0.9, 0.1); stroke(cc, [[-8, -60], [-13, -40], [-15, -20]], 1.4, alpha(CR_D, 0.8), true); stroke(cc, [[-17, -54], [-21, -38], [-20, -22]], 1.2, alpha(CR_D, 0.7), true); } });
};
const armB = (c: C): void => {
  shade(c, cap(-8, -58, -3.5, -45, 6.2, 5.4), dm(ST_D, 0.12));
  shade(c, blob([[-17, -58], [-13, -68], [-4, -69], [-1.4, -60], [-4.4, -53], [-14, -53]], true, 0.8), dm(ST, 0.14), { tex: sheen });
  trim(c, [[-15.4, -57], [-8.6, -54], [-2.6, -57.4]], 1.8, dm(PAL.gold, 0.15));
};
const foreB = (c: C): void => {
  shade(c, cap(-3.5, -45, 7.8, -40.6, 4.6, 4.2), dm(ST_D, 0.1));
  // kule kalkan
  const S: [number, number][] = [[6, -66], [26, -66], [29.6, -58], [29, -30], [17.4, -9], [6, -30], [5, -58]];
  shade(c, blob(S, true, 0.35), ST, { line: 3.4, hi: ST_L, lo: ST_D, tex: sheen });
  shade(c, blob([[9, -62.6], [24.6, -62.6], [26.4, -56], [25.8, -32], [17.4, -15.6], [9.2, -32], [8.4, -56]], true, 0.35), CR, { line: 2.2, hi: CR_L, lo: CR_D, tex: (cc, bb) => hatch(cc, bb, '#000', 6, 0.8, 0.8, 0.09) });
  stroke(c, [[17.4, -62], [17.4, -17]], 1.6, alpha(PAL.gold, 0.9)); stroke(c, [[8.6, -48], [26, -48]], 1.6, alpha(PAL.gold, 0.9));
  glow(c, 17.4, -47, 12, PAL.glowP, 0.5);
  shade(c, circ(17.4, -47, 6.2), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  shade(c, poly([[17.4, -52], [20.4, -47], [17.4, -42], [14.4, -47]]), PAL.pur, { line: 1.5, hi: PAL.purL, lo: PAL.purD }); spec(c, 16.4, -48, 1, 0.8, -0.5, 0.9);
  for (const [x, y] of [[9, -62], [25.4, -62], [10, -40], [24.4, -40]] as const) rivet(c, x, y, 1.3, PAL.goldL);
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 6.2, 5.4), ST_D, { tex: sheen });
  shade(c, blob([[-0.6, -57], [1.4, -66.6], [10, -70], [18.4, -66], [19.6, -57], [14, -51], [4, -51.6]], true, 0.8), ST, { tex: sheen });
  shade(c, blob([[1.6, -59], [3.2, -64], [10, -66.4], [16, -63.6], [17, -59]], true, 0.8), ST_L, { tex: sheen });
  trim(c, [[0.6, -56.6], [9.6, -53.4], [18.6, -57]], 2, PAL.gold);
  shade(c, poly([[10, -69.6], [13.4, -79], [16, -67.6]]), ST_L, { line: 2.2 });
  rivet(c, 4.6, -60.6, 1.4); rivet(c, 14.6, -60.6, 1.4);
};
const foreF = (c: C): void => {
  // savaş çekici: sap + dev baş
  shade(c, poly(HM([[-8, -2.4], [32, -2.8], [32, 2.8], [-8, 2.4]])), '#6B472F', { hi: '#A8744A', lo: '#3E2618', line: 2.4 });
  trim(c, HM([[0, -3], [0, 3]]), 2, PAL.gold, false);
  shade(c, poly(HM([[28, -11], [47, -11], [47, 11], [28, 11]])), ST, { line: 3, hi: ST_L, lo: ST_D, tex: sheen });
  shade(c, poly(HM([[25.6, -12.4], [29, -12.4], [29, 12.4], [25.6, 12.4]])), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  shade(c, poly(HM([[46, -11], [47, -11], [47, 11], [46, 11]])), ST_D);
  shade(c, poly(HM([[46.6, -4.4], [56, 0], [46.6, 4.4]])), ST_L, { line: 2.2 });
  rivet(c, ...HM([[31, -7]])[0], 1.4); rivet(c, ...HM([[31, 7]])[0], 1.4); rivet(c, ...HM([[43, -7]])[0], 1.4); rivet(c, ...HM([[43, 7]])[0], 1.4);
  shade(c, cap(14.5, -47.5, 28.4, -54, 5.2, 4.8), ST_D, { tex: sheen });
  trim(c, [[20.4, -53], [21.8, -46.4]], 1.6, PAL.gold, false);
  shade(c, circ(FIST[0] + 0.4, FIST[1] + 0.2, 5.8), ST, { tex: sheen });
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // tüy (kızıl)
  shade(c, blob([[-8, -100], [-18, -104], [-30, -98], [-34, -86], [-24, -92], [-14, -92], [-4, -94]], true, 0.7), CR, { line: 2.6, hi: CR_L, lo: CR_D });
  shade(c, blob([[-4, -102], [-12, -110], [-24, -110], [-32, -102], [-20, -102], [-10, -100]], true, 0.7), CR_D, { line: 2.4 });
  // miğfer gövdesi
  shade(c, blob([[-12, -70], [-14.4, -86], [-8, -99], [6, -104.4], [18, -100], [25.4, -90], [26.4, -76], [22, -63], [12, -59.6], [0, -62]], true, 0.9), ST, { tex: (cc, bb) => { sheen(cc, bb); hatch(cc, bb, '#000', 6, -0.8, 0.8, 0.06); } });
  shade(c, blob([[-12, -70], [-14, -84], [-8, -96], [-2, -98], [-2, -66]], true, 0.8), ST_D, { tex: sheen });
  // kret
  shade(c, blob([[-6, -103], [6, -108.4], [20, -104], [24, -98], [10, -100]], true, 0.7), PAL.gold, { line: 2.2, hi: PAL.goldL, lo: PAL.goldD });
  // göz yarığı
  shade(c, poly([[4, -86], [27, -86.4], [27, -74], [4, -74.6]]), '#1A1424', { line: 2.4, flat: true });
  glowEye(c, 11.4, -80.4, 3.8, 3.4, e, '#FFC94A', 1); glowEye(c, 21, -80.6, 3.4, 3.2, e, '#FFC94A', -1);
  // dikey çubuk + nefes delikleri
  shade(c, poly([[14.6, -90], [18, -90], [18, -60.6], [14.6, -60.6]]), ST_D, { line: 2, tex: sheen });
  for (const y of [-69, -65]) for (const x of [20, 24]) flat(c, circ(x, y, 0.9), '#1A1424', 0.5, '#1A1424');
  trim(c, [[-10, -73], [-4, -61.6]], 1.6, PAL.gold, false);
  rivet(c, 0, -90, 1.4); rivet(c, 22, -95, 1.4);
};

export const oathknight: UnitDef = {
  id: 'oathknight', name: 'Yeminli Şövalye', order: ORDER,
  parts: {
    back: part('back', [-34, -70, 2, -8], back), armB: part('armB', [-24, -78, 2, -40], armB), legB: part('legB', [-18, -36, 14, 3], leg(-9, 0.22)),
    body: part('body', [-26, -78, 28, -22], body), legF: part('legF', [-8, -36, 26, 3], leg(0, 0)), front: part('front', [-18, -38, 22, -4], front),
    foreB: part('foreB', [-10, -74, 40, -4], foreB), armF: part('armF', [-6, -88, 28, -40], armF), head: part('head', [-42, -118, 40, -54], head, 4),
    foreF: part('foreF', [6, -116, 80, -22], foreF),
  },
  style: { gait: 1.2, stride: 0.34, bob: 1.8, lean: 0.03, swing: 0.3, weight: 0.95, atk: 'overhead', ks: [20, 62] },
  bounds: [-34, -118, 58, 2], portrait: [4, -84, 36], band: [8.8, -52.4, 9.4, 4.8],
  scale: 1.2, shadow: 26, cardExpr: 1, portraitKeep: [],
  cardPose: p => { p.aF = 0.15; p.fF = -0.3; p.br = 0.02; },
  live: L => { L.at('body'); L.glow(10.6, -34.8, 7, PAL.glowP, 0.2 + 0.2 * L.p.gl); },
};
