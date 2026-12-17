// MÜHÜR BÜYÜCÜSÜ (sigil_mage) evrimi — yıldızlı şapkalı çırak, mühürlerin efendisi başbüyücüye dönüşür.
// 2–3: şapka yıldızları, cüppe yıldız şeridi, omuz pelerini, parşömen · 4: şapka ucu püskülü, asa hilal yuvası, rünlü şapka kenarı
// 5: takımyıldız işlemeli cüppe/şapka, altın sarmalı asa, ikinci pelerin · 6: rünlü etek, yörüngede dönen rün kıvılcımları
// 7: şapka mühür arması, kanatlı asa başı · 8: başbüyücü (büyük yıldızlı pelerin, ışıma halkası, üç yörünge küresi).
import { PAL, alpha, blob, circ, darken, flat, glow, poly, shade, stroke, trim, xf } from '../kit';
import { constellation, glyph, haloRing, star, studs, sunburst, wings } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const ROBE = '#6A33B0', ROBE_D = '#3C1C6C', INDIGO = '#2B1658', STAR_C = '#FFF0B8';
const SX = 30.4, ORB: Pt = [SX, -108];
// şapka yıldızları (L2) — takımyıldız çizgisi bunları birleştirir (L5)
const HAT_STARS: Pt[] = [[-14, -103], [-6.4, -110.6], [-12.6, -119]];
// cüppe yıldızları (L5)
const ROBE_STARS: Pt[] = [[-15, -50], [-9.6, -40], [-14.4, -30], [-7.6, -22]];

