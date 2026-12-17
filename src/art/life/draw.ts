// YAŞAYAN ARAZİ ÇİZİMİ — birlik (drawAnimalSprite), işçi, karga, ateş böceği, kıvılcım, menzil halkası.
// Işık sol-üsttür; her canlının altında gölge vardır. Yürürken ±2px zıplama, beklerken ±1px nefes (reducedMotion: hiçbiri).
import type { IsoCamera } from '../../iso/camera';
import { roundRectPath, shadow } from '../../iso/draw';
import { INK } from '../palette';
import { animalScale, drawAnimalSprite } from '../animals';
import type { Creature, Firefly, Life, Spark } from './sim';
import { fireflyPos } from './sim';
import { LIFE } from './tuning';

export { animalScale };

const WOOD = { hi: '#B07C48', mid: '#855A33', lo: '#573922' };
const STONE = { hi: '#B4AFA6', mid: '#8C8780', lo: '#5D5A58' };
const SLATE = { hi: '#6F8099', mid: '#4F5E73', lo: '#3A4658' };
const CROW = { mid: '#2B2233', hi: '#4A3A55', lo: '#1B1524' };
const ease = (x: number): number => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface DrawLifeOpts { t: number; reduced: boolean }

/** Tek canlıyı çizer (kameranın derinlik sırasına göre çağıran sıralar). */
export function drawCreature(ctx: CanvasRenderingContext2D, cam: IsoCamera, life: Life, c: Creature, o: DrawLifeOpts): void {
  if (c.kind === 'troop') drawTroop(ctx, cam, life, c, o);
  else if (c.kind === 'worker') drawWorker(ctx, cam, life, c, o);
  else drawCrow(ctx, cam, c, o);
}

function bobOf(c: Creature, o: DrawLifeOpts): number {
  if (o.reduced) return 0;
  return c.mode === 'walk' ? -Math.abs(Math.sin(o.t * 9 + c.phase)) * 2 : Math.sin(o.t * 2 + c.phase) * 1;
}

function drawTroop(ctx: CanvasRenderingContext2D, cam: IsoCamera, life: Life, c: Creature, o: DrawLifeOpts): void {
  const k = animalScale(c.art);
  shadow(ctx, cam, c.x, c.y, 0.4 * k, 0.26 * k, 0.42);
  const p = cam.project(c.x, c.y, c.z + life.jumpOf(c));
  const anim = c.react > 0 ? 'cheer' : c.mode === 'walk' ? 'walk' : c.mode === 'drill' && c.timer <= 0 ? 'attack' : 'idle';
  drawAnimalSprite(ctx, c.art, { x: p.x, y: p.y + bobOf(c, o), h: life.heightUnits(c) * cam.zPx, facing: c.facing, anim, t: o.t + c.phase, atk: c.swing, team: 0, visualLevel: c.kind === 'troop' ? life.levelOf(c.art) : 1 });
}

/* ───── işçi ───── */

/** Çekicin açısı: 0° yukarı, 90° öne, 180° aşağı. İlerleme p: kaldır (0–0.4), indir (0.4–0.55 = vuruş), dinlen. */
export function hammerAngle(p: number): number {
  if (p < 0.4) return lerp(110, 20, ease(p / 0.4));
  if (p < 0.55) return lerp(20, 110, ease((p - 0.4) / 0.15));
  return 110 - Math.sin((p - 0.55) / 0.45 * Math.PI) * 8;
}

