// CEHENNEM CELLADI (hellbrute) evrimi — dev kızıl iblis, alevli boynuzlu cehennem savaş efendisine dönüşür.
// 2–3: satır bantları ve dişleri, boynuz bantları, kemer kafatasları · 4: dikenli dev omuzluk, geniş satır bıçağı, daha büyük yele
// 5: kızgın turuncu magma kenarları ve deri çatlakları · 6: bıçak alevi, kıvılcımlar, parlayan gözler · 7: iblis mührü, demir taç, altın boynuz uçları
// 8: savaş efendisi (alevli boynuzlar, dev yele, ateş mantosu, kızgın aura).
import { PAL, alpha, blob, circ, flat, glow, poly, shade, stroke, trim, xf } from '../kit';
import { bez, edgeLight, glyph, hornCap, lame, skull, spike, studs, tusk } from './gear';
import { fxScale } from './fx';
import type { C, Pt } from '../kit';
import type { UnitEvo } from './types';

const SK_D = '#7B1E24', HORN = '#2D2433', IRON = '#55506A', FL1 = '#FF8A2E', FL2 = '#FFD65A', MAGMA = '#FF6A1F', BONE = '#EFE6D0';
const FIST: Pt = [28.4, -54];
const AX = xf(FIST[0] + 0.6, FIST[1], -1.36);
const HR: [Pt, Pt, Pt, Pt] = [[19, -90], [30, -94], [38, -102], [34, -118]];
const HL: [Pt, Pt, Pt, Pt] = [[-3, -88], [-12, -92], [-20, -100], [-18, -116]];

/** Alev: kökten (x,y) h boyunda, w yarı-genişlikte iki katmanlı (turuncu + sarı çekirdek). */
const flame = (c: C, x: number, y: number, h: number, w: number, lean = 0): void => {
  shade(c, blob([[x - w, y + 2], [x - w * 0.5 + lean * 0.5, y - h * 0.5], [x + 1 + lean, y - h], [x + w * 0.6 + lean * 0.6, y - h * 0.46], [x + w, y + 2]], true, 0.8), FL1, { line: 2.2, hi: FL2, lo: '#D4491B' });
  flat(c, blob([[x - w * 0.4, y + 1], [x + lean * 0.6, y - h * 0.58], [x + w * 0.4, y + 1]], true, 0.8), FL2, 0.8, alpha('#000', 0.3));
};

