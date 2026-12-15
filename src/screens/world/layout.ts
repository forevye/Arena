// Dünya haritasının SAF mantığı (DOM, depo, tuval yok): parsel yerleşimi, kamera görünümü, görünürlük, dokunma eşleme, jest ve temizlik.
// `npm test` ile Node'da sınanır (tests/world-view.test.ts).
import { IsoCamera } from '../../iso/camera';
import type { WorldPlot } from '../../../shared/contract/v3';
import { hashStr } from '../../../shared/rng';

/* ───────────── Sabitler (sayılar kodun içine dağılmasın) ───────────── */

export const PLOT_SIZE = 4;          // bir parselin kenarı (dünya birimi)
export const PLOT_GAP = 0.3;         // 4'lü karenin içindeki parseller arası boşluk
export const ROAD_WIDTH = 1.6;       // 4'lü kareler arasındaki yol
export const BLOCK_SIDE = 2;         // 2×2 = 4'lü kare
export const SCALE_MIN = 7;          // piksel / birim
export const SCALE_MAX = 64;
export const SCALE_DEFAULT = 18;
export const ZOOM_STEP = 1.35;       // + / − düğmesi çarpanı
export const TAP_SLOP = 8;           // bu pikselden az kayan dokunuş "dokunma"dır
export const EDGE_MARGIN = 3;        // görünüm merkezinin harita sınırından taşabileceği pay (birim)
export const CULL_MARGIN = 24;       // ekran dışı çizim payı (piksel)
export const LABEL_MIN_SCALE = 16;   // bundan küçükte yalnız küçük BOT etiketi çizilir
export const LABEL_FULL_SCALE = 24;  // bundan büyükte seviye de levhada görünür

export const CAM_YAW = 45;
export const CAM_ELEV = 30;
export const makeWorldCamera = (scale = SCALE_DEFAULT): IsoCamera => new IsoCamera({ yawDeg: CAM_YAW, elevDeg: CAM_ELEV, scale });

/* ───────────── Yerleşim ───────────── */

export interface Rect { x: number; y: number; w: number; h: number }
const BLOCK_W = BLOCK_SIDE * PLOT_SIZE + (BLOCK_SIDE - 1) * PLOT_GAP;
const BLOCK_PITCH = BLOCK_W + ROAD_WIDTH;

const blockIndex = (g: number): number => Math.floor(g / BLOCK_SIDE);
const inBlock = (g: number): number => g - blockIndex(g) * BLOCK_SIDE;

/** Izgara koordinatından dünya dikdörtgeni. Negatif koordinatlar da çalışır. */
export function plotRect(gx: number, gy: number): Rect {
  return {
    x: blockIndex(gx) * BLOCK_PITCH + inBlock(gx) * (PLOT_SIZE + PLOT_GAP),
    y: blockIndex(gy) * BLOCK_PITCH + inBlock(gy) * (PLOT_SIZE + PLOT_GAP),
    w: PLOT_SIZE, h: PLOT_SIZE,
  };
}
export const rectCenter = (r: Rect): { x: number; y: number } => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
/** Kamera merkezini en yakın parsel koordinatına çevirir; harita kenarı olmadığı için negatif koordinatlar da serbesttir. */
export function worldCoordToGrid(v: number): number {
  const block = Math.floor(v / BLOCK_PITCH), local = v - block * BLOCK_PITCH;
  if (local <= PLOT_SIZE / 2 + 0.15) return block * BLOCK_SIDE;
  if (local <= PLOT_SIZE + PLOT_GAP + PLOT_SIZE / 2) return block * BLOCK_SIDE + 1;
  return (block + 1) * BLOCK_SIDE;
}
export const rectHas = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export interface BlockKey { bx: number; by: number }
export const blockOf = (gx: number, gy: number): BlockKey => ({ bx: blockIndex(gx), by: blockIndex(gy) });
/** 4'lü karenin kapladığı alan + yol payı (yolların birleşimi bu dikdörtgenlerden oluşur). */
export function blockPad(bx: number, by: number): Rect {
  const p = ROAD_WIDTH / 2;
  return { x: bx * BLOCK_PITCH - p, y: by * BLOCK_PITCH - p, w: BLOCK_W + 2 * p, h: BLOCK_W + 2 * p };
}

