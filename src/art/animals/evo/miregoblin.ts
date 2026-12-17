// BATAKLIK GOBLİNİ (miregoblin) evrimi — çivili sopalı serseri, kabile savaş şefine dönüşür.
// 2–3: demir bantlar, perçinli kalkan, kafatası boyası, kemik tılsım · 4: kemik taç + diş omuzluk + dikenli sopa başı
// 5: demir levhalı kalkan, altın dişler, demir kuşaklı sopa · 6: zehirli yeşil rünler ve parlama · 7: kafatası totemi bayrağı, altın kolye
// 8: savaş şefi (tüylü savaş başlığı, zehir aurası, kenar ışığı).
import { PAL, alpha, blob, circ, darken, flat, glow, poly, shade, stroke, trim, xf } from '../kit';
import { bez, edgeLight, feather, gem, glyph, skull, spike, studs, tusk } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const GREEN = '#8DBB4A', GREEN_L = '#BEE06E', GREEN_D = '#4E7B2C', PATCH = '#6B3FA3', WOOD = '#8A5A36';
const BONE = '#F7EFD5', IRON = '#B9B8D0', IRON_D = '#6A6A88', SLIME = '#8CFF5E';
const FIST: Pt = [28.4, -54];
const CL = xf(FIST[0], FIST[1], -1.28);                 // sopa ekseni
const CLUB_HEAD: Pt = CL([[44, -2]])[0];
const SHIELD: Pt = [12.6, -40];

