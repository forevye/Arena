// GÖLGE SUİKASTÇISI (shadeassassin) evrimi — çift hançerli gölge, gölge bıçak ustasına dönüşür.
// 2–3: hançer sargıları, kanca siperlik, kapüşon dikişi · 4: dikenli omuzluk, uzun eşarp kuyruğu, tırtıklı uzun bıçak
// 5: gümüş işleme, parlak bıçak kenarı · 6: gölge enerjisi: parlayan bıçaklar, gölge dumanı · 7: kapüşon bıçak boynuzları, kanatlı siperlik
// 8: gölge ustası (taç dikenleri, parlayan eşarp uçları, güçlü bıçak ışığı, gölge aurası).
import { PAL, alpha, blob, circ, flat, glow, poly, shade, stroke, trim, xf } from '../kit';
import { bez, edgeLight, gem, glyph, lame, spike, tusk } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const CL = '#43336B', CL_L = '#8C76CC', LIN = '#9A5CE6', SC = '#CE2E4B', SC_D = '#7E1630', SC_L = '#F0647E', STEEL = '#D2D1E8', EYE = '#FF5C84', SILVER = '#E7E1FF';
const FIST: Pt = [28.4, -54], HAND_B: Pt = [9, -40.5];
const DG = xf(FIST[0], FIST[1], -1.32);
const DB = xf(HAND_B[0] + 1, HAND_B[1], 0.5);
const BLADE: [Pt, Pt, Pt, Pt] = [DG([[2, 0]])[0], DG([[12, -3]])[0], DG([[26, -4.4]])[0], DG([[46, 7]])[0]];
const bladePts = (t0 = 0.12, t1 = 0.98, n = 9): Pt[] => { const o: Pt[] = []; for (let i = 0; i <= n; i++) { const q = bez(BLADE[0], BLADE[1], BLADE[2], BLADE[3], t0 + (t1 - t0) * i / n); o.push([q.x, q.y]); } return o; };

