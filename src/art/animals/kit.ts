// Karakter parçalarını boyamak için ortak fırçalar.
// Tasarım uzayı: ayakların ortası (0,0), tam boy ≈ 100 birim, yukarısı −y, karakter +x'e (sağa) bakar.
// Tüm parçalar bir kez ışıklı/gölgeli olarak boyanır (bkz. rig.ts: bake) → kare başına yalnızca drawImage.
import { INK, alpha, darken, lighten, mix } from '../palette';

export type C = CanvasRenderingContext2D;
export type Pt = readonly [number, number];
export type Build = (c: C) => void;
export type BB = readonly [number, number, number, number];
/** 0 sakin · 1 öfkeli · 2 acı · 3 sevinç */
export type Expr = 0 | 1 | 2 | 3;
export { INK, alpha, darken, lighten, mix };

/** Kalın dış çizgi (tasarım birimi) */
export const LINE = 3.1;
const TAU = Math.PI * 2;

/** Koyu fantezi paleti: mor / kızıl / altın vurgular, soğuk çelik ve kemik. */
export const PAL = {
  gold: '#EDB83C', goldD: '#A9701C', goldL: '#FFE49A',
  crim: '#C42F45', crimD: '#7C1832', crimL: '#F1697C',
  pur: '#7F45C4', purD: '#46247F', purL: '#B684F2', purX: '#2E1650',
  iron: '#58547A', ironD: '#35314F', ironL: '#908CB4',
  steel: '#9C9AB8', steelD: '#63607F', steelL: '#D6D4EA',
  leather: '#8B5A3C', leatherD: '#573523', leatherL: '#BA8559',
  bone: '#EADFC2', boneD: '#B3A47F',
  glowP: '#D58CFF', glowR: '#FF6A5C', glowG: '#9BEA62', glowO: '#FFB04A',
} as const;

// ───────────────────────── yol kaydedici (sınır kutusu için) ─────────────────────────
class Rec {
  x0 = 1e9; y0 = 1e9; x1 = -1e9; y1 = -1e9;
  private p(x: number, y: number): void { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
  beginPath(): void { /* yok */ }
  closePath(): void { /* yok */ }
  moveTo(x: number, y: number): void { this.p(x, y); }
  lineTo(x: number, y: number): void { this.p(x, y); }
  quadraticCurveTo(a: number, b: number, x: number, y: number): void { this.p(a, b); this.p(x, y); }
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number): void { this.p(a, b); this.p(c, d); this.p(x, y); }
  arc(x: number, y: number, r: number): void { this.p(x - r, y - r); this.p(x + r, y + r); }
  ellipse(x: number, y: number, rx: number, ry: number, rot = 0): void { const m = rot ? Math.max(rx, ry) : 0; const ax = rot ? m : rx, ay = rot ? m : ry; this.p(x - ax, y - ay); this.p(x + ax, y + ay); }
  rect(x: number, y: number, w: number, h: number): void { this.p(x, y); this.p(x + w, y + h); }
}
/** Bir yol kurucusunun sınır kutusu (tasarım koordinatlarında). */
export function bbox(b: Build): BB { const r = new Rec(); b(r as unknown as C); return [r.x0, r.y0, r.x1, r.y1]; }

