// YEMİNLİ ŞÖVALYE (oathknight) evrimi — gümüş plakalı tank, kutsal şampiyon şövalyeye dönüşür.
// 2–3: altın kenar/perçin, miğfer haçı, köşe plakaları · 4: yüksek kret + büyük yele, katmanlı omuzluk, taçlı kule kalkan, dikenli çekiç
// 5: altın işleme, altın kenarlı pelerin, altın çekiç kenarı · 6: kutsal rünler ve altın ışık · 7: kanatlı miğfer, kanatlı arma, omuz madalyonları
// 8: şampiyon (hale, büyük pelerin, parlayan çekiç ve kalkan, kutsal ışık aurası).
import { PAL, alpha, blob, circ, darken, flat, glow, poly, shade, stroke, trim, xf } from '../kit';
import { edgeLight, feather, gem, glyph, haloRing, hornCap, lame, plume, spike, studs, sunburst, wings } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const ST = '#8E8CAD', ST_D = '#53507A', ST_L = '#DAD8F2', CR = '#B5263D', CR_D = '#701329', CR_L = '#EE6479', HOLY = '#FFD86A';
const FIST: Pt = [28.4, -54];
const HM = xf(FIST[0] + 0.6, FIST[1], -1.36);                  // çekiç ekseni
const HM_HEAD: Pt = HM([[37.5, 0]])[0];
const SB: Pt = [17.4, -47];                                      // kalkan göbeği
const SHIELD: Pt[] = [[6, -66], [26, -66], [29.6, -58], [29, -30], [17.4, -9], [6, -30], [5, -58]];
const gold = { hi: PAL.goldL, lo: PAL.goldD };

