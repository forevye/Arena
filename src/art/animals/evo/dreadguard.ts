// KARA MUHAFIZ (dreadguard) evrimi — kara demir zırhlı muhafız komutana dönüşür.
// Kartta ve savaşta GÖRÜNEN parçalar evrilir: omuzluklar, miğfer/boynuz/yele, kalkan yüzü, kılıç, pelerin kenarı.
// 2–3: altın bağlar, perçinler, boynuz halkaları, kol zırhı · 4: katmanlı omuzluk + miğfer yelesi + muhafız armalı kalkan
// 5: altın işleme, altın kenarlı pelerin, çelik kenar · 6: rünlü kılıç/kalkan/omuz · 7: kanatlı kalkan, madalyonlar, altın uçlu boynuzlar
// 8: komutan (büyük yele, altın taç, büyük pelerin, kanatlı kabza, mühür aurası).
import { PAL, INK, alpha, blob, circ, darken, flat, glow, poly, shade, spec, stroke, trim, tube, xf } from '../kit';
import { bez, edgeLight, gem, glyph, haloRing, hornCap, lame, plume, ringAt, runeStroke, strap, studs, sunburst, wings } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const IRON = '#4A4668', IRON_D = '#2A2640', IRON_L = '#A7A2CC', CRIM = '#C42F45', CRIM_D = '#8A1F36';
const SW = { x: 31, y: -54.5, a: -1.36 };
const swP = xf(SW.x, SW.y, SW.a);
const SH = { x: 15, y: -38.5, r: 13.5 };                                                   // kalkan merkezi / yarıçapı
const HR: [Pt, Pt, Pt, Pt] = [[14, -94], [22, -98], [31, -102], [34, -115]];                // sağ boynuz eğrisi
const HL: [Pt, Pt, Pt, Pt] = [[-7, -92], [-13, -97], [-20, -103], [-22.5, -115.5]];         // sol boynuz eğrisi
const BROW: Pt[] = [[-13.5, -80], [-7, -86], [2, -88.6], [12, -89], [20.6, -89.6]];          // miğfer kaş bandı
const gold = { hi: PAL.goldL, lo: PAL.goldD };

