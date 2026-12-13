// KARA MUHAFIZ (dreadguard) — dengeli yakın dövüşçü. Kara demir zırh, boynuzlu yarım miğfer, uzun kılıç, mühürlü yuvarlak kalkan.
import { PAL, INK, alpha, blob, cap, circ, darken, eye, flat, glow, hatch, mouth, poly, rivet, rr, shade, sheen, spec, stroke, trim, tube, xf, type C, type Expr } from './kit';
import type { UnitDef } from './rig';

const IRON = '#4A4668', IRON_D = '#2A2640', IRON_L = '#A7A2CC', SKIN = '#D39A78', LEATH = '#5E3C36';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
const SW = { x: 31, y: -54.5, a: -1.36 };            // kılıç: yumruk merkezi + yön
const swP = xf(SW.x, SW.y, SW.a);

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  shade(c, cap(4, -30, 4.5, -15, 6.6, 6), dm(LEATH, dim));
  shade(c, blob([[-1.6, -21], [10.4, -21], [9.4, -8], [7, -5.6], [0.4, -5.6], [-0.6, -8]], true, 0.6), dm(IRON, dim), { tex: sheen });
  shade(c, circ(5, -19.5, 5.6), dm(IRON_L, dim));
  flat(c, circ(5, -19.5, 2.3), dm(PAL.gold, dim), 1.3);
  shade(c, blob([[-3.6, -9.5], [8.8, -10], [13.4, -6.4], [17.6, -2.6], [17.2, 0.9], [-4.2, 0.9]], true, 0.55), dm(IRON_D, dim));
  trim(c, [[12.2, -6.6], [14.6, -2.2]], 1.4, dm(PAL.gold, dim), false);
  c.restore();
};

const body = (c: C): void => {
  shade(c, blob([[-13, -34], [-15, -25], [-3, -20], [10, -21], [14, -31]], true, 0.8), PAL.crimD);
  shade(c, blob([[-14, -34], [-16.5, -47], [-12.5, -59], [-3, -64], [8.5, -64.5], [15.5, -58.5], [17.5, -47], [14, -34], [0, -29.5]], true, 0.9), IRON,
    { tex: (cc, bb) => { sheen(cc, bb); hatch(cc, bb, '#000', 5, -0.8, 0.8, 0.07); } });
  shade(c, blob([[-6, -67], [-4.4, -60.5], [8, -60.5], [11.4, -67], [4.5, -69.5]], true, 0.8), IRON_D);
  trim(c, [[-12.5, -58], [-3, -62.5], [9, -62.5], [15, -57.5]], 2, PAL.gold);
  stroke(c, [[3, -61], [3.5, -50], [3, -38]], 1.4, alpha(INK, 0.5), true);
  glow(c, 4, -49, 12, PAL.glowP, 0.55);
  shade(c, poly([[4, -54], [8.3, -51.5], [8.3, -46.5], [4, -44], [-0.3, -46.5], [-0.3, -51.5]]), PAL.pur, { line: 1.8, hi: PAL.purL, lo: PAL.purD });
  spec(c, 2.4, -50.5, 1.4, 1, -0.5, 0.85);
  shade(c, rr(-15.5, -37.5, 32, 7, 2.6), LEATH);
  shade(c, rr(4.6, -38.4, 9, 8.8, 2), PAL.gold, { line: 2, hi: PAL.goldL, lo: PAL.goldD });
  flat(c, rr(7, -35.6, 4.2, 3.2, 1), IRON_D, 1);
};

const front = (c: C): void => {
  shade(c, poly([[3, -33], [13, -33.5], [14, -16], [8.6, -12.5], [3.6, -16.5]]), PAL.crim, { hi: PAL.crimL, lo: PAL.crimD });
  trim(c, [[4.2, -17.5], [8.6, -14], [12.8, -17.8]], 1.3, PAL.gold, false);
  flat(c, poly([[8.5, -29], [10.6, -25.4], [8.5, -21.8], [6.4, -25.4]]), PAL.purD, 1.2);
  shade(c, blob([[-11.6, -34], [-1, -34.5], [0.4, -25], [-5.5, -21.5], [-11.2, -24.5]], true, 0.7), IRON_D, { tex: sheen });
  shade(c, blob([[-1.6, -34.5], [4.8, -34.6], [5.4, -27], [1.6, -23.8], [-1.4, -27]], true, 0.7), IRON);
};