export const oathknightEvo: UnitEvo = {
  over: {
    foreB: (c, lv) => {
      if (lv >= 2) { flat(c, blob(SHIELD, true, 0.35), null, 1.8, PAL.gold); studs(c, [[8, -56], [26.6, -56], [9.6, -34], [25, -34], [17.4, -14]], 1.3); }
      if (lv >= 3) for (const [x, y, a] of [[7.6, -64, 0.7], [26.8, -64, 2.4], [17.4, -12, 1.57]] as const) { const P = xf(x, y, a); shade(c, poly(P([[0, -3.4], [6, 0], [0, 3.4]])), PAL.gold, { line: 1.4, ...gold }); }
      if (lv >= 4) for (const [x, h] of [[10, 6], [17.4, 9], [24.8, 6]] as const) shade(c, poly([[x - 2.6, -65.4], [x, -66 - h], [x + 2.6, -65.4]]), PAL.gold, { line: 1.5, ...gold }); // taçlı üst kenar
      if (lv >= 5) { // altın işleme: yüzde kıvrımlar
        for (const sg of [-1, 1]) { const X = (x: number): number => 17.4 + sg * x; stroke(c, [[X(2.6), -60], [X(6.4), -56], [X(7.2), -52]], 1.1, alpha(PAL.goldL, 0.85), true); stroke(c, [[X(3), -36], [X(6.6), -30], [X(5.4), -23]], 1.1, alpha(PAL.goldL, 0.85), true); }
      }
      if (lv >= 6) { // kutsal ışık: haç çizgileri + rün halkası
        stroke(c, [[17.4, -62], [17.4, -17]], 3, alpha(HOLY, 0.3)); stroke(c, [[8.6, -48], [26, -48]], 3, alpha(HOLY, 0.3)); glow(c, SB[0], SB[1], 17, HOLY, 0.32);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; glyph(c, SB[0] + 8.4 * Math.cos(a), SB[1] + 8.4 * Math.sin(a), 1.4, i, '#FFF1C2', 0.9, 0.95); }
      }
      if (lv >= 7) { // kanatlı arma: göbek üstten yeniden çizilir
        wings(c, SB[0], SB[1] - 1, 19, PAL.gold);
        glow(c, SB[0], SB[1], 11, HOLY, 0.4);
        shade(c, circ(SB[0], SB[1], 6.2), PAL.gold, { line: 2, ...gold });
        shade(c, poly([[SB[0], SB[1] - 5], [SB[0] + 3, SB[1]], [SB[0], SB[1] + 5], [SB[0] - 3, SB[1]]]), PAL.pur, { line: 1.5, hi: PAL.purL, lo: PAL.purD });
      }
      if (lv >= 8) edgeLight(c, [[5, -56], [6.4, -65.6], [16, -66.4], [26, -66]], '#fff', 1.2, 0.8);
    },
    front: (c, lv) => {
      if (lv >= 5) trim(c, [[-3.4, -33.6], [4, -34], [15.6, -34.2]], 1.6, PAL.gold, true);
      if (lv >= 6) glow(c, 6.6, -24, 12, HOLY, 0.3);
    },
    back: (c, lv) => {
      if (lv >= 5) trim(c, [[-25.6, -27], [-22.6, -14.6], [-17, -18.6], [-13, -10.8], [-9, -19.6], [-5, -12.8], [-2.4, -26]], 1.6, PAL.gold, true);
    },
    armF: (c, lv) => {
      if (lv >= 2 && lv < 4) studs(c, [[3.6, -62], [16.4, -62.6], [10, -56]], 1.4);
      if (lv >= 4) { // katmanlı omuzluk + uzun diken
        lame(c, [[-4, -58], [-2, -68], [8, -74], [20, -70], [24, -62], [22, -54], [14, -50], [2, -52]], ST, { edge: PAL.gold, hi: ST_L, line: 2.6 });
        lame(c, [[-3.6, -55.6], [3, -51.6], [14, -49.4], [23, -53], [22, -47], [13, -44.4], [2, -47.4]], ST_D, { edge: PAL.gold, hi: ST, line: 2.2 });
        shade(c, poly([[8, -73], [13.4, -91], [18.4, -72]]), ST_L, { line: 2.4 });
        studs(c, [[1.6, -62], [8, -66.6], [16, -66], [21, -60.6]], 1.4);
      }
      if (lv >= 5) { trim(c, [[-4, -58], [-2, -68], [8, -74], [20, -70], [24, -62]], 1.7, PAL.goldL, true); stroke(c, [[0, -60], [4, -66.4], [10, -70], [18, -68]], 1, alpha(PAL.goldL, 0.85), true); }
      if (lv >= 7) sunburst(c, 11.6, -62.4, 3.6, 10, PAL.gold, PAL.purL);
      if (lv >= 8) { hornCap(c, 13.8, -89, -1.4, 3.8); edgeLight(c, [[-2, -62], [0.6, -69.4], [8, -73.4], [18, -71]], '#fff', 1.1, 0.8); }
    },
    armB: (c, lv) => {
      if (lv >= 4) { lame(c, [[-30, -58], [-28, -69], [-18, -75], [-7, -71], [-3, -61], [-8, -54], [-20, -54]], darken(ST, 0.14), { edge: darken(PAL.gold, 0.15), hi: ST_L, line: 2.6 }); shade(c, poly([[-24, -73], [-28.4, -90], [-16.6, -74]]), darken(ST_L, 0.14), { line: 2.4 }); studs(c, [[-25, -62], [-17, -68], [-9, -66]], 1.3, darken(PAL.goldL, 0.15)); }
      if (lv >= 5) trim(c, [[-30, -58], [-28, -69], [-18, -75], [-7, -71]], 1.7, darken(PAL.goldL, 0.1), true);
      if (lv >= 7) sunburst(c, -17, -64, 3.5, 10, darken(PAL.gold, 0.1), PAL.purL);
    },
    foreF: (c, lv) => {
      if (lv >= 2) { trim(c, HM([[9, -3.2], [9, 3.2]]), 2, PAL.gold, false); trim(c, HM([[19, -3.2], [19, 3.2]]), 2, PAL.gold, false); }
      if (lv >= 3) gem(c, ...HM([[-9, 0]])[0], 2.2, PAL.purL, 0.3);
      if (lv >= 4) for (const sg of [-1, 1]) { const [x, y] = HM([[37.5, sg * 11]])[0]; spike(c, x, y, -1.36 + (sg < 0 ? -1.57 : 1.57), 7.6, 5, ST_L); }
      if (lv >= 5) trim(c, HM([[28, -11], [47, -11], [47, 11], [28, 11], [28, -11]]), 1.6, PAL.gold, false);
      if (lv >= 6) { glow(c, HM_HEAD[0], HM_HEAD[1], 22, HOLY, 0.28); [-6, 0, 6].forEach((y, i) => glyph(c, ...HM([[37.5, y]])[0], 1.7, i, '#FFF1C2', 1, 1)); }
      if (lv >= 7) for (const sg of [-1, 1]) { const [x, y] = HM([[30, sg * 10]])[0]; for (let i = 0; i < 3; i++) feather(c, x, y, -1.36 + (sg < 0 ? -1.57 - 0.5 - i * 0.28 : 1.57 + 0.5 + i * 0.28) + Math.PI, 11 - i * 2, 2.6, PAL.gold, { hi: PAL.goldL, lo: PAL.goldD }); }
      if (lv >= 8) { glow(c, HM_HEAD[0], HM_HEAD[1], 28, HOLY, 0.2); edgeLight(c, HM([[28, -11], [47, -11]]), '#fff', 1.2, 0.85, false); }
    },
    head: (c, lv) => {
      if (lv >= 3) { // alın haçı
        shade(c, poly([[9.8, -103], [12.4, -103], [12.4, -97.4], [17.6, -97.4], [17.6, -95], [12.4, -95], [12.4, -90], [9.8, -90], [9.8, -95], [5.2, -95], [5.2, -97.4], [9.8, -97.4]]), PAL.gold, { line: 1.6, ...gold });
      }
      if (lv >= 4) { // yüksek kret + büyük yele
        shade(c, poly([[-8, -101], [-3, -116], [14, -121], [26, -105], [22, -98], [8, -102]]), PAL.gold, { line: 2.2, ...gold });
        plume(c, 2, -108, -2.7, 40, 11.4, CR, { hi: CR_L, lo: CR_D, curl: 0.22 });
        plume(c, 8, -111, -2.25, 30, 8.4, '#8E1A31', { hi: CR_L, lo: '#4A0C1C', curl: 0.24 });
      }
      if (lv >= 5) { trim(c, [[-12, -88], [-4, -98], [12, -103], [24, -98]], 1.5, PAL.goldL, true); trim(c, [[14.6, -90], [18, -90]], 1.4, PAL.gold, false); }
      if (lv >= 6) { glow(c, 11.4, -80.4, 9, HOLY, 0.4); glow(c, 21, -80.6, 8, HOLY, 0.4); }
      if (lv >= 7) { // kanatlı miğfer: arka yana altın tüyler
        [[-2.95, 25], [-2.62, 27], [-2.3, 24], [-2.0, 19]].forEach(([a, L], i) => feather(c, -9, -88 + i * 2.6, a, L, 4.2, PAL.gold, { hi: PAL.goldL, lo: PAL.goldD }));
      }
      if (lv >= 8) edgeLight(c, [[-12, -84], [-8, -96], [6, -104], [18, -100]], '#fff', 1.1, 0.8);
    },
  },
  under: {
    head: (c, lv) => {
      if (lv >= 8) haloRing(c, 6, -84, 27, 31, HOLY, 0.6, 1.6); // kutsal hale
    },
    back: (c, lv) => {
      if (lv >= 8) { // büyük pelerin
        shade(c, blob([[-3, -66], [-16, -64], [-28, -50], [-34, -28], [-31, -10], [-25, -15], [-21, -6], [-16, -14], [-12, -5], [-7, -14], [-3, -8], [-1, -24]], true, 0.5), CR_D, { line: 2.4, hi: '#B33A52', lo: '#44091A' });
        trim(c, [[-33, -27], [-31, -10.6], [-25, -15.6], [-21, -6.6], [-16, -14.6], [-12, -5.6], [-7, -14.6], [-3, -8.6]], 1.6, PAL.gold, true);
      }
    },
  },
  grow: {
    foreB: [[2, [-10, -74, 40, -4]], [7, [-14, -78, 48, -4]]],
    armF: [[4, [-8, -96, 28, -40]]],
    armB: [[4, [-34, -96, 2, -40]]],
    head: [[4, [-46, -128, 40, -54]], [7, [-46, -128, 40, -54]], [8, [-46, -128, 40, -50]]],
    back: [[8, [-40, -72, 2, -2]]],
    foreF: [[3, [6, -116, 80, -22]], [4, [0, -120, 84, -18]]],
  },
  bounds: [[4, [-40, -128, 58, 2]], [8, [-42, -130, 58, 2]]],
  portrait: [[4, [4, -88, 42]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c, [hx, hy] = L.pt('foreF', HM_HEAD[0], HM_HEAD[1]);
    if (fx > 0 && L.anim !== 'die') for (let i = 0; i < (lv >= 8 ? 3 : 2); i++) { // çekiç başından yükselen kutsal kıvılcımlar
      const ph = (L.t * 0.6 + i / 3) % 1; c.beginPath(); c.arc(hx + Math.sin(ph * 6 + i * 2) * 4, hy - 6 - ph * 18, 1.4 * (1 - ph) + 0.3, 0, Math.PI * 2); c.fillStyle = alpha('#FFF1C2', 0.9 * (1 - ph)); c.fill();
    }
    if (lv >= 8) L.glow(4, -70, 34, HOLY, 0.08 + 0.04 * Math.sin(L.t * 2) * fx);
  },
  unlocks: {
    2: ['Altın kalkan kenarı', 'Perçinli omuzluk', 'Altın çekiç bantları'],
    3: ['Miğfer haçı', 'Kalkan köşe plakaları', 'Mücevherli çekiç ucu'],
    4: ['Yüksek miğfer kreti ve yele', 'Katmanlı omuzluk', 'Taçlı kule kalkan', 'Dikenli çekiç başı'],
    5: ['Altın işlemeli kalkan', 'Altın kenarlı pelerin', 'Altın çekiç kenarı', 'Altın miğfer şeritleri'],
    6: ['Kutsal rünler', 'Parlayan haç', 'Işıklı çekiç başı'],
    7: ['Kanatlı arma', 'Kanatlı miğfer', 'Omuz madalyonları', 'Kanatlı çekiç'],
    8: ['Kutsal hale', 'Büyük pelerin', 'Kenar ışığı', 'Kutsal ışık aurası'],
  },
};
void gem; void darken;
