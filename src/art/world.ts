// ÇİFTLİK DÜNYASI SANATI (izometrik: yaw 45°, elev 30°). Dışa açık imzalar SABİTTİR.
// Çiftlik ekranı ve (ileride) Baskın görünümü bunları kullanır. Her yapı `src/iso/draw.ts` ilkelleriyle,
// kalın koyu kenar çizgisi + yüz başına ışıklandırmayla çizilir. Hiçbir görsel dosyası yoktur.
import type { BuildingKind, ThemeId } from '../../shared/types';
import { BUILDING_MAP } from '../../shared/rules/data';
import { hashStr, mulberry32 } from '../../shared/rng';
import { IsoCamera, makeFarmCamera } from '../iso/camera';
import {
  alpha, box, cone, cylinder, darken, dome, gableRoof, groundCircle, groundRect, hipRoof, lighten, lineWidth, mix, poly, prism, shadow,
} from '../iso/draw';
import { INK, THEMES, type ThemePalette } from './palette';

export type BuildingState = 'normal' | 'constructing' | 'ruined';

export interface BuildingDrawOpts {
  /** Mevcut seviye (1..). İnşaat sırasında hedef seviye değil, tamamlanmış seviye (0 olabilir) verilir. */
  level: number;
  rot?: 0 | 1;
  /** Animasyon zamanı (saniye) */
  t?: number;
  state?: BuildingState;
  /** state='constructing' için 0..1 ilerleme: iskele + yarım yapı */
  progress?: number;
  /** 0..1 can oranı (hasar: çatlak/duman); yalnızca Baskın'da verilir */
  hp01?: number;
  /** Vuruş parlaması 0..1 */
  hit?: number;
  /** Seçili (parlayan çerçeve) */
  selected?: boolean;
  theme?: ThemeId;
  /** Çit için komşular: hangi yönlerde çit var (dünya ekseninde +x,-x,+y,-y) */
  fence?: { px: boolean; nx: boolean; py: boolean; ny: boolean };
  /** Üretim binası için dolu oranı 0..1 (altın tarlası: buğday olgunluğu, laboratuvar: kaynayan kazan) */
  fill?: number;
}

/* ───────────── Küçük yardımcılar ───────────── */

type Ctx = CanvasRenderingContext2D;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Dikey bir yüzeyde (x=sabit ya da y=sabit) dikdörtgen: kapı, pencere, pano. */
function facePoly(ctx: Ctx, cam: IsoCamera, plane: 'x' | 'y', fixed: number, a0: number, a1: number, z0: number, z1: number, fill: string | null, stroke: string | null = INK, lw?: number): void {
  const P = (a: number, z: number) => (plane === 'y' ? cam.project(a, fixed, z) : cam.project(fixed, a, z));
  poly(ctx, [P(a0, z0), P(a1, z0), P(a1, z1), P(a0, z1)], fill, stroke, lw ?? Math.max(1, lineWidth(cam) * 0.8));
}
function line3(ctx: Ctx, cam: IsoCamera, a: [number, number, number], b: [number, number, number], color: string, lw: number): void {
  const p = cam.project(...a), q = cam.project(...b);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}
function disc(ctx: Ctx, cam: IsoCamera, x: number, y: number, z: number, r: number, fill: string, stroke: string | null = INK): void {
  const p = cam.project(x, y, z);
  ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, r * cam.scale), 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, lineWidth(cam) * 0.8); ctx.stroke(); }
}
function glow(ctx: Ctx, cam: IsoCamera, x: number, y: number, z: number, r: number, color: string, a: number): void {
  const p = cam.project(x, y, z), rr = Math.max(2, r * cam.scale);
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
  g.addColorStop(0, alpha(color, a)); g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.fill();
}
const WOOD_FLAG = '#E4574B';

/** Yaşayan bayrak: direk + dalgalanan bez. */
function flag(ctx: Ctx, cam: IsoCamera, x: number, y: number, z: number, h: number, color: string, t: number): void {
  cylinder(ctx, cam, x, y, 0.035, h, '#6E4624', { z, ink: INK, lw: lineWidth(cam, 0.6) });
  const w = Math.sin(t * 3 + x * 2) * 0.05;
  const top = z + h, bot = top - 0.3;
  poly(ctx, [cam.project(x, y, top), cam.project(x + 0.42, y + 0.1 + w, top - 0.04), cam.project(x + 0.36, y + 0.06 - w, bot), cam.project(x, y, bot)], color, INK, Math.max(1, lineWidth(cam) * 0.8));
}

/* ───────────── Yapılar ───────────── */

interface BCtx {
  ctx: Ctx; cam: IsoCamera; x: number; y: number; w: number; d: number; lv: number; t: number; th: ThemePalette; o: BuildingDrawOpts;
}

const WALL = { barn: ['#C9533F', '#B8402F', '#A63426', '#8E2B6B'], store: ['#D8A867', '#CF9A52', '#C78E48', '#C0843F'] };

function dirtPad(b: BCtx, inset = 0.05): void {
  groundRect(b.ctx, b.cam, b.x + inset, b.y + inset, b.w - inset * 2, b.d - inset * 2, b.th.dirt, alpha(INK, 0.35), Math.max(1, lineWidth(b.cam) * 0.7));
}

