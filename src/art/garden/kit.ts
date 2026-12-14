// Bahçe sanatı ortak kiti (HESAP 07). Tek ışık yönü: sol-üst. Her yüz 3 ton (açık / orta / koyu), kalın INK dış çizgi.
// Bütün çizimler yerel birimlerde yapılır; çağıran `ctx.scale` ile ölçekler. Kural dosyası değildir ama yine de
// `Date.now()` / `Math.random()` kullanılmaz: her şey sabit geometridir.
export type Ctx = CanvasRenderingContext2D;
export type Tone = readonly [light: string, mid: string, dark: string];

/** Mürekkep (tasarım rehberi): kalın dış çizgi ve ince iç çizgi. */
export const INK = '#2A1B24';
export const INK_THIN = '#4A3541';

/** Tasarım rehberi paletinden bahçe renkleri. */
export const C = {
  gold: '#F3C34E', goldLight: '#FFE9A0', violet: '#9360C8', violetLight: '#C9A6F0', moonBlue: '#7FB6E8', bone: '#CDBFA4',
  leaf: ['#8FB06A', '#5C7A48', '#3E5A3A'] as Tone,
  leafDry: ['#C3C48A', '#8E9A5A', '#5B6338'] as Tone,
  wood: ['#B07C48', '#855A33', '#573922'] as Tone,
  wheat: ['#F5E8B0', '#E3D28A', '#B59B4A'] as Tone,
  boneT: ['#EFE5CC', '#CDBFA4', '#9E9078'] as Tone,
  mush: ['#EAF7FF', '#9CCBF0', '#5E8FC4'] as Tone,
  rose: ['#E0524A', '#A81A2C', '#6A0F1C'] as Tone,
  grape: ['#9A6BD0', '#5E3A92', '#35205A'] as Tone,
  stone: ['#B4AFA6', '#8C8780', '#5D5A58'] as Tone,
};

export type PathFn = () => void;

/** Şekli 3 tonla doldurur: koyu taban → orta (sol-üste kaymış) → açık (daha küçük, daha sol-üste), sonra kalın INK çizgi.
 *  (cx, cy) şeklin yaklaşık merkezi, r yaklaşık yarıçapı: ton kaymaları buna göre ölçeklenir. */
export function toned(ctx: Ctx, path: PathFn, cx: number, cy: number, r: number, tone: Tone, lw: number, ink: string | null = INK): void {
  ctx.save();
  path(); ctx.clip();
  ctx.fillStyle = tone[2]; path(); ctx.fill();
  ctx.save(); ctx.translate(-r * 0.16, -r * 0.16); ctx.fillStyle = tone[1]; path(); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(cx - r * 0.36, cy - r * 0.38); ctx.scale(0.62, 0.62); ctx.translate(-cx, -cy); ctx.fillStyle = tone[0]; path(); ctx.fill(); ctx.restore();
  ctx.restore();
  if (ink) { path(); ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}

export const ellipsePath = (c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): PathFn => () => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };

/** Sivri yaprak yolu: (x,y) sap noktası, ang radyan (0 = sağ), len boy, wid yarım genişlik, droop = uca doğru aşağı kıvrılma. */
export const leafPath = (c: Ctx, x: number, y: number, ang: number, len: number, wid: number, droop = 0, round = false): PathFn => () => {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const P = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v + droop * (u / len) * (u / len) * len * 0.5];
  c.beginPath();
  const [x0, y0] = P(0, 0), [x1, y1] = P(len, 0);
  c.moveTo(x0, y0);
  if (round) {
    const a = P(len * 0.15, -wid * 1.25), b = P(len * 0.95, -wid * 1.1), d = P(len * 0.95, wid * 1.1), e = P(len * 0.15, wid * 1.25);
    c.bezierCurveTo(a[0], a[1], b[0], b[1], x1, y1); c.bezierCurveTo(d[0], d[1], e[0], e[1], x0, y0);
  } else {
    const a = P(len * 0.45, -wid * 1.6), b = P(len * 0.45, wid * 1.6);
    c.quadraticCurveTo(a[0], a[1], x1, y1); c.quadraticCurveTo(b[0], b[1], x0, y0);
  }
  c.closePath();
};

/** Yaprak: 3 ton + ince orta damar. */
export function leaf(ctx: Ctx, x: number, y: number, ang: number, len: number, wid: number, tone: Tone, lw: number, droop = 0, round = false): void {
  const path = leafPath(ctx, x, y, ang, len, wid, droop, round);
  const mx = x + Math.cos(ang) * len * 0.5, my = y + Math.sin(ang) * len * 0.5;
  toned(ctx, path, mx, my, Math.max(len, wid) * 0.5, tone, lw);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * len * 0.82, y + Math.sin(ang) * len * 0.82 + droop * len * 0.3);
  ctx.strokeStyle = INK_THIN; ctx.lineWidth = Math.max(0.8, lw * 0.4); ctx.lineCap = 'round'; ctx.stroke();
}

/** Kalın çizgi (iki geçiş: koyu dış hat + renkli çekirdek) — gövde, sap, kazık için. */
export function stem(ctx: Ctx, pts: readonly [number, number][], color: string, w: number, lw: number, ink: string = INK): void {
  const run = (): void => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i], q = pts[i - 1]; ctx.quadraticCurveTo(q[0], q[1], (q[0] + p[0]) / 2, (q[1] + p[1]) / 2); } const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  run(); ctx.strokeStyle = ink; ctx.lineWidth = w + lw * 2; ctx.stroke();
  run(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}

/** Yumuşak yer gölgesi: sağ-alta kaymış oval (rgba(20,10,25,0.35)). */
export function groundShadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number): void {
  ctx.save(); ctx.translate(cx + rx * 0.18, cy + ry * 0.1); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, 'rgba(20,10,25,0.35)'); g.addColorStop(0.7, 'rgba(20,10,25,0.24)'); g.addColorStop(1, 'rgba(20,10,25,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

/** Hasada hazır ışıltısı: 3 katman yarı saydam halka (gradyan yok → ucuz). */
export function readyGlow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void {
  ctx.save();
  for (const [k, a] of [[1, 0.1], [0.78, 0.14], [0.55, 0.2]] as const) { ctx.globalAlpha = a; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** Küçük parıltı yıldızı (4 uçlu). */
export function sparkle(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}
