// Izometrik çizim ilkelleri (Canvas 2D). Kalın koyu dış çizgi + yüz başına ışıklandırma.
// Kural: sahne nesneleri `cam.depth(x, y)` ile sıralanıp arkadan öne çizilir; bu dosyadaki
// fonksiyonlar TEK bir nesneyi çizer. Koordinatlar dünya birimidir (1 birim = 1 ızgara karesi).
import { IsoCamera, type Pt } from './camera';
import { INK, lit, alpha, mix, darken, lighten } from '../art/palette';

export type V3 = [number, number, number];
export interface Face { pts: V3[]; color: string; n?: V3 }
export interface DrawOpts { ink?: string | null; lw?: number }

export const lineWidth = (cam: IsoCamera, mult = 1): number => Math.max(1.3, cam.scale * 0.05 * mult);

export function polyPath(ctx: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}
export function poly(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fill: string | CanvasGradient | null, stroke: string | null = INK, lw = 2): void {
  polyPath(ctx, pts);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Yüz rengi: normal n ve sabit ışık (sol-üst-ön). Üst en açık, sağ yüz en koyu. */
const LIGHT: V3 = (() => { const l = Math.hypot(-0.45, 0.55, 0.75); return [-0.45 / l, 0.55 / l, 0.75 / l] as V3; })();
export function faceShade(base: string, n: V3): string {
  const d = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
  return lit(base, Math.max(0.55, Math.min(1.12, 0.86 + 0.28 * d)));
}

/** Kameraya doğru bakan birim vektör (dünya uzayında): yüz görünürlüğü için n·v > 0. */
function viewVec(cam: IsoCamera): V3 {
  const ce = cam.cosElev, se = cam.sinElev;
  return [cam.sinYaw * ce, cam.cosYaw * ce, se];
}

/**
 * Dışbükey bir katının yüzlerini çizer. `center` katının içinde bir nokta (normalleri dışa çevirmek için).
 * Gizli yüzler atlanır; görünenler kameraya göre uzaktan yakına sıralanır.
 */
export function drawMesh(ctx: CanvasRenderingContext2D, cam: IsoCamera, faces: readonly Face[], center: V3, o: DrawOpts = {}): void {
  const v = viewVec(cam);
  const inkC = o.ink === undefined ? INK : o.ink;
  const lw = o.lw ?? lineWidth(cam);
  const vis: { f: Face; n: V3; key: number }[] = [];
  for (const f of faces) {
    let n = f.n;
    if (!n) {
      const [a, b, c] = f.pts;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    }
    const len = Math.hypot(n[0], n[1], n[2]);
    if (len < 1e-9) continue;
    n = [n[0] / len, n[1] / len, n[2] / len];
    let cx = 0, cy = 0, cz = 0;
    for (const p of f.pts) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= f.pts.length; cy /= f.pts.length; cz /= f.pts.length;
    if (!f.n && n[0] * (cx - center[0]) + n[1] * (cy - center[1]) + n[2] * (cz - center[2]) < 0) n = [-n[0], -n[1], -n[2]];
    if (n[0] * v[0] + n[1] * v[1] + n[2] * v[2] <= 0.0008) continue;
    vis.push({ f, n, key: cx * v[0] + cy * v[1] + cz * v[2] });
  }
  vis.sort((a, b) => a.key - b.key);
  for (const { f, n } of vis) {
    const pts = f.pts.map(p => cam.project(p[0], p[1], p[2]));
    poly(ctx, pts, faceShade(f.color, n), inkC, lw);
  }
}

/** Dikdörtgen prizma: (x..x+w, y..y+d), zemin z0, yükseklik h. */
export function box(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, w: number, d: number, h: number, base: string, o: DrawOpts & { z?: number; topColor?: string } = {}): void {
  const z = o.z ?? 0, t = z + h;
  const faces: Face[] = [
    { pts: [[x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]], color: o.topColor ?? base, n: [0, 0, 1] },
    { pts: [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, t], [x + w, y, t]], color: base, n: [1, 0, 0] },
    { pts: [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]], color: base, n: [0, 1, 0] },
    { pts: [[x, y, z], [x, y + d, z], [x, y + d, t], [x, y, t]], color: base, n: [-1, 0, 0] },
    { pts: [[x, y, z], [x + w, y, z], [x + w, y, t], [x, y, t]], color: base, n: [0, -1, 0] },
  ];
  drawMesh(ctx, cam, faces, [x + w / 2, y + d / 2, z + h / 2], o);
}

