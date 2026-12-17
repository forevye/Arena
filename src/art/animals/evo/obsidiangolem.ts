// OBSİDYEN GOLEM (obsidiangolem) evrimi — volkanik cam yığını, kristal zırhlı obsidyen devine dönüşür.
// 2–3: ek çatlaklar, yumruk kristalleri, çekirdek halkası · 4: büyük omuz/boynuz/sırt kristalleri, dikenli yumruk
// 5: parlatılmış obsidyen kenar yansımaları + turuncu magma damarları · 6: yörüngede dönen kristal parçaları, kıvılcımlar
// 7: göğüs mühür halkası, kristal taç · 8: dev kristal zırh, ışıyan çekirdek, ölçülü aura.
import { alpha, glow, poly, stroke, xf, shade, circ, flat } from '../kit';
import { edgeLight, glyph, haloRing, TAU } from './gear';
import { fxScale } from './fx';
import type { C, Pt } from '../kit';
import type { UnitEvo } from './types';

const HOT = '#C46BFF', HOT2 = '#FF5C8A', MAGMA = '#FF9A3D', CRY = '#8E4BE8';

/** Parlayan çatlak: yumuşak ışıma + çekirdek çizgi + sıcak orta çizgi. */
const crack = (c: C, pts: readonly Pt[], w = 1.6, col: string = HOT): void => { stroke(c, pts, w + 2.6, alpha(col, 0.22)); stroke(c, pts, w, col); stroke(c, pts, w * 0.4, '#FFE4FF'); };
/** Kristal: tabandan (x,y) `ang` yönünde h boyunda, w yarı-genişlikte yüzlü elmas uç. */
const crystal = (c: C, x: number, y: number, ang: number, h: number, w: number, base = CRY): void => {
  const P = xf(x, y, ang - Math.PI / 2 + Math.PI / 2);
  const pts = P([[0, -w], [h * 0.62, -w * 0.9], [h, 0], [h * 0.62, w * 0.9], [0, w]]);
  shade(c, poly(pts), base, { line: 2.4, hi: '#E2C2FF', lo: '#4A1E96' });
  stroke(c, P([[h * 0.1, 0], [h * 0.9, 0]]), 0.9, alpha('#fff', 0.55));
};
const up = -Math.PI / 2;   // yukarı yön