export const sigilMageEvo: UnitEvo = {
  over: {
    body: (c, lv) => {
      if (lv >= 2) for (let i = 0; i < 5; i++) star(c, -14 + i * 8, -15.6 - (i % 2) * 1.6, 1.9, PAL.goldL, 0.9);
      if (lv >= 5) { constellation(c, ROBE_STARS, STAR_C, 1.5); constellation(c, [[16.4, -34], [19.2, -24], [14.6, -16.6]], STAR_C, 1.4); }
      if (lv >= 6) { // etek bandında parlayan rünler
        glow(c, 1, -9.2, 14, PAL.glowP, 0.18);
        for (let i = 0; i < 7; i++) glyph(c, -16.4 + i * 5.6, -9.2, 1.5, i, '#E7C8FF', 0.9, 1);
      }
      if (lv >= 8) { constellation(c, [[-12.6, -56], [-6.8, -48]], '#fff', 1.3); for (const [x, y] of ROBE_STARS) glow(c, x, y, 5, PAL.glowP, 0.35); }
    },
    front: (c, lv) => {
      if (lv >= 3) { // kemerden sarkan parşömen + mum mühür
        c.save(); c.translate(-12.4, -33); c.rotate(0.28);
        shade(c, poly([[-3.4, -7], [3.4, -7], [3.4, 7], [-3.4, 7]]), '#F1E4C3', { line: 1.8, hi: '#fff8e6', lo: '#BFA878' });
        for (const y of [-7, 7]) shade(c, circ(0, y, 3.5), '#E4D2A4', { line: 1.6, hi: '#FFF6DA', lo: '#A8905C' });
        trim(c, [[-3.6, 0.4], [3.6, 0.4]], 1.8, PAL.crim, false); flat(c, circ(0, 0.6, 1.7), PAL.crimL, 1);
        c.restore();
      }
    },
    armF: (c, lv) => {
      if (lv >= 3) { // omuz pelerini + altın saçak
        shade(c, blob([[-2, -58], [2, -67.4], [12, -69], [19.6, -62.4], [20.6, -52.4], [14, -48.6], [4, -50.6]], true, 0.7), lv >= 5 ? INDIGO : ROBE_D, { line: 2.4, hi: ROBE });
        trim(c, [[4, -50.6], [14, -48.6], [20.6, -52.4]], 1.8, PAL.gold, true);
        for (const [x, y] of [[6, -50], [11, -48.8], [16, -49.6], [19.6, -52]] as Pt[]) flat(c, circ(x, y + 1.2, 1.3), PAL.goldL, 0.8);
        shade(c, circ(10.4, -63, 2.2), PAL.gold, { line: 1.4, hi: PAL.goldL, lo: PAL.goldD }); flat(c, circ(10.4, -63, 0.9), PAL.purL, 0.6);
      }
      if (lv >= 6) glyph(c, 15.6, -57, 1.8, 2, '#E7C8FF', 1, 0.95);
    },
    armB: (c, lv) => {
      if (lv >= 3) { shade(c, blob([[-14, -56], [-12, -64], [-4, -65], [0.4, -58], [-1, -48], [-10, -47]], true, 0.7), darken(lv >= 5 ? INDIGO : ROBE_D, 0.1), { line: 2.4 }); trim(c, [[-10, -47.4], [-1, -48.4]], 1.6, darken(PAL.gold, 0.15), true); }
    },
    foreF: (c, lv) => {
      if (lv >= 2) for (const y of [-22, -50, -82]) trim(c, [[SX - 2.6, y], [SX + 2.6, y]], 1.6, PAL.gold, false);
      if (lv >= 4) { // hilal yuvası: küreyi tutan altın kavis
        stroke(c, [[SX - 13.4, -112], [SX - 12.6, -103], [SX - 6, -96.6], [SX + 6, -96.6], [SX + 12.6, -103], [SX + 13.4, -112]], 4.6, '#23112F', true);
        stroke(c, [[SX - 13.4, -112], [SX - 12.6, -103], [SX - 6, -96.6], [SX + 6, -96.6], [SX + 12.6, -103], [SX + 13.4, -112]], 2.8, PAL.gold, true);
        stroke(c, [[SX - 12.4, -111], [SX - 11.8, -104], [SX - 6, -98]], 0.9, PAL.goldL, true);
        for (const sg of [-1, 1]) { shade(c, poly([[SX + sg * 12.2, -111], [SX + sg * 15, -119], [SX + sg * 14.6, -110]]), PAL.gold, { line: 1.4, hi: PAL.goldL, lo: PAL.goldD }); }
      }
      if (lv >= 5) for (let i = 0; i < 6; i++) { const y = -28 - i * 5.2; stroke(c, [[SX - 2.2, y], [SX + 2.2, y - 2.6]], 1.1, alpha(PAL.goldL, 0.95)); }
      if (lv >= 6) { glow(c, SX, -60, 26, PAL.glowP, 0.12); [-42, -58, -74].forEach((y, i) => glyph(c, SX, y, 1.6, i + 1, '#E7C8FF', 0.9, 0.95)); }
      if (lv >= 8) { glow(c, ORB[0], ORB[1], 18, PAL.glowP, 0.4); haloRing(c, ORB[0], ORB[1], 13.4, 5, '#E7C8FF', 0.55, 1.1); }
    },
    head: (c, lv) => {
      if (lv >= 2) for (const [x, y] of HAT_STARS) star(c, x, y, 2.2 + (y < -115 ? 0.2 : 0), PAL.goldL, 0.9);
      if (lv >= 4) { // şapka kenarı: altın şerit + tokalı bant + uç püskülü
        trim(c, [[-19, -89.4], [-8, -84.4], [8, -82.6], [22, -85.4], [34, -89]], 1.8, PAL.gold, true);
        shade(c, poly([[8.8, -93.4], [14.6, -93], [14.6, -85.6], [8.8, -85.6]]), PAL.goldL, { line: 1.6, hi: '#fff3c4', lo: PAL.goldD }); flat(c, poly([[10.4, -91.6], [13, -91.6], [13, -87.4], [10.4, -87.4]]), PAL.purD, 0.8);
        stroke(c, [[-26.4, -121.6], [-26.6, -115]], 1, PAL.goldD); star(c, -26.6, -112.4, 3.6, PAL.goldL, 1.1);
      }
      if (lv >= 5) constellation(c, HAT_STARS, STAR_C, 2, 0.8);
      if (lv >= 5) for (const [x, y] of [[-9.6, -100], [-8, -116.4], [-16.6, -112]] as Pt[]) flat(c, circ(x, y, 0.9), '#fff', 0.5);
      if (lv >= 3) { trim(c, [[2, -45.6], [16, -46.4]], 2, PAL.gold, false); shade(c, poly([[8, -49], [10.8, -45.8], [8, -42.6], [5.2, -45.8]]), PAL.pur, { line: 1.4, hi: PAL.purL, lo: PAL.purD }); }
      if (lv >= 7) sunburst(c, -3, -106.6, 5.4, 12, PAL.gold, PAL.purL);
      if (lv >= 8) { for (const [x, y] of HAT_STARS) glow(c, x, y, 6, '#FFE9A0', 0.55); glow(c, -26.6, -112.4, 7, '#FFE9A0', 0.5); }
    },
  },
  under: {
    foreF: (c, lv) => {
      if (lv >= 7) wings(c, SX, -100, 27, PAL.gold);
    },
    back: (c, lv) => {
      if (lv >= 5) { // yıldızlı ikinci pelerin
        shade(c, blob([[-3, -62], [-14, -60], [-22, -46], [-26, -24], [-22, -13], [-16, -21], [-10, -12], [-5, -22], [-1, -34]], true, 0.6), INDIGO, { line: 2.4, hi: ROBE_D });
        trim(c, [[-25.4, -22], [-22, -13.6], [-16, -21.6], [-10, -12.6], [-5, -22.6]], 1.5, PAL.gold, true);
        star(c, -17, -40, 1.8, STAR_C, 0.8); star(c, -21, -28, 1.6, STAR_C, 0.8); star(c, -12, -30, 1.4, STAR_C, 0.8);
      }
      if (lv >= 8) { star(c, -15, -52, 2, '#fff', 0.8); star(c, -9, -24, 1.7, '#fff', 0.8); studs(c, [[-4, -60]], 1.6); }
    },
  },
  grow: {
    back: [[5, [-30, -66, 2, -8]]],
    armF: [[3, [-4, -72, 24, -40]]],
    armB: [[3, [-16, -68, 2, -40]]],
    foreF: [[4, [8, -128, 50, -2]], [7, [0, -134, 62, -2]], [8, [0, -134, 62, -2]]],
    head: [[3, [-44, -142, 36, -34]]],
    front: [[3, [-20, -44, 18, -10]]],
    body: [[6, [-26, -72, 28, 4]]],
  },
  bounds: [[4, [-36, -134, 38, 2]], [7, [-36, -134, 50, 2]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c, [ox, oy] = L.pt('foreF', ORB[0], ORB[1]);
    if (fx > 0 && L.anim !== 'die') {
      const n = lv >= 8 ? 3 : 2;
      for (let i = 0; i < n; i++) { // küre çevresinde yörüngede dönen rün elmasları (arka yarıda sönük)
        const a = L.t * 1.6 + i * Math.PI * 2 / n, x = ox + Math.cos(a) * 14, y = oy + Math.sin(a) * 5.4;
        c.save(); c.translate(x, y); c.globalAlpha = Math.sin(a) > 0 ? 0.95 : 0.5; c.fillStyle = i % 2 ? PAL.goldL : '#E7C8FF';
        c.beginPath(); c.moveTo(0, -2.5); c.lineTo(1.8, 0); c.lineTo(0, 2.5); c.lineTo(-1.8, 0); c.closePath(); c.fill(); c.restore();
      }
    }
    if (lv >= 8) { c.save(); c.translate(ox, oy); c.scale(1, 0.4); c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.lineWidth = 1; c.strokeStyle = alpha('#E7C8FF', 0.4 + 0.2 * Math.sin(L.t * 2)); c.stroke(); c.restore(); }
  },
  unlocks: {
    2: ['Yıldızlı şapka', 'Cüppe yıldız şeridi', 'Ek asa halkaları'],
    3: ['Altın saçaklı omuz pelerini', 'Kemer parşömeni', 'Sakal halkası'],
    4: ['Hilal asa yuvası', 'Püsküllü şapka ucu', 'Altın şapka kenarı ve tokası'],
    5: ['Takımyıldız işlemeli cüppe ve şapka', 'Altın sarmalı asa', 'Yıldızlı ikinci pelerin'],
    6: ['Rünlü cüppe eteği', 'Rünlü asa', 'Yörüngede dönen rün elmasları'],
    7: ['Şapka mühür arması', 'Kanatlı asa başı'],
    8: ['Başbüyücü ışıma halkası', 'Parlayan yıldızlar', 'Üç yörünge küresi', 'Büyük yıldızlı pelerin'],
  },
};
void xf; void darken;
