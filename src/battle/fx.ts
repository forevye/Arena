// Savaş görünümlerinin ortak görsel süsleri: parçacık, hasar sayısı, sarsıntı, durum etkisi, mermi, can çubuğu.
// Yalnızca çizim yapar; oyun durumunu değiştirmez. Rastgelelik tohumludur.
import { mulberry32, type Rng } from '../../shared/rng';
import type { IsoCamera } from '../iso/camera';
import { roundRectPath } from '../iso/draw';
import type { Projectile } from '../sim/types';
import type { SpellFx } from '../../shared/types';

const INK = '#160f1c';
export const TEAM = ['#54b8f2', '#ef5a4c'] as const;
export const SPELL_COLOR: Record<SpellFx, string> = { heal: '#7dff9a', lightning: '#e2d6ff', haste: '#ffd65a', shield: '#ffdf8a', poison: '#a6e055', freeze: '#a5e4ff' };

/** Hedefleme sırasında geçersizlik nedeni (tuval içinde kalacak şekilde ortalanır). */
export function drawLabel(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, maxW: number): void {
  ctx.save();
  ctx.font = '800 12px "Baloo 2", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.min(maxW - 8, ctx.measureText(text).width + 16);
  const cx = Math.max(w / 2 + 4, Math.min(maxW - w / 2 - 4, x)), cy = Math.max(12, y);
  roundRectPath(ctx, cx - w / 2, cy - 10, w, 20, 9); ctx.fillStyle = 'rgba(22,15,28,.92)'; ctx.fill();
  ctx.strokeStyle = '#ef5a4c'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffd5cc'; ctx.fillText(text, cx, cy + 0.5, w - 8);
  ctx.restore();
}

type Kind = 'spark' | 'smoke' | 'debris' | 'dust' | 'ring';
interface Part { kind: Kind; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; r: number; color: string }
interface Num { x: number; y: number; z: number; age: number; text: string; color: string }

export class Fx {
  private parts: Part[] = [];
  private nums: Num[] = [];
  private shake = 0;
  private t = 0;
  private rnd: Rng;

  /** `low`: düşük kalite (az parçacık). `still`: azaltılmış hareket (sarsıntı yok). */
  constructor(seed: number, private low: boolean, private still: boolean) { this.rnd = mulberry32((seed ^ 0x5f3759df) >>> 0); }

  /** Otomatik grafik kalitesi savaş sürerken değişirse parçacık bütçesini de güncelle. */
  setLow(value: boolean): void {
    this.low = value;
    if (value && this.parts.length > 80) this.parts.length = 80;
    if (value && this.nums.length > 8) this.nums.splice(0, this.nums.length - 8);
  }

  private add(p: Part): void { if (this.parts.length < (this.low ? 80 : 220)) this.parts.push(p); }

  burst(kind: Exclude<Kind, 'ring'>, x: number, y: number, z: number, n: number, color: string, speed = 2, r = 0.09): void {
    const count = this.low ? Math.ceil(n * 0.4) : n;
    for (let i = 0; i < count; i++) {
      const a = this.rnd() * Math.PI * 2, v = speed * (0.35 + this.rnd() * 0.65);
      const up = kind === 'smoke' ? 0.6 + this.rnd() * 0.7 : kind === 'dust' ? 0.3 : 1.4 + this.rnd() * 2.2;
      const life = kind === 'smoke' ? 1.1 : kind === 'debris' ? 0.9 : 0.45;
      this.add({ kind, x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: up, age: 0, life, r: r * (0.6 + this.rnd() * 0.8), color });
    }
  }

  ring(x: number, y: number, color: string, r: number): void {
    this.add({ kind: 'ring', x, y, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.5, r, color });
  }

  damage(x: number, y: number, dmg: number, color: string): void {
    if (!(dmg >= 1)) return;
    if (this.nums.length >= (this.low ? 8 : 20)) this.nums.shift();
    this.nums.push({ x: x + (this.rnd() - 0.5) * 0.6, y, z: 1.3, age: 0, text: String(Math.round(dmg)), color });
  }

