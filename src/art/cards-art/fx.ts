// Savaş alanı büyü efektleri (yer düzleminde elips). Dark Fantasy görsel dili: rün çemberi, ruh kıvılcımı, mor enerji,
// zehir sisi, buz kristali, yıldırım, koruma kalkanı. Hepsi ANİMASYONLU ve t'nin saf fonksiyonudur (titreme yok):
// rastgelelik yalnızca sabit tohumlu mulberry32 ile, her çağrıda aynı sırayla çekilir. Math.random YOK.
// Bütçe: efekt başına ≲ 40 fill/stroke çağrısı (üst sınır 60). Gölge bulanıklığı (shadowBlur) ve filtre kullanılmaz.
import type { SpellFx } from '../../../shared/types';
import { mulberry32 } from '../../../shared/rng';
import { INK, TAU, type Ctx, alpha, clamp, frac, own, runeRing, smooth } from './kit';

type Fx = (c: Ctx, cx: number, cy: number, rx: number, ry: number, t: number, life: number, u: number) => void;

/** Yer ışıması: elips içinde radyal degrade (merkez parlak, kenar şeffaf). */
function ground(c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, a: number, inner = col): void {
  c.save(); c.translate(cx, cy); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, alpha(inner, a * 0.85)); g.addColorStop(0.7, alpha(col, a * 0.5)); g.addColorStop(1, alpha(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
}
/** Tek elips halkası. */
function ering(c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, a: number, lw: number): void {
  c.beginPath(); c.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU);
  c.lineWidth = lw; c.strokeStyle = alpha(col, a); c.stroke();
}
function plusAt(c: Ctx, x: number, y: number, s: number): void {
  const k = s * 0.34;
  c.beginPath(); c.moveTo(x - k, y - s); c.lineTo(x + k, y - s); c.lineTo(x + k, y - k); c.lineTo(x + s, y - k); c.lineTo(x + s, y + k); c.lineTo(x + k, y + k);
  c.lineTo(x + k, y + s); c.lineTo(x - k, y + s); c.lineTo(x - k, y + k); c.lineTo(x - s, y + k); c.lineTo(x - s, y - k); c.lineTo(x - k, y - k); c.closePath();
}
function star4(c: Ctx, x: number, y: number, r: number): void {
  const k = r * 0.22;
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + k, y - k); c.lineTo(x + r, y); c.lineTo(x + k, y + k); c.lineTo(x, y + r); c.lineTo(x - k, y + k); c.lineTo(x - r, y); c.lineTo(x - k, y - k); c.closePath();
}

/* ───────────── ŞİFA: yeşil rün çemberi, yükselen artılar ve ruh kıvılcımları, genişleyen halka ───────────── */
const heal: Fx = (c, cx, cy, rx, ry, t, life, u) => {
  ground(c, cx, cy, rx, ry, '#58B95A', 0.62, '#9CFFC0');
  runeRing(c, cx, cy, rx * 0.94, ry * 0.94, alpha('#B8FFD0', 0.95), t * 0.5, 10, 3.2 * u);
  for (let k = 0; k < 2; k++) {
    const p = frac(t * 0.8 + k * 0.5), s = 0.3 + 0.75 * p;
    ering(c, cx, cy, rx * s, ry * s, '#9CFFC0', (1 - p) * 0.95, 3.4 * u);
  }
  const r = mulberry32(0x4EA1);
  for (let i = 0; i < 9; i++) {
    const ox = (r() * 2 - 1) * 0.78, oy = (r() - 0.5) * 1.1, ph = r(), sz = (0.8 + 0.6 * r()) * 9 * u;
    const p = frac(t * 0.55 + ph), pa = Math.sin(Math.PI * p);
    const x = cx + ox * rx, y = cy + oy * ry - p * rx * 1.05;
    if (i < 5) {                                                       // artı: koyu yeşil hat + açık dolgu
      plusAt(c, x, y, sz); c.fillStyle = alpha('#EFFFF4', pa); c.fill();
      c.lineWidth = 2 * u; c.lineJoin = 'round'; c.strokeStyle = alpha('#1F8A4E', pa * 0.9); c.stroke();
    } else {                                                           // ruh kıvılcımı: parlak dört uçlu yıldız
      star4(c, x, y, sz * 0.9); c.fillStyle = alpha('#E8FFF0', pa); c.fill();
    }
  }
  void life;
};