/** Çokgen taban (dünya xy, saat yönünün tersi ya da tersi fark etmez) prizma. */
export function prism(ctx: CanvasRenderingContext2D, cam: IsoCamera, ground: readonly [number, number][], h: number, base: string, o: DrawOpts & { z?: number; topColor?: string } = {}): void {
  const z = o.z ?? 0, t = z + h;
  let cx = 0, cy = 0; for (const p of ground) { cx += p[0]; cy += p[1]; } cx /= ground.length; cy /= ground.length;
  const faces: Face[] = [{ pts: ground.map(p => [p[0], p[1], t] as V3), color: o.topColor ?? base, n: [0, 0, 1] }];
  for (let i = 0; i < ground.length; i++) {
    const a = ground[i], b = ground[(i + 1) % ground.length];
    faces.push({ pts: [[a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], t], [a[0], a[1], t]], color: base });
  }
  drawMesh(ctx, cam, faces, [cx, cy, z + h / 2], o);
}

/** Beşik (gable) çatı. ridge='x': mahya x boyunca. `over` taşma payı. Taban z0'da, tepe z0+hr. */
export function gableRoof(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, w: number, d: number, hr: number, base: string, o: DrawOpts & { z?: number; ridge?: 'x' | 'y'; over?: number; end?: string } = {}): void {
  const z = o.z ?? 0, ov = o.over ?? 0.12, t = z + hr;
  const x0 = x - ov, x1 = x + w + ov, y0 = y - ov, y1 = y + d + ov;
  let faces: Face[];
  if ((o.ridge ?? 'x') === 'x') {
    const ym = (y0 + y1) / 2;
    faces = [
      { pts: [[x0, y1, z], [x1, y1, z], [x1, ym, t], [x0, ym, t]], color: base },
      { pts: [[x0, y0, z], [x1, y0, z], [x1, ym, t], [x0, ym, t]], color: base },
      { pts: [[x0, y0, z], [x0, y1, z], [x0, ym, t]], color: o.end ?? base },
      { pts: [[x1, y0, z], [x1, y1, z], [x1, ym, t]], color: o.end ?? base },
    ];
  } else {
    const xm = (x0 + x1) / 2;
    faces = [
      { pts: [[x1, y0, z], [x1, y1, z], [xm, y1, t], [xm, y0, t]], color: base },
      { pts: [[x0, y0, z], [x0, y1, z], [xm, y1, t], [xm, y0, t]], color: base },
      { pts: [[x0, y0, z], [x1, y0, z], [xm, y0, t]], color: o.end ?? base },
      { pts: [[x0, y1, z], [x1, y1, z], [xm, y1, t]], color: o.end ?? base },
    ];
  }
  drawMesh(ctx, cam, faces, [(x0 + x1) / 2, (y0 + y1) / 2, z + hr * 0.3], o);
}

/** Dört yönlü (piramit / kırma) çatı. Kare tabanda tek tepe, dikdörtgende kısa mahya. */
export function hipRoof(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, w: number, d: number, hr: number, base: string, o: DrawOpts & { z?: number; over?: number } = {}): void {
  const z = o.z ?? 0, ov = o.over ?? 0.12, t = z + hr;
  const x0 = x - ov, x1 = x + w + ov, y0 = y - ov, y1 = y + d + ov;
  const W = x1 - x0, D = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let a: [number, number], b: [number, number];
  if (W >= D) { a = [x0 + D / 2, cy]; b = [x1 - D / 2, cy]; } else { a = [cx, y0 + W / 2]; b = [cx, y1 - W / 2]; }
  const faces: Face[] = [
    { pts: [[x0, y1, z], [x1, y1, z], [b[0], b[1], t], [a[0], a[1], t]], color: base },
    { pts: [[x0, y0, z], [x1, y0, z], [b[0], b[1], t], [a[0], a[1], t]], color: base },
    { pts: [[x0, y0, z], [x0, y1, z], [a[0], a[1], t]], color: base },
    { pts: [[x1, y0, z], [x1, y1, z], [b[0], b[1], t]], color: base },
  ];
  drawMesh(ctx, cam, faces, [cx, cy, z + hr * 0.3], o);
}

