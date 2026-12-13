// Klan / profil amblemleri (128×128 tasarım uzayı, şeffaf zemin): 12 rozet. Hayvan ve çiftlik sembolü YOK;
// kılıç, taç, kafatası, yıldırım, buz, ay, güneş, alev, miğfer, rün yıldızı, kule, göz.
import { INK, TAU, type Ctx, alpha, darken, disc, fillWith, gem, glow, ink, lighten, lin, oval, poly, rrect, spark } from './kit';

export const EMBLEM_TOTAL = 12;

/* ───────────── rozet biçimleri (128×128 içinde, merkez 64,64) ───────────── */
type Shape = (c: Ctx) => void;
const heater: Shape = c => { c.beginPath(); c.moveTo(20, 18); c.quadraticCurveTo(44, 28, 64, 12); c.quadraticCurveTo(84, 28, 108, 18); c.lineTo(108, 66); c.bezierCurveTo(108, 94, 86, 108, 64, 120); c.bezierCurveTo(42, 108, 20, 94, 20, 66); c.closePath(); };
const round: Shape = c => { c.beginPath(); c.arc(64, 64, 49, 0, TAU); c.closePath(); };
const hexa: Shape = c => poly(c, [64, 8, 112, 36, 112, 92, 64, 120, 16, 92, 16, 36]);
const banner: Shape = c => poly(c, [20, 12, 108, 12, 108, 98, 64, 120, 20, 98]);
const kite: Shape = c => poly(c, [64, 6, 114, 60, 64, 122, 14, 60]);
const octa: Shape = c => poly(c, [40, 10, 88, 10, 118, 40, 118, 88, 88, 118, 40, 118, 10, 88, 10, 40]);
const split: Shape = c => { c.beginPath(); c.moveTo(16, 22); c.lineTo(46, 12); c.lineTo(64, 26); c.lineTo(82, 12); c.lineTo(112, 22); c.lineTo(112, 72); c.bezierCurveTo(112, 98, 88, 110, 64, 121); c.bezierCurveTo(40, 110, 16, 98, 16, 72); c.closePath(); };
const sunburst: Shape = c => { const p: number[] = []; for (let i = 0; i < 24; i++) { const r = i % 2 ? 46 : 58, a = (i * TAU) / 24 - Math.PI / 2; p.push(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } poly(c, p); };
const arch: Shape = c => { c.beginPath(); c.moveTo(20, 120); c.lineTo(20, 52); c.bezierCurveTo(20, 28, 42, 14, 64, 6); c.bezierCurveTo(86, 14, 108, 28, 108, 52); c.lineTo(108, 120); c.closePath(); };
const pent: Shape = c => poly(c, [64, 6, 114, 38, 102, 112, 26, 112, 14, 38]);
const scoop: Shape = c => { c.beginPath(); c.moveTo(16, 16); c.bezierCurveTo(40, 30, 88, 30, 112, 16); c.bezierCurveTo(112, 62, 104, 90, 64, 120); c.bezierCurveTo(24, 90, 16, 62, 16, 16); c.closePath(); };

/* ───────────── semboller (merkez ≈ 64,62; yaklaşık 58×58) ───────────── */
const steel = (c: Ctx, x0: number, y0: number, x1: number, y1: number): CanvasGradient => lin(c, x0, y0, x1, y1, '#FFFFFF', '#B7C2D6', '#5E6A86');
const goldG = (c: Ctx, x0: number, y0: number, x1: number, y1: number): CanvasGradient => lin(c, x0, y0, x1, y1, '#FFF0B0', '#F3C34E', '#A9741A');

function sword(c: Ctx, ang: number): void {
  c.save(); c.translate(64, 62); c.rotate(ang);
  rrect(c, -3.2, 12, 6.4, 18, 3); ink(c, lin(c, -3, 0, 3, 0, '#6B4A33', '#2E1E14'), 3.5);
  disc(c, 0, 33, 5.5); ink(c, goldG(c, -5, 28, 5, 38), 3.5);
  poly(c, [-5.5, 12, -5.5, -28, 0, -42, 5.5, -28, 5.5, 12]); ink(c, steel(c, -6, -40, 6, 12), 3.8);
  c.strokeStyle = alpha('#5E6A86', 0.8); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -36); c.lineTo(0, 10); c.stroke();
  rrect(c, -15, 8, 30, 7.5, 3.5); ink(c, goldG(c, -15, 8, 15, 16), 3.6);
  c.restore();
}
const sym0: Shape = c => { sword(c, -0.78); sword(c, 0.78); gem(c, 64, 66, 7, '#FF6A8C', 2.8); };