function drawBarn(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, t, th } = b;
  dirtPad(b, 0.02);
  const wallH = 1.35 + Math.min(4, lv) * 0.12, bx = x + 0.38, by = y + 0.4, bw = w - 0.76, bd = d - 0.8;
  const wall = WALL.barn[Math.min(3, lv - 1)];
  box(ctx, cam, bx, by, bw, bd, wallH, wall);
  // beyaz çaprazlı büyük kapı (+y yüzü) ve pencere (+x yüzü)
  const fy = by + bd, mid = bx + bw / 2;
  facePoly(ctx, cam, 'y', fy, mid - 0.5, mid + 0.5, 0, 1.0, darken(th.wood, 0.25));
  line3(ctx, cam, [mid - 0.5, fy, 0], [mid + 0.5, fy, 1.0], '#F6E2B3', Math.max(1.4, lineWidth(cam) * 0.9));
  line3(ctx, cam, [mid + 0.5, fy, 0], [mid - 0.5, fy, 1.0], '#F6E2B3', Math.max(1.4, lineWidth(cam) * 0.9));
  facePoly(ctx, cam, 'y', fy, mid - 0.5, mid + 0.5, 0, 1.0, null, INK);
  facePoly(ctx, cam, 'x', bx + bw, by + bd / 2 - 0.22, by + bd / 2 + 0.22, wallH * 0.45, wallH * 0.45 + 0.4, '#FFF3D6');
  gableRoof(ctx, cam, bx, by, bw, bd, 1.0 + lv * 0.06, lv >= 3 ? '#6B4A8E' : '#7B4B34', { z: wallH, ridge: 'x', over: 0.18, end: darken(wall, 0.12) });
  // çatı tepesinde bayrak; seviye 4'te altın tepelik
  flag(ctx, cam, bx + 0.25, by + bd / 2, wallH + 1.0 + lv * 0.06, 0.8, lv >= 4 ? '#FFC93C' : WOOD_FLAG, t);
  if (lv >= 2) { // yan silo
    cylinder(ctx, cam, x + w - 0.5, y + 0.55, 0.38, wallH + 0.25, '#D9CBB0', { rTop: 0.38 });
    cone(ctx, cam, x + w - 0.5, y + 0.55, 0.42, 0.45, '#7B4B34', { z: wallH + 0.25 });
  }
}

function drawShelter(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, th } = b;
  groundRect(ctx, cam, x + 0.05, y + 0.05, w - 0.1, d - 0.1, mix(th.dirt, '#E8C77A', 0.45), alpha(INK, 0.35), Math.max(1, lineWidth(cam) * 0.7));
  // arkada barınak (açık ahır)
  const sx = x + 0.3, sy = y + 0.3, sw = w - 0.6, sd = 1.15;
  box(ctx, cam, sx, sy, sw, sd, 0.95 + lv * 0.08, '#C99A62');
  facePoly(ctx, cam, 'y', sy + sd, sx + 0.35, sx + sw - 0.35, 0, 0.75, darken(th.woodDark, 0.15));
  gableRoof(ctx, cam, sx, sy, sw, sd, 0.7, '#D8B25C', { z: 0.95 + lv * 0.08, ridge: 'x', over: 0.14, end: '#B98C40' });
  // ön çit ve saman balyaları
  const fz = 0.5;
  for (let i = 0; i <= 5; i++) { const px = x + 0.25 + (w - 0.5) * i / 5; box(ctx, cam, px - 0.05, y + d - 0.2, 0.1, 0.1, fz, th.wood); }
  for (let j = 1; j <= 3; j++) { const py = y + 0.9 + (d - 1.1) * j / 3; box(ctx, cam, x + w - 0.25, py - 0.05, 0.1, 0.1, fz, th.wood); }
  box(ctx, cam, x + 0.25, y + d - 0.17, w - 0.5, 0.05, 0.05, th.wood, { z: 0.3 });
  box(ctx, cam, x + w - 0.22, y + 0.9, 0.05, d - 1.1, 0.05, th.wood, { z: 0.3 });
  box(ctx, cam, x + 0.35, y + 1.7, 0.55, 0.4, 0.4, '#E8C95A');
  box(ctx, cam, x + 0.75, y + 2.05, 0.5, 0.4, 0.32, '#DDB84A');
  // minik hayvan kafası (pembe domuz) — barınağın kimliği
  dome(ctx, cam, x + w - 0.85, y + d - 0.9, 0.24, 0.3, '#F7A8B8', { z: 0 });
  dome(ctx, cam, x + w - 0.85, y + d - 0.9, 0.1, 0.1, '#E9788F', { z: 0.12 });
}

function drawCamp(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, t, th } = b;
  groundRect(ctx, cam, x + 0.05, y + 0.05, w - 0.1, d - 0.1, mix(th.dirt, th.grassA, 0.35), alpha(INK, 0.35), Math.max(1, lineWidth(cam) * 0.7));
  const tents: [number, number, string][] = [[x + 0.85, y + 0.85, '#D9503F'], [x + w - 0.9, y + 1.0, '#3F93D9']];
  for (const [tx, ty, c] of tents) {
    cone(ctx, cam, tx, ty, 0.82, 1.55, c);
    const p = cam.project(tx, ty + 0.05, 0), q = cam.project(tx + 0.02, ty + 0.78, 0), tip = cam.project(tx, ty, 1.0);
    poly(ctx, [cam.project(tx - 0.2, ty + 0.62, 0), cam.project(tx + 0.2, ty + 0.62, 0), tip], '#3B2A28', INK, Math.max(1, lineWidth(cam) * 0.7));
    void p; void q;
    disc(ctx, cam, tx, ty, 1.58, 0.07, '#FFE08A');
  }
  // kamp ateşi
  const fx = x + w / 2 + 0.1, fy = y + d - 0.7;
  cylinder(ctx, cam, fx, fy, 0.34, 0.14, '#8D898C');
  const fl = 0.28 + Math.sin(t * 9) * 0.04;
  cone(ctx, cam, fx, fy, 0.16, fl + 0.12, '#FF9A2E', { z: 0.14, ink: null });
  cone(ctx, cam, fx, fy, 0.08, fl, '#FFE066', { z: 0.14, ink: null });
  glow(ctx, cam, fx, fy, 0.3, 0.9, '#FFB347', 0.35 + Math.sin(t * 7) * 0.05);
  flag(ctx, cam, x + 0.35, y + d - 0.45, 0, 1.5 + lv * 0.05, '#FFC93C', t);
}

