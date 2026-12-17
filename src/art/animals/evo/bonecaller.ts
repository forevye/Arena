// KEMİK ÇAĞIRAN (bonecaller) evrimi — kemik rahip, ruhların efendisi kemik başrahibe dönüşür.
// 2–3: mor boynuz bağları, kemer kafatasları, boynuz dalları · 4: büyük boynuzlar, kemik omuz dikenleri, boynuzlu asa kafatası, daha büyük alev
// 5: hayalet turkuaz alev ve üçüncü göz · 6: rünlü asa, parlayan gözler, dolaşan ruh ışıkları · 7: kafatası taç arması, omuz kafatası, iskelet kanatlar
// 8: başrahip (hayalet zar kanat, turkuaz göz ışığı, ruh aurası).
import { PAL, alpha, blob, circ, darken, flat, glow, poly, shade, stroke, tube } from '../kit';
import { bez, edgeLight, gem, glyph, ringAt, skull, studs, tusk } from './gear';
import { fxScale } from './fx';
import type { Pt } from '../kit';
import type { UnitEvo } from './types';

const BONE = '#EDE2C6', BONE_D = '#B5A683', FLAME = '#C07CFF', CYAN = '#7FFFE0', PURP = '#6A2FB0', INKP = '#1A0C26';
const FIST: Pt = [28.4, -54], SX = FIST[0] + 1;
const SK: Pt = [SX, -104];
// boynuz eğrileri (taban çizimle aynı): sağ ve sol
const AR: [Pt, Pt, Pt, Pt] = [[20, -98], [24, -108], [30, -112], [36, -122]];
const AL: [Pt, Pt, Pt, Pt] = [[-4, -97], [-8, -107], [-14, -111], [-20, -121]];
const bone = (c: Parameters<typeof shade>[0], pts: Pt[], w0: number, w1: number): void => { shade(c, poly(tube(pts[0], pts[1], pts[2], pts[3], w0, w1, 12)), BONE, { line: 2.2, hi: '#fff', lo: BONE_D }); };