function drawWorker(ctx: CanvasRenderingContext2D, cam: IsoCamera, life: Life, c: Creature, o: DrawLifeOpts): void {
  const u = life.heightUnits(c) * cam.zPx, lw = Math.max(1.3, u * 0.06);
  shadow(ctx, cam, c.x, c.y, 0.34, 0.22, 0.42);
  const g = cam.project(c.x, c.y, 0), jump = life.jumpOf(c) * cam.zPx;
  const walking = c.mode === 'walk', step = walking && !o.reduced ? Math.sin(o.t * 9 + c.phase) : 0;
  ctx.save();
  ctx.translate(g.x, g.y - jump + bobOf(c, o)); ctx.scale(c.facing, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = INK;
  // bacaklar
  for (const s of [-1, 1]) {
    const lift = Math.max(0, s * step) * 0.06 * u;
    roundRectPath(ctx, s * 0.09 * u - 0.05 * u, -0.28 * u - lift, 0.1 * u, 0.28 * u, 0.04 * u);
    ctx.fillStyle = s < 0 ? WOOD.lo : WOOD.mid; ctx.fill(); ctx.stroke();
  }
  // gövde: sol açık, orta, sağ koyu
  roundRectPath(ctx, -0.17 * u, -0.62 * u, 0.34 * u, 0.38 * u, 0.07 * u); ctx.fillStyle = WOOD.mid; ctx.fill();
  roundRectPath(ctx, -0.17 * u, -0.62 * u, 0.11 * u, 0.38 * u, 0.05 * u); ctx.fillStyle = WOOD.hi; ctx.fill();
  roundRectPath(ctx, 0.08 * u, -0.62 * u, 0.09 * u, 0.38 * u, 0.05 * u); ctx.fillStyle = WOOD.lo; ctx.fill();
  roundRectPath(ctx, -0.17 * u, -0.62 * u, 0.34 * u, 0.38 * u, 0.07 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.17 * u, -0.4 * u); ctx.lineTo(0.17 * u, -0.4 * u); ctx.strokeStyle = '#2A1B24'; ctx.lineWidth = lw * 0.8; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = lw;
  // arka kol
  ctx.beginPath(); ctx.moveTo(-0.14 * u, -0.56 * u); ctx.lineTo(-0.2 * u, -0.36 * u); ctx.lineWidth = lw * 2.6; ctx.stroke();
  ctx.lineWidth = lw * 1.3; ctx.strokeStyle = WOOD.mid; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = lw;
  // başlık (kukuleta): arduvaz, sivri uç geriye
  ctx.beginPath(); ctx.arc(0, -0.77 * u, 0.17 * u, 0, Math.PI * 2); ctx.fillStyle = SLATE.mid; ctx.fill();
  ctx.beginPath(); ctx.arc(-0.03 * u, -0.8 * u, 0.1 * u, Math.PI * 0.8, Math.PI * 1.7); ctx.strokeStyle = SLATE.hi; ctx.lineWidth = lw * 0.9; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(0, -0.77 * u, 0.17 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.13 * u, -0.86 * u); ctx.lineTo(-0.3 * u, -0.9 * u); ctx.lineTo(-0.15 * u, -0.7 * u); ctx.closePath(); ctx.fillStyle = SLATE.lo; ctx.fill(); ctx.stroke();
  // yüz
  ctx.beginPath(); ctx.ellipse(0.06 * u, -0.75 * u, 0.085 * u, 0.09 * u, 0, 0, Math.PI * 2); ctx.fillStyle = '#CDBFA4'; ctx.fill();
  ctx.fillStyle = '#2A1B24'; ctx.fillRect(0.05 * u, -0.78 * u, Math.max(1.2, u * 0.03), Math.max(1.4, u * 0.045)); ctx.fillRect(0.11 * u, -0.78 * u, Math.max(1.2, u * 0.03), Math.max(1.4, u * 0.045));
  // ön kol + çekiç
  const theta = c.react > 0 ? 20 : c.mode === 'hammer' ? hammerAngle(c.swing) : 165 + step * 12;
  const a = theta * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
  const sx = 0.12 * u, sy = -0.58 * u, hx = sx + dx * 0.2 * u, hy = sy + dy * 0.2 * u, ex = hx + dx * 0.3 * u, ey = hy + dy * 0.3 * u;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.lineWidth = lw * 2.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = lw * 1.5; ctx.strokeStyle = WOOD.hi; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.lineWidth = lw * 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = lw * 1.2; ctx.strokeStyle = WOOD.hi; ctx.stroke();
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
  roundRectPath(ctx, -0.12 * u, -0.07 * u, 0.24 * u, 0.14 * u, 0.025 * u); ctx.fillStyle = STONE.mid; ctx.fill();
  ctx.fillStyle = STONE.hi; ctx.fillRect(-0.1 * u, -0.06 * u, 0.2 * u, 0.04 * u);
  roundRectPath(ctx, -0.12 * u, -0.07 * u, 0.24 * u, 0.14 * u, 0.025 * u); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/* ───── karga ───── */

function drawCrow(ctx: CanvasRenderingContext2D, cam: IsoCamera, c: Creature, o: DrawLifeOpts): void {
  const u = cam.zPx * 0.95, lw = Math.max(1.2, u * 0.07), flying = c.mode === 'fly';
  const sa = c.z > 0.05 && !flying ? 0 : 0.4 * (1 - Math.min(1, c.z / 2.2));
  if (sa > 0.02) shadow(ctx, cam, c.x, c.y, 0.2, 0.12, sa);
  const p = cam.project(c.x, c.y, c.z);
  const flap = flying && !o.reduced ? Math.sin(o.t * 22 + c.phase) : -0.3;
  const peck = !flying && !o.reduced ? Math.max(0, Math.sin(o.t * 1.7 + c.phase * 3) - 0.78) * 0.9 : 0;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(c.facing, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = INK;
  if (!flying) {   // bacaklar
    ctx.beginPath(); ctx.moveTo(-0.04 * u, -0.1 * u); ctx.lineTo(-0.05 * u, 0); ctx.moveTo(0.06 * u, -0.1 * u); ctx.lineTo(0.07 * u, 0); ctx.lineWidth = lw * 0.9; ctx.stroke();
  }
  const by = flying ? -0.1 * u : -0.2 * u;
  const wing = (back: boolean): void => {
    const up = flap * 0.5 * u * (back ? 0.85 : 1), bx = back ? -0.02 * u : 0.03 * u;
    ctx.beginPath(); ctx.moveTo(bx - 0.1 * u, by - 0.04 * u); ctx.quadraticCurveTo(bx - 0.28 * u, by - 0.14 * u + up * 0.6, bx - 0.12 * u, by - 0.1 * u + up);
    ctx.quadraticCurveTo(bx + 0.05 * u, by - 0.1 * u + up * 0.5, bx + 0.12 * u, by - 0.04 * u); ctx.closePath();
    ctx.fillStyle = back ? CROW.lo : CROW.mid; ctx.fill(); ctx.stroke();
  };
  if (flying) wing(true);
  ctx.beginPath(); ctx.moveTo(-0.22 * u, by - 0.02 * u); ctx.lineTo(-0.4 * u, by + 0.06 * u); ctx.lineTo(-0.2 * u, by + 0.08 * u); ctx.closePath(); ctx.fillStyle = CROW.lo; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, by, 0.25 * u, 0.14 * u, -0.1, 0, Math.PI * 2); ctx.fillStyle = CROW.mid; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-0.05 * u, by - 0.05 * u, 0.12 * u, 0.05 * u, -0.1, 0, Math.PI * 2); ctx.fillStyle = CROW.hi; ctx.fill();
  if (!flying) { ctx.beginPath(); ctx.ellipse(-0.04 * u, by + 0.01 * u, 0.15 * u, 0.07 * u, -0.1, 0, Math.PI * 2); ctx.fillStyle = CROW.lo; ctx.fill(); }
  const hx = 0.2 * u, hy = by - 0.12 * u + peck * 0.18 * u;
  ctx.beginPath(); ctx.arc(hx, hy, 0.1 * u, 0, Math.PI * 2); ctx.fillStyle = CROW.mid; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx + 0.08 * u, hy - 0.03 * u); ctx.lineTo(hx + 0.22 * u, hy + 0.02 * u + peck * 0.05 * u); ctx.lineTo(hx + 0.08 * u, hy + 0.04 * u); ctx.closePath(); ctx.fillStyle = STONE.lo; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#D8433B'; ctx.fillRect(hx + 0.03 * u, hy - 0.04 * u, Math.max(1.2, u * 0.035), Math.max(1.2, u * 0.035));   // tek piksel kırmızı göz
  if (flying) wing(false);
  ctx.restore();
}

