// OBSİDYEN GOLEM (obsidiangolem) — en ağır birlik: volkanik camdan kaya yığını, mor/kızıl parlayan çatlaklar, kristal dikenler, çekirdeği yanan göğüs.
import { INK, alpha, darken, glow, glowEye, lighten, poly, shade, sheen, spec, stroke, type C, type Expr } from './kit';
import { HAND_B, part } from './skel';
import type { Pt } from './kit';
import type { UnitDef } from './rig';

const OB = '#463D6E', OB_D = '#171022', HOT = '#C46BFF', HOT2 = '#FF5C8A';
const dm = (col: string, d: number): string => (d ? darken(col, d) : col);
/** Çatlak: parlayan zikzak çizgi (kırpma içinde ya da üstünde). */
const crack = (c: C, pts: readonly Pt[], w = 1.8, col: string = HOT): void => { stroke(c, pts, w + 2.6, alpha(HOT, 0.22)); stroke(c, pts, w, col); stroke(c, pts, w * 0.4, '#FFE4FF'); };
/** Yüzlü kaya bloğu: ana şekil + 2 yüz (açık/koyu). */
const rock = (c: C, pts: readonly Pt[], base: string, facets: Array<[Pt[], string]> = []): void => {
  shade(c, poly(pts), base, { line: 3, hi: lighten(base, 0.3), lo: darken(base, 0.35), tex: (cc, bb) => { sheen(cc, bb); for (const [f, col] of facets) { cc.beginPath(); poly(f)(cc); cc.fillStyle = col; cc.fill(); } } });
};

