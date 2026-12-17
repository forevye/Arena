// VEBA SİMYACISI (plaguealchemist) evrimi — gagalı simyacı, zehir tanklarının efendisi veba üstadına dönüşür.
// 2–3: tank bantları, şapka mücevheri, basınç göstergesi · 4: üçüncü tank, karga tüyü şapka tüyü, pirinç gaga ucu, kafesli şişe
// 5: pirinç tank kafesleri, kehribar gözlük ışığı, altın gaga bandı · 6: simya işaretleri, kabarcıklar, zehir dumanı
// 7: şapka arması, omuz madalyonu, altın gaga ucu · 8: veba üstadı (zehir çekirdeği, parlayan gözlük, zehir aurası).
import { PAL, alpha, circ, darken, flat, glow, poly, rr, shade, stroke, trim } from '../kit';
import { bez, edgeLight, feather, gem, glyph, hornCap, ringAt, studs, sunburst } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const GLASS = '#8BE05C', GLASS_D = '#3F8A28', AMBER = '#FFB347', TOX = '#9CFF6A';
const FIST: Pt = [28.4, -54], FL: Pt = [FIST[0] + 3, FIST[1] - 11];
const BEAK: [Pt, Pt, Pt, Pt] = [[14, -77], [26, -80], [38, -72], [46, -58]];
const TANKS: Array<[number, number]> = [[-21, 26], [-12.4, 20]];

function tank(c: Parameters<typeof shade>[0], x: number, h: number): void {
  glow(c, x, -66, 15, PAL.glowG, 0.4);
  shade(c, rr(x - 4.6, -62 - h, 9.2, h + 4, 4), alpha(GLASS, 0.55), { line: 2.6, hi: '#E8FFD0', lo: GLASS_D, flat: false });
  shade(c, rr(x - 4, -62 - h * 0.62, 8, h * 0.62 + 3.2, 3.6), GLASS, { line: 0, hi: '#CFFF9E', lo: GLASS_D });
  flat(c, rr(x - 5.4, -64 - h, 10.8, 3.6, 1.4), PAL.gold, 1.6);
  for (const [bx, by, br] of [[x - 1.4, -70, 1.4], [x + 1.4, -78, 1.1]] as const) flat(c, circ(bx, by, br), alpha('#fff', 0.7), 0.7, alpha('#000', 0.3));
}

