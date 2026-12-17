// Ortak teçhizat kütüphanesi: evrim katmanlarının kullandığı yeniden kullanılabilir boyayıcılar.
// Hepsi taban çizimle AYNI tasarım uzayında ve aynı fırçalarla (kit.ts) boyar: mürekkep kontur, sol-üst ışık, 2 tonlu gölge.
// Hiçbiri kare başına çalışmaz; parça bitmap'ine bir kez boyanır (yalnızca `live` katmanları kare başına çizilir).
import { PAL, INK, alpha, blob, circ, darken, flat, glow, lighten, poly, rivet, shade, sheen, spec, stroke, trim, tube, xf, type C, type Pt } from '../kit';

export { PAL };
export type { C, Pt };
export const TAU = Math.PI * 2;

/** Mücevher: renkli faset + parlak leke; `g` > 0 ise arkada yumuşak ışıma. */
export function gem(c: C, x: number, y: number, r: number, col: string, g = 0, line = 1.6): void {
  if (g > 0) glow(c, x, y, r * 3.2, col, g);
  shade(c, poly([[x, y - r * 1.15], [x + r, y], [x, y + r * 1.15], [x - r, y]]), col, { line, hi: lighten(col, 0.5), lo: darken(col, 0.45) });
  spec(c, x - r * 0.28, y - r * 0.32, r * 0.3, r * 0.22, -0.6, 0.9);
}
/** Perçin dizisi. */
export function studs(c: C, pts: readonly Pt[], r = 1.2, col: string = PAL.goldL): void { for (const [x, y] of pts) rivet(c, x, y, r, col); }
/** Deri kayış: mürekkep altlık + renk + üst ışık çizgisi + dikiş noktaları. */
export function strap(c: C, pts: readonly Pt[], w: number, col = '#6B4530', curve = false, stitch = true): void {
  stroke(c, pts, w + 1.8, INK, curve); stroke(c, pts, w, col, curve);
  c.save(); c.translate(-0.25, -0.4); stroke(c, pts, Math.max(0.5, w * 0.22), lighten(col, 0.35), curve); c.restore();
  if (stitch && w >= 2.2) { c.save(); c.setLineDash([1.1, 1.5]); stroke(c, pts, 0.6, alpha('#F4E3C4', 0.7), curve); c.restore(); }
}
/** Katmanlı plaka (lame): gölgeli metal + ince altın/gümüş kenar şeridi + parlak leke. */
export function lame(c: C, pts: readonly Pt[], base: string, o: { hi?: string; lo?: string; edge?: string; line?: number; k?: number; tex?: boolean } = {}): void {
  shade(c, blob(pts, true, o.k ?? 0.7), base, { line: o.line ?? 2.2, hi: o.hi, lo: o.lo, tex: o.tex === false ? undefined : sheen });
  if (o.edge) { const n = pts.length; trim(c, [pts[n - 1], pts[0], pts[1]].map(p => p as Pt), 1.3, o.edge, true); }
}
/** Kenar ışığı: bir kontur boyunca ince, parlak ve yarı saydam çizgi (sol-üst ışık). */
export function edgeLight(c: C, pts: readonly Pt[], col = '#fff', w = 1, a = 0.7, curve = true): void {
  c.save(); c.globalAlpha = a; stroke(c, pts, w, col, curve); c.restore();
}
/** Parlayan rün çizgisi (düşük yoğunluklu çevre ışığı + net çekirdek). */
export function runeStroke(c: C, pts: readonly Pt[], col: string, w = 1.2, a = 1): void {
  c.save(); c.globalAlpha = a; stroke(c, pts, w + 2.6, alpha(col, 0.28), false); stroke(c, pts, w, col, false); stroke(c, pts, w * 0.36, '#fff', false); c.restore();
}
/** Küçük rün işareti (kind: 0 üçgen-çizgi, 1 çatal, 2 zikzak, 3 halka-nokta, 4 haç-ok). (x,y) merkez, s yarı boy. */
export function glyph(c: C, x: number, y: number, s: number, kind: number, col: string, w = 1.1, a = 1): void {
  const k = ((kind % 5) + 5) % 5;
  const P: Pt[][] = [
    [[x - s * 0.6, y + s], [x, y - s], [x + s * 0.6, y + s], [x - s * 0.6, y + s]],
    [[x - s * 0.7, y - s], [x, y], [x + s * 0.7, y - s], [x, y], [x, y + s]],
    [[x - s * 0.6, y - s], [x + s * 0.6, y - s * 0.3], [x - s * 0.6, y + s * 0.3], [x + s * 0.6, y + s]],
    [[x, y - s], [x + s * 0.8, y], [x, y + s], [x - s * 0.8, y], [x, y - s]],
    [[x - s, y], [x + s, y], [x, y], [x, y - s], [x, y + s]],
  ];
  runeStroke(c, P[k], col, w, a);
}
/** Rün halkası: bir elips üzerinde dizili işaretler (kalkan/büyü çemberi). */
export function runeRing(c: C, x: number, y: number, rx: number, ry: number, n: number, col: string, s = 1.6, a = 1, rot = 0): void {
  c.save(); c.globalAlpha = a; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.lineWidth = 1; c.strokeStyle = alpha(col, 0.75); c.stroke(); c.restore();
  for (let i = 0; i < n; i++) { const t = rot + i * TAU / n; glyph(c, x + rx * Math.cos(t), y + ry * Math.sin(t), s, i, col, 0.9, a); }
}
/** Kübik Bezier üzerinde t noktası: konum + teğet açısı (rad). Boynuz/kılıç gibi eğriler üzerine halka, başlık, rün yerleştirmek için. */
export function bez(a: Pt, b: Pt, c: Pt, d: Pt, t: number): { x: number; y: number; a: number } {
  const u = 1 - t, x = u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], y = u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1];
  const dx = 3 * (u * u * (b[0] - a[0]) + 2 * u * t * (c[0] - b[0]) + t * t * (d[0] - c[0])), dy = 3 * (u * u * (b[1] - a[1]) + 2 * u * t * (c[1] - b[1]) + t * t * (d[1] - c[1]));
  return { x, y, a: Math.atan2(dy, dx) };
}
/** Eğriye dik kısa halka/bant (boynuz halkası, kılıç bandı). `half` yarım uzunluk. */
export function ringAt(c: C, a: Pt, b: Pt, cc: Pt, d: Pt, t: number, half: number, col: string = PAL.gold, w = 2): void {
  const p = bez(a, b, cc, d, t), nx = -Math.sin(p.a) * half, ny = Math.cos(p.a) * half;
  trim(c, [[p.x - nx, p.y - ny], [p.x + nx, p.y + ny]], w, col, false);
}
/** Uçuşan at kılı / tüy tepelik: (x0,y0) tepe kökü, ang yönü (rad), len uzunluk, w kalınlık. İki katmanlı, uçta incelen akışkan şekil. */
export function plume(c: C, x0: number, y0: number, ang: number, len: number, w: number, base: string, o: { hi?: string; lo?: string; curl?: number; line?: number; strands?: number } = {}): void {
  const P = xf(x0, y0, ang), cu = o.curl ?? 0.35;
  const A = P([[0, 0]])[0], B = P([[len * 0.34, -len * cu]])[0], C2 = P([[len * 0.7, len * cu * 0.6]])[0], D = P([[len, -len * cu * 0.3]])[0];
  shade(c, poly(tube(A, B, C2, D, w, w * 0.08, 12)), base, { line: o.line ?? 2.4, hi: o.hi, lo: o.lo });
  // yele telleri: merkez eğriye paralel, uca doğru incelen koyu çizgiler (düz bir "alev" yerine saç/tüy dokusu)
  const lo = o.lo ?? darken(base, 0.4), n = o.strands ?? 3;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) / Math.max(1, n - 1) * 1.5, pts: Pt[] = [];
    for (let k = 1; k <= 8; k++) { const t = 0.1 + k * 0.095, q = bez(A, B, C2, D, t), wd = (w * (1 - t) + w * 0.08 * t) * 0.5 * off; pts.push([q.x - Math.sin(q.a) * wd, q.y + Math.cos(q.a) * wd]); }
    stroke(c, pts, 0.9, alpha(lo, 0.7), true);
  }
}
/** Pelerin/kumaş paneli: kıvrım çizgileri + kenar şeridi. pts kapalı eğri; folds çizgi dizileri. */
export function cloth(c: C, pts: readonly Pt[], base: string, o: { hi?: string; lo?: string; folds?: readonly (readonly Pt[])[]; hem?: readonly Pt[]; hemCol?: string; k?: number } = {}): void {
  shade(c, blob(pts, true, o.k ?? 0.55), base, { line: 2.4, hi: o.hi, lo: o.lo });
  for (const f of o.folds ?? []) stroke(c, f, 1.2, alpha(o.lo ?? darken(base, 0.4), 0.75), true);
  if (o.hem) trim(c, o.hem, 1.6, o.hemCol ?? PAL.gold, true);
}
/** Yıldız / güneş patlaması işareti. */
export function sunburst(c: C, x: number, y: number, r: number, rays: number, col: string, core?: string): void {
  for (let i = 0; i < rays; i++) { const a = i * TAU / rays; stroke(c, [[x + r * 0.9 * Math.cos(a), y + r * 0.9 * Math.sin(a)], [x + r * 1.45 * Math.cos(a), y + r * 1.45 * Math.sin(a)]], 1.4, col); }
  shade(c, circ(x, y, r), col, { line: 1.8, hi: lighten(col, 0.5), lo: darken(col, 0.45) });
  if (core) flat(c, circ(x, y, r * 0.42), core, 1);
}
/** Kanatlı arma: merkezden iki yana, yukarı-dışa açılan altın tüyler (üst tüy en uzun). `s` kanat açıklığı yarısı. */
export function wings(c: C, x: number, y: number, s: number, col: string = PAL.gold): void {
  for (const sg of [-1, 1]) for (let i = 3; i >= 0; i--) {
    const L = s * (1 - i * 0.15), a = 0.5 - i * 0.3, ang = sg > 0 ? -a : Math.PI + a;
    feather(c, x + sg * s * 0.08, y + i * s * 0.1, ang, L, s * 0.15, col, { hi: lighten(col, 0.45), lo: darken(col, 0.4), rib: alpha(darken(col, 0.5), 0.8) });
  }
}
/** Boynuz/diken ucuna altın başlık. (x,y) uç, ang yön (rad), s boy. */
export function hornCap(c: C, x: number, y: number, ang: number, s: number, col: string = PAL.gold): void {
  const P = xf(x, y, ang);
  shade(c, poly(P([[-s, -s * 0.34], [s * 0.35, -s * 0.12], [s * 0.35, s * 0.12], [-s, s * 0.34]])), col, { line: 1.5, hi: PAL.goldL, lo: PAL.goldD });
}
/** Işıma çemberi (aura halkası): yumuşak, düşük yoğunluklu elips halka. */
export function haloRing(c: C, x: number, y: number, rx: number, ry: number, col: string, a = 0.5, w = 1.6): void {
  c.save(); c.globalAlpha = a; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.lineWidth = w + 2.4; c.strokeStyle = alpha(col, 0.25); c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.restore();
}
/** Tüy/yaprak: kökten uca incelen, orta damarlı tek tüy (pelerin, yele, omuz tüyleri için). */
export function feather(c: C, x: number, y: number, ang: number, len: number, w: number, base: string, o: { hi?: string; lo?: string; rib?: string } = {}): void {
  const P = xf(x, y, ang);
  const pts = P([[0, 0], [len * 0.3, -w * 0.95], [len * 0.7, -w * 0.75], [len, 0], [len * 0.7, w * 0.75], [len * 0.3, w * 0.95]]);
  shade(c, poly(pts), base, { line: 1.8, hi: o.hi, lo: o.lo });
  stroke(c, P([[len * 0.06, 0], [len * 0.9, 0]]), 0.9, o.rib ?? alpha(darken(base, 0.4), 0.7));
}
/** Sivri uç (diken, kama): (x,y) kök ortası, ang yön, len boy, w kök genişliği. */
export function spike(c: C, x: number, y: number, ang: number, len: number, w: number, col: string = PAL.gold): void {
  const P = xf(x, y, ang);
  shade(c, poly(P([[0, -w / 2], [len, 0], [0, w / 2]])), col, { line: 1.5, hi: lighten(col, 0.45), lo: darken(col, 0.4) });
}
/** Beş köşeli yıldız (süs, takımyıldız, nişan). */
export function star(c: C, x: number, y: number, r: number, col: string = PAL.goldL, line = 1): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); }
  flat(c, poly(pts), col, line);
}
/** Takımyıldız: noktalar arasında ince çizgi + her noktada küçük yıldız. */
export function constellation(c: C, pts: readonly Pt[], col: string = PAL.goldL, r = 1.5, line = 0.7): void {
  stroke(c, pts, line, alpha(col, 0.6), false);
  for (const [x, y] of pts) star(c, x, y, r, col, 0.8);
}
/** Kemik/boynuz dişi: kökten uca kıvrılan, ucu sivri eğri (omuz dişleri, taç, totem süsü). ang kök yönü, curl eğrilik (rad işareti yönü belirler). */
export function tusk(c: C, x: number, y: number, ang: number, len: number, w: number, base = '#F7EFD5', curl = 0.5): void {
  const P = xf(x, y, ang);
  shade(c, poly(tube(P([[0, 0]])[0], P([[len * 0.4, -len * curl * 0.1]])[0], P([[len * 0.8, -len * curl * 0.45]])[0], P([[len, -len * curl]])[0], w, w * 0.08, 10)), base, { line: 1.9, hi: lighten(base, 0.35), lo: darken(base, 0.28) });
}
/** Küçük kafatası işareti (kalkan boyası, totem, kolye). */
export function skull(c: C, x: number, y: number, r: number, bone = '#F7EFD5', eye = '#2B1B3C', eyeGlow?: string): void {
  shade(c, blob([[x - r, y - r * 0.2], [x - r * 0.8, y - r * 0.95], [x, y - r * 1.15], [x + r * 0.8, y - r * 0.95], [x + r, y - r * 0.2], [x + r * 0.62, y + r * 0.55], [x + r * 0.5, y + r * 1.0], [x - r * 0.5, y + r * 1.0], [x - r * 0.62, y + r * 0.55]], true, 0.6), bone, { line: 1.5, hi: '#fff', lo: darken(bone, 0.25) });
  if (eyeGlow) glow(c, x, y - r * 0.15, r * 2.4, eyeGlow, 0.45);
  flat(c, circ(x - r * 0.4, y - r * 0.15, r * 0.3), eyeGlow ?? eye, 0.4); flat(c, circ(x + r * 0.4, y - r * 0.15, r * 0.3), eyeGlow ?? eye, 0.4);
  stroke(c, [[x - r * 0.25, y + r * 0.55], [x - r * 0.25, y + r * 0.95]], 0.7, alpha(eye, 0.8)); stroke(c, [[x + r * 0.25, y + r * 0.55], [x + r * 0.25, y + r * 0.95]], 0.7, alpha(eye, 0.8));
}