function drawGoldfield(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, t, th, o } = b;
  const fill = clamp01(o.fill ?? 0.5);
  groundRect(ctx, cam, x + 0.05, y + 0.05, w - 0.1, d - 0.1, '#7A4F2E', INK, Math.max(1, lineWidth(cam) * 0.8));
  const rows = 5, ripe = mix('#7FC24A', '#F2C038', clamp01(fill * 1.25));
  for (let i = 0; i < rows; i++) {
    const ry = y + 0.28 + i * ((d - 0.75) / (rows - 1));
    const sway = Math.sin(t * 2 + i) * 0.015;
    box(ctx, cam, x + 0.28 + sway, ry, w - 0.56, 0.2, 0.2 + fill * 0.5, i % 2 ? ripe : mix(ripe, '#FFFFFF', 0.08), { lw: lineWidth(cam, 0.7) });
  }
  if (lv >= 2) { // korkuluk
    const sx = x + w - 0.35, sy = y + 0.35;
    cylinder(ctx, cam, sx, sy, 0.04, 0.9, '#6E4624', { ink: INK, lw: lineWidth(cam, 0.6) });
    line3(ctx, cam, [sx - 0.3, sy, 0.7], [sx + 0.3, sy, 0.7], '#6E4624', Math.max(1.4, lineWidth(cam)));
    dome(ctx, cam, sx, sy, 0.13, 0.16, '#E8C77A', { z: 0.9 });
  }
  if (lv >= 3) { cylinder(ctx, cam, x + 0.45, y + d - 0.4, 0.3, 0.32, '#E8C95A'); cone(ctx, cam, x + 0.45, y + d - 0.4, 0.33, 0.3, '#C99A38', { z: 0.32 }); }
  if (fill >= 0.995) { const sp = (Math.sin(t * 5) + 1) / 2; glow(ctx, cam, x + w / 2, y + d / 2, 0.9, 1.4, '#FFE27A', 0.18 + sp * 0.15); }
  void th;
}

function drawStorage(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, th } = b;
  dirtPad(b);
  const wall = WALL.store[Math.min(3, lv - 1)], h = 0.95 + lv * 0.1;
  box(ctx, cam, x + 0.25, y + 0.25, w - 0.5, d - 0.5, h, wall);
  facePoly(ctx, cam, 'y', y + d - 0.25, x + w / 2 - 0.28, x + w / 2 + 0.28, 0, 0.6, darken(th.woodDark, 0.2));
  hipRoof(ctx, cam, x + 0.25, y + 0.25, w - 0.5, d - 0.5, 0.75, lv >= 3 ? '#E0A632' : '#B8573F', { z: h, over: 0.14 });
  // altın sikke levhası
  disc(ctx, cam, x + w - 0.25, y + d / 2, h * 0.6, 0.17, '#FFC93C');
  disc(ctx, cam, x + w - 0.25, y + d / 2, h * 0.6, 0.08, '#F2A71B', null);
  box(ctx, cam, x + 0.1, y + d - 0.5, 0.4, 0.4, 0.38, '#C99A62');
}

function drawLab(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, t, th, o } = b;
  const fill = clamp01(o.fill ?? 0.4);
  dirtPad(b);
  const cx = x + 0.85, cy = y + 0.85, th1 = 1.35 + lv * 0.1;
  cylinder(ctx, cam, cx, cy, 0.62, th1, '#B7B3B3', { rTop: 0.58 });
  facePoly(ctx, cam, 'y', cy + 0.6, cx - 0.12, cx + 0.12, 0, 0.5, '#4B3A5E');
  cone(ctx, cam, cx, cy, 0.78, 1.0 + lv * 0.05, '#8D58C8', { z: th1 });
  const bob = Math.sin(t * 2) * 0.05;
  glow(ctx, cam, cx, cy, th1 + 1.35 + bob, 0.7, '#D6B2FF', 0.5);
  disc(ctx, cam, cx, cy, th1 + 1.15 + lv * 0.05 + bob, 0.1, '#EBD3FF');
  // kaynayan kazan
  const kx = x + w - 0.55, ky = y + d - 0.55;
  cylinder(ctx, cam, kx, ky, 0.36, 0.34, '#3C3440', { rTop: 0.4, topColor: mix('#6AE0A0', '#B07CFF', fill) });
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.9 + i / 3) % 1;
    disc(ctx, cam, kx + Math.sin(i * 2.1) * 0.15, ky + Math.cos(i * 2.1) * 0.12, 0.38 + ph * 0.5 * (0.4 + fill), 0.045 + 0.03 * (1 - ph), alpha('#D6B2FF', 1 - ph), null);
  }
  glow(ctx, cam, kx, ky, 0.4, 0.8, '#B07CFF', 0.2 + fill * 0.3);
  void th;
}