const sym1: Shape = c => {
  c.save(); c.translate(64, 62);
  poly(c, [-27, 18, -31, -14, -14, 2, 0, -22, 14, 2, 31, -14, 27, 18]); ink(c, goldG(c, -30, -22, 30, 18), 4.4);
  rrect(c, -27, 13, 54, 13, 4); ink(c, goldG(c, 0, 13, 0, 26), 3.8);
  for (const [x, y, col] of [[-31, -16, '#FF5C8A'], [0, -25, '#7CFFD8'], [31, -16, '#FF5C8A']] as const) { disc(c, x, y, 5.6); ink(c, col, 2.8); }
  gem(c, 0, 4, 7.5, '#B07CFF', 2.8);
  c.restore();
};

const sym2: Shape = c => {
  c.lineCap = 'round';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(64 - 34 * s, 36); c.lineTo(64 + 34 * s, 92); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6.5; c.strokeStyle = '#EDE3BE'; c.stroke(); for (const e of [[-34 * s, 36], [34 * s, 92]]) { disc(c, 64 + e[0] - 3, e[1] - 4, 5.4); ink(c, '#EDE3BE', 3); disc(c, 64 + e[0] + 4, e[1] + 3, 5.4); ink(c, '#EDE3BE', 3); } }
  disc(c, 64, 54, 23); ink(c, lin(c, 42, 32, 86, 78, '#FFFBE6', '#E8DDB6', '#AFA070'), 4.2);
  rrect(c, 52, 68, 24, 20, 5); ink(c, lin(c, 0, 68, 0, 88, '#E8DDB6', '#AFA070'), 4.2);
  oval(c, 55, 56, 6.2, 7.4); fillWith(c, INK); oval(c, 73, 56, 6.2, 7.4); fillWith(c, INK);
  poly(c, [61.4, 68, 66.6, 68, 64, 62.5]); fillWith(c, INK);
  c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(59, 78); c.lineTo(59, 86); c.moveTo(64, 78); c.lineTo(64, 86); c.moveTo(69, 78); c.lineTo(69, 86); c.stroke();
};

const sym3: Shape = c => {
  const b = [-2.5, -35, 15.5, -35, 4.5, -11, 19, -11, -13, 36, -4.6, 3, -19, 3].map((v, i) => v + (i % 2 ? 62 : 64));
  glow(c, 64, 62, 44, '#EBDDFF', 0.6);
  poly(c, b); ink(c, lin(c, 46, 28, 84, 98, '#FFFFFF', '#F2E6FF', '#B98CFF'), 5);
  poly(c, [63, 34, 78, 34, 66, 54, 56, 66]); fillWith(c, 'rgba(255,255,255,0.8)');
};

const sym4: Shape = c => {
  c.save(); c.translate(64, 62); c.lineCap = 'round';
  const arms = (): void => { c.beginPath(); for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * TAU) / 6); c.moveTo(0, 0); c.lineTo(0, -31); c.moveTo(0, -18); c.lineTo(-9, -27); c.moveTo(0, -18); c.lineTo(9, -27); c.restore(); } };
  arms(); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); arms(); c.lineWidth = 5.4; c.strokeStyle = '#E8FAFF'; c.stroke();
  poly(c, [0, -11, 9.5, -5.5, 9.5, 5.5, 0, 11, -9.5, 5.5, -9.5, -5.5]); ink(c, lin(c, -10, -11, 10, 11, '#FFFFFF', '#9FDCF0', '#4F8FC8'), 3.6);
  c.restore();
};