/* ───────────── YILDIRIM: üstten 3 çatallı şimşek, beyaz flaş, mor enerji, yanık rün izi ───────────── */
const STRIKE_T = [0, 0.13, 0.27];
const lightning: Fx = (c, cx, cy, rx, ry, t, life, u) => {
  const fade = 1 - smooth((life - 0.45) / 0.55);
  // yanık iz + sönen rün çemberi (ilk çakıştan sonra kalır)
  if (t > 0.03) {
    const k = smooth((t - 0.03) / 0.2) * fade;
    ground(c, cx, cy, rx * 0.8, ry * 0.8, INK, 0.62 * k);
    runeRing(c, cx, cy, rx * 0.92, ry * 0.92, alpha('#B98CFF', 0.7 * k), -t * 0.3, 10, 2.6 * u);
    const r = mulberry32(0xC4A5);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = r() * TAU, d0 = 0.08 + r() * 0.1, d1 = d0 + 0.18 + r() * 0.3; c.moveTo(cx + Math.cos(a) * rx * d0, cy + Math.sin(a) * ry * d0); c.lineTo(cx + Math.cos(a + 0.2) * rx * d1, cy + Math.sin(a + 0.2) * ry * d1); }
    c.lineWidth = 2 * u; c.lineCap = 'round'; c.strokeStyle = alpha('#2A1840', 0.75 * k); c.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const dt = t - STRIKE_T[k];
    if (dt < 0 || dt > 0.24) continue;
    const i = (1 - dt / 0.24) * (0.8 + 0.2 * (Math.floor(t * 60 + k) % 2));
    const r = mulberry32(0x9E37 + k * 7919);
    const ex = cx + (r() - 0.5) * rx * 0.8, ey = cy + (r() - 0.5) * ry * 0.6, sx = ex + (r() - 0.5) * rx * 0.5, sy = cy - rx * 2.1;
    // beyaz flaş (yer elipsi) + dik ışık sütunu
    c.save(); c.translate(ex, ey); c.scale(1, ry / rx);
    const fl = c.createRadialGradient(0, 0, 0, 0, 0, rx * 0.9);
    fl.addColorStop(0, alpha('#FFFFFF', 0.95 * i)); fl.addColorStop(0.35, alpha('#D9BFFF', 0.6 * i)); fl.addColorStop(1, alpha('#9360C8', 0));
    c.fillStyle = fl; c.beginPath(); c.arc(0, 0, rx * 0.9, 0, TAU); c.fill(); c.restore();
    // çatallı şimşek: tek yol, üç fırça (ışıma, mor gövde, beyaz çekirdek)
    const n = 8, amp = 17 * u;
    c.beginPath(); c.moveTo(sx, sy);
    const px: number[] = [sx], py: number[] = [sy];
    for (let s = 1; s <= n; s++) {
      const f = s / n, x = sx + (ex - sx) * f + (s < n ? (r() - 0.5) * 2 * amp * (1 - f * 0.4) : 0), y = sy + (ey - sy) * f;
      c.lineTo(x, y); px.push(x); py.push(y);
    }
    if (k < 2) {
      const j = 4 + k, dir = k ? 1 : -1; let fx = px[j], fy = py[j]; c.moveTo(fx, fy);
      for (let m = 0; m < 3; m++) { fx += dir * (9 + r() * 12) * u; fy += (12 + r() * 10) * u; c.lineTo(fx, fy); }
    }
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.lineWidth = 20 * u; c.strokeStyle = alpha('#9360C8', 0.36 * i); c.stroke();
    c.lineWidth = 8.5 * u; c.strokeStyle = alpha('#C9A6FF', 0.96 * i); c.stroke();
    c.lineWidth = 3.4 * u; c.strokeStyle = alpha('#FFFFFF', i); c.stroke();
    // çarpma kıvılcımları
    c.beginPath();
    for (let q = 0; q < 7; q++) { const a = Math.PI * (1.05 + 0.9 * (q / 6)) + (r() - 0.5) * 0.3, d0 = rx * 0.08, d1 = d0 + rx * (0.12 + r() * 0.16) * (1 + (1 - i)); c.moveTo(ex + Math.cos(a) * d0, ey + Math.sin(a) * d0 * 0.55); c.lineTo(ex + Math.cos(a) * d1, ey + Math.sin(a) * d1 * 0.55); }
    c.lineWidth = 2.4 * u; c.strokeStyle = alpha('#EBDDFF', i); c.stroke();
  }
  // kalan mor enerji yayları (14 kare/sn titreşir)
  if (t > 0.3) {
    const e = smooth((t - 0.3) / 0.2) * fade, r = mulberry32(0x5100 + Math.floor(t * 14));
    c.beginPath();
    for (let a = 0; a < 3; a++) {
      let ang = r() * TAU, x = cx + Math.cos(ang) * rx * 0.7, y = cy + Math.sin(ang) * ry * 0.7; c.moveTo(x, y);
      for (let s = 0; s < 4; s++) { ang += 0.28 + r() * 0.18; x = cx + Math.cos(ang) * rx * (0.55 + r() * 0.3) + (r() - 0.5) * 6 * u; y = cy + Math.sin(ang) * ry * (0.55 + r() * 0.3) + (r() - 0.5) * 3 * u; c.lineTo(x, y); }
    }
    c.lineWidth = 2.2 * u; c.lineCap = 'round'; c.strokeStyle = alpha('#D9BFFF', 0.8 * e); c.stroke();
  }
};