/* ───── parçacıklar ve ışıklar ───── */

export function drawSparks(ctx: CanvasRenderingContext2D, cam: IsoCamera, sparks: readonly Spark[]): void {
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i], p = cam.project(s.x, s.y, s.z), k = 1 - s.age / LIFE.spark.life, r = Math.max(1.4, cam.zPx * 0.05);
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = i % 2 ? '#FFB24A' : '#FFE98A';
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

const glowCache = new Map<number, HTMLCanvasElement>();
/** Yumuşak ışık lekesi: yarıçap başına bir kez çizilir, kareler arasında yeniden kullanılır (DOM yoksa null). */
function glowSprite(R: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const r = Math.max(2, Math.round(R));
  let cv = glowCache.get(r);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = cv.height = r * 2;
    const g = cv.getContext('2d'); if (!g) return null;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,233,138,.55)'); gr.addColorStop(1, 'rgba(255,233,138,0)');
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
    glowCache.set(r, cv);
  }
  return cv;
}

export function drawFireflies(ctx: CanvasRenderingContext2D, cam: IsoCamera, flies: readonly Firefly[], t: number): void {
  if (!flies.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const spr = glowSprite(Math.max(5, cam.zPx * 0.28));
  for (const f of flies) {
    const w = fireflyPos(f, t), p = cam.project(w.x, w.y, w.z), pulse = 0.55 + 0.45 * Math.sin(t * 2.3 + f.phase * 5), R = Math.max(5, cam.zPx * 0.28);
    if (spr) { ctx.globalAlpha = pulse; const h = spr.width / 2; ctx.drawImage(spr, p.x - h, p.y - h); ctx.globalAlpha = 1; }
    else {
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
      gr.addColorStop(0, `rgba(255,233,138,${0.55 * pulse})`); gr.addColorStop(1, 'rgba(255,233,138,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = `rgba(255,233,138,${0.55 + 0.45 * pulse})`; ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
  }
  ctx.restore();
}

/** Kule menzil halkası (zemin üstünde, yarı saydam kırmızı + kesik çizgi). */
export function drawRangeRing(ctx: CanvasRenderingContext2D, cam: IsoCamera, cx: number, cy: number, r: number, t: number): void {
  const p = cam.project(cx, cy, 0), rx = r * cam.scale, ry = r * cam.scale * cam.sinElev;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(216,67,59,.13)'; ctx.fill();
  ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 10; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,178,74,.85)'; ctx.stroke();
  ctx.restore();
}