export const shadeassassinEvo: UnitEvo = {
  over: {
    foreF: (c, lv) => {
      if (lv >= 2) { trim(c, DG([[-7, -2.4], [-7, 2.4]]), 2, SC, false); trim(c, DG([[-4, -2.4], [-4, 2.4]]), 2, SC, false); }
      if (lv >= 3 && lv < 7) for (const sg of [-1, 1]) shade(c, poly(DG([[2, sg * 6.4], [8, sg * 9.6], [4, sg * 4]])), PAL.gold, { line: 1.4, hi: PAL.goldL, lo: PAL.goldD });
      if (lv >= 4) { // tırtıklı uzun bıçak: uç uzar + sırt dişleri
        const tip = bez(BLADE[0], BLADE[1], BLADE[2], BLADE[3], 1); spike(c, tip.x - Math.cos(tip.a) * 2, tip.y - Math.sin(tip.a) * 2, tip.a, 11, 3.6, STEEL);
        for (const t of [0.4, 0.52, 0.64, 0.76, 0.88]) { const q = bez(BLADE[0], BLADE[1], BLADE[2], BLADE[3], t), nx = -Math.sin(q.a), ny = Math.cos(q.a); flat(c, poly([[q.x + nx * 1.2 - Math.cos(q.a) * 1.6, q.y + ny * 1.2 - Math.sin(q.a) * 1.6], [q.x + nx * 4.4, q.y + ny * 4.4], [q.x + nx * 1.2 + Math.cos(q.a) * 1.6, q.y + ny * 1.2 + Math.sin(q.a) * 1.6]]), STEEL, 0.9); }
      }
      if (lv >= 5) { stroke(c, bladePts(), 1.3, '#fff', true); stroke(c, bladePts(0.2, 1), 2.6, alpha(PAL.glowP, 0.45), true); shade(c, poly(DG([[-2, -6], [3, -6.4], [3, 6.4], [-2, 6]])), PAL.goldL, { line: 2, hi: '#fff3c4', lo: PAL.goldD }); }
      if (lv >= 6) { glow(c, ...DG([[30, -2]])[0], 16, PAL.glowP, 0.3); for (const [x, y, k] of [[14, -2.4, 1], [24, -3.4, 3]] as const) glyph(c, ...DG([[x, y]])[0], 1.5, k, '#fff', 0.9, 0.95); }
      if (lv >= 7) { gem(c, ...DG([[-9.6, 0]])[0], 2.3, SC_L, 0.45); for (const sg of [-1, 1]) shade(c, poly(DG([[1, sg * 5.6], [9, sg * 11.4], [11, sg * 7.4], [4, sg * 4.4]])), PAL.gold, { line: 1.5, hi: PAL.goldL, lo: PAL.goldD }); }
      if (lv >= 8) { edgeLight(c, bladePts(0.18, 1), '#fff', 1.6, 0.95, true); glow(c, ...bladePts(0.9, 1, 1)[1], 12, EYE, 0.5); }
    },
    foreB: (c, lv) => {
      if (lv >= 2) trim(c, DB([[-2, -2.4], [-2, 2.4]]), 2, SC, false);
      if (lv >= 5) { stroke(c, DB([[2, -1.6], [24, -1.2]]), 1.2, '#fff'); stroke(c, DB([[4, 0.2], [24, 0.2]]), 2.4, alpha(PAL.glowP, 0.5)); }
      if (lv >= 6) glow(c, ...DB([[18, 0]])[0], 12, PAL.glowP, 0.3);
      if (lv >= 8) edgeLight(c, DB([[2, -2.6], [20, -3], [27, 0]]), '#fff', 1.3, 0.9, false);
    },
    armF: (c, lv) => {
      if (lv >= 4) { // dikenli gölge omuzluğu
        lame(c, [[-2, -58], [0, -66], [9, -70], [18, -66], [20, -58], [14, -52], [4, -52]], '#3A3050', { edge: SC, hi: CL_L, line: 2.6 });
        spike(c, 9, -69, -1.45, 12, 4.6, STEEL); spike(c, 16, -65, -0.7, 9, 3.8, STEEL);
        trim(c, [[0, -58], [9.4, -53.6], [19, -58]], 1.7, SC, true);
      }
      if (lv >= 5) stroke(c, [[2, -60], [9, -66.4], [16.6, -63]], 1, alpha(SILVER, 0.85), true);
      if (lv >= 8) edgeLight(c, [[0, -62], [3, -67], [9.6, -69.4], [17, -66]], '#fff', 1.1, 0.8);
    },
    armB: (c, lv) => {
      if (lv >= 4) { lame(c, [[-18, -58], [-16, -67], [-8, -70], [-1, -64], [-3, -55], [-12, -53]], '#2B2240', { edge: SC_D, hi: CL, line: 2.4 }); spike(c, -10, -69, -1.8, 11, 4.2, '#B7B6D4'); }
    },
    head: (c, lv) => {
      if (lv >= 2) { c.save(); c.setLineDash([1.3, 1.7]); stroke(c, [[-1.4, -85.4], [5, -91.6], [14, -93.6], [23.4, -90.6]], 0.9, alpha(SILVER, 0.8), true); c.restore(); }
      if (lv >= 3) gem(c, 12.4, -60.6, 1.9, SC_L, 0.3);
      if (lv >= 5) { trim(c, [[-1, -86], [5, -92.6], [14, -94.6], [23.8, -91.6]], 1.6, SILVER, true); glow(c, 9.6, -80.4, 9, EYE, 0.4); glow(c, 19.8, -80.8, 8, EYE, 0.4); }
      if (lv >= 6) { glow(c, 9.6, -80.4, 12, EYE, 0.3); glow(c, 19.8, -80.8, 11, EYE, 0.3); }
      if (lv >= 7) { tusk(c, 22, -95, -1.2, 18, 3.4, STEEL, 0.55); tusk(c, -2, -96, Math.PI + 1.25, 16, 3.2, '#B7B6D4', -0.55); }
      if (lv >= 8) { for (const [x, y, a, L] of [[5, -103, -1.75, 11], [12, -103.4, -1.5, 13], [18.6, -100, -1.15, 10]] as const) spike(c, x, y, a, L, 3.4, STEEL); edgeLight(c, [[-8, -92], [-4, -100], [5, -104], [17, -100]], '#fff', 1.1, 0.75); }
    },
  },
  under: {
    back: (c, lv) => {
      if (lv >= 4) { // üçüncü, daha uzun eşarp kuyruğu (yırtık uçlu)
        shade(c, poly([...tubeLike([-3, -58], [-18, -72], [-38, -66], [-60, -78], 3.8, 0.4)]), SC, { hi: SC_L, lo: SC_D, line: 2.6 });
        stroke(c, [[-6, -60], [-20, -70], [-38, -66], [-56, -76]], 0.9, alpha(SILVER, lv >= 5 ? 0.7 : 0.35), true);
      }
      if (lv >= 8) { glow(c, -40, -62, 9, EYE, 0.45); glow(c, -60, -78, 9, EYE, 0.45); glow(c, -38, -48, 8, EYE, 0.35); }
    },
  },
  grow: {
    back: [[4, [-66, -86, 2, -20]]],
    armF: [[4, [-4, -84, 24, -40]]],
    armB: [[4, [-22, -80, 2, -40]]],
    head: [[4, [-52, -112, 38, -54]], [7, [-52, -124, 42, -54]], [8, [-52, -124, 42, -54]]],
    foreF: [[4, [6, -118, 84, -26]]],
  },
  bounds: [[4, [-60, -112, 50, 2]], [7, [-60, -118, 50, 2]], [8, [-60, -120, 50, 2]]],
  portrait: [[7, [6, -86, 40]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c, [tx, ty] = L.pt('foreF', ...DG([[44, 6]])[0]);
    L.glow(tx, ty, 11, PAL.glowP, 0.22 + 0.12 * Math.sin(L.t * 5) * fx);
    if (fx > 0 && L.anim !== 'die') for (let i = 0; i < (lv >= 8 ? 4 : 2); i++) { // gölge dumanı: omuz/etek hizasından yükselen koyu kabarcıklar
      const ph = (L.t * 0.45 + i / 4) % 1, x = -10 + i * 9 + Math.sin(ph * 5 + i) * 3, y = -34 - ph * 30;
      c.beginPath(); c.arc(x, y, 3 + 5 * ph, 0, Math.PI * 2); c.fillStyle = alpha('#1B1030', 0.34 * (1 - ph)); c.fill();
    }
    if (lv >= 8) L.glow(2, -64, 28, PAL.glowP, 0.08 + 0.04 * Math.sin(L.t * 2.6) * fx);
  },
  unlocks: {
    2: ['Kırmızı hançer sargıları', 'Gümüş dikişli kapüşon'],
    3: ['Kanca siperlikler', 'Boyun tokası'],
    4: ['Dikenli gölge omuzluğu', 'Uzun yırtık uçlu eşarp', 'Tırtıklı uzun bıçak'],
    5: ['Gümüş işleme', 'Parlak bıçak kenarı', 'Altın kabzalar', 'Parlayan gözler'],
    6: ['Gölge enerjisi', 'Parlayan bıçaklar', 'Gölge dumanı'],
    7: ['Kapüşon bıçak boynuzları', 'Kanatlı siperlik', 'Mücevherli kabza'],
    8: ['Taç dikenleri', 'Parlayan eşarp uçları', 'Bıçak kenar ışığı', 'Gölge aurası'],
  },
};
void glowless; void blob; void circ;
function glowless(): void { /* yer tutucu */ }
// tüp benzeri şerit (kit.tube ile aynı sonuç): uçları daralan eğri
function tubeLike(a: Pt, b: Pt, c: Pt, d: Pt, w0: number, w1: number): Pt[] {
  const L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, q = bez(a, b, c, d, t), w = w0 + (w1 - w0) * t, nx = -Math.sin(q.a), ny = Math.cos(q.a); L.push([q.x + nx * w, q.y + ny * w]); R.push([q.x - nx * w, q.y - ny * w]); }
  return [...L, ...R.reverse()];
}