/* ───────────── HIZ: dönen mavi rüzgâr izleri, hızlı rün çemberi, yükselen ok işaretleri ───────────── */
const haste: Fx = (c, cx, cy, rx, ry, t, life, u) => {
  ground(c, cx, cy, rx, ry, '#65BDE0', 0.45, '#BFF0FF');
  runeRing(c, cx, cy, rx * 0.95, ry * 0.95, alpha('#BFF0FF', 0.95), t * 2.2, 12, 3.2 * u);
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {                                         // girdap: 4 yükseklikte dönen izler
    const f = 0.92 - i * 0.1, lift = (0.06 + i * 0.2) * rx, a0 = t * (3 + i * 0.5) + (i * TAU) / 4;
    const ax = rx * f, ay = ry * f, y = cy - lift;
    c.beginPath(); c.ellipse(cx, y, ax, ay, 0, a0 - 1.4, a0); c.lineWidth = (5.4 - i * 0.5) * u; c.strokeStyle = alpha('#E6FAFF', 0.98); c.stroke();
    c.beginPath(); c.ellipse(cx, y, ax, ay, 0, a0 - 2.5, a0 - 1.4); c.lineWidth = 3 * u; c.strokeStyle = alpha('#7FD3FF', 0.6); c.stroke();
  }
  for (let i = 0; i < 3; i++) {                                         // yükselen çift-çatal ok işaretleri
    const p = frac(t * 0.9 + i / 3), pa = Math.sin(Math.PI * p), y = cy - p * rx * 1.05, s = (10 + i * 1.5) * u;
    c.beginPath(); c.moveTo(cx - s, y + s * 0.55); c.lineTo(cx, y - s * 0.55); c.lineTo(cx + s, y + s * 0.55);
    c.lineJoin = 'round'; c.lineWidth = 5.6 * u; c.strokeStyle = alpha('#12306A', pa * 0.75); c.stroke();
    c.lineWidth = 3 * u; c.strokeStyle = alpha('#E6FAFF', pa); c.stroke();
  }
  const r = mulberry32(0x7A57);
  for (let i = 0; i < 4; i++) { const ox = (r() * 2 - 1) * 0.8, ph = r(), p = frac(t * 0.7 + ph); star4(c, cx + ox * rx, cy + (r() - 0.5) * ry - p * rx * 0.8, (4 + r() * 3) * u); c.fillStyle = alpha('#BFF0FF', Math.sin(Math.PI * p)); c.fill(); }
  void life;
};