export const plaguealchemistEvo: UnitEvo = {
  over: {
    back: (c, lv) => {
      if (lv >= 2) for (const [x, h] of TANKS) { trim(c, [[x - 4.8, -66], [x + 4.8, -66]], 2, PAL.gold, false); trim(c, [[x - 4.8, -62 - h * 0.6], [x + 4.8, -62 - h * 0.6]], 2, PAL.gold, false); }
      if (lv >= 3) { // basınç göstergesi
        shade(c, circ(-21, -74, 3.8), PAL.gold, { line: 1.6, hi: PAL.goldL, lo: PAL.goldD }); flat(c, circ(-21, -74, 2.7), '#FFF6DA', 1); stroke(c, [[-21, -74], [-19.6, -75.6]], 1, '#B5263D');
      }
      if (lv >= 4) tank(c, -29.6, 31); // üçüncü, daha uzun tank
      if (lv >= 5) for (const [x, h] of [...TANKS, ...(lv >= 4 ? [[-29.6, 31]] as Array<[number, number]> : [])]) { // pirinç kafes
        for (const dx of [-3.2, 3.2]) stroke(c, [[x + dx, -63], [x + dx, -60 - h]], 1, alpha(PAL.goldL, 0.9));
        trim(c, [[x - 4.8, -62 - h * 0.3], [x + 4.8, -62 - h * 0.3]], 1.4, PAL.goldL, false); trim(c, [[x - 4.8, -62 - h * 0.85], [x + 4.8, -62 - h * 0.85]], 1.4, PAL.goldL, false);
      }
      if (lv >= 6) { [[-21, -72], [-12.4, -68], [-29.6, -76]].slice(0, lv >= 4 ? 3 : 2).forEach(([x, y], i) => glyph(c, x, y, 2, i + 1, '#EFFFD8', 1, 0.95)); }
      if (lv >= 8) { // zehir çekirdeği: boru ucunda parlayan küre
        glow(c, -16, -94, 14, TOX, 0.6); shade(c, circ(-16, -94, 5.4), alpha(GLASS, 0.6), { line: 2, hi: '#E8FFD0', lo: GLASS_D }); flat(c, circ(-16, -94, 2.8), TOX, 0.8); flat(c, circ(-16, -94, 1.2), '#fff', 0.4);
        trim(c, [[-20, -91], [-12, -91]], 2, PAL.gold, false);
      }
    },
    armF: (c, lv) => { if (lv >= 7) sunburst(c, 9.6, -60.4, 3.4, 10, PAL.gold, TOX); },
    foreF: (c, lv, v) => {
      if (v !== 0) return;
      if (lv >= 2) trim(c, [[FL[0] - 3, -69.4], [FL[0] + 3, -69.4]], 1.8, PAL.gold, false);
      if (lv >= 3) { c.save(); c.translate(FL[0] + 0.4, FL[1] + 3); c.rotate(-0.12); shade(c, poly([[-3.2, -3.4], [3.2, -3.4], [3.2, 3.4], [-3.2, 3.4]]), '#F1E4C3', { line: 1.4, hi: '#fff', lo: '#BFA878' }); stroke(c, [[-1.6, -1], [1.6, 1.8]], 0.9, '#B5263D'); stroke(c, [[1.6, -1], [-1.6, 1.8]], 0.9, '#B5263D'); c.restore(); }
      if (lv >= 4) { // kafesli şişe: altın şeritler
        for (const a of [0.7, 1.57, 2.45]) stroke(c, [[FL[0] + 8.4 * Math.cos(a + Math.PI), FL[1] + 2.4 + 8.4 * Math.sin(a + Math.PI) * 0.0], [FL[0] + 8.4 * Math.cos(a), FL[1] + 2.4 + 8.4 * Math.sin(a)]], 0.1, 'transparent');
        stroke(c, [[FL[0] - 7.6, FL[1] + 2.4], [FL[0] + 7.6, FL[1] + 2.4]], 1.2, alpha(PAL.goldL, 0.9)); stroke(c, [[FL[0] - 5.6, FL[1] + 7], [FL[0] + 5.6, FL[1] + 7]], 1.2, alpha(PAL.goldL, 0.9)); stroke(c, [[FL[0], FL[1] - 5.8], [FL[0], FL[1] + 10.4]], 1.2, alpha(PAL.goldL, 0.9));
      }
      if (lv >= 6) glow(c, FL[0], FL[1] + 2, 18, TOX, 0.3);
      if (lv >= 8) glow(c, FL[0], FL[1] + 2, 26, TOX, 0.25);
    },
    head: (c, lv) => {
      if (lv >= 2) gem(c, 10.1, -93.8, 2.1, lv >= 5 ? AMBER : '#B05CF5', 0.3);
      if (lv >= 4) { // karga tüyü şapka tüyü
        [[-2.75, 24], [-2.4, 29], [-2.05, 23]].forEach(([a, L], i) => feather(c, -4 + i * 1.4, -100 - i * 1.2, a, L, 4.6, '#2A2030', { hi: '#6E5878', lo: '#120C18' }));
        hornCap(c, 45.6, -58.6, 1.06, 5.2, '#B8913F');
      }
      if (lv >= 5) { // altın gaga bandı + kehribar gözlük ışığı
        ringAt(c, BEAK[0], BEAK[1], BEAK[2], BEAK[3], 0.62, 4.8, PAL.goldL, 2.4);
        glow(c, 8, -80, 11, AMBER, 0.32); glow(c, 20.6, -80.6, 10, AMBER, 0.32);
      }
      if (lv >= 6) { glow(c, 8, -80, 10, TOX, 0.3); glow(c, 20.6, -80.6, 9, TOX, 0.3); }
      if (lv >= 7) { sunburst(c, 7, -107, 4.2, 10, PAL.gold, TOX); hornCap(c, 45.6, -58.6, 1.06, 6.4, PAL.goldL); const p = bez(BEAK[0], BEAK[1], BEAK[2], BEAK[3], 0.36); studs(c, [[p.x, p.y - 1.4]], 1.4, PAL.goldL); }
      if (lv >= 8) { gem(c, 7, -113.6, 2.6, TOX, 0.7); edgeLight(c, [[-8, -100], [-3, -110], [10, -114], [20, -108]], '#fff', 1.1, 0.7); }
    },
    body: (c, lv) => {
      if (lv >= 3) for (const x of [-9, 12]) { shade(c, rr(x - 1.8, -44.4, 3.8, 7, 1.4), lv >= 5 ? AMBER : '#FF6A5C', { line: 1.3, hi: '#fff', lo: darken(lv >= 5 ? AMBER : '#FF6A5C', 0.4) }); }
    },
  },
  grow: {
    back: [[4, [-40, -112, 2, -24]], [8, [-40, -112, 2, -24]]],
    head: [[4, [-40, -128, 62, -56]], [8, [-40, -128, 62, -56]]],
    foreF: [[4, [4, -90, 48, -34]]],
  },
  bounds: [[4, [-38, -122, 56, 2]]],
  portrait: [[4, [8, -86, 42]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c;
    if (fx > 0 && L.anim !== 'die') {
      L.at('back'); // tanklarda yükselen kabarcıklar (tank yerel koordinatlarında)
      const xs = lv >= 4 ? [-21, -12.4, -29.6] : [-21, -12.4];
      xs.forEach((x, i) => { for (let k = 0; k < 2; k++) { const ph = (L.t * 0.5 + k * 0.5 + i * 0.23) % 1; c.beginPath(); c.arc(x + Math.sin(ph * 8 + i + k) * 1.6, -60 - ph * (i === 2 ? 26 : 16), 1.1 * (1 - ph * 0.5) + 0.3, 0, Math.PI * 2); c.fillStyle = alpha('#EFFFD8', 0.85 * (1 - ph * 0.6)); c.fill(); } });
      L.base();
      if (L.p.fv === 0) { const [fx2, fy2] = L.pt('foreF', FL[0], FL[1] - 10); for (let i = 0; i < 2; i++) { const ph = (L.t * 0.7 + i * 0.5) % 1; c.beginPath(); c.arc(fx2 + Math.sin(ph * 6 + i) * 3, fy2 - ph * 14, 2 * (0.5 + ph) , 0, Math.PI * 2); c.fillStyle = alpha(TOX, 0.28 * (1 - ph)); c.fill(); } }
    }
    if (lv >= 8) L.glow(-12, -80, 30, TOX, 0.1 + 0.05 * Math.sin(L.t * 2.4) * fx);
  },
  unlocks: {
    2: ['Altın tank bantları', 'Şapka mücevheri', 'Şişe boyun halkası'],
    3: ['Basınç göstergesi', 'Etiketli şişe', 'Ek kemer şişeleri'],
    4: ['Üçüncü zehir tankı', 'Karga tüyü şapka tüyü', 'Pirinç gaga ucu', 'Kafesli şişe'],
    5: ['Pirinç tank kafesleri', 'Kehribar gözlük ışığı', 'Altın gaga bandı'],
    6: ['Simya işaretleri', 'Tank kabarcıkları', 'Zehir dumanı'],
    7: ['Şapka arması', 'Omuz madalyonu', 'Altın gaga ucu'],
    8: ['Zehir çekirdeği', 'Parlayan gözlük mücevheri', 'Zehir aurası'],
  },
};
void bez; void darken;