const back = (c: C): void => {
  shade(c, blob([[-2, -63], [-13, -61], [-20.5, -49], [-24, -34], [-21, -24], [-18, -29], [-15.5, -20], [-12, -28], [-8.6, -19.5], [-5.5, -27], [-3, -22], [-1.5, -36], [-0.5, -52]], true, 0.45), PAL.crim,
    { hi: PAL.crimL, lo: PAL.crimD, tex: (cc, bb) => { hatch(cc, bb, '#000', 6, 1.3, 0.9, 0.1); stroke(cc, [[-8, -60], [-12, -42], [-12.5, -28]], 1.3, alpha(PAL.crimD, 0.8), true); stroke(cc, [[-16, -52], [-18.5, -40], [-18.5, -30]], 1.1, alpha(PAL.crimD, 0.7), true); } });
};

const armB = (c: C): void => {
  shade(c, cap(-8, -58, -3.5, -46.5, 5.2, 4.6), dm(IRON_D, 0.1));
  shade(c, blob([[-15, -58], [-11, -66], [-3.6, -66.5], [-1.5, -59], [-4, -53.5], [-12, -53.5]], true, 0.8), dm(IRON, 0.15), { tex: sheen });
  trim(c, [[-13.5, -57], [-8, -54.5], [-2.4, -57.6]], 1.6, dm(PAL.gold, 0.15));
  shade(c, poly([[-12, -64], [-13.4, -73], [-8.6, -66.4]]), dm(IRON_L, 0.15), { line: 2 });
};

const foreB = (c: C): void => {
  shade(c, cap(-3.5, -45, 9, -40.5, 4.2, 3.8), dm(IRON_D, 0.08));
  const cx = 15, cy = -38.5, R = 13.5;
  for (const a of [-1.57, -0.95, -2.19]) {
    const ca = Math.cos(a), sa = Math.sin(a);
    shade(c, poly([[cx + (R - 1) * Math.cos(a - 0.2), cy + (R - 1) * Math.sin(a - 0.2)], [cx + (R + 5.5) * ca, cy + (R + 5.5) * sa], [cx + (R - 1) * Math.cos(a + 0.2), cy + (R - 1) * Math.sin(a + 0.2)]]), IRON_L, { line: 2.2 });
  }
  shade(c, circ(cx, cy, R), PAL.gold, { hi: PAL.goldL, lo: PAL.goldD, line: 3.2 });
  shade(c, circ(cx, cy, R - 3.2), '#2F2A48', { hi: '#6A6290', lo: '#1B1629', line: 1.8, tex: sheen });
  glow(c, cx, cy, 16, PAL.glowP, 0.5);
  const star: [number, number][] = [];
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.4 : 8, a = -Math.PI / 2 + i * Math.PI / 5; star.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  flat(c, poly(star), PAL.purL, 1.4);
  shade(c, circ(cx, cy, 3.2), PAL.gold, { hi: PAL.goldL, lo: PAL.goldD, line: 1.7 });
  spec(c, cx - 1, cy - 1.1, 1.1, 0.8, -0.6, 0.9);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; rivet(c, cx + (R - 1.6) * Math.cos(a), cy + (R - 1.6) * Math.sin(a), 1, PAL.goldL); }
};

const armF = (c: C): void => {
  shade(c, cap(9.5, -55.5, 14.5, -47.5, 5.6, 5), IRON_D, { tex: sheen });
  shade(c, blob([[1.4, -57], [3.4, -64], [10, -66], [16, -62], [16.6, -56], [12, -52], [4.6, -52.4]], true, 0.8), IRON, { tex: sheen });
  trim(c, [[3.4, -56.4], [9.6, -54.2], [15.4, -56.8]], 1.8, PAL.gold);
  shade(c, poly([[13.6, -62.4], [19.6, -68.6], [17.4, -59.6]]), IRON_L, { line: 2.2 });
  rivet(c, 6.4, -60.4); rivet(c, 12.6, -60);
};