// ───────────────────────── yol kurucular ─────────────────────────
export const poly = (pts: readonly Pt[], close = true): Build => c => {
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (close) c.closePath();
};
/** Catmull-Rom ile noktalardan geçen yumuşak eğri (k: gerginlik çarpanı). */
export const blob = (pts: readonly Pt[], close = true, k = 1): Build => c => {
  const n = pts.length, s = k / 6;
  const g = (i: number): Pt => close ? pts[((i % n) + n) % n] : pts[Math.min(n - 1, Math.max(0, i))];
  c.moveTo(pts[0][0], pts[0][1]);
  const e = close ? n : n - 1;
  for (let i = 0; i < e; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * s, p1[1] + (p2[1] - p0[1]) * s, p2[0] - (p3[0] - p1[0]) * s, p2[1] - (p3[1] - p1[1]) * s, p2[0], p2[1]);
  }
  if (close) c.closePath();
};
export const rr = (x: number, y: number, w: number, h: number, r: number): Build => c => {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
};
export const el = (x: number, y: number, rx: number, ry: number, rot = 0): Build => c => {
  c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.closePath();
};
export const circ = (x: number, y: number, r: number): Build => el(x, y, r, r);
/** İki uç yarıçaplı kapsül (uzuvlar için). */
export const cap = (x1: number, y1: number, x2: number, y2: number, r1: number, r2 = r1): Build => c => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  c.moveTo(x1 + r1 * Math.cos(a + Math.PI / 2), y1 + r1 * Math.sin(a + Math.PI / 2));
  c.arc(x1, y1, r1, a + Math.PI / 2, a + Math.PI * 1.5);
  c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
  c.closePath();
};
export const merge = (...bs: Build[]): Build => c => { for (const b of bs) b(c); };
/** Yerel koordinatları (ox,oy) etrafında ang kadar döndürüp global noktalara çevirir (ışık yönü bozulmadan eğik eşya çizmek için). */
export const xf = (ox: number, oy: number, ang: number) => {
  const cs = Math.cos(ang), sn = Math.sin(ang);
  return (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [ox + x * cs - y * sn, oy + x * sn + y * cs] as Pt);
};