/* ───────────── KORUYUCU KALKAN: altın kubbe, altıgen rün halkası, kayan parıltı ───────────── */
const shield: Fx = (c, cx, cy, rx, ry, t, life, u) => {
  ground(c, cx, cy, rx, ry, '#F3C34E', 0.42, '#FFF1B8');
  runeRing(c, cx, cy, rx * 0.95, ry * 0.95, alpha('#FFE9A0', 0.9), t * 0.35, 8, 3 * u);
  const H = rx * 0.95, dome = (): void => { c.beginPath(); c.moveTo(cx - rx, cy); c.ellipse(cx, cy, rx, H, 0, Math.PI, 0); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); c.closePath(); };
  const pulse = 0.85 + 0.15 * Math.sin(t * 4);
  dome();
  const g = c.createRadialGradient(cx, cy - H * 0.35, rx * 0.1, cx, cy - H * 0.2, rx * 1.05);
  g.addColorStop(0, alpha('#FFF1B8', 0.06)); g.addColorStop(0.7, alpha('#F3C34E', 0.16 * pulse)); g.addColorStop(1, alpha('#FFD86B', 0.42 * pulse));
  c.fillStyle = g; c.fill();
  c.lineWidth = 2.6 * u; c.lineJoin = 'round'; c.strokeStyle = alpha('#FFE9A0', 0.95); c.stroke();
  c.save(); dome(); c.clip();                                           // kubbenin üstünden kayan ışık bandı
  const bx = cx - rx * 1.2 + frac(t * 0.45) * rx * 2.6;
  c.beginPath(); c.moveTo(bx, cy - H * 1.1); c.lineTo(bx + 18 * u, cy - H * 1.1); c.lineTo(bx - 10 * u, cy + ry); c.lineTo(bx - 28 * u, cy + ry); c.closePath();
  c.fillStyle = alpha('#FFFFFF', 0.36); c.fill(); c.restore();
  const p = frac(t * 0.8); ering(c, cx, cy, rx * (0.6 + 0.45 * p), ry * (0.6 + 0.45 * p), '#FFE9A0', (1 - p) * 0.8, 2.6 * u);
  const r = mulberry32(0x5E1D);
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI, rr = (0.5 + r() * 0.45), ph = r() * 6.28, tw = 0.5 + 0.5 * Math.sin(t * 3 + ph);
    star4(c, cx + Math.cos(a + Math.PI) * rx * rr, cy - Math.sin(a) * H * rr * 0.9, (3 + 4 * tw) * u); c.fillStyle = alpha('#FFFBE0', 0.4 + 0.6 * tw); c.fill();
  }
  void life;
};

/* ───────────── ZEHİR BULUTU: kabarcıklı yeşil sis, zehir gölü, kafatası kıvılcımı ───────────── */
const poison: Fx = (c, cx, cy, rx, ry, t, life, u) => {
  ground(c, cx, cy, rx, ry, '#4B7A1E', 0.62, '#2F5A1E');
  runeRing(c, cx, cy, rx * 0.95, ry * 0.95, alpha('#B6F04A', 0.8), -t * 0.4, 10, 2.8 * u);
  const r = mulberry32(0x7015);
  for (let i = 0; i < 7; i++) {                                         // sis topakları
    const ox = (r() * 2 - 1) * 0.72, oy = (r() - 0.5) * 0.9, ph = r(), sz = 0.16 + 0.12 * r();
    const p = frac(t * 0.26 + ph), pa = Math.sin(Math.PI * p) * 0.62;
    const x = cx + ox * rx + Math.sin(t * 0.8 + ph * 6) * rx * 0.05, y = cy + oy * ry - p * rx * 0.75, rr = sz * rx * (0.65 + 0.55 * p);
    c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fillStyle = alpha('#7BA83A', pa); c.fill();
    c.beginPath(); c.arc(x - rr * 0.25, y - rr * 0.28, rr * 0.55, 0, TAU); c.fillStyle = alpha('#C9F26A', pa * 0.7); c.fill();
  }
  for (let i = 0; i < 5; i++) {                                         // kabarcıklar
    const ox = (r() * 2 - 1) * 0.7, ph = r(), p = frac(t * 0.75 + ph), pa = Math.sin(Math.PI * p);
    const x = cx + ox * rx, y = cy + (r() - 0.5) * ry * 0.8 - p * rx * 0.5, rr = (0.03 + 0.025 * r()) * rx;
    c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fillStyle = alpha('#D9FF7A', pa * 0.3); c.fill(); c.lineWidth = 1.8 * u; c.strokeStyle = alpha('#EFFFB0', pa * 0.9); c.stroke();
  }
  const sp = frac(t / 2.4 + 0.3), sa = Math.pow(Math.sin(Math.PI * sp), 1.5) * 0.8;   // kafatası kıvılcımı
  if (sa > 0.02) {
    const x = cx + Math.sin(t * 1.3) * rx * 0.25, y = cy - sp * rx * 0.85, s = 9 * u;
    c.fillStyle = alpha('#E9FFB0', sa); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    c.beginPath(); c.rect(x - s * 0.5, y + s * 0.55, s, s * 0.7); c.fill();
    c.fillStyle = alpha('#2F5A1E', sa); c.beginPath(); c.arc(x - s * 0.38, y - s * 0.05, s * 0.24, 0, TAU); c.moveTo(x + s * 0.62, y - s * 0.05); c.arc(x + s * 0.38, y - s * 0.05, s * 0.24, 0, TAU); c.fill();
  }
  void life;
};