export const bonecallerEvo: UnitEvo = {
  over: {
    head: (c, lv) => {
      if (lv >= 2) for (const A of [AR, AL]) { ringAt(c, A[0], A[1], A[2], A[3], 0.22, 3.1, PURP, 2.6); ringAt(c, A[0], A[1], A[2], A[3], 0.5, 2.4, PURP, 2.2); }
      if (lv >= 3) for (const [A, s] of [[AR, 1], [AL, -1]] as const) { const p = bez(A[0], A[1], A[2], A[3], 0.62); tusk(c, p.x, p.y, s > 0 ? -0.5 : Math.PI + 0.5, 11, 2.2, BONE, s > 0 ? 0.4 : -0.4); }
      if (lv >= 4) { // büyük boynuzlar: ana dal uzar, ikinci dal eklenir
        const R: Pt[] = [[36, -122], [39, -127], [41, -132], [38, -139]], Lf: Pt[] = [[-20, -121], [-23, -126], [-25, -131], [-22, -138]];
        bone(c, R, 1.9, 0.3); bone(c, Lf, 1.9, 0.3);
        const pr = bez(AR[0], AR[1], AR[2], AR[3], 0.82), pl = bez(AL[0], AL[1], AL[2], AL[3], 0.82);
        tusk(c, pr.x, pr.y, -0.2, 12, 2, BONE, 0.45); tusk(c, pl.x, pl.y, Math.PI + 0.2, 12, 2, BONE, -0.45);
      }
      if (lv >= 5) { gem(c, 14.4, -86.4, 2.4, CYAN, 0.45); studs(c, [[-2, -90], [4.4, -96.6], [14, -98.6], [22.6, -95]], 1.1, BONE); }
      if (lv >= 6) { glow(c, 10.4, -78.6, 8, lv >= 8 ? CYAN : FLAME, 0.5); glow(c, 20, -79, 7, lv >= 8 ? CYAN : FLAME, 0.5); }
      if (lv >= 7) { skull(c, 13.6, -106.6, 3.8, BONE, INKP, FLAME); tusk(c, 11, -106, -2.4, 6.4, 1.6, BONE, 0.4); tusk(c, 16.4, -106, -0.74, 6.4, 1.6, BONE, -0.4); }
      if (lv >= 8) edgeLight(c, [[-10, -84], [-6, -98], [5, -104.6], [18, -101]], '#fff', 1.1, 0.75);
    },
    foreF: (c, lv) => {
      if (lv >= 2) for (const y of [-78, -14]) shade(c, circ(SX, y, 2.4), BONE, { line: 1.4, hi: '#fff', lo: BONE_D });
      if (lv >= 3) for (const [dx, y] of [[-3.2, -70], [3.4, -52]] as const) { stroke(c, [[SX + dx * 0.4, y], [SX + dx, y + 5]], 0.8, alpha(INKP, 0.8)); shade(c, poly([[SX + dx - 1.2, y + 4.4], [SX + dx + 1.2, y + 4.4], [SX + dx + 1.4, y + 9.6], [SX + dx - 1.4, y + 9.6]]), BONE, { line: 1.3, hi: '#fff', lo: BONE_D }); }
      if (lv >= 4) { // boynuzlu kafatası + büyük alev
        for (const s of [-1, 1]) { bone(c, [[SX + s * 6.4, -109], [SX + s * 9.4, -112], [SX + s * 11, -116], [SX + s * 9.6, -121]], 1.8, 0.3); }
        for (const [dx, h, w] of [[-9, 8, 2.4], [9.4, 9, 2.4]] as const) shade(c, blob([[SX + dx - w, -112], [SX + dx - w * 0.4, -112 - h], [SX + dx + w * 0.2, -112 - h * 0.45], [SX + dx + w, -112]], true, 0.6), FLAME, { line: 1.8, hi: '#F2D6FF', lo: '#6A2FB0' });
      }
      if (lv >= 5) { // hayalet turkuaz iç alev
        shade(c, blob([[SX - 3, -113], [SX - 3.4, -119.6], [SX, -123.6], [SX + 1, -118.4], [SX + 3.2, -121], [SX + 4, -113]], true, 0.6), CYAN, { line: 1.3, hi: '#EFFFFB', lo: '#25B8A0' });
        gem(c, SX, -110.4, 1.6, CYAN, 0.3);
      }
      if (lv >= 6) { glow(c, SX, -58, 28, FLAME, 0.14); [-30, -46, -62, -78].forEach((y, i) => glyph(c, SX, y, 1.7, i, i % 2 ? '#EFFFFB' : '#E7C8FF', 0.9, 1)); }
      if (lv >= 7) { // kemik halka: kafatasının çevresinde parçalar
        for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9; if (Math.sin(a) < -0.2) continue; const x = SX + 13.6 * Math.cos(a), y = SK[1] - 4 + 5.4 * Math.sin(a); shade(c, poly([[x - 1.2, y - 2.4], [x + 1.2, y - 2.4], [x + 0.8, y + 2.4], [x - 0.8, y + 2.4]]), BONE, { line: 1.2, hi: '#fff', lo: BONE_D }); }
      }
      if (lv >= 8) glow(c, SK[0], SK[1] - 4, 30, CYAN, 0.16);
    },
    body: (c, lv) => {
      if (lv >= 3) for (const x of [-8.4, 12.6]) shade(c, circ(x, -38.4, 2.8), BONE, { line: 1.5, hi: '#fff', lo: BONE_D });
      if (lv >= 5) for (let i = 0; i < 3; i++) { const y = -58 + i * 6.8; glyph(c, 1.4, y, 1.2, i, lv >= 6 ? CYAN : '#CDB8F0', 0.8, lv >= 6 ? 0.95 : 0.6); }
      if (lv >= 6) glow(c, 1.4, -50, 16, CYAN, 0.12);
    },
    armF: (c, lv) => {
      if (lv >= 4) { // kemik omuz dikenleri
        tusk(c, 4.6, -61, -2.5, 13, 3.4, BONE, 0.45); tusk(c, 9.6, -64, -1.57, 15, 3.8, BONE, -0.3); tusk(c, 14.6, -61, -0.7, 13, 3.4, BONE, -0.45);
      }
      if (lv >= 7) skull(c, 10, -58.4, 4.4, BONE, INKP, lv >= 8 ? CYAN : FLAME);
    },
    armB: (c, lv) => {
      if (lv >= 4) { tusk(c, -11, -62, -2.7, 12, 3.2, BONE, 0.45); tusk(c, -6, -65, -1.9, 13, 3.4, BONE, -0.3); }
    },
  },
  under: {
    back: (c, lv) => {
      if (lv >= 7) { // iskelet kanat: kol kemiği + üç parmak kemiği (L8'de hayalet zar)
        const arm: Pt[] = [[-8, -60], [-19, -73], [-29, -88], [-35, -101]], fingers: Pt[][] = [
          [[-35, -101], [-42, -99], [-48, -94], [-53, -86]], [[-35, -101], [-43, -92], [-49, -80], [-52, -68]], [[-35, -101], [-41, -88], [-44, -73], [-45, -58]],
        ];
        if (lv >= 8) {
          c.save(); c.globalAlpha = 0.55;
          shade(c, blob([[-8, -60], [-35, -101], [-53, -86], [-52, -68], [-45, -58], [-30, -54], [-14, -50]], true, 0.35), PURP, { line: 1.6, hi: FLAME, lo: '#341458', flat: true });
          c.restore(); stroke(c, [[-53, -86], [-52, -68], [-45, -58], [-30, -54], [-14, -50], [-8, -60]], 1.1, alpha(CYAN, 0.8), true);
        }
        bone(c, arm, 3, 1.7); for (const f of fingers) bone(c, f, 1.9, 0.4);
        for (const [x, y] of [[-35, -101], [-8, -60]] as const) shade(c, circ(x, y, 2.6), BONE, { line: 1.5, hi: '#fff', lo: BONE_D });
      }
    },
  },
  grow: {
    head: [[3, [-40, -134, 44, -56]], [4, [-44, -146, 50, -56]], [7, [-44, -146, 50, -56]]],
    foreF: [[4, [4, -146, 56, -2]], [7, [0, -146, 62, -2]]],
    back: [[7, [-58, -108, 2, -16]]],
    armF: [[4, [-4, -84, 24, -40]]],
    armB: [[4, [-22, -84, 2, -40]]],
  },
  bounds: [[4, [-34, -138, 46, 2]], [7, [-56, -138, 46, 2]]],
  portrait: [[4, [6, -90, 40]]],
  live: (L, lv) => {
    if (lv < 6) return;
    const fx = fxScale(), c = L.c, n = lv >= 8 ? 3 : 2;
    if (fx > 0 && L.anim !== 'die') for (let i = 0; i < n; i++) { // dolaşan ruh ışıkları
      const x = 6 + 24 * Math.sin(L.t * 0.9 + i * 2.1), y = -78 + 20 * Math.sin(L.t * 1.3 + i * 1.7);
      L.glow(x, y, 6, CYAN, 0.5); c.beginPath(); c.arc(x, y, 1.2, 0, Math.PI * 2); c.fillStyle = alpha('#EFFFFB', 0.9); c.fill();
    }
    if (lv >= 8) L.glow(2, -66, 30, FLAME, 0.1 + 0.05 * Math.sin(L.t * 2.2) * fx);
  },
  unlocks: {
    2: ['Mor kumaş boynuz bağları', 'Ek asa kemik boncukları'],
    3: ['Boynuz dalları', 'Kemer kafatasları', 'Asada sallanan kemikler'],
    4: ['Büyük boynuzlar', 'Kemik omuz dikenleri', 'Boynuzlu asa kafatası', 'Daha büyük alev'],
    5: ['Hayalet turkuaz alev', 'Üçüncü göz mücevheri', 'Kemik boncuklu kapüşon'],
    6: ['Rünlü asa', 'Parlayan gözler', 'Dolaşan ruh ışıkları'],
    7: ['Kafatası taç arması', 'Omuz kafatası', 'İskelet kanatlar', 'Kemik halka'],
    8: ['Hayalet zar kanat', 'Turkuaz göz ışığı', 'Ruh aurası'],
  },
};
void PAL; void darken; void flat;
