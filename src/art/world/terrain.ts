// Gotik zemin (çatlak kaldırım taşı / kül / don / kan taşı) ve dünya arka planı (gece sisi, ay, ölü orman siluetleri).
// Zemin her kamera değişiminde yeniden çizildiği için kareler RENK KOVALARINA toplanıp tek yolla boyanır (≈40 path işlemi).
import type { ThemeId } from '../../../shared/types';
import { hashStr, mulberry32 } from '../../../shared/rng';
import type { IsoCamera, Pt } from '../../iso/camera';
import { alpha, darken, lighten, lineWidth, mix, poly } from '../../iso/draw';
import { worldTheme, INK_G } from './theme';
import type { FarmSeason, WorldStyle } from '../../../shared/contract/v3';

type Ctx = CanvasRenderingContext2D;

const hashBase = (i: number, j: number): number => {
  let h = (Math.imul(i + 11, 374761393) + Math.imul(j + 7, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Tamsayı çifti → [0,1) kararlı sözde-rastgele sayı (çizim ve dağılım için ortak). */
export const hash2 = hashBase;

/** Temaya özgü parlayan çatlak/kor rengi (null: yalnız koyu çatlak). */
const GLOW: Record<ThemeId, string | null> = { meadow: null, wheat: '#FF7A2A', forest: '#6AF0A8', snow: '#7AE4FF', kingdom: '#FF3D5A' };

/** Zemin çiziminin isteğe bağlı parçaları. Varsayılanlar baskın ekranlarındaki eski görünümü korur. */
export interface GroundOpts {
  /** Adanın karanlık kaya eteği (yan yüzler). Üs ekranında arazi kesintisiz sürdüğü için kapatılır. */
  skirts?: boolean;
  /** Yapı alanı çerçevesi (kesikli rün çizgisi + köşe işaretleri). */
  frame?: boolean;
  /** Yapı alanının ortasından geçen iki patika. */
  paths?: boolean;
  /** Dış kenar çizgisi. */
  edge?: boolean;
  /** Desen tohumu kayması: her parselde farklı leke/ot düzeni çıksın diye parsel koordinatından türetilir. */
  hx?: number; hy?: number;
}

export function drawFarmGround(ctx: Ctx, cam: IsoCamera, theme: ThemeId, gridW: number, gridH: number, t: number, buildBounds: { min: number; max: number } = { min: 2, max: 14 }, style: WorldStyle = 'gothic', season: FarmSeason = 'spring', opts: GroundOpts = {}): void {
  const { skirts = true, frame = true, paths = true, edge = true, hx = 0, hy = 0 } = opts;
  const hash2 = (i: number, j: number): number => hashBase(i + hx, j + hy);
  const living = style === 'living', th = worldTheme(theme, style, season), k = cam.scale, lw = Math.max(1.2, lineWidth(cam, 1.1)), depth = living ? 0.28 : 0.7, glow = living ? null : GLOW[theme];
  const pulse = 0.55 + Math.sin(t * 2) * 0.2;
  const P: Pt[][] = [];
  for (let j = 0; j <= gridH; j++) { const row: Pt[] = []; for (let i = 0; i <= gridW; i++) row.push(cam.project(i, j, 0)); P.push(row); }
  const inB = (i: number, j: number): boolean => i >= buildBounds.min && i < buildBounds.max && j >= buildBounds.min && j < buildBounds.max;

  /* ── 1) Adanın karanlık kaya eteği (iki görünür yan yüz): tırtıklı alt kenar, katman çizgileri, sarkan kaya sivrileri ── */
  const face = (axis: 'x' | 'y', color: string, sk: number): void => {
    const n = axis === 'x' ? gridH : gridW, top: Pt[] = [], bot: Pt[] = [], dz: number[] = [];
    for (let s = 0; s <= n; s++) {
      const d = depth * (0.7 + hash2(s + sk, sk * 3) * 0.6);
      const [x, y] = axis === 'x' ? [gridW, s] : [s, gridH];
      top.push(cam.project(x, y, 0)); bot.push(cam.project(x, y, -d)); dz.push(d);
    }
    poly(ctx, [...top, ...bot.slice().reverse()], color, INK_G, lw);
    // katman çizgileri
    ctx.beginPath();
    for (const f of [0.38, 0.68]) for (let s = 0; s <= n; s++) {
      const d = dz[s] * f * (0.85 + hash2(s * 3 + sk, 5) * 0.3), [x, y] = axis === 'x' ? [gridW, s] : [s, gridH], q = cam.project(x, y, -d);
      if (s === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
    }
    ctx.strokeStyle = alpha(darken(color, 0.4), 0.55); ctx.lineWidth = Math.max(1, lw * 0.7); ctx.lineJoin = 'round'; ctx.stroke();
    // sarkan kaya sivrileri
    const spikes: Pt[][] = [];
    for (let s = 0; s < n; s++) {
      const h = hash2(s * 5 + sk, 17);
      if (h < 0.5) continue;
      const [x, y] = axis === 'x' ? [gridW, s + 0.5] : [s + 0.5, gridH];
      spikes.push([bot[s], bot[s + 1], cam.project(x, y, -dz[s] - 0.3 - h * 0.45)]);
    }
    ctx.beginPath();
    for (const sp of spikes) { ctx.moveTo(sp[0].x, sp[0].y); ctx.lineTo(sp[1].x, sp[1].y); ctx.lineTo(sp[2].x, sp[2].y); ctx.closePath(); }
    ctx.fillStyle = darken(color, 0.12); ctx.fill(); ctx.strokeStyle = INK_G; ctx.lineWidth = lw * 0.8; ctx.stroke();
    // damar (kor/kan/zehir) — yalnız ışıklı temalarda
    if (glow) {
      ctx.beginPath();
      for (let s = 1; s < n; s += 3) {
        const [x, y] = axis === 'x' ? [gridW, s + hash2(s, sk) * 0.6] : [s + hash2(s, sk) * 0.6, gridH];
        let q = cam.project(x, y, -0.04); ctx.moveTo(q.x, q.y);
        for (let u = 1; u <= 3; u++) { q = cam.project(x + (axis === 'y' ? (hash2(s + u, sk) - 0.5) * 0.3 : 0), y + (axis === 'x' ? (hash2(s + u, sk + 2) - 0.5) * 0.3 : 0), -dz[s] * (u / 3.4)); ctx.lineTo(q.x, q.y); }
      }
      ctx.strokeStyle = alpha(glow, 0.45 + pulse * 0.3); ctx.lineWidth = Math.max(1.4, lw * 1.1); ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
    }
  };
  if (skirts) { face('x', darken(th.dirtDark, 0.3), 1); face('y', darken(th.dirtDark, 0.05), 2); }

  /* ── 2) Zemin: tek koyu taban + lekeler (satranç yok). Tüm lekeler renk kovalarında, kova başına tek dolgu ── */
  const ellipse = (x: number, y: number, r: number, sq = 1): [number, number, number, number] => { const q = cam.project(x, y, 0); return [q.x, q.y, r * k, r * k * cam.sinElev * sq]; };
  poly(ctx, [P[0][0], P[0][gridW], P[gridH][gridW], P[gridH][0]], th.groundA, null, 0);
  ctx.save(); // lekeler adanın dışına taşmasın
  ctx.beginPath(); ctx.moveTo(P[0][0].x, P[0][0].y); ctx.lineTo(P[0][gridW].x, P[0][gridW].y); ctx.lineTo(P[gridH][gridW].x, P[gridH][gridW].y); ctx.lineTo(P[gridH][0].x, P[gridH][0].y); ctx.closePath(); ctx.clip();
  const blot = new Map<string, [number, number, number, number][]>();
  const put = (color: string, e: [number, number, number, number]): void => { const arr = blot.get(color); if (arr) arr.push(e); else blot.set(color, [e]); };
  const dirtLight = alpha(th.dirt, 0.5), dirtMid = alpha(mix(th.dirt, th.dirtDark, 0.5), 0.55), shade = alpha(th.groundB, 0.7), mossA = alpha(th.moss, 0.4), mossB = alpha(th.moss, 0.22);
  // geniş, yumuşak leke alanları (2×2 karelik hücreler): zemin tek düze renk olmasın
  for (let j = -1; j < gridH + 1; j += 2) for (let i = -1; i < gridW + 1; i += 2) {
    const h1 = hash2(i + 101, j + 57), h2 = hash2(i + 31, j + 211), h3 = hash2(i + 77, j + 13);
    const x = i + 1 + (h1 - 0.5) * 1.6, y = j + 1 + (h2 - 0.5) * 1.6, r = 0.9 + h3 * 0.8;
    put(h1 < 0.4 ? shade : h1 < 0.75 ? mossB : dirtMid, ellipse(x, y, r, 0.9 + h2 * 0.2));
  }
  // karo başına 2–3 küçük yuvarlak leke (sabit tohum)
  for (let j = 0; j < gridH; j++) for (let i = 0; i < gridW; i++) {
    const inner = inB(i, j), cnt = 2 + (hash2(i + 5, j + 9) > 0.55 ? 1 : 0);
    for (let n = 0; n < cnt; n++) {
      const h1 = hash2(i * 5 + n * 3 + 1, j * 3 + n + 2), h2 = hash2(i * 2 + n + 40, j * 7 + n * 5 + 3), h3 = hash2(i + n * 11 + 70, j + n * 13 + 5);
      const x = i + 0.12 + h1 * 0.76, y = j + 0.12 + h2 * 0.76, r = 0.16 + h3 * 0.26, pick = hash2(n + i * 9, j * 4 + 1);
      const col = inner ? (pick < 0.34 ? shade : pick < 0.62 ? dirtMid : pick < 0.82 ? dirtLight : mossB) : (pick < 0.3 ? shade : pick < 0.8 ? mossA : dirtMid);
      put(col, ellipse(x, y, r, 0.85 + h1 * 0.3));
    }
  }
  // patika: yapı alanının ortasından geçen iki kıvrımlı yol (açık leke zinciri + koyu kenar)
  const cMid = (buildBounds.min + buildBounds.max) / 2;
  if (paths) for (let u = buildBounds.min - 1; u <= buildBounds.max + 1; u += 0.34) {
    const wob = Math.sin(u * 0.9 + 1.3) * 0.45 + (hash2(Math.round(u * 3), 4) - 0.5) * 0.25, wob2 = Math.sin(u * 0.8 + 4) * 0.45 + (hash2(Math.round(u * 3), 9) - 0.5) * 0.25;
    for (const [x, y, sd] of [[u, cMid + wob, 1], [cMid + wob2, u, 2]] as const) {
      const rr = 0.34 + hash2(Math.round(u * 9), sd * 5) * 0.16;
      put(alpha(th.dirtDark, 0.55), ellipse(x + 0.04, y + 0.05, rr * 1.25));
      put(alpha(th.dirt, 0.62), ellipse(x, y, rr));
    }
  }
  for (const [color, list] of blot) {
    ctx.beginPath();
    for (const [x, y, rx, ry] of list) { ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
    ctx.fillStyle = color; ctx.fill();
  }
  // karo çizgisi: neredeyse görünmez (alfa ≤ 0.08)
  ctx.beginPath();
  for (let i = 0; i <= gridW; i++) { ctx.moveTo(P[0][i].x, P[0][i].y); ctx.lineTo(P[gridH][i].x, P[gridH][i].y); }
  for (let j = 0; j <= gridH; j++) { ctx.moveTo(P[j][0].x, P[j][0].y); ctx.lineTo(P[j][gridW].x, P[j][gridW].y); }
  ctx.strokeStyle = alpha(th.groundLine, 0.08); ctx.lineWidth = 1; ctx.stroke();

  /* ── 3) Ayrıntılar: çatlaklar, taş kırıkları, ot tutamları, kemik — hepsi toplu çizim ── */
  const cr: [Pt, Pt][] = [], chips: Pt[][] = [], mossAt: Pt[] = [], bones: [Pt, Pt][] = [], tufts: Pt[] = [], motes: Pt[] = [], grass: Pt[] = [];
  for (let j = 0; j < gridH; j++) for (let i = 0; i < gridW; i++) {
    const h1 = hash2(i * 3 + 1, j * 5 + 2), h2 = hash2(i + 9, j + 3), h3 = hash2(i * 7 + 5, j * 2 + 8), inner = inB(i, j);
    if (h1 < (inner ? 0.12 : 0.22)) {
      const x0 = i + 0.15 + h2 * 0.7, y0 = j + 0.15 + h3 * 0.7, a = h1 * 40, L = 0.16 + h2 * 0.28;
      const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L, x2 = x1 + Math.cos(a + 0.9) * L * 0.7, y2 = y1 + Math.sin(a + 0.9) * L * 0.7;
      const p0 = cam.project(x0, y0, 0), p1 = cam.project(x1, y1, 0), p2 = cam.project(x2, y2, 0);
      cr.push([p0, p1], [p1, p2]);
    }
    if (h2 > 0.88) {
      const cx = i + 0.2 + h3 * 0.6, cy = j + 0.2 + h1 * 0.6, s = 0.05 + h2 * 0.05;
      chips.push([cam.project(cx - s, cy, 0), cam.project(cx, cy - s, 0), cam.project(cx + s, cy + s * 0.3, 0), cam.project(cx, cy + s, 0.03)]);
    }
    if (h3 > 0.92) mossAt.push(cam.project(i + 0.2 + h1 * 0.6, j + 0.2 + h2 * 0.6, 0));
    if (!living && !inner && h1 > 0.975) { const p = cam.project(i + 0.3 + h2 * 0.4, j + 0.3 + h3 * 0.4, 0), s = k * 0.08; bones.push([{ x: p.x - s, y: p.y - s * 0.4 }, { x: p.x + s, y: p.y + s * 0.4 }], [{ x: p.x - s * 0.7, y: p.y + s * 0.5 }, { x: p.x + s * 0.7, y: p.y - s * 0.5 }]); }
    if (h2 < (inner ? 0.1 : 0.26)) tufts.push(cam.project(i + 0.2 + hash2(j, i) * 0.6, j + 0.2 + hash2(i + 9, j + 3) * 0.6, 0));
    if (h1 > 0.3 && h1 < (inner ? 0.42 : 0.62)) grass.push(cam.project(i + 0.15 + h3 * 0.7, j + 0.15 + h2 * 0.7, 0));
    if (h3 < 0.12) motes.push(cam.project(i + hash2(j + 4, i) , j + hash2(i + 4, j), 0));
  }
  // taze ot sürgünleri (açık ot ucu): zeminin "ot" okunuşunu verir
  if (theme !== 'snow' && theme !== 'wheat') {
    ctx.beginPath();
    for (const q of grass) { const s = k * 0.07; ctx.moveTo(q.x - s, q.y); ctx.lineTo(q.x - s * 0.5, q.y - s * 1.5); ctx.lineTo(q.x, q.y); ctx.lineTo(q.x + s * 0.2, q.y - s * 1.9); ctx.lineTo(q.x + s, q.y); }
    ctx.strokeStyle = alpha(lighten(th.moss, 0.12), 0.8); ctx.lineWidth = Math.max(1, k * 0.028); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
  }
  // çatlaklar (+ ışıklı katman)
  const strokeSegs = (segs: readonly (readonly [Pt, Pt])[], color: string, width: number): void => {
    ctx.beginPath(); for (const [a, b] of segs) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
  };
  if (glow) strokeSegs(cr, alpha(glow, 0.22 + pulse * 0.16), Math.max(3, k * 0.1));
  if (!living) strokeSegs(cr, alpha(glow ?? th.groundCrack, glow ? 0.9 : 0.85), Math.max(1, k * 0.03));
  if (glow) { /* ince koyu çekirdek */ strokeSegs(cr, alpha(th.groundCrack, 0.55), Math.max(0.8, k * 0.012)); }
  // taş kırıkları
  ctx.beginPath(); for (const q of chips) { ctx.moveTo(q[0].x, q[0].y); for (let n = 1; n < q.length; n++) ctx.lineTo(q[n].x, q[n].y); ctx.closePath(); }
  ctx.fillStyle = mix(th.groundLine, th.stoneDark, living ? 0.12 : 0.5); ctx.fill(); ctx.strokeStyle = alpha(INK_G, living ? 0.18 : 0.7); ctx.lineWidth = Math.max(1, k * (living ? 0.008 : 0.02)); ctx.stroke();
  // yosun / likenler
  ctx.beginPath(); for (const p of mossAt) { ctx.moveTo(p.x + k * 0.12, p.y); ctx.ellipse(p.x, p.y, k * 0.12, k * 0.06, 0, 0, Math.PI * 2); }
  ctx.fillStyle = alpha(th.moss, 0.42); ctx.fill();
  // kemikler
  if (!living && bones.length) strokeSegs(bones, alpha(th.bone, 0.75), Math.max(1.2, k * 0.025));
  // ölü ot tutamları
  ctx.beginPath();
  for (const q of tufts) { const s = k * 0.1; ctx.moveTo(q.x - s, q.y); ctx.lineTo(q.x - s * 0.3, q.y - s * 1.3); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + s * 0.1, q.y - s * 1.6); ctx.moveTo(q.x + s, q.y); ctx.lineTo(q.x + s * 0.5, q.y - s * 1.1); }
  ctx.strokeStyle = alpha(living ? th.moss : theme === 'snow' ? th.dirtDark : th.groundLine, living ? 0.3 : 0.9); ctx.lineWidth = Math.max(1, k * 0.032); ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
  // tema parçacıkları: don kıvılcımı / zehirli spor / kül / kor
  ctx.beginPath();
  const mc = theme === 'snow' ? '#FFFFFF' : glow ?? th.moss;
  for (const p of motes) { const r = Math.max(1, k * (theme === 'snow' ? 0.025 : 0.02)); ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); }
  ctx.fillStyle = alpha(mc, theme === 'meadow' ? 0.35 : 0.75); ctx.fill();
  // sis dalgaları (yalnız kül dışı)
  if (!living && theme !== 'wheat') {
    for (let n = 0; n < 6; n++) {
      const cx = gridW * (0.1 + hash2(n, 3) * 0.8), cy = gridH * (0.1 + hash2(n, 4) * 0.8), q = cam.project(cx, cy, 0);
      ctx.beginPath(); ctx.ellipse(q.x, q.y, k * (1.4 + hash2(n, 5)), k * (0.45 + hash2(n, 6) * 0.2), 0, 0, Math.PI * 2);
      ctx.fillStyle = alpha(th.fog, theme === 'snow' ? 0.06 : 0.04); ctx.fill();
    }
  }

  ctx.restore();

  /* ── 4) Yapı alanı çerçevesi: kesikli rün çizgisi + köşe/orta işaretleri ── */
  if (frame) {
  const { min, max } = buildBounds, c4 = [cam.project(min, min, 0), cam.project(max, min, 0), cam.project(max, max, 0), cam.project(min, max, 0)];
  ctx.save();
  ctx.setLineDash([k * 0.16, k * 0.12]); ctx.lineDashOffset = -t * k * 0.2;
  ctx.beginPath(); ctx.moveTo(c4[0].x, c4[0].y); for (let n = 1; n < 4; n++) ctx.lineTo(c4[n].x, c4[n].y); ctx.closePath();
  ctx.strokeStyle = alpha(th.accent, living ? 0.16 : 0.5); ctx.lineWidth = Math.max(1.4, k * (living ? 0.02 : 0.035)); ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  const mid = (a: number, b: number): [number, number] => [a, b];
  const marks: [number, number][] = [mid(min, min), mid(max, min), mid(max, max), mid(min, max), mid((min + max) / 2, min), mid(max, (min + max) / 2), mid((min + max) / 2, max), mid(min, (min + max) / 2)];
  for (const [mx, my] of marks) { const q = cam.project(mx, my, 0), r = k * 0.11; ctx.moveTo(q.x, q.y - r); ctx.lineTo(q.x + r * 1.3, q.y); ctx.lineTo(q.x, q.y + r); ctx.lineTo(q.x - r * 1.3, q.y); ctx.closePath(); }
  ctx.fillStyle = alpha(th.accent, living ? 0.12 : 0.55); ctx.fill(); ctx.strokeStyle = alpha(INK_G, living ? 0.12 : 0.8); ctx.lineWidth = Math.max(1, k * (living ? 0.008 : 0.02)); ctx.stroke();
  }

  /* ── 5) Dış kenar çizgisi ── */
  if (edge) poly(ctx, [P[0][0], P[0][gridW], P[gridH][gridW], P[gridH][0]], null, living ? alpha(th.edge, 0.55) : INK_G, living ? Math.max(1, lw * 0.55) : lw);
}

/* ───────────────────────────────────── Arka plan ───────────────────────────────────── */

/** Ölü ağaç siluet (tek yol, ince dallar). */
function deadTree(ctx: Ctx, x: number, y: number, h: number, rnd: () => number): void {
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * h * 0.12, y - h * 0.6);
  for (let i = 0; i < 5; i++) {
    const f = 0.3 + i * 0.12, bx = x + (rnd() - 0.5) * h * 0.04, by = y - h * f, dir = i % 2 ? 1 : -1, len = h * (0.34 - i * 0.045) * (0.8 + rnd() * 0.4);
    ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + dir * len * 0.5, by - len * 0.5, bx + dir * len, by - len * (0.45 + rnd() * 0.3));
    const tx = bx + dir * len * 0.62, ty = by - len * 0.42;
    ctx.moveTo(tx, ty); ctx.lineTo(tx + dir * len * 0.25, ty - len * 0.32);
  }
  ctx.stroke();
}
/** Gotik kule/kule dizisi siluet (kuruluşu pencerelerle). */
function spire(ctx: Ctx, x: number, y: number, h: number, win: string | null, rnd: () => number): void {
  const w = h * (0.16 + rnd() * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - w, y); ctx.lineTo(x - w, y - h * 0.62); ctx.lineTo(x - w * 1.25, y - h * 0.62); ctx.lineTo(x, y - h); ctx.lineTo(x + w * 1.25, y - h * 0.62); ctx.lineTo(x + w, y - h * 0.62); ctx.lineTo(x + w, y);
  ctx.closePath(); ctx.fill();
  if (win) {
    const prev = ctx.fillStyle; // katman rengi korunur (pencere rengi sonraki kulelere sızmasın)
    ctx.fillStyle = win; ctx.fillRect(x - w * 0.18, y - h * (0.3 + rnd() * 0.2), w * 0.36, h * 0.09);
    ctx.fillStyle = prev;
  }
}

export function drawWorldBackdrop(ctx: Ctx, w: number, h: number, theme: ThemeId, style: WorldStyle = 'gothic', season: FarmSeason = 'spring'): void {
  const living = style === 'living', th = worldTheme(theme, style, season), rnd = mulberry32(hashStr('bg:' + theme + ':' + season + ':' + style)), m = Math.min(w, h);
  if (living) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, th.skyTop); sky.addColorStop(0.68, th.skyBottom); sky.addColorStop(1, mix(th.skyBottom, th.groundA, 0.35));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // Güneş ve yumuşak bulutlar: gündüz çiftlik atmosferi.
    const sx = w * 0.78, sy = h * 0.17, sr = m * 0.055;
    const sun = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 3.2);
    sun.addColorStop(0, alpha('#FFF4B5', 0.72)); sun.addColorStop(1, alpha('#FFF4B5', 0));
    ctx.fillStyle = sun; ctx.fillRect(sx - sr * 3.2, sy - sr * 3.2, sr * 6.4, sr * 6.4);
    ctx.fillStyle = '#FFF2B3'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const x = w * (0.08 + i * 0.2), y = h * (0.16 + (i % 2) * 0.1), r = m * (0.018 + (i % 3) * 0.004);
      ctx.fillStyle = alpha('#FFFFFF', 0.58); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.arc(x + r * 1.05, y - r * 0.35, r * 0.8, 0, Math.PI * 2); ctx.arc(x + r * 1.9, y, r * 0.95, 0, Math.PI * 2); ctx.fill();
    }
    // Uzak tepeler ve mevsime göre ağaç çizgisi.
    for (let layer = 0; layer < 3; layer++) {
      const y0 = h * (0.58 + layer * 0.105), color = mix(th.edge, th.groundA, 0.5 + layer * 0.13);
      ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, y0);
      for (let x = 0; x <= w + 20; x += 20) ctx.lineTo(x, y0 + Math.sin(x * 0.008 + layer * 1.7) * (m * 0.025) + Math.sin(x * 0.019) * (m * 0.012));
      ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = alpha(color, 0.22 + layer * 0.12); ctx.fill();
    }
    if (season === 'winter') {
      ctx.fillStyle = alpha('#FFFFFF', 0.7);
      for (let i = 0; i < 55; i++) { const x = rnd() * w, y = rnd() * h * 0.72, r = 0.8 + rnd() * 2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    } else if (season === 'spring') {
      ctx.fillStyle = alpha('#FFFFFF', 0.48);
      for (let i = 0; i < 24; i++) { const x = rnd() * w, y = rnd() * h * 0.6, r = 1 + rnd() * 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    }
    return;
  }
  // gökyüzü + sis gradyanı
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, th.skyTop); g.addColorStop(0.55, mix(th.skyTop, th.skyBottom, 0.7)); g.addColorStop(1, mix(th.skyBottom, th.edgeDark, 0.35));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // yıldız / kül / kar zerreleri
  const n = Math.round((w * h) / 5200);
  ctx.fillStyle = theme === 'wheat' ? '#FFB36B' : th.moon;
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h * (theme === 'wheat' || theme === 'snow' ? 1 : 0.7), r = 0.4 + rnd() * (theme === 'snow' ? 1.6 : 1.1);
    ctx.globalAlpha = 0.15 + rnd() * 0.55; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // ay: parıltı + disk + kraterler
  const mx = w * (0.18 + rnd() * 0.64), my = h * (0.1 + rnd() * 0.06), mr = m * 0.07;
  const mg = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.2);
  mg.addColorStop(0, alpha(th.moon, 0.38)); mg.addColorStop(1, alpha(th.moon, 0));
  ctx.fillStyle = mg; ctx.fillRect(mx - mr * 4.5, my - mr * 4.5, mr * 9, mr * 9);
  ctx.fillStyle = th.moon; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = alpha(darken(th.moon, 0.25), 0.35);
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(mx + (rnd() - 0.5) * mr, my + (rnd() - 0.5) * mr, mr * (0.1 + rnd() * 0.14), 0, Math.PI * 2); ctx.fill(); }
  // uzak siluetler (arka katman) + sis bandı + yakın siluetler
  const far = darken(mix(th.skyTop, th.skyBottom, 0.35), 0.35), near = darken(mix(th.edgeDark, th.skyTop, 0.5), 0.45);
  const layer = (count: number, yMin: number, yMax: number, hMin: number, hMax: number, color: string, a: number): void => {
    ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, y = h * (yMin + rnd() * (yMax - yMin)), hh = m * (hMin + rnd() * (hMax - hMin));
      if (theme === 'kingdom' && rnd() < 0.55) spire(ctx, x, y, hh * 1.1, rnd() < 0.3 ? alpha('#FFB35A', 0.9) : null, rnd);
      else if (theme === 'snow' && rnd() < 0.5) { ctx.beginPath(); ctx.moveTo(x - hh * 0.07, y); ctx.lineTo(x, y - hh * 1.1); ctx.lineTo(x + hh * 0.07, y); ctx.closePath(); ctx.fill(); }
      else { ctx.lineWidth = Math.max(1.2, hh * 0.05); deadTree(ctx, x, y, hh, rnd); }
    }
    ctx.globalAlpha = 1; ctx.lineCap = 'butt';
  };
  layer(Math.round(w / 38), 0.42, 0.72, 0.1, 0.2, far, 0.6);
  for (let i = 0; i < 3; i++) {
    const fy = h * (0.35 + i * 0.22 + rnd() * 0.05), fg = ctx.createLinearGradient(0, fy - m * 0.12, 0, fy + m * 0.12);
    fg.addColorStop(0, alpha(th.fog, 0)); fg.addColorStop(0.5, alpha(th.fog, 0.16)); fg.addColorStop(1, alpha(th.fog, 0));
    ctx.fillStyle = fg; ctx.fillRect(0, fy - m * 0.12, w, m * 0.24);
  }
  layer(Math.round(w / 55), 0.68, 1.02, 0.18, 0.34, near, 0.95);
  // vinyet
  const v = ctx.createRadialGradient(w / 2, h / 2, m * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(6,2,12,0.6)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
}