const leg = (ox: number, dim: number) => (c: C): void => {
  c.save(); c.translate(ox, 0);
  rock(c, [[-3, -32], [12, -33], [14, -18], [11, -8], [-1, -8], [-4, -18]], dm(OB, dim), [[[[-3, -32], [4, -33], [2, -8], [-1, -8], [-4, -18]], alpha('#fff', 0.1)], [[[8, -33], [12, -33], [14, -18], [11, -8], [7, -8]], alpha('#000', 0.22)]]);
  rock(c, [[-6, -10], [14, -11], [20, -5], [20, 1], [-7, 1]], dm('#3A3058', dim), [[[[-6, -10], [14, -11], [12, -6], [-6, -5]], alpha('#fff', 0.12)]]);
  crack(c, [[3, -28], [6, -22], [3, -16], [6, -11]], 1.2, dm(HOT, dim * 0.5));
  c.restore();
};
const body = (c: C): void => {
  rock(c, [[-20, -33], [-23, -50], [-16, -65], [-4, -70], [11, -70], [21, -63], [24, -48], [20, -33], [8, -28], [-8, -28]], OB, [
    [[[-23, -50], [-16, -65], [-4, -70], [0, -55], [-10, -44]], alpha('#fff', 0.1)],
    [[[11, -70], [21, -63], [24, -48], [14, -46], [8, -58]], alpha('#000', 0.28)],
    [[[-8, -28], [8, -28], [20, -33], [10, -40], [-10, -40]], alpha('#000', 0.2)]]);
  crack(c, [[-16, -60], [-11, -52], [-14, -44], [-9, -36]], 1.6);
  crack(c, [[16, -62], [13, -54], [18, -46], [14, -38]], 1.6, HOT2);
  // çekirdek
  glow(c, 3, -50, 20, HOT, 0.6);
  shade(c, poly([[3, -58], [10, -53], [10, -46], [3, -41], [-4, -46], [-4, -53]]), '#FF6FD0', { line: 2.6, hi: '#FFE0F8', lo: '#B0309A' });
  spec(c, 0.4, -53, 2.2, 1.4, -0.6, 0.9);
  // omuz çizgisi
  stroke(c, [[-14, -64], [0, -68], [14, -66]], 2, alpha('#fff', 0.2));
};
const front = (c: C): void => {
  rock(c, [[-12, -34], [14, -34.6], [16, -22], [8, -17], [0, -20], [-8, -16], [-14, -22]], '#3A3058', [[[[-12, -34], [14, -34.6], [10, -28], [-10, -28]], alpha('#fff', 0.1)]]);
  crack(c, [[0, -33], [1, -27], [-1, -21]], 1.2, HOT2);
};
const back = (c: C): void => {
  for (const [x, y, h, w, a] of [[-12, -64, 30, 8, -0.55], [-1, -68, 34, 9, -0.12], [9, -66, 26, 7.4, 0.34], [-21, -56, 22, 6.6, -1.0]] as const) {
    const tip: Pt = [x + h * Math.sin(a), y - h * Math.cos(a)];
    shade(c, poly([[x - w, y + 4], [x - w * 0.4, (y + tip[1]) / 2], tip, [x + w * 0.5, (y + tip[1]) / 2 + 4], [x + w, y + 4]]), '#8E4BE8', { line: 2.6, hi: '#E2C2FF', lo: '#4A1E96' });
    stroke(c, [[x, y], tip], 1, alpha('#fff', 0.5));
  }
};
const armB = (c: C): void => {
  rock(c, [[-22, -58], [-19, -70], [-8, -73], [-2, -64], [-3, -50], [-14, -48]], dm(OB, 0.2), [[[[-22, -58], [-19, -70], [-8, -73], [-12, -60]], alpha('#fff', 0.1)]]);
  rock(c, [[-12, -56], [-1, -56], [0, -44], [-9, -42]], dm(OB, 0.22));
  crack(c, [[-17, -66], [-13, -60], [-16, -54]], 1.2, dm(HOT, 0.2));
};
const foreB = (c: C): void => {
  rock(c, [[-6, -52], [10, -50], [13, -40], [6, -34], [-5, -39]], dm(OB, 0.2), [[[[-6, -52], [10, -50], [6, -44], [-5, -43]], alpha('#fff', 0.1)]]);
  rock(c, [[6, -52], [20, -50], [22, -36], [8, -33]], dm('#3A3058', 0.1), [[[[6, -52], [20, -50], [18, -44], [7, -44]], alpha('#fff', 0.12)]]);
  stroke(c, [[HAND_B[0] + 6, -48], [HAND_B[0] + 6.4, -36]], 1.1, alpha(INK, 0.6));
};
const armF = (c: C): void => {
  rock(c, [[-3, -59], [-1, -73], [11, -78], [22, -72], [24, -58], [16, -48], [4, -49]], OB, [
    [[[-1, -73], [11, -78], [8, -66], [0, -62]], alpha('#fff', 0.12)], [[[22, -72], [24, -58], [16, -48], [14, -62]], alpha('#000', 0.26)]]);
  crack(c, [[4, -70], [9, -64], [6, -58]], 1.4, HOT2);
  for (const [x, y, a] of [[6, -72, -0.3], [16, -72, 0.3]] as const) shade(c, poly([[x - 3, y + 2], [x + 14 * Math.sin(a), y - 14 * Math.cos(a)], [x + 3.4, y + 2]]), '#8E4BE8', { line: 2.4, hi: '#E2C2FF', lo: '#4A1E96' });
  rock(c, [[7, -56], [20, -54], [21, -42], [10, -40]], OB, [[[[7, -56], [20, -54], [18, -48], [8, -47]], alpha('#fff', 0.1)]]);
};
const foreF = (c: C): void => {
  rock(c, [[10, -54], [28, -58], [32, -48], [26, -42], [12, -42]], OB, [[[[10, -54], [28, -58], [24, -50], [12, -49]], alpha('#fff', 0.1)]]);
  // yumruk
  rock(c, [[24, -66], [40, -64], [44, -52], [38, -42], [24, -43], [20, -54]], '#3E3560', [
    [[[24, -66], [40, -64], [36, -56], [22, -57]], alpha('#fff', 0.16)], [[[40, -64], [44, -52], [38, -42], [34, -50]], alpha('#000', 0.28)]]);
  for (const x of [28, 33, 38]) stroke(c, [[x, -64 + (x - 28) * 0.2], [x - 1, -56]], 1.1, alpha(INK, 0.55));
  crack(c, [[28, -60], [32, -52], [29, -46]], 1.5);
  glow(c, 32, -52, 10, HOT, 0.25);
};
const head = (c: C, v: number): void => {
  const e = v as Expr;
  // kristal boynuzlar
  for (const [x, a] of [[2, -0.5], [14, 0.4]] as const) shade(c, poly([[x - 3.4, -82], [x + 17 * Math.sin(a), -82 - 17 * Math.cos(a)], [x + 3.4, -82]]), '#8E4BE8', { line: 2.4, hi: '#E2C2FF', lo: '#4A1E96' });
  rock(c, [[-6, -72], [-8, -82], [-2, -90], [9, -92], [19, -88], [22, -78], [20, -68], [12, -62], [2, -63]], OB, [
    [[[-8, -82], [-2, -90], [9, -92], [8, -82], [-3, -78]], alpha('#fff', 0.14)], [[[19, -88], [22, -78], [20, -68], [14, -72], [15, -84]], alpha('#000', 0.26)]]);
  // kaş çıkıntısı + gözler
  shade(c, poly([[-6, -80], [12, -82.4], [22, -82], [22, -76.6], [-4, -75]]), OB_D, { line: 2.2, flat: true });
  glowEye(c, 6.8, -78.4, 4.6, 3.4, e === 0 ? 1 : e, HOT2, 1); glowEye(c, 16.6, -78.8, 3.8, 3.2, e === 0 ? 1 : e, HOT2, -1);
  // çene + çatlak
  shade(c, poly([[2, -68], [18, -68.4], [16, -62], [4, -62.4]]), '#3A3058', { line: 2.2, flat: true });
  crack(c, [[8, -90], [10, -84], [8, -80]], 1.2, HOT2);
  for (const x of [6, 9.6, 13]) stroke(c, [[x, -67], [x, -63]], 1.1, alpha(INK, 0.7));
};