const sym5: Shape = c => {
  glow(c, 62, 62, 44, '#FFE9A0', 0.35);
  c.save(); c.beginPath(); c.rect(0, 0, 128, 128); c.arc(74, 54, 23, 0, TAU); c.clip('evenodd');
  c.beginPath(); c.arc(60, 64, 29, 0, TAU); ink(c, lin(c, 36, 36, 86, 92, '#FFF6C8', '#F3C34E', '#B07A1C'), 8); c.restore();
  c.save(); c.beginPath(); c.arc(60, 64, 29, 0, TAU); c.clip(); c.beginPath(); c.arc(74, 54, 23, 0, TAU); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.restore();
  spark(c, 84, 52, 11, '#FFF6C8', 2.8); spark(c, 96, 78, 5.5, '#FFF6C8', 2);
};

const sym6: Shape = c => {
  const p: number[] = []; for (let i = 0; i < 24; i++) { const r = i % 2 ? 19 : 33, a = (i * TAU) / 24 - Math.PI / 2; p.push(64 + Math.cos(a) * r, 62 + Math.sin(a) * r); }
  poly(c, p); ink(c, lin(c, 34, 30, 94, 94, '#FFF6B0', '#FFC93C', '#D97A1A'), 4.2);
  disc(c, 64, 62, 17); ink(c, lin(c, 50, 48, 78, 76, '#FFFBD0', '#FFD84A', '#E8991E'), 3.6);
  oval(c, 58, 55, 6, 3.4, -0.7); fillWith(c, 'rgba(255,255,255,0.8)');
};

const sym7: Shape = c => {
  glow(c, 64, 70, 46, '#FF9A3C', 0.5);
  c.beginPath(); c.moveTo(64, 20); c.bezierCurveTo(68, 38, 88, 46, 88, 72); c.bezierCurveTo(88, 91, 77, 102, 64, 102); c.bezierCurveTo(51, 102, 40, 91, 40, 72); c.bezierCurveTo(40, 58, 48, 52, 52, 40); c.bezierCurveTo(55, 49, 59, 52, 62, 52); c.bezierCurveTo(62, 40, 59, 30, 64, 20); c.closePath();
  ink(c, lin(c, 40, 20, 88, 102, '#FFB13C', '#F0541E', '#A01E1E'), 4.6);
  c.beginPath(); c.moveTo(64, 56); c.bezierCurveTo(67, 67, 76, 72, 76, 83); c.bezierCurveTo(76, 93, 70, 98, 64, 98); c.bezierCurveTo(58, 98, 52, 93, 52, 83); c.bezierCurveTo(52, 73, 62, 69, 64, 56); c.closePath();
  ink(c, lin(c, 52, 56, 76, 98, '#FFF6A0', '#FFC93C', '#F08A1E'), 3);
};