export interface Placed { plot: WorldPlot; rect: Rect; cx: number; cy: number; seed: number }

export function placePlots(plots: readonly WorldPlot[]): Placed[] {
  return plots.map(plot => {
    const rect = plotRect(plot.gx, plot.gy), c = rectCenter(rect);
    return { plot, rect, cx: c.x, cy: c.y, seed: hashStr(plot.id) };
  });
}

export interface Bounds { minX: number; minY: number; maxX: number; maxY: number }
export function worldBounds(placed: readonly Placed[]): Bounds {
  if (!placed.length) return { minX: 0, minY: 0, maxX: PLOT_SIZE, maxY: PLOT_SIZE };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of placed) {
    minX = Math.min(minX, p.rect.x); minY = Math.min(minY, p.rect.y);
    maxX = Math.max(maxX, p.rect.x + p.rect.w); maxY = Math.max(maxY, p.rect.y + p.rect.h);
  }
  return { minX, minY, maxX, maxY };
}

/** Yapı yüksekliği ve kule sayısı seviyeyle okunur. */
export const towerCount = (level: number): number => (level >= 12 ? 3 : level >= 6 ? 2 : 1);
export const buildingHeight = (kind: WorldPlot['kind'], level: number): number =>
  kind === 'empty' || kind === 'land' ? 0 : (kind === 'bot' ? 1.9 : 1.4) + Math.min(Math.max(level, 0), 20) * 0.03;
export const hasStoneFrame = (level: number): boolean => level >= 10;
export const hasBanner = (level: number): boolean => level >= 3;

/* ───────────── Kamera görünümü ───────────── */

/** `cx, cy`: ekran ortasında görünen DÜNYA noktası. `scale`: piksel / birim. */
export interface View { scale: number; cx: number; cy: number }

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function clampView(v: View, b: Bounds): View {
  return {
    scale: clamp(v.scale, SCALE_MIN, SCALE_MAX),
    cx: clamp(v.cx, b.minX - EDGE_MARGIN, b.maxX + EDGE_MARGIN),
    cy: clamp(v.cy, b.minY - EDGE_MARGIN, b.maxY + EDGE_MARGIN),
  };
}

/** Görünümü kameraya uygular: `v.cx, v.cy` dünya noktası (w/2, h/2) ekran noktasına düşer. */
export function applyView(cam: IsoCamera, v: View, w: number, h: number): void {
  cam.scale = v.scale; cam.ox = 0; cam.oy = 0;
  const p = cam.project(v.cx, v.cy, 0);
  cam.ox = w / 2 - p.x; cam.oy = h / 2 - p.y;
}

/** Ekranda (dx, dy) piksellik kaymanın dünya karşılığı (kamera kaydırmasından bağımsız). */
export function screenToWorldDelta(cam: IsoCamera, dx: number, dy: number): { x: number; y: number } {
  const rx = dx / cam.scale, ry = dy / (cam.scale * cam.sinElev);
  return { x: rx * cam.cosYaw + ry * cam.sinYaw, y: -rx * cam.sinYaw + ry * cam.cosYaw };
}

/** İçerik parmakla (dx, dy) piksel sürüklenir: merkez ters yöne gider. */
export function panBy(v: View, cam: IsoCamera, dx: number, dy: number, b: Bounds): View {
  const d = screenToWorldDelta(cam, dx, dy);
  return clampView({ ...v, cx: v.cx - d.x, cy: v.cy - d.y }, b);
}

/** (sx, sy) ekran noktasının altındaki dünya noktası sabit kalacak biçimde yakınlaştırır. */
export function zoomAt(v: View, factor: number, sx: number, sy: number, w: number, h: number, b: Bounds): View {
  const cam = makeWorldCamera(v.scale);
  applyView(cam, v, w, h);
  const world = cam.unproject(sx, sy, 0);
  const scale = clamp(v.scale * factor, SCALE_MIN, SCALE_MAX);
  cam.scale = scale; cam.ox = 0; cam.oy = 0;
  const c0 = cam.project(v.cx, v.cy, 0);
  cam.ox = w / 2 - c0.x; cam.oy = h / 2 - c0.y;
  const q = cam.project(world.x, world.y, 0);
  const d = screenToWorldDelta(cam, sx - q.x, sy - q.y);
  return clampView({ scale, cx: v.cx - d.x, cy: v.cy - d.y }, b);
}

