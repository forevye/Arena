// PEÇE OKÇUSU (veilarcher) evrimi — kapüşonlu okçu, tüylü tepelikli ve ruhani yaylı bir gölge avcısına dönüşür.
// 2–3: altın bağlar, yay bantları, peçe boncukları · 4: tüylü kapüşon tepeliği + tüy omuzluk · 5: altın dokuma, ikinci pelerin, yay kakması
// 6: rünlü yay ve ok ışığı · 7: kanatlı alın arması, peçe kuyrukları · 8: şampiyon (büyük tüy tepelik, altın yay uçları, tüy pelerin, parlayan kiriş).
import { PAL, alpha, blob, darken, flat, glow, poly, shade, stroke, trim, xf } from '../kit';
import { bez, feather, gem, glyph, ringAt, spike, studs, wings } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const HOOD = '#7140AB', CLOTH = '#40295F', VEIL = '#9560D8', LEATH = '#7A4E3A';
const GRIP: Pt = [37.5, -58];
const BOW = xf(GRIP[0], GRIP[1], -0.36);
const TIP1: Pt = BOW([[-8, -33]])[0], TIP2: Pt = BOW([[-8, 33]])[0];
const L1: [Pt, Pt, Pt, Pt] = [BOW([[0, -4]])[0], BOW([[5, -12]])[0], BOW([[3, -25]])[0], TIP1];
const L2: [Pt, Pt, Pt, Pt] = [BOW([[0, 4]])[0], BOW([[5, 12]])[0], BOW([[3, 25]])[0], TIP2];
const VIOL_L = '#B98CF0', VIOL_D = '#4B2A82', CRIM = '#E0455D';