const sym8: Shape = c => {
  c.beginPath(); c.moveTo(60, 30); c.bezierCurveTo(46, 6, 84, 2, 104, 20); c.bezierCurveTo(90, 18, 80, 24, 72, 34); c.closePath(); ink(c, lin(c, 50, 4, 104, 34, '#FF7C86', '#D8304A', '#7A1430'), 3.6);
  c.beginPath(); c.moveTo(36, 96); c.lineTo(36, 54); c.bezierCurveTo(36, 34, 50, 26, 64, 26); c.bezierCurveTo(78, 26, 92, 34, 92, 54); c.lineTo(92, 96); c.lineTo(78, 96); c.lineTo(78, 84); c.lineTo(50, 84); c.lineTo(50, 96); c.closePath();
  ink(c, steel(c, 36, 26, 92, 96), 4.6);
  c.save(); c.clip(); c.fillStyle = alpha('#FFFFFF', 0.4); c.fillRect(36, 26, 12, 70); c.fillStyle = alpha('#23304F', 0.28); c.fillRect(78, 26, 16, 70); c.restore();
  rrect(c, 44, 52, 40, 9, 3); fillWith(c, INK);
  c.fillStyle = INK; for (const x of [54, 64, 74]) { rrect(c, x - 1.6, 68, 3.2, 10, 1.4); c.fill(); }
  c.strokeStyle = alpha('#5E6A86', 0.9); c.lineWidth = 2.6; c.beginPath(); c.moveTo(64, 28); c.lineTo(64, 52); c.stroke();
};

const sym9: Shape = c => {
  glow(c, 64, 62, 50, '#7FFFEA', 0.45);
  c.beginPath(); c.arc(64, 62, 39, 0, TAU); c.lineWidth = 3; c.strokeStyle = alpha('#BFFFF4', 0.8); c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
  const p: number[] = []; for (let i = 0; i < 16; i++) { const r = i % 2 ? 13 : 33, a = (i * TAU) / 16 - Math.PI / 2; p.push(64 + Math.cos(a) * r, 62 + Math.sin(a) * r); }
  poly(c, p); ink(c, lin(c, 32, 30, 96, 94, '#FFFFFF', '#9FFFF0', '#2FB8B0'), 4.4);
  disc(c, 64, 62, 8.5); ink(c, lin(c, 56, 54, 72, 70, '#FFFFFF', '#46E6FF', '#1F7AA8'), 3);
};

const sym10: Shape = c => {
  c.save(); c.lineJoin = 'round';
  c.beginPath(); c.moveTo(64, 26); c.lineTo(64, 6); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  poly(c, [64, 8, 86, 14, 64, 20]); ink(c, lin(c, 64, 8, 86, 20, '#FF7C86', '#C42A44'), 3);
  poly(c, [42, 100, 46, 50, 82, 50, 86, 100]); ink(c, lin(c, 42, 50, 86, 100, '#E8EEF6', '#9AA4B8', '#566079'), 4.4);
  for (const x of [38, 54, 70]) { rrect(c, x, 36, 14, 18, 2.5); ink(c, lin(c, x, 36, x + 14, 54, '#E8EEF6', '#8A94AA'), 3.6); }
  c.beginPath(); c.moveTo(54, 100); c.lineTo(54, 82); c.bezierCurveTo(54, 70, 74, 70, 74, 82); c.lineTo(74, 100); c.closePath(); ink(c, lin(c, 0, 70, 0, 100, '#3A2E55', '#1B1330'), 3.2);
  c.fillStyle = INK; rrect(c, 60, 56, 8, 12, 4); c.fill();
  c.restore();
};

const sym11: Shape = c => {
  c.lineCap = 'round'; c.strokeStyle = '#FFE9A0'; c.beginPath();
  for (const [x0, y0, x1, y1] of [[64, 34, 64, 22], [44, 38, 38, 27], [84, 38, 90, 27], [30, 50, 21, 44], [98, 50, 107, 44]]) { c.moveTo(x0, y0); c.lineTo(x1, y1); }
  c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#FFE9A0'; c.stroke();
  c.beginPath(); c.moveTo(22, 66); c.quadraticCurveTo(64, 26, 106, 66); c.quadraticCurveTo(64, 106, 22, 66); c.closePath(); ink(c, lin(c, 22, 40, 106, 90, '#FFFFFF', '#F6F0DC', '#C7BA8E'), 4.6);
  disc(c, 64, 66, 18); ink(c, rad2(c), 3.6);
  disc(c, 64, 66, 8); fillWith(c, INK);
  disc(c, 58, 60, 4); fillWith(c, 'rgba(255,255,255,0.9)');
};
const rad2 = (c: Ctx): CanvasGradient => { const g = c.createRadialGradient(64, 66, 4, 64, 66, 18); g.addColorStop(0, '#BFFFF4'); g.addColorStop(0.6, '#2FC4D8'); g.addColorStop(1, '#1D5E9A'); return g; };

