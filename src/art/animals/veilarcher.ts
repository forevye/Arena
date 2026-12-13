// PEÇE OKÇUSU (veilarcher) — kapüşonlu, peçeli menzilli okçu. Mor pelerin, kemik sapı altın yay, kızıl telekli oklar.
import { PAL, INK, alpha, blob, cap, circ, darken, eye, flat, glow, hatch, poly, rr, shade, sheen, stroke, trim, tube, xf, type C, type Expr, type Pt } from './kit';
import { setB, setF } from './motion';
import { HAND_B, ORDER, part } from './skel';
import type { UnitDef } from './rig';

const HOOD = '#7140AB', CLOTH = '#40295F', LEATH = '#7A4E3A', LEATH_D = '#4A2E27', SKIN = '#EBC8AB', VEIL = '#9560D8';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const GRIP: Pt = [37.5, -58];            // yay eli: kol uzatılmış (yüzden uzak)
const BOW = xf(GRIP[0], GRIP[1], -0.36);
const TIP1: Pt = BOW([[-8, -33]])[0], TIP2: Pt = BOW([[-8, 33]])[0];

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.5, -14, 5, 4.4), dm(CLOTH, dim));
  shade(c, blob([[-0.6, -22], [9.2, -22], [8.4, -7], [6.8, -4], [0.2, -4], [-0.2, -8]], true, 0.6), dm(LEATH, dim));
  trim(c, [[-0.4, -21.5], [4.6, -19.6], [9.2, -21.4]], 2, dm(PAL.gold, dim));
  shade(c, blob([[-3, -8], [8, -8.4], [13, -5.4], [18.4, -2.2], [17.6, 0.9], [-3.6, 0.9]], true, 0.5), dm(LEATH_D, dim));
  c.restore();
};
const body = (c: C): void => {
  shade(c, blob([[-11, -34], [-12.6, -46], [-10, -58], [-2, -63], [7, -63.5], [12.6, -58], [13.6, -46], [11.4, -33], [0, -29.5]], true, 0.9), HOOD, { tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.09) });
  shade(c, blob([[-5, -64], [-3, -59], [8, -59], [11, -64], [4, -67]], true, 0.8), CLOTH);
  c.save(); c.beginPath(); stroke(c, [[-9, -61], [1, -48], [11, -35]], 5.4, INK); stroke(c, [[-9, -61], [1, -48], [11, -35]], 3.4, LEATH); c.restore();
  stroke(c, [[-8, -61.6], [1.6, -48.6], [10.6, -36]], 0.9, alpha('#fff', 0.35));
  shade(c, rr(-12.4, -38, 26, 6, 2.4), LEATH_D);
  shade(c, poly([[2.4, -38.6], [7.4, -38.6], [7.4, -32.4], [2.4, -32.4]]), PAL.gold, { line: 1.8, hi: PAL.goldL, lo: PAL.goldD });
  flat(c, circ(4.9, -35.5, 1.4), PAL.pur, 1);
};
const front = (c: C): void => {
  shade(c, poly([[-10, -34], [13, -34.4], [15.4, -20], [11, -23.6], [7, -17], [2, -23], [-3.4, -16.4], [-7, -23], [-11.4, -19]]), HOOD, { tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.09) });
  trim(c, [[-10.6, -33.8], [1, -32.8], [13.6, -34]], 1.6, PAL.gold, false);
};
const back = (c: C): void => {
  shade(c, blob([[-3, -62], [-12, -60], [-17, -48], [-19, -34], [-14, -27], [-10, -33], [-6, -27], [-3, -36], [-1, -50]], true, 0.6), CLOTH);
  // sadak + oklar
  for (const [x, y, a] of [[-11, -70, -0.34], [-7.6, -72, -0.18], [-14.4, -66, -0.5]] as const) {
    const P = xf(x, y, a);
    flat(c, poly(P([[-1, 0], [1, 0], [1, 14], [-1, 14]])), '#E8D8B4', 1.2);
    shade(c, poly(P([[-3.8, -2], [0, -9], [3.8, -2], [0, 3]])), PAL.crim, { line: 1.6, hi: PAL.crimL, lo: PAL.crimD });
  }
  const Q = xf(-10, -50, -0.38);
  shade(c, poly(Q([[-5.6, -15], [5.6, -15], [4.4, 17], [-4.4, 17]])), LEATH, { tex: (cc, bb) => hatch(cc, bb, '#000', 4, 0.5, 0.8, 0.12) });
  trim(c, Q([[-5.6, -13], [5.6, -13]]), 1.8, PAL.gold, false); trim(c, Q([[-4.6, 12], [4.6, 12]]), 1.6, PAL.gold, false);
  shade(c, poly(Q([[-4, 17], [4, 17], [2.8, 21], [-2.8, 21]])), LEATH_D);
};
const armB = (c: C): void => {
  shade(c, cap(-8, -58, -3.5, -46, 4.8, 4.2), dm(HOOD, 0.2));
  trim(c, [[-9.6, -52.4], [-3.6, -50.2]], 1.4, dm(PAL.gold, 0.2), false);
};
const foreB = (c: C): void => {
  shade(c, cap(-3.5, -45, 7.4, -40.8, 3.8, 3.4), dm(LEATH, 0.1));
  trim(c, [[0.8, -44.4], [1.8, -38.6]], 1.4, dm(PAL.gold, 0.1), false);
  shade(c, circ(HAND_B[0], HAND_B[1], 3.7), dm(LEATH_D, 0.05));
};
const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 5.2, 4.6), HOOD);
  shade(c, blob([[1.6, -58], [4, -64.4], [10.6, -65.4], [15.4, -61.4], [15.6, -56], [10, -52.6], [3.8, -53]], true, 0.8), CLOTH, { tex: sheen });
  trim(c, [[3.2, -57], [9.4, -54.6], [14.6, -57]], 1.5, PAL.gold);
};
const foreF = (c: C): void => {
  // yay (kemik sap, altın uçlar) — yay yukarı/aşağı kollar
  shade(c, poly(tube(BOW([[0, -4]])[0], BOW([[5, -12]])[0], BOW([[3, -25]])[0], TIP1, 2.6, 0.9)), '#8A5A3A', { hi: '#C58A58', lo: '#4A2E22', line: 2.4 });
  shade(c, poly(tube(BOW([[0, 4]])[0], BOW([[5, 12]])[0], BOW([[3, 25]])[0], TIP2, 2.6, 0.9)), '#8A5A3A', { hi: '#C58A58', lo: '#4A2E22', line: 2.4 });
  flat(c, circ(TIP1[0], TIP1[1], 2), PAL.gold, 1.4); flat(c, circ(TIP2[0], TIP2[1], 2), PAL.gold, 1.4);
  shade(c, cap(14.5, -47.5, 37.5, -58, 4.6, 4.2), LEATH);
  trim(c, [[22.4, -55.4], [24.2, -48.4]], 1.5, PAL.gold, false);
  shade(c, poly(BOW([[-2, -6], [2, -6], [2, 6], [-2, 6]])), PAL.pur, { line: 2, hi: PAL.purL, lo: PAL.purD });
  shade(c, circ(GRIP[0], GRIP[1], 4.6), LEATH_D);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  shade(c, poly(tube([-6, -92], [-15, -95], [-24, -88], [-27, -73], 6.6, 0.8)), HOOD, { line: 2.8 });
  shade(c, poly(tube([-1, -83], [-6, -86], [-11, -91], [-15, -98], 2.6, 0.3)), SKIN, { line: 2 });
  shade(c, blob([[1, -88], [11, -90], [19.6, -87], [23.6, -80.4], [23.4, -73], [19, -66.4], [12, -63.6], [5, -65.6], [-0.6, -72], [-0.6, -81]], true, 0.9), SKIN, { hi: '#FFE4CC', lo: '#B98467' });
  eye(c, 8.6, -80, 4.7, 5.6, e, { iris: '#9A4DF0', pupil: '#2a1040', inner: 1, look: 0.6, lw: 1.6, lid: HOOD });
  eye(c, 18.8, -80.3, 3.8, 5.1, e, { iris: '#9A4DF0', pupil: '#2a1040', inner: -1, look: 0.6, lw: 1.6, lid: HOOD });
  // peçe
  shade(c, blob([[0.6, -74.6], [8, -73.2], [16, -74], [24, -75.4], [23.4, -68], [17, -62.4], [9.6, -60.4], [2.4, -63.8]], true, 0.6), VEIL, { hi: '#C49CF2', lo: '#5A2F96', line: 2.2 });
  trim(c, [[1.6, -64.2], [9.6, -61.4], [17.2, -63], [23, -68.6]], 1.4, PAL.gold, true);
  stroke(c, [[10.4, -70.4], [15.4, -71]], 1, alpha('#2a1040', 0.5), true);
  // kapüşon
  shade(c, blob([[-10.4, -70], [-14.6, -83], [-9.6, -97], [3, -105], [16.6, -103], [25, -95], [26, -87], [21, -91.4], [12, -93.6], [4, -92.6], [-2, -87], [-4.6, -77]], true, 0.85), HOOD, { tex: (cc, bb) => hatch(cc, bb, '#000', 5, 1.2, 0.8, 0.1) });
  trim(c, [[-3.4, -83], [0, -90], [8, -93.4], [17, -92.4], [24.6, -88]], 2, PAL.gold);
  flat(c, circ(21.5, -93.8, 1.7), PAL.pur, 1);
};