export function centerOn(v: View, x: number, y: number, b: Bounds): View { return clampView({ ...v, cx: x, cy: y }, b); }

/** Tüm haritayı ekrana sığdıran ölçek (en küçük ölçek sınırına kıstırılır). */
export function fitScaleFor(b: Bounds, w: number, h: number): number {
  const cam = makeWorldCamera(1);
  const xs: number[] = [], ys: number[] = [];
  for (const [x, y] of [[b.minX, b.minY], [b.maxX, b.minY], [b.minX, b.maxY], [b.maxX, b.maxY]]) { const p = cam.project(x, y, 0); xs.push(p.x); ys.push(p.y); }
  const sw = Math.max(...xs) - Math.min(...xs), sh = Math.max(...ys) - Math.min(...ys);
  return clamp(Math.min(w / (sw + 2), h / (sh + 2)), SCALE_MIN, SCALE_MAX);
}

/* ───────────── Jest: iki parmakla yakınlaştırma ───────────── */

export interface PinchState { d: number; mx: number; my: number }
export const pinchOf = (a: { x: number; y: number }, b: { x: number; y: number }): PinchState =>
  ({ d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 });
/** Önceki ve şimdiki iki parmak durumundan yakınlaştırma çarpanı ve orta nokta kayması. */
export function pinchStep(prev: PinchState, cur: PinchState): { factor: number; dx: number; dy: number } {
  return { factor: prev.d > 1 ? cur.d / prev.d : 1, dx: cur.mx - prev.mx, dy: cur.my - prev.my };
}
/** Fare tekerleği: aşağı = uzaklaş. */
export const wheelFactor = (deltaY: number, deltaMode = 0): number => Math.exp(-(deltaMode === 1 ? deltaY * 16 : deltaY) * 0.0016);

/* ───────────── Görünürlük ve çizim sırası ───────────── */

export interface ScreenBox { x0: number; y0: number; x1: number; y1: number }

/** Parselin (yapısı dahil) ekran sınırlayıcı kutusu. */
export function plotScreenBox(cam: IsoCamera, p: Placed): ScreenBox {
  const r = p.rect, top = buildingHeight(p.plot.kind, p.plot.level) + 2.4;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y, z] of [[r.x, r.y, top], [r.x + r.w, r.y, top], [r.x, r.y + r.h, 0], [r.x + r.w, r.y + r.h, 0], [r.x, r.y, 0], [r.x + r.w, r.y, 0], [r.x, r.y + r.h, top], [r.x + r.w, r.y + r.h, top]]) {
    const s = cam.project(x, y, z);
    x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y);
  }
  return { x0, y0, x1, y1 };
}

/** Yalnızca ekrana (pay ile) değen parseller. */
export function visiblePlots(cam: IsoCamera, placed: readonly Placed[], w: number, h: number, margin = CULL_MARGIN): Placed[] {
  return placed.filter(p => {
    const b = plotScreenBox(cam, p);
    return b.x1 >= -margin && b.x0 <= w + margin && b.y1 >= -margin && b.y0 <= h + margin;
  });
}
/** Uzaktan yakına (sonra çizilen kameraya yakındır). */
export function drawOrder(cam: IsoCamera, placed: readonly Placed[]): Placed[] {
  return placed.slice().sort((a, b) => cam.depth(a.cx, a.cy) - cam.depth(b.cx, b.cy));
}
/** Görünür 4'lü kareler (yol zemini için). */
export function visibleBlocks(placed: readonly Placed[]): BlockKey[] {
  const seen = new Map<string, BlockKey>();
  for (const p of placed) { const k = blockOf(p.plot.gx, p.plot.gy); seen.set(k.bx + ',' + k.by, k); }
  return [...seen.values()];
}

/* ───────────── Dokunma → parsel ───────────── */