function drawTower(b: BCtx): void {
  const { ctx, cam, x, y, w, d, lv, t, th } = b;
  dirtPad(b);
  const cx = x + w / 2, cy = y + d / 2, h = 2.1 + lv * 0.14;
  cylinder(ctx, cam, cx, cy, 0.78, 0.28, '#9B9798', { rTop: 0.8 });
  cylinder(ctx, cam, cx, cy, 0.64, h, '#C5C0BE', { z: 0.28, rTop: 0.6 });
  facePoly(ctx, cam, 'y', cy + 0.62, cx - 0.1, cx + 0.1, 0.28, 0.8, '#3A2D33');
  // mazgal siperler
  const top = 0.28 + h;
  cylinder(ctx, cam, cx, cy, 0.74, 0.16, '#A6A1A1', { z: top - 0.04, rTop: 0.74, topColor: '#5A4350' });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2;
    box(ctx, cam, cx + Math.cos(a) * 0.66 - 0.1, cy + Math.sin(a) * 0.66 - 0.1, 0.2, 0.2, 0.26, '#C5C0BE', { z: top + 0.1, lw: lineWidth(cam, 0.8) });
  }
  // top / yay: kırmızı sivri başlık ve dönen yay
  box(ctx, cam, cx - 0.18, cy - 0.14, 0.36, 0.28, 0.2, '#8A5B32', { z: top + 0.1 });
  const sw = Math.sin(t * 1.3) * 0.15;
  line3(ctx, cam, [cx, cy, top + 0.35], [cx + 0.45 + sw, cy + 0.35, top + 0.5], '#4A2E18', Math.max(1.6, lineWidth(cam) * 1.2));
  flag(ctx, cam, cx - 0.5, cy - 0.5, top + 0.1, 0.9, lv >= 3 ? '#FFC93C' : WOOD_FLAG, t);
  void th;
}

function drawFence(b: BCtx): void {
  const { ctx, cam, x, y, lv, th, o } = b;
  const n = o.fence ?? { px: false, nx: false, py: false, ny: false };
  const mat = lv >= 3 ? '#8D898C' : lv === 2 ? '#B7B3B3' : th.wood;
  const cx = x + 0.5, cy = y + 0.5, hh = 0.5 + lv * 0.08;
  const rail = (ax: number, ay: number, bx: number, by: number): void => {
    for (const z of [hh * 0.35, hh * 0.78]) {
      const x0 = Math.min(ax, bx), y0 = Math.min(ay, by);
      box(ctx, cam, x0 - (ax === bx ? 0.04 : 0), y0 - (ay === by ? 0.04 : 0), Math.abs(bx - ax) + (ax === bx ? 0.08 : 0), Math.abs(by - ay) + (ay === by ? 0.08 : 0), 0.07, mat, { z, lw: lineWidth(cam, 0.6) });
    }
  };
  if (n.nx) rail(x, cy, cx, cy); if (n.ny) rail(cx, y, cx, cy);
  if (!n.nx && !n.px && !n.ny && !n.py) { rail(x + 0.12, cy, x + 0.88, cy); }
  box(ctx, cam, cx - 0.09, cy - 0.09, 0.18, 0.18, hh, mat);
  if (n.px) rail(cx, cy, x + 1, cy);
  if (n.py) rail(cx, cy, cx, y + 1);
}

function drawBoard(b: BCtx): void {
  const { ctx, cam, x, y, w, d, th, o } = b;
  const rot = o.rot === 1;
  // yazı yüzeyi: dönük değilken +y yüzünde, dönükken +x yüzünde
  const posts = rot ? [[x + w / 2 - 0.1, y + 0.25], [x + w / 2 - 0.1, y + d - 0.35]] : [[x + 0.25, y + d / 2 - 0.1], [x + w - 0.35, y + d / 2 - 0.1]];
  for (const [px, py] of posts) box(ctx, cam, px, py, 0.14, 0.14, 1.6, th.woodDark);
  if (!rot) {
    const fy = y + d / 2 + 0.05;
    box(ctx, cam, x + 0.15, y + d / 2 - 0.08, w - 0.3, 0.16, 0.95, '#B9824A', { z: 0.55 });
    facePoly(ctx, cam, 'y', fy + 0.08, x + 0.3, x + 0.75, 0.75, 1.3, '#FFF3D6');
    facePoly(ctx, cam, 'y', fy + 0.08, x + 0.95, x + w - 0.35, 0.65, 1.15, '#F6E2B3');
    line3(ctx, cam, [x + 0.38, fy + 0.09, 1.1], [x + 0.67, fy + 0.09, 1.1], INK, 1.2);
    line3(ctx, cam, [x + 1.05, fy + 0.09, 0.95], [x + w - 0.45, fy + 0.09, 0.95], INK, 1.2);
  } else {
    const fx = x + w / 2 + 0.08;
    box(ctx, cam, x + w / 2 - 0.08, y + 0.15, 0.16, d - 0.3, 0.95, '#B9824A', { z: 0.55 });
    facePoly(ctx, cam, 'x', fx + 0.08, y + 0.3, y + 0.75, 0.75, 1.3, '#FFF3D6');
    facePoly(ctx, cam, 'x', fx + 0.08, y + 0.95, y + d - 0.35, 0.65, 1.15, '#F6E2B3');
  }
  dome(ctx, cam, x + w / 2, y + d / 2, 0.1, 0.1, '#EE5E52', { z: 1.5 });
}

function drawClanhouse(b: BCtx): void {
  const { ctx, cam, x, y, w, d, t, th } = b;
  dirtPad(b);
  box(ctx, cam, x + 0.25, y + 0.25, w - 0.5, d - 0.5, 1.25, '#F1E3C3');
  facePoly(ctx, cam, 'y', y + d - 0.25, x + w / 2 - 0.25, x + w / 2 + 0.25, 0, 0.8, darken(th.woodDark, 0.15));
  hipRoof(ctx, cam, x + 0.25, y + 0.25, w - 0.5, d - 0.5, 0.85, '#3F93D9', { z: 1.25, over: 0.16 });
  flag(ctx, cam, x + w / 2, y + d / 2, 2.0, 0.9, '#9360C8', t);
}