export const veilarcher: UnitDef = {
  id: 'veilarcher', name: 'Peçe Okçusu', order: ORDER,
  parts: {
    back: part('back', [-28, -80, 2, -26], back), armB: part('armB', [-16, -64, 2, -40], armB), legB: part('legB', [-16, -34, 12, 3], leg(-9, 0.22)),
    body: part('body', [-18, -72, 20, -18], body), legF: part('legF', [-6, -34, 24, 3], leg(0, 0)), front: part('front', [-16, -38, 20, -12], front),
    foreB: part('foreB', [-10, -52, 16, -34], foreB), armF: part('armF', [-2, -70, 24, -40], armF), head: part('head', [-40, -112, 36, -56], head, 4),
    foreF: part('foreF', [6, -104, 54, -6], foreF),
  },
  style: { gait: 1.9, stride: 0.52, bob: 2.2, lean: 0.06, swing: 0.5, weight: 0.25, atk: 'shoot', restF: [-5, -7] },
  bounds: [-30, -108, 52, 2], portrait: [6, -80, 31], band: [8.8, -52.6, 9, 4.6],
  scale: 0.92, shadow: 19, cardExpr: 1,
  cardPose: p => { setF(p, [-5, -7]); setB(p, [-12, -160]); p.dw = 1; p.br = -0.03; },
  live: L => {
    const a = L.pt('foreF', TIP1[0], TIP1[1]), b = L.pt('foreF', TIP2[0], TIP2[1]), c = L.c;
    const hand = L.pt('foreB', HAND_B[0], HAND_B[1]), k = L.p.dw;
    const drawn = k > 0.05 && (L.anim === 'attack' ? L.atk < 0.53 : L.card);
    const mid: Pt = drawn ? hand : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(mid[0], mid[1]); c.lineTo(b[0], b[1]);
    c.lineWidth = 1; c.strokeStyle = 'rgba(244,234,255,.8)'; c.stroke();
    if (drawn) {
      const g = L.pt('foreF', GRIP[0], GRIP[1]), dx = g[0] - hand[0], dy = g[1] - hand[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      const tx = g[0] + ux * 15, ty = g[1] + uy * 15, nx = -uy, ny = ux;
      c.beginPath(); c.moveTo(hand[0], hand[1]); c.lineTo(tx, ty); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke();
      c.beginPath(); c.moveTo(hand[0], hand[1]); c.lineTo(tx, ty); c.lineWidth = 1.7; c.strokeStyle = '#EAD9B6'; c.stroke();
      c.beginPath(); c.moveTo(tx + ux * 5, ty + uy * 5); c.lineTo(tx + nx * 2.6, ty + ny * 2.6); c.lineTo(tx - nx * 2.6, ty - ny * 2.6); c.closePath(); c.fillStyle = PAL.gold; c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke();
      c.beginPath(); c.moveTo(hand[0] + ux * 1, hand[1] + uy * 1); c.lineTo(hand[0] + ux * 6 + nx * 2.8, hand[1] + uy * 6 + ny * 2.8); c.lineTo(hand[0] + ux * 6 - nx * 2.8, hand[1] + uy * 6 - ny * 2.8); c.closePath(); c.fillStyle = PAL.crim; c.fill(); c.lineWidth = 1; c.stroke();
      glow(c, tx + ux * 3, ty + uy * 3, 8, PAL.glowP, 0.35 + 0.4 * L.p.gl);
    }
  },
};