const foreF = (c: C): void => {
  shade(c, cap(14.5, -47.5, 28.4, -54, 4.8, 4.4), IRON_D, { tex: sheen });
  trim(c, [[20.6, -51.6], [22, -45.2]], 1.6, PAL.gold, false);
  shade(c, circ(...swP([[-9.6, 0]])[0], 2.7), PAL.gold, { hi: PAL.goldL, lo: PAL.goldD, line: 2 });
  shade(c, poly(swP([[-8, -2.1], [4, -2.1], [4, 2.1], [-8, 2.1]])), PAL.crim, { hi: PAL.crimL, lo: PAL.crimD, line: 2 });
  shade(c, poly(swP([[9, -3.6], [43, -3], [57, 0], [43, 3], [9, 3.6]])), '#B9B8D4', { hi: '#F4F3FF', lo: '#6F6C92', line: 2.4 });
  stroke(c, swP([[12, 0], [50, 0]]), 1.5, PAL.purL);
  stroke(c, swP([[12, -1.8], [46, -1.5]]), 0.8, alpha('#fff', 0.7));
  shade(c, poly(swP([[4.2, -7.8], [7.8, -8.6], [9.4, -5.2], [9.4, 5.2], [7.8, 8.6], [4.2, 7.8]])), PAL.gold, { hi: PAL.goldL, lo: PAL.goldD, line: 2.2 });
  shade(c, circ(SW.x + 0.6, SW.y + 0.4, 5.6), IRON, { tex: sheen });
  stroke(c, [[SW.x - 2.6, SW.y - 3.2], [SW.x - 3.4, SW.y + 2.2]], 1.2, alpha(INK, 0.6), true);
  stroke(c, [[SW.x + 0.4, SW.y - 4.4], [SW.x - 0.2, SW.y + 3.6]], 1.2, alpha(INK, 0.6), true);
};

const head = (c: C, v: number): void => {
  const e = v as Expr;
  // boynuzlar (arka/uzak önce)
  shade(c, poly(tube([14, -94], [22, -98], [31, -102], [34, -115], 3.4, 0.4)), PAL.bone, { hi: '#FFF6DC', lo: PAL.boneD, line: 2.4 });
  shade(c, poly(tube([-7, -92], [-13, -97], [-20, -103], [-22.5, -115.5], 3.6, 0.4)), PAL.bone, { hi: '#FFF6DC', lo: PAL.boneD, line: 2.4 });
  // yüz
  shade(c, blob([[-1, -88], [8, -90], [18, -88], [23, -81], [23.6, -75], [21, -68], [15, -62.6], [8, -61.6], [1, -65], [-3, -72], [-3, -81]], true, 0.9), SKIN, { hi: '#E8B596', lo: '#8E5D49' });
  // sakal gölgesi + yara izi
  c.save(); c.beginPath(); blob([[-1, -88], [8, -90], [18, -88], [23, -81], [23.6, -75], [21, -68], [15, -62.6], [8, -61.6], [1, -65], [-3, -72], [-3, -81]], true, 0.9)(c); c.clip();
  hatch(c, [2, -72, 24, -61], '#2b1620', 2.2, -0.9, 0.9, 0.35); c.restore();
  stroke(c, [[12.4, -74.6], [16.4, -66.4]], 1.7, PAL.crimD); stroke(c, [[11.6, -71.4], [14.4, -72.8]], 1.1, PAL.crimD); stroke(c, [[13.6, -68.6], [16.2, -70]], 1.1, PAL.crimD);
  // burun
  shade(c, blob([[20, -80], [24.8, -75.6], [24, -72.4], [20.4, -72.6]], true, 0.8), '#D9A082', { line: 1.9, hi: '#EDBFA2', lo: '#A96F58' });
  // gözler + ağız
  eye(c, 8.2, -79.2, 4.6, 5.3, e, { iris: '#8A44D6', inner: 1, look: 0.6, lw: 1.6 });
  eye(c, 18.4, -79.5, 3.7, 4.8, e, { iris: '#8A44D6', inner: -1, look: 0.6, lw: 1.6 });
  mouth(c, 15, -67.2, 10, e);
  // miğfer: kubbe + alın bandı
  shade(c, blob([[-14.5, -73], [-15.5, -88], [-8.5, -98], [4, -102], [15.5, -99], [21.5, -92], [21, -88], [10, -88.2], [0, -87], [-8, -81.5]], true, 0.85), IRON, { tex: sheen });
  trim(c, [[-13.5, -80], [-7, -86], [2, -88.6], [12, -89], [20.6, -89.6]], 2.2, PAL.gold);
  // arma tepelik (kızıl)
  shade(c, blob([[-9, -96], [-3, -106], [5, -109.5], [12.6, -106.4], [17, -99.6], [8.6, -101], [0, -100.2]], true, 0.7), PAL.crim, { hi: PAL.crimL, lo: PAL.crimD, line: 2.4 });
  // yanak koruması
  shade(c, blob([[-12, -80.5], [-4.6, -83], [0.2, -77.5], [-1.4, -68.4], [-8, -66.4], [-13, -72.4]], true, 0.75), IRON_D, { tex: sheen });
  trim(c, [[-11.6, -72], [-5.6, -67.4], [0.4, -69.2]], 1.4, PAL.gold, false);
  rivet(c, -6.4, -76.2, 1.3);
  // boynuz kökü bileziği
  trim(c, [[13, -94.4], [18.4, -96.8]], 2, PAL.gold, false); trim(c, [[-7.4, -92], [-12, -94.6]], 2, PAL.gold, false);
};