const BUILDERS: Record<BuildingKind, (b: BCtx) => void> = {
  barn: drawBarn, shelter: drawShelter, camp: drawCamp, goldfield: drawGoldfield, storage: drawStorage,
  lab: drawLab, tower: drawTower, fence: drawFence, board: drawBoard, clanhouse: drawClanhouse,
};

/** İnşaat hâli: temel, iskele direkleri ve ilerlemeye göre yükselen yarım yapı. */
function drawConstruction(b: BCtx, progress: number): void {
  const { ctx, cam, x, y, w, d, th, t } = b;
  const p = clamp01(progress);
  groundRect(ctx, cam, x + 0.05, y + 0.05, w - 0.1, d - 0.1, mix(th.dirt, '#8A6A45', 0.4), INK, Math.max(1, lineWidth(cam) * 0.8));
  if (b.o.rot !== undefined && w * d <= 1) { box(ctx, cam, x + 0.3, y + 0.3, 0.4, 0.4, 0.2 + p * 0.3, th.wood); return; }
  const H = Math.min(2.2, 0.7 + (w + d) * 0.28);
  box(ctx, cam, x + 0.35, y + 0.35, w - 0.7, d - 0.7, 0.12 + p * H * 0.75, mix('#D8B88A', th.wood, 0.4));
  const pole = '#8A5B32';
  for (const [px, py] of [[x + 0.18, y + 0.18], [x + w - 0.18, y + 0.18], [x + w - 0.18, y + d - 0.18], [x + 0.18, y + d - 0.18]]) cylinder(ctx, cam, px, py, 0.05, H + 0.3, pole, { ink: INK, lw: lineWidth(cam, 0.7) });
  for (const z of [H * 0.4, H * 0.8]) {
    line3(ctx, cam, [x + 0.18, y + d - 0.18, z], [x + w - 0.18, y + d - 0.18, z], '#B9824A', Math.max(1.6, lineWidth(cam) * 1.3));
    line3(ctx, cam, [x + w - 0.18, y + 0.18, z], [x + w - 0.18, y + d - 0.18, z], '#B9824A', Math.max(1.6, lineWidth(cam) * 1.3));
  }
  // çekiç sallanır
  const sw = Math.sin(t * 8) * 0.18;
  line3(ctx, cam, [x + w / 2, y + d / 2, H * 0.9], [x + w / 2 + 0.25, y + d / 2 + 0.25 + sw, H * 0.9 + 0.3 + Math.abs(sw)], '#4A2E18', Math.max(1.8, lineWidth(cam) * 1.4));
}

/** Yapı dünya koordinatında (x,y) = sol-üst karesi, footprint BUILDING_MAP[kind].w × d (rot=1 ise yer değiştirir). */
export function drawBuilding(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: BuildingKind, x: number, y: number, o: BuildingDrawOpts): void {
  const def = BUILDING_MAP[kind];
  const w = o.rot === 1 ? def.d : def.w, d = o.rot === 1 ? def.w : def.d;
  const th = THEMES[o.theme ?? 'meadow'];
  const b: BCtx = { ctx, cam, x, y, w, d, lv: Math.max(1, Math.min(def.maxLevel, o.level || 1)), t: o.t ?? 0, th, o };
  if (o.selected) {
    const pulse = 0.5 + Math.sin((o.t ?? 0) * 5) * 0.2;
    groundRect(ctx, cam, x - 0.12, y - 0.12, w + 0.24, d + 0.24, alpha('#FFE27A', 0.28 + pulse * 0.2), '#FFF3C4', Math.max(2, lineWidth(cam, 1.4)));
  }
  if (kind !== 'fence') shadow(ctx, cam, x + w / 2 + 0.2, y + d / 2 + 0.2, w * 0.62, d * 0.62);
  if (o.state === 'constructing' || (o.level ?? 0) < 1) { drawConstruction(b, o.progress ?? 0); return; }
  BUILDERS[kind](b);
  if (o.hit && o.hit > 0) { groundRect(ctx, cam, x, y, w, d, alpha('#FFFFFF', clamp01(o.hit) * 0.35)); }
}

/** Yapının dünya birimi cinsinden yaklaşık yüksekliği (balon/ikon yerleştirmek için). */
export function buildingHeight(kind: BuildingKind, level: number): number {
  const base: Record<BuildingKind, number> = { barn: 3.0, shelter: 1.9, camp: 1.7, goldfield: 1.0, storage: 2.0, lab: 3.0, tower: 3.0, fence: 0.7, board: 1.6, clanhouse: 2.4 };
  return base[kind] + Math.max(0, level) * 0.07;
}

/* ───────────── Dekor ───────────── */

export type SceneryKind =
  | 'tree' | 'pine' | 'bush' | 'rock' | 'flowers' | 'haystack' | 'pond' | 'mushroom' | 'snowman' | 'sign' | 'lamp' | 'crate' | 'stump' | 'banner';
export interface SceneryItem { id?: string; kind: SceneryKind; x: number; y: number; s?: number; v?: number }