export const hellbruteEvo: UnitEvo = {
  over: {
    foreF: (c, lv) => {
      if (lv >= 2) { trim(c, AX([[14, -2.8], [14, 2.8]]), 2.4, IRON, false); trim(c, AX([[22, -2.8], [22, 2.8]]), 2.4, IRON, false); }
      if (lv >= 3) for (const x of [30, 35.4, 40.8, 46.2, 51.6, 56.4]) flat(c, poly(AX([[x - 2.2, 24.6], [x, 29], [x + 2.2, 25.4]])), '#B3AED0', 1); // tırtıklı kenar
      if (lv >= 4) { // geniş satır bıçağı: bıçak aşağı doğru büyür + ikinci diş sırası
        shade(c, poly(AX([[26, 23.6], [28, 34], [46, 38.4], [58.4, 32], [60.6, 19.6], [50, 25.6]])), '#5E586F', { line: 3, hi: '#B3AED0', lo: '#2A2638' });
        for (const x of [32, 38, 44, 50, 55.6]) flat(c, poly(AX([[x - 2.4, 35.6], [x, 40.6], [x + 2.4, 36.6]])), '#B3AED0', 1);
        for (const [x, y] of [[40, 26], [50, 28]] as const) flat(c, circ(...AX([[x, y]])[0], 1.8), '#241B30', 1.2);
      }
      if (lv >= 5) { // kızgın kenar: bıçak ağzı turuncu parlar
        const e = lv >= 4 ? [[28, 34], [46, 38.4], [58.4, 32]] : [[26, 24], [50, 26.2], [60, 20.2]];
        stroke(c, e.map(([x, y]) => AX([[x, y]])[0]), 4, alpha(MAGMA, 0.32), true); stroke(c, e.map(([x, y]) => AX([[x, y]])[0]), 1.6, FL1, true);
        trim(c, AX([[20, -4.6], [20, 4.6]]), 2.4, MAGMA, false);
      }
      if (lv >= 6) glow(c, ...AX([[44, 24]])[0], 24, FL1, 0.3);
      if (lv >= 7) { glow(c, ...AX([[38, 12]])[0], 10, FL2, 0.5); glyph(c, ...AX([[38, 12]])[0], 2.6, 1, '#FFF1C2', 1.2, 1); }
      if (lv >= 8) { glow(c, ...AX([[44, 24]])[0], 30, FL1, 0.3); edgeLight(c, AX([[24, 4], [42, 5], [58, 2]]), '#fff', 1.2, 0.7, false); for (const [x, y, h, w] of [[34, 38, 16, 5], [46, 40, 20, 6], [56, 34, 15, 5]] as const) { const [gx, gy] = AX([[x, y]])[0]; flame(c, gx, gy, h, w, 3); } }
    },
    foreB: (c, lv) => { if (lv >= 4) { spike(c, 4, -49, -2.6, 9, 4, '#9A95B8'); spike(c, 8, -50, -1.6, 10, 4, '#9A95B8'); } },
    armF: (c, lv) => {
      if (lv >= 2 && lv < 4) studs(c, [[5, -58], [11, -55.6], [16, -58.6]], 1.4, PAL.goldL);
      if (lv >= 4) { // dikenli dev omuzluk
        lame(c, [[-3, -58], [-1, -69], [10, -73], [20, -67], [22, -57], [16, -50], [4, -51]], '#47435C', { edge: PAL.gold, hi: '#9A95B8', line: 2.8 });
        lame(c, [[-2, -55], [4, -50.6], [16, -48.6], [24, -52], [22, -46], [12, -43.6], [2, -46.6]], '#2F2B40', { edge: PAL.gold, hi: '#55506A', line: 2.4 });
        for (const [x, y, a, L] of [[4, -68, -2.2, 17], [12, -72, -1.55, 19], [19, -67, -0.8, 16]] as const) spike(c, x, y, a, L, 6, '#B3AED0');
        studs(c, [[2, -62], [10, -66.6], [17, -63], [20, -58]], 1.5, PAL.goldL);
      }
      if (lv >= 5) { trim(c, [[-3, -58], [-1, -69], [10, -73], [20, -67]], 1.7, MAGMA, true); stroke(c, [[2, -60], [9, -66], [16, -62]], 1, alpha(FL2, 0.9), true); }
      if (lv >= 7) { skull(c, 10.6, -60.6, 4.2, BONE, '#2B1B3C', FL2); }
      if (lv >= 8) edgeLight(c, [[-2, -62], [0, -69], [10, -72.4], [19, -67.6]], '#fff', 1.1, 0.8);
    },
    armB: (c, lv) => {
      if (lv >= 4) { lame(c, [[-24, -58], [-22, -68], [-12, -72], [-4, -65], [-5, -55], [-16, -53]], '#3A364E', { edge: PAL.gold, hi: IRON, line: 2.6 }); for (const [x, y, a, L] of [[-18, -68, -2.4, 15], [-10, -70, -1.8, 16]] as const) spike(c, x, y, a, L, 5.4, '#9A95B8'); }
      if (lv >= 5) trim(c, [[-24, -58], [-22, -68], [-12, -72], [-4, -65]], 1.6, MAGMA, true);
    },
    head: (c, lv) => {
      if (lv >= 2) for (const H of [HR, HL]) { const p = bez(H[0], H[1], H[2], H[3], 0.7), n = 3.2; trim(c, [[p.x - Math.sin(p.a) * n, p.y + Math.cos(p.a) * n], [p.x + Math.sin(p.a) * n, p.y - Math.cos(p.a) * n]], 2, PAL.gold, false); }
      if (lv >= 3) { tusk(c, ...(([p]) => [p.x, p.y] as Pt)([bez(HR[0], HR[1], HR[2], HR[3], 0.55)]), -0.4, 12, 2.4, HORN, 0.4); tusk(c, ...(([p]) => [p.x, p.y] as Pt)([bez(HL[0], HL[1], HL[2], HL[3], 0.55)]), Math.PI + 0.4, 12, 2.4, HORN, -0.4); }
      if (lv >= 4) { flame(c, -13, -92, 26, 6); flame(c, 28, -92, 22, 5.6); }
      if (lv >= 5) { glow(c, 9.6, -79, 9, MAGMA, 0.4); glow(c, 20.4, -79.4, 8, MAGMA, 0.4); }
      if (lv >= 6) { glow(c, 9.6, -79, 11, FL2, 0.4); glow(c, 20.4, -79.4, 10, FL2, 0.4); }
      if (lv >= 7) { // demir taç + altın boynuz uçları
        stroke(c, [[-2, -86], [5, -91], [14, -93], [25, -89]], 3.6, '#241B30', true); stroke(c, [[-2, -86], [5, -91], [14, -93], [25, -89]], 2.2, '#9A95B8', true);
        for (const [x, y, a, L] of [[3, -90.6, -1.75, 9], [11, -93, -1.55, 11], [19, -91.6, -1.3, 9]] as const) spike(c, x, y, a, L, 3.4, '#B3AED0');
        hornCap(c, 34, -116, -1.6, 4.4); hornCap(c, -18, -114.6, -1.6, 4.4);
      }
      if (lv >= 8) { flame(c, 34, -118, 17, 5.6); flame(c, -18, -116, 16, 5.4); flame(c, 4, -102, 36, 8, -4); flame(c, 17, -104, 34, 7.6, 4); edgeLight(c, [[-3, -86], [-1, -92], [8, -95], [20, -92]], '#fff', 1, 0.7); }
    },
    body: (c, lv) => {
      if (lv >= 3) for (const x of [-10.4, 15]) { stroke(c, [[x, -38], [x + 0.6, -34]], 0.9, '#241B30'); skull(c, x + 0.6, -31, 3, BONE, '#2B1B3C', lv >= 6 ? FL2 : undefined); }
      if (lv >= 5) { stroke(c, [[-12, -56], [-9, -50], [-12, -44]], 1.2, alpha(MAGMA, 0.9), true); stroke(c, [[14, -58], [11, -52], [14, -46]], 1.2, alpha(MAGMA, 0.9), true); }
    },
    back: (c, lv) => {
      if (lv >= 4) for (const [x, y, a, L] of [[-22, -52, -2.9, 17], [-6, -66, -1.6, 17]] as const) spike(c, x, y, a, L, 6.4, '#9A95B8');
    },
  },
  under: {
    back: (c, lv) => {
      if (lv >= 8) { flame(c, -20, -60, 30, 7.4, -3); flame(c, -10, -66, 36, 8, -1); flame(c, 0, -68, 28, 6.6, 2); } // ateş mantosu
    },
  },
  grow: {
    foreF: [[3, [6, -120, 88, -22]], [4, [6, -128, 94, -20]]],
    armF: [[4, [-10, -92, 34, -40]]],
    armB: [[4, [-34, -92, 2, -38]]],
    head: [[4, [-34, -136, 46, -54]], [8, [-36, -142, 50, -54]]],
    back: [[4, [-44, -98, 4, -16]], [8, [-44, -108, 6, -16]]],
    foreB: [[4, [-10, -66, 24, -32]]],
  },
  bounds: [[4, [-38, -126, 64, 2]], [8, [-40, -140, 64, 2]]],
  portrait: [[4, [6, -92, 40]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c;
    if (fx > 0 && L.anim !== 'die') for (let i = 0; i < (lv >= 8 ? 4 : 3); i++) { // bıçaktan yükselen kıvılcımlar
      const [bx, by] = L.pt('foreF', ...AX([[36 + i * 8, 26]])[0]), ph = (L.t * 0.7 + i / 4) % 1;
      c.beginPath(); c.arc(bx + Math.sin(ph * 6 + i) * 3, by - ph * 20, 1.5 * (1 - ph) + 0.3, 0, Math.PI * 2); c.fillStyle = alpha(FL2, 0.95 * (1 - ph)); c.fill();
    }
    if (lv >= 8) L.glow(4, -66, 36, FL1, 0.1 + 0.05 * Math.sin(L.t * 3.4) * fx);
  },
  unlocks: {
    2: ['Demir satır bantları', 'Altın boynuz bantları', 'Omuz perçinleri'],
    3: ['Tırtıklı satır ağzı', 'Boynuz dişleri', 'Kemer kafatasları'],
    4: ['Dikenli dev omuzluk', 'Geniş satır bıçağı', 'Daha büyük alev yelesi', 'Dikenli sırt'],
    5: ['Kızgın magma kenarları', 'Deri çatlakları', 'Turuncu göz ışığı'],
    6: ['Bıçak alevi', 'Kıvılcımlar', 'Parlayan sarı gözler'],
    7: ['İblis mührü', 'Demir taç', 'Altın boynuz uçları', 'Omuz kafatası'],
    8: ['Alevli boynuzlar', 'Dev alev yelesi', 'Ateş mantosu', 'Kızgın aura'],
  },
};