  quake(px: number): void { if (!this.still) this.shake = Math.max(this.shake, px); }

  update(dt: number): void {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 22);
    for (const p of this.parts) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.kind === 'debris' || p.kind === 'spark') {
        p.vz -= 9 * dt;
        if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; }
      } else { p.vx *= 0.92; p.vy *= 0.92; }
    }
    // filter() her karede yeni dizi üretirdi; yerinde sıkıştırma mobil GC dalgalanmasını azaltır.
    let write = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (p.age < p.life) this.parts[write++] = p;
    }
    this.parts.length = write;
    write = 0;
    for (let i = 0; i < this.nums.length; i++) {
      const n = this.nums[i]; n.age += dt; n.z += dt * 1.3;
      if (n.age < 0.8) this.nums[write++] = n;
    }
    this.nums.length = write;
  }

  offset(): { x: number; y: number } {
    return this.shake ? { x: Math.sin(this.t * 71) * this.shake, y: Math.cos(this.t * 53) * this.shake * 0.7 } : { x: 0, y: 0 };
  }

  draw(ctx: CanvasRenderingContext2D, cam: IsoCamera): void {
    ctx.save();
    for (const p of this.parts) {
      const k = p.age / p.life, q = cam.project(p.x, p.y, p.z), r = p.r * cam.scale;
      ctx.globalAlpha = Math.max(0, 1 - k);
      if (p.kind === 'ring') {
        const rr = p.r * cam.scale * (0.3 + k);
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, cam.scale * 0.14 * (1 - k));
        ctx.beginPath(); ctx.ellipse(q.x, q.y, rr, rr * cam.sinElev, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'debris') {
        ctx.fillStyle = p.color; ctx.strokeStyle = INK; ctx.lineWidth = 1;
        ctx.fillRect(q.x - r, q.y - r, r * 2, r * 1.6); ctx.strokeRect(q.x - r, q.y - r, r * 2, r * 1.6);
      } else {
        const rr = p.kind === 'smoke' || p.kind === 'dust' ? r * (1 + k * 1.8) : r * (1 - k * 0.5);
        ctx.globalAlpha *= p.kind === 'smoke' || p.kind === 'dust' ? 0.55 : 1;
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.6, rr), 0, Math.PI * 2); ctx.fill();
      }
    }
    const size = Math.max(11, Math.min(17, cam.scale * 0.55));
    ctx.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const n of this.nums) {
      const q = cam.project(n.x, n.y, n.z);
      ctx.globalAlpha = n.age > 0.5 ? Math.max(0, 1 - (n.age - 0.5) / 0.3) : 1;
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText(n.text, q.x, q.y);
      ctx.fillStyle = n.color; ctx.fillText(n.text, q.x, q.y);
    }
    ctx.restore();
  }
}

export interface StatusFlags { shield: number; slowed: boolean; hasted: boolean; poisoned: boolean; frozen: boolean; stunned: boolean; enraged: boolean }