export const miregoblinEvo: UnitEvo = {
  over: {
    foreF: (c, lv) => {
      if (lv >= 2) { trim(c, CL([[34, -7.4], [34, 7.4]]), 2.6, IRON_D, false); trim(c, CL([[12, -3.6], [12, 3.6]]), 2.2, IRON_D, false); }
      if (lv >= 4) { // dikenli sopa başı: büyük demir dikenler
        const ang = -1.28;
        for (const [lx, ly, a, L] of [[42, -9, -1.57, 8], [49, -7.4, -0.9, 8], [53, -1, -0.1, 8], [49, 6, 0.8, 8], [41, 8.4, 1.57, 8], [35.6, 4.6, 2.3, 6.4], [36.4, -5.6, -2.3, 6.4]] as const) {
          const [gx, gy] = CL([[lx, ly]])[0]; spike(c, gx, gy, ang + a, L, 4.2, IRON);
        }
      }
      if (lv >= 5) { trim(c, CL([[27, -3.6], [27, 3.6]]), 3, IRON, false); trim(c, CL([[58, -2], [57, 2]]), 2, IRON, false); stroke(c, CL([[2, -2.6], [26, -3]]), 1, alpha('#fff', 0.45)); }
      if (lv >= 6) { glow(c, CLUB_HEAD[0], CLUB_HEAD[1], 20, SLIME, 0.28); glyph(c, ...CL([[44, 0]])[0], 2.4, 1, SLIME, 1.2, 1); }
      if (lv >= 8) { glow(c, CLUB_HEAD[0], CLUB_HEAD[1], 26, SLIME, 0.25); edgeLight(c, CL([[30, -8], [42, -11], [54, -2]]), '#fff', 1.1, 0.7); }
    },
    foreB: (c, lv) => {
      const [cx, cy] = SHIELD;
      if (lv >= 2) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; flat(c, circ(cx + 7.6 * Math.cos(a), cy + 7.6 * Math.sin(a), 1), IRON, 0.8); }
      if (lv >= 3) skull(c, cx, cy - 1.4, 3.8, '#EFE6C8', '#2B1B3C', lv >= 6 ? SLIME : undefined);
      if (lv >= 5) { flat(c, circ(cx, cy, 9.2), null, 2.4, IRON); for (const a of [0.78, 2.36, 3.93, 5.5]) trim(c, [[cx + 3.8 * Math.cos(a), cy + 3.8 * Math.sin(a)], [cx + 9.2 * Math.cos(a), cy + 9.2 * Math.sin(a)]], 2.2, IRON_D, false); }
      if (lv >= 6) glow(c, cx, cy, 14, SLIME, 0.22);
      if (lv >= 7) { flat(c, circ(cx, cy, 9.6), null, 1.6, PAL.goldL); }
    },
    armF: (c, lv) => {
      if (lv >= 4) { // diş omuzluk: üç kıvrık kemik diş + deri bağ
        stroke(c, [[3.4, -55], [9.6, -53.6], [15, -55.6]], 3, '#2B1B3C'); stroke(c, [[3.4, -55], [9.6, -53.6], [15, -55.6]], 1.6, '#8A5A36');
        tusk(c, 5, -60, -2.35, 11, 3, BONE, 0.5); tusk(c, 9.6, -62, -1.57, 13, 3.4, BONE, -0.4); tusk(c, 14, -60, -0.8, 11, 3, BONE, -0.5);
      }
      if (lv >= 5) studs(c, [[6, -56], [12, -55.4]], 1.2, PAL.goldL);
      if (lv >= 8) edgeLight(c, [[3, -58], [5, -63], [11, -64], [15, -60]], '#fff', 1, 0.7);
    },
    body: (c, lv) => {
      if (lv >= 3) { gem(c, 0.6, -52.6, 2.2, lv >= 6 ? SLIME : GREEN_L, lv >= 6 ? 0.5 : 0.2); stroke(c, [[0.6, -56.2], [0.6, -54.6]], 0.8, '#3a2a20'); }
      if (lv >= 7) { stroke(c, [[-6, -61.6], [0.4, -55.2], [8, -61.2]], 2, PAL.gold, true); }
    },
    head: (c, lv) => {
      if (lv >= 2) for (const [x, y] of [[-23, -86.6], [-30, -88.4]] as const) { flat(c, circ(x, y, 1.9), null, 1.5, PAL.gold); }
      if (lv >= 4 && lv < 8) { // kemik taç: bantta üç sivri diş
        stroke(c, [[1, -91.4], [8, -95], [18, -95], [26, -91]], 3.4, '#2B1B3C', true); stroke(c, [[1, -91.4], [8, -95], [18, -95], [26, -91]], 2, BONE, true);
        for (const [x, y, a, L] of [[5.6, -94, -2.1, 9], [13, -96.6, -1.57, 12], [20.6, -94, -1.0, 9]] as const) tusk(c, x, y, a, L, 2.8, BONE, 0.15);
      }
      if (lv >= 5) for (const x of [11, 22]) flat(c, poly([[x - 1.5, -67.4], [x + 1.5, -67.4], [x, -64]]), PAL.goldL, 0.9); // altın dişler
      if (lv >= 6) { glow(c, 10.4, -81, 8, SLIME, 0.2); glow(c, 22, -81.4, 7, SLIME, 0.2); }
      if (lv >= 8) { // savaş başlığı: büyük tüy yelpazesi + kafatası alın süsü
        const cols: Array<[string, string, string]> = [[PATCH, '#9B66D6', '#3E1F6C'], [GREEN, GREEN_L, GREEN_D], [PAL.gold, PAL.goldL, PAL.goldD], [GREEN, GREEN_L, GREEN_D], [PATCH, '#9B66D6', '#3E1F6C']];
        [[-2.85, 24], [-2.35, 29], [-1.85, 31], [-1.35, 29], [-0.85, 24]].forEach(([a, L], i) => feather(c, 13, -97, a, L, 5.6, cols[i][0], { hi: cols[i][1], lo: cols[i][2] }));
        stroke(c, [[1, -91.4], [8, -95], [18, -95], [26, -91]], 3.6, '#2B1B3C', true); stroke(c, [[1, -91.4], [8, -95], [18, -95], [26, -91]], 2.2, PAL.goldL, true);
        skull(c, 13.4, -94.6, 3.2, BONE, '#2B1B3C', SLIME);
      }
    },
  },
  under: {
    back: (c, lv) => {
      if (lv >= 7) { // kafatası totemi: sırt direği + mor bayrak
        shade(c, poly([[-14.6, -46], [-12.6, -46], [-18.4, -108], [-20.6, -108]]), WOOD, { line: 2.2, hi: '#B7824F', lo: '#4A2C18' });
        shade(c, blob([[-19, -104], [-12, -101], [-5, -104.4], [-8, -97], [-5, -91], [-13, -93.6], [-19.6, -91]], true, 0.5), PATCH, { line: 2.2, hi: '#9B66D6', lo: '#3E1F6C' });
        skull(c, -12.6, -98.4, 3.6, BONE, '#2B1B3C', lv >= 8 ? SLIME : undefined);
        for (let i = 0; i < 3; i++) feather(c, -19.8, -106.4 + i * 1.2, -2.2 - i * 0.28, 11 - i, 2.6, i === 1 ? PAL.gold : GREEN, { hi: i === 1 ? PAL.goldL : GREEN_L, lo: i === 1 ? PAL.goldD : GREEN_D });
      }
    },
  },
  grow: {
    foreF: [[2, [6, -116, 90, -20]], [4, [6, -122, 96, -14]]],
    head: [[2, [-54, -112, 50, -56]], [8, [-54, -134, 50, -56]]],
    back: [[7, [-34, -116, 4, -28]]],
    armF: [[4, [-4, -80, 24, -40]]],
  },
  bounds: [[4, [-46, -116, 60, 2]], [7, [-46, -118, 60, 2]], [8, [-46, -130, 60, 2]]],
  portrait: [[8, [-3, -86, 52]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c, [hx, hy] = L.pt('foreF', CLUB_HEAD[0], CLUB_HEAD[1]);
    if (fx > 0 && L.anim !== 'die') for (let i = 0; i < (lv >= 8 ? 3 : 2); i++) { // sopa başından yükselen zehirli kabarcıklar
      const ph = (L.t * 0.6 + i / 3) % 1; c.beginPath(); c.arc(hx + Math.sin(ph * 6 + i * 2) * 4, hy - 4 - ph * 16, 1.6 * (1 - ph) + 0.4, 0, Math.PI * 2); c.fillStyle = alpha(SLIME, 0.85 * (1 - ph)); c.fill();
    }
    if (lv >= 8) L.glow(hx, hy, 24, SLIME, 0.1 + 0.05 * Math.sin(L.t * 3) * fx);
  },
  unlocks: {
    2: ['Demir sopa bantları', 'Perçinli kalkan', 'Altın küpeler'],
    3: ['Kafatası boyalı kalkan', 'Tılsım kolye'],
    4: ['Kemik taç', 'Diş omuzluk', 'Dikenli sopa başı'],
    5: ['Demir levhalı kalkan', 'Altın dişler', 'Demir kuşaklı sopa'],
    6: ['Zehirli yeşil ışıma', 'Parlayan kafatası boyası', 'Sopa başı kabarcıkları'],
    7: ['Kafatası totemi bayrağı', 'Altın kolye', 'Altın kalkan çerçevesi'],
    8: ['Tüylü savaş başlığı', 'Alın kafatası süsü', 'Zehir aurası', 'Kenar ışığı'],
  },
};
void bez; void darken;