export const dreadguardEvo: UnitEvo = {
  over: {
    body: (c, lv) => {
      if (lv >= 2) { strap(c, [[-8.6, -60], [-8, -49], [-8.4, -39.5]], 3, '#B8844F'); strap(c, [[12.6, -60.5], [13, -49], [13, -39.5]], 3, '#B8844F'); }
    },
    back: (c, lv) => {
      if (lv >= 5) trim(c, [[-23.4, -33], [-20.6, -24.6], [-18, -28.4], [-15.4, -20.8], [-12, -27.4], [-8.6, -20.2], [-5.5, -26.4], [-3.2, -22.8]], 1.5, PAL.gold, true); // altın kenarlı pelerin
    },
    front: (c, lv) => {
      if (lv >= 5) { // kalça plakaları
        lame(c, [[-13, -34.4], [-1.6, -34.6], [-0.6, -26.6], [-7, -23.4], [-13.4, -27]], IRON, { edge: PAL.gold, hi: IRON_L });
        lame(c, [[12.6, -34.4], [19, -33.6], [19.4, -25.6], [15.4, -22.6], [11.6, -26.6]], IRON_D, { edge: PAL.gold, hi: IRON });
        studs(c, [[-9, -31], [-4.6, -31.4], [15.6, -30.4]], 1.1);
      }
    },
    armF: (c, lv) => {
      if (lv >= 2 && lv < 4) { trim(c, [[2.4, -61.4], [8, -65], [15.2, -62.2]], 1.9, PAL.gold, true); studs(c, [[4.4, -57.6], [14.6, -58.4]], 1.5); }
      if (lv >= 4) { // katmanlı omuz zırhı + uzun diken
        lame(c, [[-4, -58], [-1.6, -68], [8, -73.4], [18.6, -70.6], [23.6, -62], [22, -54.6], [14, -52], [3, -53.4]], IRON, { edge: PAL.gold, hi: IRON_L, line: 2.6 });
        lame(c, [[-3.6, -55.6], [3, -51.6], [13.6, -50], [22.6, -53], [21.4, -47.6], [12.6, -45], [2, -47.6]], IRON_D, { edge: PAL.gold, line: 2.2 });
        shade(c, poly([[9.4, -71.4], [14.6, -88], [18.6, -70]]), IRON_L, { line: 2.4 });
        trim(c, [[8.4, -72], [19.4, -70.6]], 2, PAL.gold, false);
        studs(c, [[1.6, -62], [8, -66.4], [15.6, -65.4], [20.4, -60.6]], 1.4);
      }
      if (lv >= 5) { // altın işleme + parlak kenar
        trim(c, [[-4, -58], [-1.6, -68], [8, -73.4], [18.6, -70.6], [23.6, -62]], 1.7, PAL.goldL, true);
        stroke(c, [[0, -60], [4, -66], [10, -70], [17, -68.6]], 1, alpha(PAL.goldL, 0.85), true); stroke(c, [[2, -56.4], [8, -60.4], [15, -61], [21, -58]], 1, alpha(PAL.goldL, 0.8), true);
      }
      if (lv >= 6) { glow(c, 11.5, -62.6, 8, PAL.glowP, 0.5); glyph(c, 11.5, -62.6, 2.4, 1, '#E7C8FF', 1.1); }
      if (lv >= 7) { sunburst(c, 11.5, -62.6, 3.5, 10, PAL.gold, PAL.purL); }
      if (lv >= 8) { hornCap(c, 14.4, -86, -1.38, 3.6); edgeLight(c, [[-2, -62], [0.6, -68.4], [8, -72.6], [16, -71]], '#fff', 1.1, 0.8); }
    },
    armB: (c, lv) => {
      if (lv >= 2 && lv < 4) { trim(c, [[-13.6, -61.4], [-8.4, -64], [-3.6, -60.6]], 1.8, PAL.gold, true); studs(c, [[-11.4, -57.6], [-5, -57.4]], 1.4); }
      if (lv >= 4) {
        lame(c, [[-27, -58.6], [-25, -68.4], [-15, -74.6], [-5, -71], [-1, -61], [-6, -54.6], [-18, -54.4]], darken(IRON, 0.15), { edge: darken(PAL.gold, 0.15), hi: IRON_L, line: 2.6 });
        shade(c, poly([[-21.4, -72.6], [-25.6, -88], [-14.6, -73]]), darken(IRON_L, 0.15), { line: 2.4 });
        studs(c, [[-22, -62], [-15, -67], [-7, -65.6]], 1.3, darken(PAL.goldL, 0.15));
      }
      if (lv >= 5) { trim(c, [[-27, -58.6], [-25, -68.4], [-15, -74.6], [-5, -71]], 1.7, darken(PAL.goldL, 0.1), true); stroke(c, [[-23, -61], [-19, -67], [-12, -70.6]], 1, alpha(PAL.goldL, 0.8), true); }
      if (lv >= 6) { glow(c, -14.5, -63.4, 8, PAL.glowP, 0.5); glyph(c, -14.5, -63.4, 2.4, 3, '#E7C8FF', 1.1); }
      if (lv >= 7) sunburst(c, -14.5, -63.4, 3.5, 10, darken(PAL.gold, 0.1), PAL.purL);
      if (lv >= 8) hornCap(c, -25.2, -86, -1.76, 3.6, darken(PAL.gold, 0.1));
    },
    foreB: (c, lv) => {
      const { x: cx, y: cy, r: R } = SH;
      if (lv >= 3) { flat(c, circ(cx, cy, R - 6.2), null, 1.7, PAL.goldL); studs(c, [[cx, cy - R + 4], [cx + R - 4, cy], [cx, cy + R - 4], [cx - R + 4, cy]], 1.5); }
      if (lv >= 4) { // muhafız arması: boynuzlu miğfer yüzü
        flat(c, circ(cx, cy, R - 3.2), '#2F2A48', 0); flat(c, circ(cx, cy, R - 3.2), null, 1.8);
        glow(c, cx, cy, 14, PAL.glowP, 0.5);
        for (const sg of [-1, 1]) shade(c, poly(tube([cx + sg * 3.4, cy - 3], [cx + sg * 6.4, cy - 8], [cx + sg * 8.2, cy - 10], [cx + sg * 9.2, cy - 13.4], 1.8, 0.2)), PAL.gold, { line: 1.3, ...gold });
        shade(c, blob([[cx - 5, cy - 7], [cx + 5, cy - 7], [cx + 6, cy - 1], [cx + 3.4, cy + 7.4], [cx - 3.4, cy + 7.4], [cx - 6, cy - 1]], true, 0.7), PAL.gold, { line: 1.6, ...gold });
        flat(c, poly([[cx - 4.2, cy - 2.6], [cx - 0.8, cy - 1.2], [cx - 0.8, cy + 0.8], [cx - 4.2, cy - 0.4]]), PAL.purL, 0.9); flat(c, poly([[cx + 4.2, cy - 2.6], [cx + 0.8, cy - 1.2], [cx + 0.8, cy + 0.8], [cx + 4.2, cy - 0.4]]), PAL.purL, 0.9);
        stroke(c, [[cx, cy + 1], [cx, cy + 6]], 1, alpha(INK, 0.7));
      }
      if (lv >= 6) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; glyph(c, cx + (R - 1.6) * Math.cos(a), cy + (R - 1.6) * Math.sin(a), 1.25, i, PAL.purL, 0.9, 0.95); }
      if (lv >= 7) for (const a of [-1.57, -0.95, -2.19]) hornCap(c, cx + (R + 5.5) * Math.cos(a), cy + (R + 5.5) * Math.sin(a), a, 2.8);
      if (lv >= 8) haloRing(c, cx, cy, R + 4.4, R + 4.4, PAL.purL, 0.55, 1.2);
    },
    foreF: (c, lv) => {
      if (lv >= 2) gem(c, ...swP([[-9.6, 0]])[0], 2.2, PAL.purL, 0.45);
      if (lv >= 3) { // kol zırhı (vambrace)
        lame(c, [[15, -53.5], [19.4, -44.1], [27.5, -48.1], [23.3, -57.1]], IRON, { edge: PAL.gold, hi: IRON_L, line: 2.2 });
        trim(c, [[17.6, -50.6], [22.2, -45.6]], 1.5, PAL.gold, false); trim(c, [[22, -55.6], [26, -50.2]], 1.5, PAL.gold, false);
      }
      if (lv >= 5) { // çelik kenar + altın kakma
        stroke(c, swP([[10, -3.2], [48, -2.6]]), 1.1, '#fff'); stroke(c, swP([[10, 3.2], [48, 2.6]]), 0.9, alpha('#9AA4D8', 0.9));
        trim(c, swP([[10.6, -3.3], [10.6, 3.3]]), 2, PAL.gold, false);
      }
      if (lv >= 6) {
        const mid = swP([[32, 0]])[0]; glow(c, mid[0], mid[1], 24, PAL.glowP, 0.3);
        [16, 24, 32, 40, 47].forEach((x, i) => { const [gx, gy] = swP([[x, 0]])[0]; glyph(c, gx, gy, 1.7, i, '#E7C8FF', 0.9, 1); });
      }
      if (lv >= 8) { // kanatlı kabza + bıçak kenar ışığı
        for (const sg of [-1, 1]) shade(c, poly(swP([[3.6, sg * 8], [0.4, sg * 15], [9, sg * 12.4], [9.6, sg * 8]])), PAL.gold, { line: 1.5, ...gold });
        edgeLight(c, swP([[12, -3.4], [30, -3.1], [48, -2.4]]), '#fff', 1.3, 0.9, false);
        glow(c, ...swP([[52, 0]])[0], 12, PAL.glowP, 0.55);
      }
    },
    head: (c, lv) => {
      if (lv >= 2) studs(c, [[-9.2, -87.2], [-2.4, -90.6], [6, -92.2], [14.4, -92]], 1.35);
      if (lv >= 3) for (const [H, ts] of [[HR, [0.3, 0.56]], [HL, [0.3, 0.56]]] as const) for (const t of ts) ringAt(c, H[0], H[1], H[2], H[3], t, 3.1 - t * 2.4, PAL.gold, 2.2);
      if (lv >= 4) { // metal kret + yele
        shade(c, poly([[-12.4, -81.5], [-8.6, -93.4], [0, -100.4], [10.4, -103], [19.4, -98.6], [22.4, -92], [19, -95.4], [10.4, -99], [0, -97], [-6.6, -90], [-10.6, -80.4]]), IRON_D, { line: 2.2, hi: IRON });
        trim(c, [[-8.6, -93.6], [0, -100.6], [10.4, -103.2], [19.4, -98.8]], 1.6, PAL.gold, true);
      }
      if (lv >= 4 && lv < 8) {
        plume(c, 5, -101, -2.7, 40, 9.4, CRIM, { hi: '#F1697C', lo: '#7C1832', curl: 0.26 });
        plume(c, 12, -101.4, -2.2, 30, 7, '#A32339', { hi: '#E0576E', lo: '#5E1126', curl: 0.26 });
      }
      if (lv >= 5) { trim(c, [[-12.4, -83], [-6, -88], [2, -90.6], [11, -91], [20, -91.4]], 1.2, alpha(PAL.goldL, 0.9), true); }
      if (lv >= 7) { // altın uçlu uzun boynuzlar
        shade(c, poly([[31.4, -112.4], [38.8, -129], [35.6, -111.6]]), PAL.gold, { line: 1.8, ...gold });
        shade(c, poly([[-25.4, -113], [-27.6, -129.6], [-20.2, -113.6]]), PAL.gold, { line: 1.8, ...gold });
      }
      if (lv >= 8) { // komutan: büyük yele + altın taç
        plume(c, 7, -101, -2.8, 46, 10.4, CRIM_D, { hi: '#C4445E', lo: '#4A0F20', curl: 0.24 });
        plume(c, 7, -101.6, -2.42, 40, 9.6, CRIM, { hi: '#F1697C', lo: '#7C1832', curl: 0.26 });
        plume(c, 12.4, -101.8, -1.98, 31, 7.4, '#E0576E', { hi: '#FF9AAB', lo: '#9B2038', curl: 0.28 });
        trim(c, BROW, 2.4, PAL.goldL, true);
        [[-6, -87], [0, -88.9], [6.4, -89.6], [12.6, -89.8], [18.4, -90.3]].forEach(([x, y], i) => {
          const h = 6.4 - Math.abs(i - 2) * 1.2; shade(c, poly([[x - 1.8, y + 0.6], [x + 0.1, y - h], [x + 2, y + 0.6]]), PAL.gold, { line: 1.3, ...gold });
        });
        edgeLight(c, [[-12, -84], [-8, -93], [0, -99.4], [10, -101.8]], '#fff', 1, 0.75);
      }
    },
  },
  under: {
    back: (c, lv) => {
      if (lv >= 8) { // büyük pelerin: ana pelerinin arkasında ikinci katman
        shade(c, blob([[-3, -64], [-16, -62], [-27.6, -50], [-34, -32], [-32, -15], [-26.6, -21], [-22.6, -11], [-17.6, -20], [-13.4, -10], [-9, -19], [-5, -12], [-2, -26]], true, 0.5), CRIM_D, { line: 2.4, hi: '#C4445E', lo: '#4A0F20' });
        trim(c, [[-33, -30], [-32, -15.4], [-26.6, -21.4], [-22.6, -11.6], [-17.6, -20.4], [-13.4, -10.6], [-9, -19.6], [-5, -12.6]], 1.5, PAL.gold, false);
      }
    },
    foreB: (c, lv) => {
      if (lv >= 7) wings(c, SH.x, SH.y - 2, 33, PAL.gold); // kalkanın arkasından açılan altın kanatlar
    },
  },
  grow: {
    armF: [[4, [-6, -90, 26, -40]]],
    armB: [[4, [-30, -90, 2, -40]]],
    head: [[4, [-42, -128, 42, -58]], [7, [-42, -132, 44, -58]], [8, [-48, -136, 44, -58]]],
    front: [[5, [-14, -37, 21, -10]]],
    back: [[5, [-30, -68, 2, -16]], [8, [-38, -70, 2, -8]]],
    foreB: [[7, [-24, -80, 56, -14]]],
    foreF: [[3, [6, -116, 66, -38]]],
  },
  bounds: [[4, [-40, -127, 42, 2]], [7, [-40, -131, 42, 2]], [8, [-40, -135, 42, 2]]],
  portrait: [[4, [6, -84, 40]]],
  live: (L, lv) => {
    const fx = fxScale(), c = L.c;
    if (lv >= 6) { // kılıç rün ışığı: nefes alan ışıma + bıçak ucundan yükselen birkaç kıvılcım
      const k = 0.5 + 0.5 * Math.sin(L.t * 4.2), [bx, by] = L.pt('foreF', ...swP([[34, 0]])[0]);
      L.glow(bx, by, 22, PAL.glowP, 0.14 + 0.12 * k * (0.4 + 0.6 * fx));
      if (fx > 0 && L.anim !== 'die') {
        const [tx, ty] = L.pt('foreF', ...swP([[50, 0]])[0]), n = fx > 0.8 ? 3 : 2;
        for (let i = 0; i < n; i++) { const ph = (L.t * 0.75 + i / n) % 1; c.beginPath(); c.arc(tx + Math.sin(ph * 7 + i * 2) * 2.6, ty - ph * 14, 1.5 * (1 - ph) + 0.3, 0, Math.PI * 2); c.fillStyle = alpha('#E9CCFF', 0.9 * (1 - ph)); c.fill(); }
      }
    }
    if (lv >= 8) { // ölçülü aura: omuz hizasında soluk mor ışık + yükselen iki kıvılcım
      L.glow(2, -66, 30, PAL.glowP, 0.1 + 0.05 * Math.sin(L.t * 2.4) * fx);
      if (fx > 0 && L.anim !== 'die') for (let i = 0; i < 2; i++) { const ph = (L.t * 0.5 + i * 0.5) % 1, x = i ? 18 : -14; c.beginPath(); c.arc(x + Math.sin(ph * 6 + i) * 2, -64 - ph * 26, 1.3 * (1 - ph) + 0.3, 0, Math.PI * 2); c.fillStyle = alpha(PAL.purL, 0.85 * (1 - ph)); c.fill(); }
    }
  },
  unlocks: {
    2: ['Altın omuz bağları', 'Perçinli miğfer', 'Mücevherli kılıç kabzası'],
    3: ['Altın boynuz halkaları', 'Kol zırhı', 'Perçinli kalkan göbeği'],
    4: ['Katmanlı omuz zırhı', 'Miğfer kreti ve yelesi', 'Muhafız armalı kalkan'],
    5: ['Altın işlemeli omuz zırhı', 'Altın kenarlı pelerin', 'Çelik kılıç kenarı', 'Kalça plakaları'],
    6: ['Rünlü kılıç', 'Rün işlemeli kalkan', 'Omuz rünleri'],
    7: ['Kanatlı kalkan', 'Altın omuz madalyonları', 'Altın uçlu boynuzlar', 'Altın uçlu kalkan dikenleri'],
    8: ['Komutan yelesi', 'Altın miğfer tacı', 'Büyük pelerin', 'Kanatlı kılıç kabzası', 'Mühür aurası'],
  },
};