/* ───────────── DONMA: yerden fırlayan buz kristalleri, beyaz-mavi şok halkası, kırağı rün çemberi ───────────── */
const freeze: Fx = (c, cx, cy, rx, ry, t, life, u) => {
  ground(c, cx, cy, rx, ry, '#9FDCF0', 0.55, '#FFFFFF');
  runeRing(c, cx, cy, rx * 0.95, ry * 0.95, alpha('#E6FAFF', 0.9), t * 0.3, 12, 2.8 * u);
  const sp = clamp(t / 0.5);
  if (sp < 1) { ering(c, cx, cy, rx * (0.1 + 1.1 * sp), ry * (0.1 + 1.1 * sp), '#FFFFFF', (1 - sp) * 0.95, 5 * u); ering(c, cx, cy, rx * (0.1 + 0.95 * sp), ry * (0.1 + 0.95 * sp), '#7FD3FF', (1 - sp) * 0.8, 2.4 * u); }
  const r = mulberry32(0xF2E3), n = 7, cr: { x: number; y: number; h: number; w: number; tilt: number; d: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.6, rr = i === 0 ? 0.05 : 0.4 + r() * 0.5, h = rx * (i === 0 ? 0.62 : 0.26 + 0.3 * r());
    cr.push({ x: cx + Math.cos(a) * rx * rr, y: cy + Math.sin(a) * ry * rr, h, w: h * 0.4, tilt: (r() - 0.5) * 0.5, d: 0.03 + r() * 0.2 });
  }
  cr.sort((a, b) => a.y - b.y);
  const shrink = 1 - smooth((life - 0.82) / 0.18);
  for (const k of cr) {
    const x = clamp((t - k.d) / 0.28), g = (1 - Math.pow(1 - x, 3) * Math.cos(x * 7.5) * (1 - x)) * shrink;     // sekmeli büyüme
    if (g <= 0.01) continue;
    const hh = k.h * g, ww = k.w * (0.6 + 0.4 * g);
    c.save(); c.translate(k.x, k.y); c.rotate(k.tilt);
    c.fillStyle = '#EAFBFF'; c.beginPath(); c.moveTo(0, -hh); c.lineTo(-ww * 0.5, -hh * 0.72); c.lineTo(-ww * 0.42, 0); c.lineTo(0, 0); c.closePath(); c.fill();
    c.fillStyle = '#7DBFE8'; c.beginPath(); c.moveTo(0, -hh); c.lineTo(ww * 0.5, -hh * 0.72); c.lineTo(ww * 0.42, 0); c.lineTo(0, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, -hh); c.lineTo(ww * 0.5, -hh * 0.72); c.lineTo(ww * 0.42, 0); c.lineTo(-ww * 0.42, 0); c.lineTo(-ww * 0.5, -hh * 0.72); c.closePath();
    c.lineWidth = 1.7 * u; c.lineJoin = 'round'; c.strokeStyle = alpha('#1D4F9A', 0.9); c.stroke(); c.restore();
  }
  for (let i = 0; i < 5; i++) { const ox = (r() * 2 - 1) * 0.85, ph = r(), p = frac(t * 0.35 + ph); star4(c, cx + ox * rx, cy + (r() - 0.5) * ry - p * rx * 0.7, (2.5 + r() * 3) * u); c.fillStyle = alpha('#FFFFFF', Math.sin(Math.PI * p) * 0.95); c.fill(); }
};

const FX: Record<SpellFx, Fx> = { heal, lightning, haste, shield, poison, freeze };

/**
 * Savaş alanında büyü etkisi (yer düzleminde elips). (cx,cy) elips merkezi (piksel), rx/ry yarıçaplar,
 * t = büyünün başlangıcından geçen saniye, life = 0..1 toplam ömrün ilerlemesi (yüksekçe söner).
 * Geçersiz/NaN girdide sessizce hiçbir şey çizmez; çizim durumunu (save/restore) korur.
 */
export function drawSpellFx(ctx: CanvasRenderingContext2D, fx: SpellFx, cx: number, cy: number, rx: number, ry: number, t: number, life: number): void {
  const f = own(FX, fx) ? FX[fx] : undefined;
  if (!f || !(rx >= 1) || !(ry >= 1) || !isFinite(cx + cy + rx + ry + t + life)) return;
  const tt = t < 0 ? 0 : t, lf = clamp(life);
  const a = fx === 'lightning' ? 1 : smooth(tt / 0.18) * (1 - smooth((lf - 0.72) / 0.28));
  if (a <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = a;
  f(ctx, cx, cy, rx, ry, tt, lf, Math.max(0.4, rx / 100));
  ctx.restore();
}