// ───────────────────────── gölgelendirme ─────────────────────────
export interface Shade {
  hi?: string; lo?: string;
  /** gölge yarımayı rengi */ sh?: string;
  /** vurgu yarımayı rengi */ hl?: string;
  /** gölge derinliği */ d?: number;
  /** vurgu derinliği */ l?: number;
  /** dış çizgi kalınlığı (0 = yok) */ line?: number;
  ink?: string;
  /** degrade yerine düz renk */ flat?: boolean;
  /** kırpma içinde ek doku */ tex?: (c: C, bb: BB) => void;
}
function crescent(c: C, build: Build, bb: BB, dx: number, dy: number, fill: string): void {
  c.beginPath();
  c.rect(bb[0] - 60, bb[1] - 60, bb[2] - bb[0] + 120, bb[3] - bb[1] + 120);
  c.translate(dx, dy); build(c); c.translate(-dx, -dy);
  c.fillStyle = fill; c.fill('evenodd');
}
/** Şekli degrade + 2 tonlu gölge + üst-sol vurgu ile boyar ve kalın mürekkeple çevreler. */
export function shade(c: C, build: Build, base: string, o: Shade = {}): void {
  const bb = bbox(build);
  const w = bb[2] - bb[0], h = bb[3] - bb[1];
  c.save();
  c.beginPath(); build(c);
  if (o.flat) c.fillStyle = base;
  else {
    const g = c.createLinearGradient(bb[0] + w * 0.12, bb[1], bb[2] - w * 0.08, bb[3]);
    g.addColorStop(0, o.hi ?? lighten(base, 0.26)); g.addColorStop(0.5, base); g.addColorStop(1, o.lo ?? darken(base, 0.3));
    c.fillStyle = g;
  }
  c.fill(); c.clip();
  o.tex?.(c, bb);
  const d = o.d ?? Math.min(4.2, Math.max(1.6, Math.min(w, h) * 0.17));
  crescent(c, build, bb, -d, -d * 0.85, o.sh ?? alpha(darken(base, 0.66), 0.4));
  const l = o.l ?? d * 0.62;
  crescent(c, build, bb, l, l * 0.85, o.hl ?? alpha(lighten(base, 0.75), 0.42));
  c.restore();
  const lw = o.line ?? LINE;
  if (lw > 0) { c.beginPath(); build(c); c.lineWidth = lw; c.strokeStyle = o.ink ?? INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
/** Düz renk + çizgi (küçük ayrıntılar). */
export function flat(c: C, build: Build, fill: string | null, lw = 1.6, ink = INK): void {
  c.beginPath(); build(c);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw > 0) { c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
/** Çok noktalı çizgi (dikiş, çatlak, kıvrım). */
export function stroke(c: C, pts: readonly Pt[], w: number, col: string = INK, curve = false): void {
  c.beginPath(); (curve ? blob(pts, false) : poly(pts, false))(c);
  c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
/** Küçük parlak leke (yüksek parlaklık / cila). */
export function spec(c: C, x: number, y: number, rx: number, ry: number, rot = -0.6, a = 0.75, col = '#fff'): void {
  c.save(); c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); c.restore();
}
/** Metal şeridi: kırpma içinde çapraz parlak çizgi. */
export function streak(c: C, x0: number, y0: number, x1: number, y1: number, w: number, a = 0.35, col = '#fff'): void {
  c.save(); c.globalAlpha = a; stroke(c, [[x0, y0], [x1, y1]], w, col); c.restore();
}
export function rivet(c: C, x: number, y: number, r = 1.5, col: string = PAL.steelL): void {
  flat(c, circ(x, y, r), col, 0.9); spec(c, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.3, 0, 0.9);
}
/** Yumuşak ışıma (radyal degrade). */
export function glow(c: C, x: number, y: number, r: number, col: string, a = 1): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(col, a)); g.addColorStop(0.45, alpha(col, a * 0.45)); g.addColorStop(1, alpha(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
/** Taralı doku (kumaş / taş). */
export function hatch(c: C, bb: BB, col: string, step = 4, ang = -0.7, w = 0.9, a = 0.25): void {
  c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w;
  const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, R = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 2;
  c.translate(cx, cy); c.rotate(ang); c.beginPath();
  for (let x = -R; x <= R; x += step) { c.moveTo(x, -R); c.lineTo(x, R); }
  c.stroke(); c.restore();
}

// ───────────────────────── yüz ─────────────────────────
export interface EyeO {
  iris?: string; sclera?: string; pupil?: string;
  /** parlayan göz: beyaz yok, tek renk + ışıma */ glow?: string;
  /** göz kapağı rengi (genelde ten/maske rengi) */ lid?: string;
  /** −1 sola · +1 sağa bakış */ look?: number;
  /** öfkede kapak eğimi çarpanı */ brow?: number;
  /** +1: iç köşe (burun tarafı) sağda · −1 solda */ inner?: 1 | -1;
  /** çizgi kalınlığı */ lw?: number;
}
/** Çizgi film gözü; ifadeye göre kapak/kaş değişir. (x,y) göz merkezi, rx/ry yarıçap. */
export function eye(c: C, x: number, y: number, rx: number, ry: number, e: Expr, o: EyeO = {}): void {
  const lw = o.lw ?? 1.5, look = o.look ?? 0.35, inn = o.inner ?? 1;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (e === 3) { // sevinç: ters U (kapalı gülen göz)
    c.beginPath(); c.moveTo(x - rx, y + ry * 0.4); c.quadraticCurveTo(x, y - ry * 1.6, x + rx, y + ry * 0.4);
    c.lineWidth = lw * 1.9; c.strokeStyle = INK; c.stroke(); c.restore(); return;
  }
  if (e === 2) { // acı: sıkılmış ">" göz (iç köşeye doğru)
    c.beginPath(); c.moveTo(x - inn * rx, y - ry * 0.75); c.lineTo(x + inn * rx * 0.55, y + ry * 0.1); c.lineTo(x - inn * rx, y + ry * 0.85);
    c.lineWidth = lw * 1.9; c.strokeStyle = INK; c.stroke(); c.restore(); return;
  }
  const ex = el(x, y, rx, ry);
  if (o.glow) {
    glow(c, x, y, Math.max(rx, ry) * 2.6, o.glow, 0.55);
    flat(c, ex, o.glow, lw); spec(c, x - rx * 0.2, y - ry * 0.25, rx * 0.35, ry * 0.28, 0, 0.9);
  } else {
    flat(c, ex, o.sclera ?? '#fffaf0', lw);
    c.save(); c.beginPath(); ex(c); c.clip();
    const px = x + look * rx * 0.42, pr = Math.min(rx, ry) * 0.82;
    c.fillStyle = o.iris ?? '#3b2a52'; c.beginPath(); c.ellipse(px, y + ry * 0.05, pr * 0.95, ry * 0.82, 0, 0, TAU); c.fill();
    c.fillStyle = o.pupil ?? INK; c.beginPath(); c.ellipse(px + rx * 0.04, y + ry * 0.05, pr * 0.5, ry * 0.46, 0, 0, TAU); c.fill();
    spec(c, px - pr * 0.28, y - ry * 0.3, pr * 0.28, pr * 0.28, 0, 0.95);
    c.restore();
  }
  if (e === 1) { // öfke: iç köşeye doğru inen eğik üst kapak
    const br = o.brow ?? 1, xo = x - inn * rx * 1.4, xi = x + inn * rx * 1.4;
    const yo = y - ry * 0.62, yi = y + ry * (0.08 + 0.16 * br);
    c.save(); c.beginPath(); ex(c); c.clip();
    c.fillStyle = o.lid ?? '#3a2530'; c.beginPath(); c.moveTo(xo, y - ry * 2); c.lineTo(xi, y - ry * 2); c.lineTo(xi, yi); c.lineTo(xo, yo); c.closePath(); c.fill();
    c.lineWidth = lw * 1.3; c.strokeStyle = INK; c.beginPath(); c.moveTo(xo, yo); c.lineTo(xi, yi); c.stroke();
    c.restore();
  }
  c.beginPath(); ex(c); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
  c.restore();
}
/** Kalın kaş (ifadeye göre eğilir). */
export function brow(c: C, x: number, y: number, w: number, e: Expr, col: string = INK, th = 2.4): void {
  const tilt = e === 1 ? 0.5 : e === 2 ? -0.35 : e === 3 ? -0.15 : 0.06;
  stroke(c, [[x - w / 2, y - w * tilt * 0.5], [x + w / 2, y + w * tilt * 0.5]], th, col);
}
export interface MouthO { fangs?: boolean; lip?: string; teeth?: string; wide?: number }
/** Ağız: ifadeye göre sakin çizgi / hırlama / acı / kahkaha. (x,y) merkez, w genişlik. */
export function mouth(c: C, x: number, y: number, w: number, e: Expr, o: MouthO = {}): void {
  const teeth = o.teeth ?? '#fff5df';
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  if (e === 0) {
    stroke(c, [[x - w / 2, y], [x, y + w * 0.1], [x + w / 2, y - w * 0.05]], 1.9, INK, true);
    if (o.fangs) { flat(c, poly([[x - w * 0.15, y + w * 0.05], [x - w * 0.05, y + w * 0.3], [x + w * 0.05, y + w * 0.06]]), teeth, 0.9); }
  } else if (e === 1) { // hırlama
    const h = w * 0.55;
    flat(c, blob([[x - w / 2, y - h * 0.15], [x, y - h * 0.4], [x + w / 2, y - h * 0.1], [x + w * 0.32, y + h * 0.75], [x - w * 0.3, y + h * 0.7]]), '#4a1226', 1.7);
    c.save(); c.beginPath(); blob([[x - w / 2, y - h * 0.15], [x, y - h * 0.4], [x + w / 2, y - h * 0.1], [x + w * 0.32, y + h * 0.75], [x - w * 0.3, y + h * 0.7]])(c); c.clip();
    c.fillStyle = teeth; c.fillRect(x - w / 2, y - h * 0.45, w, h * 0.45);
    c.fillStyle = '#d0587a'; c.beginPath(); c.ellipse(x, y + h * 0.72, w * 0.28, h * 0.32, 0, 0, TAU); c.fill();
    c.restore();
    stroke(c, [[x - w * 0.25, y - h * 0.05], [x + w * 0.3, y - h * 0.02]], 0.8, '#b89a86');
  } else if (e === 2) { // acı
    flat(c, el(x, y + w * 0.1, w * 0.22, w * 0.28), '#4a1226', 1.6);
  } else { // kahkaha
    flat(c, blob([[x - w / 2, y - w * 0.12], [x, y + w * 0.04], [x + w / 2, y - w * 0.14], [x + w * 0.3, y + w * 0.55], [x - w * 0.3, y + w * 0.55]]), '#4a1226', 1.7);
    c.save(); c.beginPath(); blob([[x - w / 2, y - w * 0.12], [x, y + w * 0.04], [x + w / 2, y - w * 0.14], [x + w * 0.3, y + w * 0.55], [x - w * 0.3, y + w * 0.55]])(c); c.clip();
    c.fillStyle = teeth; c.fillRect(x - w / 2, y - w * 0.2, w, w * 0.22);
    c.fillStyle = '#e46a8b'; c.beginPath(); c.ellipse(x + w * 0.02, y + w * 0.5, w * 0.26, w * 0.2, 0, 0, TAU); c.fill();
    c.restore();
  }
  c.restore();
}

/** Metal yüzey için iki çapraz parlak şerit (shade().tex olarak kullanılır). */
export const sheen = (c: C, bb: BB): void => {
  const w = bb[2] - bb[0], h = bb[3] - bb[1];
  streak(c, bb[0] + w * 0.3, bb[1] + h * 0.05, bb[0] + w * 0.12, bb[1] + h * 0.55, Math.max(1.2, w * 0.07), 0.28);
  streak(c, bb[0] + w * 0.42, bb[1] + h * 0.1, bb[0] + w * 0.3, bb[1] + h * 0.4, Math.max(0.8, w * 0.035), 0.2);
};
/** Altın/renkli süs şeridi: mürekkep altlık + renk + ince parlak çizgi. */
export function trim(c: C, pts: readonly Pt[], w = 2, col: string = PAL.gold, curve = true): void {
  stroke(c, pts, w + 1.8, INK, curve); stroke(c, pts, w, col, curve);
  c.save(); c.translate(-0.3, -0.45); stroke(c, pts, Math.max(0.5, w * 0.3), lighten(col, 0.55), curve); c.restore();
}

/** Kübik Bézier eksenli, uca doğru incelen eğri gövde (boynuz, kuyruk, eşarp, pençe). w0/w1: yarım genişlik. */
export function tube(p0: Pt, p1: Pt, p2: Pt, p3: Pt, w0: number, w1 = 0, n = 10): Pt[] {
  const L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
    const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = w0 + (w1 - w0) * t;
    L.push([x + nx * w, y + ny * w]); R.push([x - nx * w, y - ny * w]);
  }
  return [...L, ...R.reverse()];
}

/** Parlayan göz (miğfer yarığı, maske, golem): ifadeye göre eğik/kısık/gülen. */
export function glowEye(c: C, x: number, y: number, rx: number, ry: number, e: Expr, col: string, inner: 1 | -1 = 1): void {
  glow(c, x, y, Math.max(rx, ry) * 3.2, col, 0.55);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (e === 3) {
    c.beginPath(); c.moveTo(x - rx, y + ry * 0.6); c.quadraticCurveTo(x, y - ry * 1.5, x + rx, y + ry * 0.6);
    c.lineWidth = Math.max(1.7, ry * 0.9); c.strokeStyle = col; c.stroke();
  } else if (e === 2) {
    c.beginPath(); c.moveTo(x - inner * rx, y - ry); c.lineTo(x + inner * rx * 0.7, y); c.lineTo(x - inner * rx, y + ry);
    c.lineWidth = Math.max(1.7, ry * 0.8); c.strokeStyle = col; c.stroke();
  } else {
    const xo = x - inner * rx, xi = x + inner * rx, yo = y - ry, yi = y - ry + (e === 1 ? ry * 1.15 : 0);
    flat(c, poly([[xo, yo], [xi, yi], [xi, y + ry], [xo, y + ry]]), col, 1.2, alpha(INK, 0.6));
    c.fillStyle = alpha('#fff', 0.85); c.beginPath(); c.ellipse(x - inner * rx * 0.1, y + ry * 0.15, rx * 0.5, ry * 0.4, 0, 0, TAU); c.fill();
  }
  c.restore();
}