export function drawScenery(ctx: CanvasRenderingContext2D, cam: IsoCamera, item: SceneryItem, theme: ThemeId, t: number): void {
  const p = THEMES[theme], s = item.s ?? 1, v = item.v ?? 0, { x, y } = item;
  const lw = lineWidth(cam, 0.85);
  const leaf = [p.leaf, mix(p.leaf, '#9BD05A', 0.35), mix(p.leaf, '#2F8040', 0.3)][v % 3];
  switch (item.kind) {
    case 'tree': {
      shadow(ctx, cam, x, y, 0.55 * s, 0.55 * s);
      cylinder(ctx, cam, x, y, 0.13 * s, 0.75 * s, p.trunk, { ink: INK, lw });
      dome(ctx, cam, x, y, 0.62 * s, 0.95 * s, leaf, { z: 0.45 * s, lw });
      dome(ctx, cam, x - 0.1 * s, y - 0.08 * s, 0.4 * s, 0.6 * s, lighten(leaf, 0.12), { z: 1.1 * s, lw });
      break;
    }
    case 'pine': {
      shadow(ctx, cam, x, y, 0.5 * s, 0.5 * s);
      cylinder(ctx, cam, x, y, 0.1 * s, 0.4 * s, p.trunk, { ink: INK, lw });
      const c = [p.leafDark, mix(p.leafDark, p.leaf, 0.4), mix(p.leafDark, '#FFFFFF', p.sky === '#D6EEFA' ? 0.25 : 0.08)][v % 3];
      cone(ctx, cam, x, y, 0.62 * s, 0.85 * s, c, { z: 0.3 * s, lw });
      cone(ctx, cam, x, y, 0.48 * s, 0.75 * s, lighten(c, 0.06), { z: 0.78 * s, lw });
      cone(ctx, cam, x, y, 0.32 * s, 0.65 * s, lighten(c, 0.12), { z: 1.2 * s, lw });
      break;
    }
    case 'bush': {
      shadow(ctx, cam, x, y, 0.45 * s, 0.4 * s, 0.22);
      dome(ctx, cam, x, y, 0.42 * s, 0.5 * s, leaf, { lw });
      dome(ctx, cam, x + 0.25 * s, y + 0.1 * s, 0.28 * s, 0.34 * s, lighten(leaf, 0.1), { lw });
      if (v % 2) { disc(ctx, cam, x - 0.1 * s, y + 0.25 * s, 0.34 * s, 0.05, p.flowerA, null); disc(ctx, cam, x + 0.15 * s, y + 0.3 * s, 0.25 * s, 0.05, p.flowerB, null); }
      break;
    }
    case 'rock': {
      shadow(ctx, cam, x, y, 0.5 * s, 0.4 * s, 0.25);
      prism(ctx, cam, [[x - 0.35 * s, y - 0.1 * s], [x - 0.1 * s, y - 0.35 * s], [x + 0.3 * s, y - 0.2 * s], [x + 0.38 * s, y + 0.15 * s], [x, y + 0.34 * s], [x - 0.3 * s, y + 0.22 * s]], 0.42 * s, p.stone, { topColor: lighten(p.stone, 0.12), lw });
      prism(ctx, cam, [[x + 0.3 * s, y + 0.3 * s], [x + 0.55 * s, y + 0.25 * s], [x + 0.58 * s, y + 0.5 * s], [x + 0.32 * s, y + 0.55 * s]], 0.22 * s, p.stoneDark, { lw });
      break;
    }
    case 'flowers': {
      for (let i = 0; i < 5; i++) {
        const fx = x + Math.cos(i * 1.9 + v) * 0.28 * s, fy = y + Math.sin(i * 1.9 + v) * 0.22 * s, sway = Math.sin(t * 2 + i) * 0.02;
        line3(ctx, cam, [fx, fy, 0], [fx + sway, fy, 0.22 * s], p.leafDark, Math.max(1, lw));
        disc(ctx, cam, fx + sway, fy, 0.24 * s, 0.07 * s + 0.01, i % 2 ? p.flowerA : p.flowerB);
      }
      break;
    }
    case 'haystack': {
      shadow(ctx, cam, x, y, 0.5 * s, 0.45 * s, 0.22);
      cylinder(ctx, cam, x, y, 0.4 * s, 0.38 * s, '#E3BE5E', { ink: INK, lw });
      cone(ctx, cam, x, y, 0.43 * s, 0.4 * s, '#D4A945', { z: 0.38 * s, lw });
      break;
    }
    case 'pond': {
      groundCircle(ctx, cam, x, y, 0.95 * s, p.dirtDark, INK, lw);
      groundCircle(ctx, cam, x, y, 0.82 * s, p.water, null);
      groundCircle(ctx, cam, x + 0.1 * s, y - 0.05 * s, 0.5 * s, p.waterDeep, null);
      const r = 0.5 + ((t * 0.3) % 1) * 0.3;
      groundCircle(ctx, cam, x - 0.2 * s, y + 0.1 * s, r * s * 0.5, null, alpha(p.foam, 0.8 - ((t * 0.3) % 1) * 0.7), 1.4);
      groundCircle(ctx, cam, x + 0.4 * s, y + 0.3 * s, 0.14 * s, p.leaf, null);
      break;
    }
    case 'mushroom': {
      shadow(ctx, cam, x, y, 0.3 * s, 0.26 * s, 0.2);
      cylinder(ctx, cam, x, y, 0.07 * s, 0.22 * s, '#F6E2B3', { ink: INK, lw });
      dome(ctx, cam, x, y, 0.22 * s, 0.2 * s, v % 2 ? '#E4574B' : '#C98CFF', { z: 0.18 * s, lw });
      disc(ctx, cam, x - 0.06 * s, y, 0.34 * s, 0.03, '#FFFFFF', null);
      break;
    }
    case 'snowman': {
      shadow(ctx, cam, x, y, 0.4 * s, 0.35 * s, 0.2);
      dome(ctx, cam, x, y, 0.36 * s, 0.4 * s, '#FFFFFF', { lw });
      dome(ctx, cam, x, y, 0.27 * s, 0.32 * s, '#F4FAFF', { z: 0.3 * s, lw });
      dome(ctx, cam, x, y, 0.19 * s, 0.24 * s, '#FFFFFF', { z: 0.56 * s, lw });
      cone(ctx, cam, x + 0.1 * s, y + 0.12 * s, 0.04, 0.2 * s, '#FF9A2E', { z: 0.64 * s, ink: null });
      cylinder(ctx, cam, x, y, 0.14 * s, 0.14 * s, '#34222B', { z: 0.78 * s });
      break;
    }
    case 'sign': {
      cylinder(ctx, cam, x, y, 0.05, 0.7 * s, p.trunk, { ink: INK, lw });
      box(ctx, cam, x - 0.28 * s, y - 0.04, 0.56 * s, 0.08, 0.3 * s, '#C99A62', { z: 0.5 * s, lw });
      break;
    }
    case 'lamp': {
      cylinder(ctx, cam, x, y, 0.045, 1.1 * s, '#4A3A3F', { ink: INK, lw });
      const fl = 0.9 + Math.sin(t * 6 + x) * 0.1;
      glow(ctx, cam, x, y, 1.15 * s, 0.8 * s, '#FFD35A', 0.35 * fl);
      disc(ctx, cam, x, y, 1.15 * s, 0.1, '#FFE9A0');
      break;
    }
    case 'crate': {
      shadow(ctx, cam, x, y, 0.4 * s, 0.38 * s, 0.22);
      box(ctx, cam, x - 0.22 * s, y - 0.22 * s, 0.44 * s, 0.44 * s, 0.42 * s, '#C99A62', { lw });
      box(ctx, cam, x - 0.05 * s, y - 0.05 * s, 0.32 * s, 0.32 * s, 0.3 * s, '#B9824A', { z: 0.42 * s, lw });
      break;
    }
    case 'stump': {
      shadow(ctx, cam, x, y, 0.3 * s, 0.28 * s, 0.2);
      cylinder(ctx, cam, x, y, 0.22 * s, 0.26 * s, p.trunk, { topColor: '#D8B88A', ink: INK, lw });
      break;
    }
    case 'banner': {
      cylinder(ctx, cam, x, y, 0.04, 1.4 * s, '#4A3A3F', { ink: INK, lw });
      const w = Math.sin(t * 2.2 + x) * 0.05;
      poly(ctx, [cam.project(x, y, 1.35 * s), cam.project(x + 0.4 * s, y + 0.1 + w, 1.3 * s), cam.project(x + 0.4 * s, y + 0.1 - w, 0.7 * s), cam.project(x + 0.2 * s, y + 0.05, 0.55 * s), cam.project(x, y, 0.7 * s)], p.accent, INK, lw);
      break;
    }
  }
}