export const veilarcherEvo: UnitEvo = {
  over: {
    back: (c, lv) => {
      const arrows: Array<[number, number, number]> = [[-11, -70, -0.34], [-7.6, -72, -0.18], [-14.4, -66, -0.5]];
      if (lv >= 3) arrows.push([-4.2, -72, -0.05], [-17.4, -62.6, -0.64]);
      if (lv >= 3) for (const [x, y, a] of arrows.slice(3)) { const P = xf(x, y, a); flat(c, poly(P([[-1, 0], [1, 0], [1, 14], [-1, 14]])), '#E8D8B4', 1.2); shade(c, poly(P([[-3.8, -2], [0, -9], [3.8, -2], [0, 3]])), PAL.crim, { line: 1.6, hi: PAL.crimL, lo: PAL.crimD }); }
      if (lv >= 7) for (const [x, y, a] of arrows) { const P = xf(x, y, a); shade(c, poly(P([[-3.8, -2], [0, -9], [3.8, -2], [0, 3]])), PAL.gold, { line: 1.6, hi: PAL.goldL, lo: PAL.goldD }); }
    },
    armF: (c, lv) => {
      if (lv >= 3 && lv < 4) { trim(c, [[1.4, -58.4], [4, -64.6], [10.6, -66], [15.8, -61.6]], 1.6, PAL.gold, true); studs(c, [[5, -60.6], [11, -62]], 1.3); }
      if (lv >= 4) { // tüylü omuz mantosu (iki sıra)
        for (let i = 0; i < 5; i++) feather(c, 12.6 - i * 3.4, -56.4 + i * 0.6, 0.9 + i * 0.22, 12.4 - Math.abs(i - 2) * 1.1, 3.4, i % 2 ? VIOL_L : VEIL, { hi: '#D9BEFF', lo: VIOL_D });
        for (let i = 0; i < 4; i++) feather(c, 15.4 - i * 3.6, -61.4, -0.5 + i * 0.16 + 0, 11 - Math.abs(i - 1.5) * 0.8, 3.2, HOOD, { hi: VIOL_L, lo: VIOL_D });
        trim(c, [[1.8, -58.4], [4, -64.4], [10.6, -65.4], [15.4, -61.4]], 1.6, PAL.gold, true);
      }
      if (lv >= 6) { glow(c, 9, -60, 7, PAL.glowP, 0.4); glyph(c, 9, -60, 2.2, 2, '#E7C8FF', 1.1); }
    },
    armB: (c, lv) => {
      if (lv >= 4) for (let i = 0; i < 4; i++) feather(c, -4 - i * 2.8, -57, 2.4 - i * 0.14, 11 - i * 0.5, 3.2, darken(i % 2 ? VIOL_L : VEIL, 0.18), { hi: VIOL_L, lo: VIOL_D });
    },
    foreF: (c, lv) => {
      if (lv >= 2) { // yay bantları + bilek koruması
        for (const [a, b, cc, d] of [L1, L2]) { ringAt(c, a, b, cc, d, 0.45, 3.3, PAL.gold, 2); if (lv >= 5) ringAt(c, a, b, cc, d, 0.75, 2.2, PAL.goldL, 1.8); }
        trim(c, [[26.4, -57.6], [28.2, -50.6]], 2.2, PAL.gold, false);
      }
      if (lv >= 3) { shade(c, blob([[16.6, -52.4], [24, -57.6], [29.6, -59.6], [30.4, -53], [24.6, -45.8], [17.6, -45]], true, 0.6), darken(LEATH, 0.1), { line: 2, hi: '#B07A58' }); studs(c, [[20, -52.4], [25.6, -54.4]], 1.2); }
      if (lv >= 5) for (const [a, b, cc, d] of [L1, L2]) { const pts: Pt[] = []; for (let k = 1; k <= 7; k++) { const q = bez(a, b, cc, d, 0.12 + k * 0.1); pts.push([q.x, q.y]); } stroke(c, pts, 0.9, alpha(PAL.goldL, 0.85), true); }
      if (lv >= 6) for (const [a, b, cc, d] of [L1, L2]) for (const t of [0.3, 0.6, 0.85]) { const q = bez(a, b, cc, d, t); glyph(c, q.x, q.y, 1.4, Math.round(t * 10), '#E7C8FF', 0.8, 0.95); }
      if (lv >= 8) for (const [a, b, cc, d] of [L1, L2]) { const q = bez(a, b, cc, d, 1); spike(c, q.x - Math.cos(q.a) * 1.4, q.y - Math.sin(q.a) * 1.4, q.a, 9, 4.2); }
    },
    head: (c, lv) => {
      if (lv >= 2) gem(c, 21.5, -93.8, 2.4, PAL.purL, 0.3);
      if (lv >= 3) studs(c, [[3.4, -63], [9.8, -60.6], [16.6, -62], [21.8, -66]], 1.2);
      if (lv >= 4) { // kapüşon tepeliği: üç tüy
        feather(c, 3, -102, -2.55, 25, 5.2, VIOL_D, { hi: HOOD, lo: '#2A1450' });
        feather(c, 7, -103.4, -2.1, 31, 5.8, CRIM, { hi: '#FF8296', lo: '#8A1F36' });
        feather(c, 11, -103, -1.72, 24, 5, VEIL, { hi: '#D9BEFF', lo: VIOL_D });
      }
      if (lv >= 5) { trim(c, [[-9.4, -72], [-13, -84], [-8.4, -96]], 1.6, PAL.goldL, true); gem(c, 12, -58.6, 1.9, PAL.gold, 0); }
      if (lv >= 7) { wings(c, 21.5, -93.6, 8.6, PAL.gold); gem(c, 21.5, -93.8, 2.4, PAL.purL, 0.4); }
      if (lv >= 7) { // peçe kuyruğu
        c.save(); c.globalAlpha = 0.92;
        shade(c, blob([[2.4, -64], [8, -62], [8, -52], [6, -42], [3, -41], [1, -48], [1.4, -58]], true, 0.6), VEIL, { line: 2, hi: '#C49CF2', lo: VIOL_D });
        c.restore(); trim(c, [[3.4, -41.4], [6.2, -41.8]], 1.8, PAL.gold, false); studs(c, [[4.8, -40]], 1.4);
      }
      if (lv >= 8) { // büyük tüy tepelik
        feather(c, 1, -101, -2.8, 30, 6.4, VIOL_D, { hi: HOOD, lo: '#2A1450' });
        feather(c, 5, -103, -2.35, 38, 7, CRIM, { hi: '#FF8296', lo: '#8A1F36' });
        feather(c, 9, -104, -1.95, 33, 6.4, '#FFD27A', { hi: '#FFF0C2', lo: '#B8842A' });
        feather(c, 12, -103.4, -1.6, 26, 5.4, VEIL, { hi: '#D9BEFF', lo: VIOL_D });
        trim(c, [[-3.4, -83], [0, -90], [8, -93.4], [17, -92.4], [24.6, -88]], 2.6, PAL.goldL);
      }
    },
  },
  under: {
    back: (c, lv) => {
      if (lv >= 5) { // ikinci (ipek) pelerin + altın kenar
        shade(c, blob([[-3, -62], [-14, -60], [-21, -47], [-24, -32], [-19, -22], [-14, -29], [-10, -21], [-6, -28], [-3, -24], [-1, -38]], true, 0.6), darken(HOOD, 0.25), { line: 2.4, hi: HOOD, lo: VIOL_D });
        trim(c, [[-23.4, -31], [-19, -22.6], [-14, -28.6], [-10, -22], [-6, -27.4], [-3.2, -24]], 1.5, PAL.gold, true);
      }
      if (lv >= 8) for (let i = 0; i < 6; i++) feather(c, -22 + i * 3.8, -26 - (i % 2) * 2, 1.45 + (i % 2) * 0.1, 13 - (i % 2) * 1.5, 3.4, i % 2 ? VIOL_L : VEIL, { hi: '#D9BEFF', lo: VIOL_D });
    },
  },
  grow: {
    back: [[3, [-30, -84, 4, -26]], [5, [-30, -84, 4, -16]], [8, [-32, -84, 4, -10]]],
    armF: [[3, [-8, -72, 26, -40]]],
    armB: [[4, [-22, -66, 2, -38]]],
    head: [[2, [-40, -112, 36, -56]], [4, [-40, -134, 36, -56]], [7, [-40, -134, 36, -38]]],
    foreF: [[3, [0, -110, 56, -4]]],
  },
  bounds: [[4, [-30, -128, 52, 2]], [8, [-34, -134, 52, 2]]],
  portrait: [[4, [6, -88, 40]]],
  live: (L, lv) => {
    const fx = fxScale(), c = L.c;
    if (lv >= 6) { // yay uçlarında nefes alan ışık; seviye 8'de yükselen kıvılcımlar
      const k = 0.5 + 0.5 * Math.sin(L.t * 3.6), a = L.pt('foreF', TIP1[0], TIP1[1]), b = L.pt('foreF', TIP2[0], TIP2[1]);
      for (const p of [a, b]) L.glow(p[0], p[1], 9 + (lv >= 8 ? 3 : 0), PAL.glowP, (lv >= 8 ? 0.34 : 0.22) + 0.1 * k * fx);
      if (lv >= 8 && fx > 0 && L.anim !== 'die') for (let i = 0; i < 2; i++) {
        const ph = (L.t * 0.55 + i * 0.5) % 1, p = i ? b : a; c.beginPath(); c.arc(p[0] + Math.sin(ph * 6 + i) * 2, p[1] - ph * 14, 1.3 * (1 - ph) + 0.3, 0, Math.PI * 2); c.fillStyle = alpha('#E9CCFF', 0.9 * (1 - ph)); c.fill();
      }
    }
  },
  unlocks: {
    2: ['Altın yay bantları', 'Alın mücevheri'],
    3: ['Deri bilek koruması', 'Peçe boncukları', 'İki ek ok'],
    4: ['Tüylü kapüşon tepeliği', 'Tüy omuz mantosu'],
    5: ['İpek ikinci pelerin', 'Altın kakmalı yay', 'Peçe mücevheri'],
    6: ['Rünlü yay', 'Omuz rünü', 'Parlayan yay uçları'],
    7: ['Kanatlı alın arması', 'Peçe kuyruğu', 'Altın tüylü oklar'],
    8: ['Büyük tüy tepelik', 'Altın yay uçları', 'Tüylü pelerin', 'Parlayan yay uçları (güçlü)'],
  },
};