/* ───────────── rozet tanımları: biçim, çerçeve rengi, zemin rengi, sembol ───────────── */
interface Def { shape: Shape; k: number; rim: string; field: string; sym: Shape; top?: string }
const DEFS: readonly Def[] = [
  { shape: heater, k: 0.84, rim: '#F3C34E', field: '#B2283E', sym: sym0, top: '#FF6A8C' },
  { shape: round, k: 0.84, rim: '#F3C34E', field: '#6A3FB8', sym: sym1 },
  { shape: hexa, k: 0.84, rim: '#B4B0C6', field: '#3E3656', sym: sym2 },
  { shape: kite, k: 0.8, rim: '#E4EAF4', field: '#6B3FB0', sym: sym3 },
  { shape: octa, k: 0.84, rim: '#CFEFFF', field: '#3B7CC0', sym: sym4 },
  { shape: arch, k: 0.84, rim: '#C8D4DE', field: '#2A2E72', sym: sym5 },
  { shape: sunburst, k: 0.8, rim: '#FFD25A', field: '#DE6E18', sym: sym6 },
  { shape: split, k: 0.84, rim: '#E08A3C', field: '#3A2A36', sym: sym7 },
  { shape: pent, k: 0.82, rim: '#9AA0B8', field: '#4A5876', sym: sym8, top: '#D8304A' },
  { shape: banner, k: 0.84, rim: '#6FE0D0', field: '#1D5666', sym: sym9 },
  { shape: scoop, k: 0.84, rim: '#C99B4A', field: '#6A7080', sym: sym10 },
  { shape: round, k: 0.76, rim: '#F3C34E', field: '#8E1F5E', sym: sym11, top: '#7CFFD8' },
];

export function drawEmblem(c: Ctx, index: number): void {
  const d = DEFS[((Math.floor(index) % EMBLEM_TOTAL) + EMBLEM_TOTAL) % EMBLEM_TOTAL] ?? DEFS[0];
  // yumuşak düşen gölge
  c.save(); c.translate(0, 4); d.shape(c); c.fillStyle = alpha(INK, 0.35); c.fill(); c.restore();
  // dış çerçeve
  d.shape(c); ink(c, lin(c, 14, 8, 114, 122, lighten(d.rim, 0.55), d.rim, darken(d.rim, 0.4)), 7);
  // iç zemin (aynı yol üç kez gerekir: dolgu, kırpma, çizgi; yol kayıt/geri yüklemede korunmaz)
  const field = (): void => { c.save(); c.translate(64, 64); c.scale(d.k, d.k); c.translate(-64, -64); d.shape(c); c.restore(); };
  field(); c.lineJoin = 'round'; c.fillStyle = lin(c, 16, 10, 112, 122, lighten(d.field, 0.32), d.field, darken(d.field, 0.5)); c.fill();
  c.save(); field(); c.clip();
  c.fillStyle = alpha('#FFFFFF', 0.13); poly(c, [0, 0, 128, 0, 0, 100]); c.fill();
  c.fillStyle = alpha('#12082E', 0.2); poly(c, [128, 20, 128, 128, 30, 128]); c.fill();
  c.restore();
  field(); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke();
  // çerçeve parlaması
  d.shape(c); c.save(); c.clip(); c.strokeStyle = alpha('#FFFFFF', 0.55); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 26); c.lineTo(54, 4); c.stroke(); c.restore();
  d.sym(c);
  if (d.top) gem(c, 64, 13, 7.5, d.top, 3);
}