/** Birim üstündeki durum işaretleri. (x,y) ayak noktası, h sprite yüksekliği (piksel). */
export function drawStatus(ctx: CanvasRenderingContext2D, s: StatusFlags, x: number, y: number, h: number, t: number): void {
  const cy = y - h * 0.48;
  ctx.save();
  if (s.enraged) {
    ctx.strokeStyle = 'rgba(255,60,40,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, h * 0.46 + Math.sin(t * 12) * 1.5, h * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (s.hasted) {
    ctx.strokeStyle = 'rgba(255,214,90,.9)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = cy - h * 0.2 + i * h * 0.2, off = ((t * 3 + i * 0.33) % 1) * h * 0.2;
      ctx.beginPath(); ctx.moveTo(x - h * 0.45 - off, yy); ctx.lineTo(x - h * 0.65 - off, yy); ctx.stroke();
    }
  }
  if (s.slowed && !s.frozen) {
    ctx.strokeStyle = 'rgba(120,170,255,.8)'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.ellipse(x, y, h * 0.4, h * 0.13, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  if (s.poisoned) {
    ctx.fillStyle = '#9be04a'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const k = (t * 1.2 + i / 3) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.arc(x + (i - 1) * h * 0.22, cy - k * h * 0.55, h * 0.055, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (s.frozen) {
    ctx.fillStyle = 'rgba(150,220,255,.42)'; ctx.strokeStyle = 'rgba(230,250,255,.95)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.4, y); ctx.lineTo(x - h * 0.46, cy - h * 0.12); ctx.lineTo(x - h * 0.12, y - h * 1.02);
    ctx.lineTo(x + h * 0.14, y - h * 0.82); ctx.lineTo(x + h * 0.44, cy); ctx.lineTo(x + h * 0.36, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (s.shield > 0) {
    ctx.fillStyle = 'rgba(255,214,110,.16)'; ctx.strokeStyle = 'rgba(255,224,140,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, cy, h * 0.48, h * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (s.stunned) {
    ctx.fillStyle = '#ffe27a';
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * h * 0.25, y - h * 1.08 + Math.sin(a) * h * 0.07, Math.max(1.5, h * 0.05), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** Mermi: `fromZ` çıkış yüksekliği (kule tepesi ya da birim göğsü). */
export function drawProjectile(ctx: CanvasRenderingContext2D, cam: IsoCamera, p: Projectile, fromZ: number): void {
  const k = Math.max(0, Math.min(1, p.t));
  const arc = p.kind === 'cannon' ? 1.1 : p.kind === 'arrow' ? 0.7 : p.kind === 'bolt' ? 0.15 : 1.0;
  const at = (u: number): { x: number; y: number } =>
    cam.project(p.x1 + (p.x2 - p.x1) * u, p.y1 + (p.y2 - p.y1) * u, fromZ + (0.6 - fromZ) * u + Math.sin(Math.PI * u) * arc);
  const a = at(k), b = at(Math.max(0, k - 0.12)), r = Math.max(2.2, cam.scale * 0.13);
  ctx.save(); ctx.lineCap = 'round';
  if (p.kind === 'arrow') {
    const ang = Math.atan2(a.y - b.y, a.x - b.x), len = cam.scale * 0.5;
    const tx = a.x - Math.cos(ang) * len, ty = a.y - Math.sin(ang) * len;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(a.x, a.y); ctx.stroke();
    ctx.strokeStyle = '#f0dfb4'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#d8dde8';
    ctx.beginPath(); ctx.moveTo(a.x + Math.cos(ang) * r, a.y + Math.sin(ang) * r);
    ctx.lineTo(a.x + Math.cos(ang + 2.4) * r, a.y + Math.sin(ang + 2.4) * r);
    ctx.lineTo(a.x + Math.cos(ang - 2.4) * r, a.y + Math.sin(ang - 2.4) * r); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'cannon') {
    ctx.strokeStyle = 'rgba(90,80,100,.5)'; ctx.lineWidth = r * 1.4; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.stroke();
    ctx.fillStyle = '#2b2530'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(a.x, a.y, r * 1.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff9a4a'; ctx.beginPath(); ctx.arc(a.x - r * 0.3, a.y - r * 0.3, r * 0.4, 0, Math.PI * 2); ctx.fill();
  } else {
    const col = p.kind === 'bolt' ? '#c38bff' : '#97e04e';
    ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = r * 1.5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.stroke();
    ctx.globalAlpha = 0.3; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(a.x, a.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(a.x - r * 0.25, a.y - r * 0.25, r * 0.35, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHpBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, frac: number, color: string, h = 5): void {
  const f = Math.max(0, Math.min(1, frac)), left = x - w / 2;
  roundRectPath(ctx, left - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2); ctx.fillStyle = INK; ctx.fill();
  if (f <= 0) return;
  roundRectPath(ctx, left, y, Math.max(h, w * f), h, h / 2); ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(left + 1, y + 0.5, Math.max(0, w * f - 2), Math.max(1, h * 0.3));
}