const DECOR_KINDS: Record<ThemeId, { w: number; k: SceneryKind }[]> = {
  meadow: [{ w: 6, k: 'tree' }, { w: 4, k: 'bush' }, { w: 3, k: 'flowers' }, { w: 2, k: 'rock' }, { w: 1, k: 'haystack' }, { w: 1, k: 'stump' }],
  wheat: [{ w: 4, k: 'tree' }, { w: 4, k: 'haystack' }, { w: 3, k: 'flowers' }, { w: 2, k: 'bush' }, { w: 1, k: 'crate' }, { w: 1, k: 'sign' }],
  forest: [{ w: 6, k: 'pine' }, { w: 3, k: 'tree' }, { w: 3, k: 'mushroom' }, { w: 2, k: 'rock' }, { w: 2, k: 'stump' }, { w: 1, k: 'bush' }],
  snow: [{ w: 6, k: 'pine' }, { w: 2, k: 'snowman' }, { w: 3, k: 'rock' }, { w: 2, k: 'bush' }, { w: 1, k: 'crate' }],
  kingdom: [{ w: 4, k: 'tree' }, { w: 3, k: 'banner' }, { w: 3, k: 'lamp' }, { w: 2, k: 'crate' }, { w: 2, k: 'bush' }, { w: 1, k: 'sign' }, { w: 1, k: 'rock' }],
};

/** Yapı alanının (2..14) dışına ve kenarlarına dağıtılan dekor. Aynı (theme, seed) her zaman aynı listeyi verir. */
export function makeFarmDecor(theme: ThemeId, seed: number): SceneryItem[] {
  const rnd = mulberry32((seed ^ hashStr('decor:' + theme)) >>> 0);
  const kinds = DECOR_KINDS[theme], total = kinds.reduce((s, k) => s + k.w, 0);
  const out: SceneryItem[] = [];
  const GRID = 16, LO = 2, HI = 14;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    if (i >= LO && i < HI && j >= LO && j < HI) continue;
    const edge = i === 0 || j === 0 || i === GRID - 1 || j === GRID - 1;
    if (rnd() > (edge ? 0.5 : 0.3)) continue;
    let r = rnd() * total, kind: SceneryKind = kinds[0].k;
    for (const k of kinds) { r -= k.w; if (r < 0) { kind = k.k; break; } }
    const tall = kind === 'tree' || kind === 'pine';
    out.push({ id: `d:${theme}:${i}:${j}`, kind: kind === 'pond' ? 'bush' : kind, x: i + 0.25 + rnd() * 0.5, y: j + 0.25 + rnd() * 0.5, s: (tall ? 0.95 : 0.85) + rnd() * 0.3, v: Math.floor(rnd() * 6) });
  }
  // her temada bir gölet: sol-alt kenar
  const pr = mulberry32((seed ^ 0x51ed) >>> 0);
  const px = 0.9 + pr() * 0.6, py = 5 + pr() * 6;
  if (theme !== 'snow') out.push({ id: `d:${theme}:pond`, kind: 'pond', x: px + 0.4, y: py, s: 0.9 + pr() * 0.2 });
  return out.filter(it => it.kind === 'pond' || !out.some(o => o.kind === 'pond' && Math.hypot(o.x - it.x, o.y - it.y) < 1.4));
}