export const obsidiangolem: UnitDef = {
  id: 'obsidiangolem', name: 'Obsidyen Golem',
  order: ['back', 'armB', 'legB', 'body', 'legF', 'front', 'foreB', 'armF', 'head', 'foreF'],
  parts: {
    back: part('back', [-44, -108, 24, -48], back), armB: part('armB', [-28, -80, 4, -40], armB), legB: part('legB', [-18, -36, 16, 3], leg(-10, 0.25)),
    body: part('body', [-30, -76, 30, -24], body), legF: part('legF', [-8, -36, 28, 3], leg(0, 0)), front: part('front', [-18, -38, 20, -14], front),
    foreB: part('foreB', [-12, -58, 30, -28], foreB), armF: part('armF', [-8, -88, 30, -38], armF), head: part('head', [-18, -114, 34, -58], head, 4),
    foreF: part('foreF', [6, -72, 52, -34], foreF),
  },
  style: { gait: 0.95, stride: 0.3, bob: 1.1, lean: 0.04, swing: 0.2, weight: 1, atk: 'smash' },
  bounds: [-34, -106, 48, 2], portrait: [4, -78, 36], band: [10.6, -49.4, 9.6, 5],
  scale: 1.35, shadow: 28, cardExpr: 1, portraitKeep: [],
  cardPose: p => { p.aF = -0.2; p.fF = -0.2; p.aB = -0.2; p.br = 0.02; },
  live: L => {
    L.at('body'); const k = 0.5 + 0.5 * Math.sin(L.t * 3.2);
    L.glow(3, -50, 22 + 4 * k, HOT, 0.4 + 0.3 * k + (L.anim === 'attack' ? 0.5 * L.p.gl : 0));
    L.at('head'); L.glow(7, -78.4, 8, HOT2, 0.25 + 0.15 * k); L.glow(16.6, -78.8, 7, HOT2, 0.22 + 0.15 * k);
  },
};