export const obsidiangolemEvo: UnitEvo = {
  over: {
    body: (c, lv) => {
      if (lv >= 2) { crack(c, [[-20, -40], [-16, -35], [-18, -30]], 1.3, HOT2); crack(c, [[19, -42], [15, -36], [18, -31]], 1.3); }
      if (lv >= 3) { flat(c, circ(3, -50, 9.4), null, 2, '#2B2145'); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; stroke(c, [[3 + 8.4 * Math.cos(a), -50 + 8.4 * Math.sin(a)], [3 + 11 * Math.cos(a), -50 + 11 * Math.sin(a)]], 2, '#2B2145'); } }
      if (lv >= 5) { crack(c, [[-8, -66], [-5, -60], [-8, -55]], 1.1, MAGMA); crack(c, [[8, -34], [11, -40], [9, -46]], 1.1, MAGMA); glow(c, 3, -50, 16, MAGMA, 0.25); }
      if (lv >= 6) glow(c, 3, -50, 26, HOT, 0.28);
      if (lv >= 7) { // göğüs mühür halkası: parlayan rünler
        haloRing(c, 3, -50, 12.4, 12.4, HOT, 0.8, 1.2);
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.4; glyph(c, 3 + 12.4 * Math.cos(a), -50 + 12.4 * Math.sin(a), 1.5, i, '#FFE4FF', 0.9, 0.95); }
      }
      if (lv >= 8) { glow(c, 3, -50, 30, HOT2, 0.3); haloRing(c, 3, -50, 17, 17, HOT2, 0.5, 1); edgeLight(c, [[-22, -52], [-16, -65], [-4, -70], [11, -70]], '#fff', 1.2, 0.8); }
    },
    armF: (c, lv) => {
      if (lv >= 2) crack(c, [[14, -64], [17, -58], [14, -52]], 1.3, HOT2);
      if (lv >= 3) for (const [x, y, a, h] of [[1, -66, up - 0.9, 7], [20, -60, up + 0.9, 7]] as const) crystal(c, x, y, a, h, 2.4);
      if (lv >= 4) { crystal(c, 11, -74, up, lv >= 8 ? 34 : 22, lv >= 8 ? 6 : 4.6); crystal(c, 1, -70, up - 0.75, lv >= 8 ? 22 : 15, 3.6); crystal(c, 21, -69, up + 0.75, lv >= 8 ? 21 : 14, 3.5); }
      if (lv >= 5) { edgeLight(c, [[-3, -62], [-1, -72], [11, -77.4], [20, -73]], '#fff', 1.1, 0.8); crack(c, [[8, -58], [12, -52]], 1, MAGMA); }
      if (lv >= 7) edgeLight(c, [[22, -72], [24, -58], [16, -49]], alpha(HOT, 0.9), 1.4, 0.9);
    },
    armB: (c, lv) => { if (lv >= 4) { crystal(c, -12, -70, up - 0.5, lv >= 8 ? 24 : 16, 3.8, '#6E3BC0'); crystal(c, -20, -64, up - 1.0, 12, 3, '#6E3BC0'); } },
    foreF: (c, lv) => {
      if (lv >= 2) crack(c, [[14, -54], [20, -50], [16, -45]], 1.2, HOT2);
      if (lv >= 3) for (const [x, y] of [[28, -65], [34, -64.6], [40, -62]] as const) crystal(c, x, y, up, 5.6, 1.9);
      if (lv >= 4) for (const [x, y, a, h] of [[28, -66, up - 0.35, 10], [34, -66, up, 12], [40, -63, up + 0.4, 10]] as const) crystal(c, x, y, a, h, 2.8);
      if (lv >= 5) { edgeLight(c, [[24, -66], [40, -64], [44, -52]], '#fff', 1.1, 0.8); crack(c, [[34, -60], [36, -52]], 1.1, MAGMA); }
      if (lv >= 6) glow(c, 32, -54, 16, HOT, 0.3);
    },
    head: (c, lv) => {
      if (lv >= 2) crack(c, [[14, -86], [16, -80], [13, -74]], 1.2, HOT);
      if (lv >= 4) crystal(c, 8, -90, up, lv >= 8 ? 26 : 18, lv >= 8 ? 5.4 : 4.2);
      if (lv >= 5) edgeLight(c, [[-6, -76], [-8, -82], [-2, -90], [9, -92], [19, -88]], '#fff', 1.1, 0.85);
      if (lv >= 6) { glow(c, 6.8, -78.4, 11, HOT2, 0.3); glow(c, 16.6, -78.8, 10, HOT2, 0.3); }
      if (lv >= 7) { crystal(c, -2, -88, up - 0.7, lv >= 8 ? 18 : 13, 3.2); crystal(c, 18, -87, up + 0.7, lv >= 8 ? 18 : 13, 3.2); }
      if (lv >= 8) crack(c, [[0, -90], [2, -84]], 1, MAGMA);
    },
    front: (c, lv) => {
      if (lv >= 5) crack(c, [[-6, -32], [-4, -26], [-7, -21]], 1.1, MAGMA);
    },
    back: (c, lv) => {
      if (lv >= 4) { crystal(c, -28, -52, up - 1.25, lv >= 8 ? 32 : 24, 5, '#6E3BC0'); crystal(c, 5, -66, up + 0.75, lv >= 8 ? 30 : 22, 5, '#6E3BC0'); }
      if (lv >= 8) { crystal(c, -4, -70, up - 0.25, 46, 9.4, '#7B3FD6'); glow(c, -4, -96, 14, HOT, 0.3); }
    },
  },
  grow: {
    back: [[4, [-48, -120, 30, -44]], [8, [-68, -126, 32, -40]]],
    armF: [[3, [-8, -108, 30, -38]]],
    armB: [[3, [-32, -100, 4, -40]]],
    head: [[4, [-18, -122, 34, -58]], [7, [-22, -122, 38, -58]]],
    foreF: [[3, [6, -84, 52, -34]]],
    body: [[7, [-30, -76, 30, -24]]],
  },
  bounds: [[4, [-36, -112, 48, 2]], [8, [-40, -122, 50, 2]]],
  portrait: [[4, [4, -84, 40]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c, n = lv >= 8 ? 4 : lv >= 7 ? 3 : 2;
    if (fx > 0 && L.anim !== 'die') {
      for (let i = 0; i < n; i++) { // yörüngede dönen kristal parçaları
        const a = L.t * 1.3 + i * TAU / n, x = 4 + Math.cos(a) * 34, y = -60 + Math.sin(a) * 9 - 6;
        c.save(); c.translate(x, y); c.rotate(a * 2); c.globalAlpha = Math.sin(a) > 0 ? 0.95 : 0.55;
        c.beginPath(); c.moveTo(0, -4); c.lineTo(2.2, 0); c.lineTo(0, 4); c.lineTo(-2.2, 0); c.closePath(); c.fillStyle = '#B98CFF'; c.fill(); c.lineWidth = 0.8; c.strokeStyle = '#2B2145'; c.stroke(); c.restore();
      }
      for (let i = 0; i < 3; i++) { const ph = (L.t * 0.45 + i / 3) % 1; c.beginPath(); c.arc(-6 + i * 9 + Math.sin(ph * 6 + i) * 2, -66 - ph * 22, 1.3 * (1 - ph) + 0.3, 0, TAU); c.fillStyle = alpha(MAGMA, 0.85 * (1 - ph)); c.fill(); } // magma kıvılcımları
    }
    if (lv >= 8) L.glow(4, -58, 40, HOT, 0.08 + 0.04 * Math.sin(L.t * 2.2) * fx);
  },
  unlocks: {
    2: ['Ek parlayan çatlaklar'],
    3: ['Çekirdek halkası', 'Omuz kristalleri', 'Yumruk kristalleri'],
    4: ['Büyük omuz kristalleri', 'Boynuz kristali', 'Sırt kristalleri', 'Dikenli yumruk'],
    5: ['Parlatılmış obsidyen kenarlar', 'Turuncu magma damarları'],
    6: ['Yörüngede kristal parçaları', 'Parlayan gözler', 'Magma kıvılcımları'],
    7: ['Göğüs mühür halkası', 'Kristal taç', 'Parlayan omuz kenarı'],
    8: ['Dev kristal zırh', 'Işıyan çekirdek', 'Ölçülü aura'],
  },
};
void glyph;