/* ───────────── Zemin ve arka plan ───────────── */

const hash2 = (i: number, j: number): number => {
  let h = (Math.imul(i + 11, 374761393) + Math.imul(j + 7, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** 16×16 çiftlik zemini: çim, çimen tutamları, kenar etekleri. Her kare çizilir (kameraya göre). */
export function drawFarmGround(ctx: CanvasRenderingContext2D, cam: IsoCamera, theme: ThemeId, gridW: number, gridH: number, t: number, buildBounds: { min: number; max: number } = { min: 2, max: 14 }): void {
  void t;
  const p = THEMES[theme], lw = Math.max(1.2, lineWidth(cam, 1.1)), depth = 0.55;
  // Toprak etek (adanın görünen iki yan yüzü)
  const side = (pts: [number, number, number][], c: string): void => poly(ctx, pts.map(q => cam.project(q[0], q[1], q[2])), c, INK, lw);
  side([[gridW, 0, 0], [gridW, gridH, 0], [gridW, gridH, -depth], [gridW, 0, -depth]], darken(p.dirtDark, 0.2));
  side([[0, gridH, 0], [gridW, gridH, 0], [gridW, gridH, -depth], [0, gridH, -depth]], p.dirtDark);
  // Çim kareleri
  for (let j = 0; j < gridH; j++) for (let i = 0; i < gridW; i++) {
    const n = hash2(i, j), inner = i >= 2 && i < gridW - 2 && j >= 2 && j < gridH - 2;
    let c = (i + j) % 2 ? p.grassA : p.grassB;
    c = mix(c, n > 0.5 ? '#FFFFFF' : p.grassLine, Math.abs(n - 0.5) * 0.1);
    if (!inner) c = mix(c, p.edge, 0.3);
    groundRect(ctx, cam, i, j, 1, 1, c, null);
  }
  // Çimen tutamları
  ctx.lineCap = 'round'; ctx.strokeStyle = alpha(p.grassLine, 0.85); ctx.lineWidth = Math.max(1, cam.scale * 0.035);
  for (let j = 0; j < gridH; j++) for (let i = 0; i < gridW; i++) {
    const n = hash2(i * 3 + 1, j * 5 + 2);
    if (n > 0.38) continue;
    const q = cam.project(i + 0.2 + hash2(j, i) * 0.6, j + 0.2 + hash2(i + 9, j + 3) * 0.6, 0), s = cam.scale * 0.1;
    ctx.beginPath(); ctx.moveTo(q.x - s, q.y); ctx.lineTo(q.x - s * 0.3, q.y - s * 1.1); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + s * 0.1, q.y - s * 1.4); ctx.moveTo(q.x + s, q.y); ctx.lineTo(q.x + s * 0.4, q.y - s); ctx.stroke();
  }
  // Yapı alanı çerçevesi (hafif)
  groundRect(ctx, cam, buildBounds.min, buildBounds.min, buildBounds.max - buildBounds.min, buildBounds.max - buildBounds.min, null, alpha('#FFFFFF', 0.16), Math.max(1.2, cam.scale * 0.04));
  // Kenar çizgisi
  const c = [cam.project(0, 0, 0), cam.project(gridW, 0, 0), cam.project(gridW, gridH, 0), cam.project(0, gridH, 0)];
  poly(ctx, c, null, INK, lw);
}

/** Adanın çevresindeki orman/gökyüzü: ekran uzayında, kameradan bağımsız. Önbelleğe alınması önerilir. */
export function drawWorldBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeId): void {
  const p = THEMES[theme];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, darken(p.edge, 0.15)); g.addColorStop(1, darken(p.edge, 0.55));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const rnd = mulberry32(hashStr('bg:' + theme));
  const n = Math.round(w * h / 2200);
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = 14 + rnd() * 26, c = mix(p.leafDark, p.leaf, rnd() * 0.5);
    ctx.fillStyle = alpha(darken(c, 0.35), 0.9); ctx.beginPath(); ctx.arc(x, y + r * 0.25, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha(c, 0.9); ctx.beginPath(); ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha(lighten(c, 0.25), 0.55); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,20,14,0.5)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
}

/** Mağaza kartı/küçük resim: yapıyı verilen kutuya sığdırarak çizer (kendi kamerasını kullanır). */
export function drawBuildingThumb(ctx: CanvasRenderingContext2D, w: number, h: number, kind: BuildingKind, level = 1, theme: ThemeId = 'meadow'): void {
  const def = BUILDING_MAP[kind];
  const cam = makeFarmCamera(40);
  const ht = buildingHeight(kind, level);
  const pts = [] as { x: number; y: number }[];
  for (const z of [0, ht]) for (const [x, y] of [[0, 0], [def.w, 0], [def.w, def.d], [0, def.d]]) pts.push(cam.project(x, y, z));
  const minX = Math.min(...pts.map(q => q.x)), maxX = Math.max(...pts.map(q => q.x)), minY = Math.min(...pts.map(q => q.y)), maxY = Math.max(...pts.map(q => q.y));
  const k = Math.min((w * 0.9) / (maxX - minX), (h * 0.9) / (maxY - minY)) * 40;
  cam.scale = k;
  const q = cam.project(def.w / 2, def.d / 2, ht / 2);
  cam.ox = w / 2 - q.x; cam.oy = h / 2 - q.y;
  drawBuilding(ctx, cam, kind, 0, 0, { level, theme, t: 0, fill: 0.7, fence: { px: false, nx: false, py: false, ny: false } });
}