/** Silindir / kesik koni. r: taban yarıçapı, rTop: üst yarıçap. */
export function cylinder(ctx: CanvasRenderingContext2D, cam: IsoCamera, cx: number, cy: number, r: number, h: number, base: string, o: DrawOpts & { z?: number; rTop?: number; topColor?: string } = {}): void {
  const z = o.z ?? 0, rt = o.rTop ?? r;
  const b = cam.project(cx, cy, z), t = cam.project(cx, cy, z + h);
  const k = cam.scale, se = cam.sinElev;
  const rb = r * k, rtp = rt * k;
  const inkC = o.ink === undefined ? INK : o.ink, lw = o.lw ?? lineWidth(cam);
  const g = ctx.createLinearGradient(b.x - rb, 0, b.x + rb, 0);
  g.addColorStop(0, lit(base, 1.06)); g.addColorStop(0.45, lit(base, 0.98)); g.addColorStop(1, lit(base, 0.7));
  ctx.beginPath();
  ctx.moveTo(b.x - rb, b.y);
  ctx.lineTo(t.x - rtp, t.y);
  ctx.lineTo(t.x + rtp, t.y);
  ctx.lineTo(b.x + rb, b.y);
  ctx.ellipse(b.x, b.y, rb, rb * se, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  if (inkC) { ctx.strokeStyle = inkC; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(t.x, t.y, rtp, rtp * se, 0, 0, Math.PI * 2);
  ctx.fillStyle = o.topColor ?? lit(base, 1.1); ctx.fill();
  if (inkC) { ctx.strokeStyle = inkC; ctx.lineWidth = lw; ctx.stroke(); }
}

/** Koni (ör. kule çatısı, çam). Tabanı z'de, tepesi z+h. */
export function cone(ctx: CanvasRenderingContext2D, cam: IsoCamera, cx: number, cy: number, r: number, h: number, base: string, o: DrawOpts & { z?: number } = {}): void {
  const z = o.z ?? 0;
  const b = cam.project(cx, cy, z), t = cam.project(cx, cy, z + h);
  const rb = r * cam.scale, se = cam.sinElev;
  const inkC = o.ink === undefined ? INK : o.ink, lw = o.lw ?? lineWidth(cam);
  const g = ctx.createLinearGradient(b.x - rb, 0, b.x + rb, 0);
  g.addColorStop(0, lit(base, 1.08)); g.addColorStop(0.5, lit(base, 0.98)); g.addColorStop(1, lit(base, 0.68));
  ctx.beginPath();
  ctx.moveTo(b.x - rb, b.y); ctx.lineTo(t.x, t.y); ctx.lineTo(b.x + rb, b.y);
  ctx.ellipse(b.x, b.y, rb, rb * se, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  if (inkC) { ctx.strokeStyle = inkC; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/** Yarım küre / kubbe (yuvarlak ağaç tepesi, çalı). */
export function dome(ctx: CanvasRenderingContext2D, cam: IsoCamera, cx: number, cy: number, r: number, h: number, base: string, o: DrawOpts & { z?: number } = {}): void {
  const z = o.z ?? 0;
  const b = cam.project(cx, cy, z), top = cam.project(cx, cy, z + h);
  const rb = r * cam.scale, se = cam.sinElev;
  const inkC = o.ink === undefined ? INK : o.ink, lw = o.lw ?? lineWidth(cam);
  const g = ctx.createRadialGradient(b.x - rb * 0.35, top.y + (b.y - top.y) * 0.25, rb * 0.1, b.x, b.y - (b.y - top.y) * 0.3, rb * 1.25);
  g.addColorStop(0, lit(base, 1.16)); g.addColorStop(0.55, lit(base, 1.0)); g.addColorStop(1, lit(base, 0.72));
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, rb, rb * se, 0, 0, Math.PI, false);
  ctx.bezierCurveTo(b.x - rb, b.y - (b.y - top.y) * 1.33, b.x + rb, b.y - (b.y - top.y) * 1.33, b.x + rb, b.y);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  if (inkC) { ctx.strokeStyle = inkC; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/** Zemin düzleminde dikdörtgen (yaprak, tile boyaması, yerleştirme önizlemesi). */
export function groundRect(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, w: number, d: number, fill: string | null, stroke: string | null = null, lw = 1, z = 0): void {
  poly(ctx, [cam.project(x, y, z), cam.project(x + w, y, z), cam.project(x + w, y + d, z), cam.project(x, y + d, z)], fill, stroke, lw);
}
/** Zemin düzleminde daire/elips (dünya yarıçapı r). */
export function groundCircle(ctx: CanvasRenderingContext2D, cam: IsoCamera, cx: number, cy: number, r: number, fill: string | null, stroke: string | null = null, lw = 1, z = 0): void {
  const p = cam.project(cx, cy, z);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * cam.scale, r * cam.scale * cam.sinElev, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
/** Yumuşak yer gölgesi. */
export function shadow(ctx: CanvasRenderingContext2D, cam: IsoCamera, cx: number, cy: number, rx: number, ry: number, a = 0.28): void {
  const p = cam.project(cx, cy, 0);
  const sx = rx * cam.scale, sy = ry * cam.scale * cam.sinElev;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(1, sy / Math.max(sx, 1e-6));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, sx);
  g.addColorStop(0, `rgba(30,20,50,${a})`); g.addColorStop(0.7, `rgba(30,20,50,${a * 0.6})`); g.addColorStop(1, 'rgba(30,20,50,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, sx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export { alpha, mix, darken, lighten, lit };