export const dreadguard: UnitDef = {
  id: 'dreadguard', name: 'Kara Muhafız',
  order: ['back', 'armB', 'legB', 'body', 'legF', 'front', 'foreB', 'armF', 'head', 'foreF'],
  parts: {
    back: { pv: [-4, -60], bb: [-30, -68, 2, -16], paint: back },
    armB: { pv: [-8, -58], bb: [-20, -76, 2, -40], paint: armB },
    legB: { pv: [-5, -31], bb: [-16, -34, 14, 3], paint: leg(-9, 0.22) },
    body: { pv: [0, -30], bb: [-22, -72, 22, -16], paint: body },
    legF: { pv: [4, -31], bb: [-6, -34, 24, 3], paint: leg(0, 0) },
    front: { pv: [0, -33], bb: [-14, -37, 18, -10], paint: front },
    foreB: { pv: [-3.5, -45], bb: [-10, -66, 38, -22], paint: foreB },
    head: { pv: [3, -62], bb: [-30, -121, 42, -58], paint: head, vars: 4 },
    armF: { pv: [9, -57], bb: [-2, -76, 26, -40], paint: armF },
    foreF: { pv: [14.5, -47.5], bb: [6, -116, 66, -38], paint: foreF },
  },
  style: { gait: 1.55, stride: 0.5, bob: 2.4, lean: 0.05, swing: 0.45, weight: 0.55, atk: 'slash' },
  bounds: [-26, -117, 42, 2], portrait: [6, -78, 36], band: [8.6, -52.4, 9, 4.6],
  scale: 1, shadow: 22, cardExpr: 1,
  cardPose: p => { p.aF = 0.2; p.fF = -0.25; p.br = 0.04; p.hr = -0.03; },
  live: L => {
    L.at('body'); L.glow(4, -49, 9, PAL.glowP, 0.22 + 0.22 * L.p.gl);
    L.base();
    const k = L.anim === 'attack' ? Math.max(0, 1 - Math.abs(L.atk - 0.52) * 5.5) : L.card ? 0.5 : 0;
    if (k > 0.02) { const [bx, by] = L.pt('foreF', ...swP([[34, 0]])[0]); L.glow(bx, by, 17, PAL.glowP, 0.8 * k); }
  },
};