/** Önce yapıya (yüksekliği hesaba katarak, yakından uzağa), sonra zemine bakar. Boş yere dokunulursa null. */
export function hitPlot(cam: IsoCamera, placed: readonly Placed[], sx: number, sy: number): Placed | null {
  const near = drawOrder(cam, placed).reverse();
  for (const p of near) {
    if (p.plot.kind === 'empty') continue;
    const hgt = buildingHeight(p.plot.kind, p.plot.level);
    const inner = { x: p.rect.x + 0.9, y: p.rect.y + 0.9, w: p.rect.w - 1.8, h: p.rect.h - 1.8 };
    for (const z of [hgt * 0.25, hgt * 0.6, hgt + 0.5]) {
      const w = cam.unproject(sx, sy, z);
      if (rectHas(inner, w.x, w.y)) return p;
    }
  }
  const g = cam.unproject(sx, sy, 0);
  for (const p of near) if (rectHas(p.rect, g.x, g.y)) return p;
  return null;
}

/* ───────────── Zemin ayrıntıları (tohumdan, her karede aynı) ───────────── */

export interface Blotch { u: number; v: number; r: number; tone: 0 | 1 | 2 }
export interface Tuft { u: number; v: number; kind: 'grass' | 'stone' | 'crack' }
export interface Ground { blotches: Blotch[]; tufts: Tuft[] }

function lcg(seed: number): () => number {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
}
/** Karo başına 2–3 yuvarlak leke + birkaç ot/taş/çatlak (satranç değil). */
export function groundDetails(seed: number): Ground {
  const r = lcg(seed);
  const nb = 2 + Math.floor(r() * 2), nt = 4 + Math.floor(r() * 4);
  const blotches: Blotch[] = Array.from({ length: nb }, () => ({ u: 0.12 + r() * 0.76, v: 0.12 + r() * 0.76, r: 0.14 + r() * 0.16, tone: Math.floor(r() * 3) as 0 | 1 | 2 }));
  const kinds: Tuft['kind'][] = ['grass', 'grass', 'stone', 'crack'];
  const tufts: Tuft[] = Array.from({ length: nt }, () => ({ u: 0.08 + r() * 0.84, v: 0.08 + r() * 0.84, kind: kinds[Math.floor(r() * kinds.length)] }));
  return { blotches, tufts };
}

/* ───────────── Seçim kartı için durum ───────────── */

export type PlotBadge = 'me' | 'land' | 'bot' | 'empty' | 'rebuilding';
export const plotBadge = (p: WorldPlot, now: number): PlotBadge =>
  p.kind === 'bot' && (p.rebuildUntil ?? 0) > now ? 'rebuilding' : p.kind;
export const rebuildLeftMs = (p: WorldPlot, now: number): number => Math.max(0, (p.rebuildUntil ?? 0) - now);
/** Yalnızca BOT parselinde ve rakip verisi varken saldırı düğmesi gösterilir. */
export const canShowAttack = (p: WorldPlot): boolean => p.kind === 'bot' && !!p.farm;
/** Kısa isim levhası: uzun isimleri keser (kullanıcı metni yalnızca düz metin olarak çizilir). */
export function shortName(name: string, max = 14): string {
  const t = [...name.trim()];
  return t.length <= max ? t.join('') : t.slice(0, max - 1).join('') + '…';
}

/* ───────────── Dinleyici temizliği ───────────── */

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Listenable = { addEventListener(type: string, fn: any, opts?: any): void; removeEventListener(type: string, fn: any, opts?: any): void };

/** Ekran kapanınca her şeyi geri alan toplayıcı. dispose() birden fazla çağrılabilir; biri hata verse diğerleri yine çalışır. */
export interface Disposer {
  add(fn: () => void): void;
  listen<E>(target: Listenable, type: string, fn: (e: E) => void, opts?: AddEventListenerOptions | boolean): void;
  dispose(): void;
  readonly disposed: boolean;
  readonly size: number;
}
export function createDisposer(): Disposer {
  const fns: (() => void)[] = [];
  let done = false;
  return {
    add(fn) { if (done) { fn(); return; } fns.push(fn); },
    listen(target, type, fn, opts) {
      const f = fn;
      if (done) return;
      target.addEventListener(type, f, opts);
      fns.push(() => target.removeEventListener(type, f, opts));
    },
    dispose() {
      if (done) return;
      done = true;
      for (const f of fns.splice(0).reverse()) { try { f(); } catch (e) { console.error(e); } }
    },
    get disposed() { return done; },
    get size() { return fns.length; },
  };
}
