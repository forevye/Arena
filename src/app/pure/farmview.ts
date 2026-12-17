// Üs ekranının SAF (DOM'suz) mantığı: kamera görünümü, dokunma → yapı eşleme, yerleştirme, durum ve HUD modeli.
// Bu dosya tarayıcıya bağlı değildir; `npm test` ile Node'da test edilir.
import { IsoCamera, type Pt } from '../../iso/camera';
import type { BuildingInst, SaveData } from '../../../shared/types';
import { B } from '../../../shared/rules/data';
import {
  farmBounds, footprint, freeBuilders, isProducer, levelDef, stored, totalBuilders, walletCap, type FarmBounds,
} from '../../../shared/rules/farm';
import { chestReady, dailyStatus, freeChestReady, xpForNext } from '../../../shared/rules/progress';

/* ───────────── Kamera görünümü ───────────── */

/** `cx, cy`: ekranın ortasında görünen DÜNYA noktası. `scale`: piksel / ızgara karesi. */
export interface View { scale: number; cx: number; cy: number }

export const ZOOM_MIN = 0.26;     // sığdırma ölçeğinin katı: ≈ 3,5 parsel genişliği görünür (çevre araziler ve birkaç halka)
export const ZOOM_DEFAULT = 1.4; // açılış yakınlığı: yapılar ayrıntı görünecek kadar büyük, kaydırarak gezilir
export const ZOOM_MAX = 3.2;
/** Kameranın gidebileceği en uzak dünya koordinatı (hücre): 1 milyon parsel × 16 hücre. Sonsuz hissi verir, sayılar güvenli kalır. */
export const VIEW_LIMIT = 16_000_000;
/** Yapı alanını (artı kenar payı) ekran genişliğine sığdıran ölçek. */
export function fitScale(cam: IsoCamera, viewW: number, bounds: FarmBounds = farmBounds()): number {
  const unit = Math.abs(cam.cosYaw) + Math.abs(cam.sinYaw);   // 1 karenin ekranda kapladığı genişlik / scale
  return Math.max(8, viewW / (((bounds.max - bounds.min) + 3) * unit));
}

export const defaultView = (cam: IsoCamera, viewW: number, bounds: FarmBounds = farmBounds()): View => {
  const c = (bounds.min + bounds.max) / 2;
  return { scale: fitScale(cam, viewW, bounds) * ZOOM_DEFAULT, cx: c, cy: c };
};

/** Görünümü kameraya uygular (kamera ölçeği ve kaydırması). */
export function applyView(cam: IsoCamera, v: View, w: number, h: number): void {
  cam.scale = v.scale; cam.ox = 0; cam.oy = 0;
  const p = cam.project(v.cx, v.cy, 0);
  cam.ox = w / 2 - p.x; cam.oy = h / 2 - p.y;
}

/**
 * Ölçeği sınırlar; kaydırma ARTIK adayla sınırlı değildir (dört yöne de sonsuza yakın gidilir, "son duvar" yok).
 * `bounds` yalnızca yakınlaştırma aralığının ölçüsünü (ana adaya göre sığdırma ölçeği) belirler.
 */
export function clampView(v: View, cam: IsoCamera, viewW: number, bounds: FarmBounds = farmBounds()): View {
  const fit = fitScale(cam, viewW, bounds);
  const scale = Math.min(fit * ZOOM_MAX, Math.max(fit * ZOOM_MIN, Number.isFinite(v.scale) ? v.scale : fit * ZOOM_DEFAULT));
  const lim = (n: number): number => Number.isFinite(n) ? Math.min(VIEW_LIMIT, Math.max(-VIEW_LIMIT, n)) : 8;
  return { scale, cx: lim(v.cx), cy: lim(v.cy) };
}

/** Ekranda (dx, dy) piksel sürüklemenin karşılığı olan yeni görünüm. */
export function panBy(v: View, cam: IsoCamera, dx: number, dy: number, w: number, h: number): View {
  applyView(cam, v, w, h);
  const p = cam.unproject(w / 2 - dx, h / 2 - dy, 0);
  return { scale: v.scale, cx: p.x, cy: p.y };
}

/** (sx, sy) ekran noktasının altındaki dünya noktası sabit kalacak şekilde ölçeği değiştirir. */
export function zoomAt(v: View, cam: IsoCamera, newScale: number, sx: number, sy: number, w: number, h: number): View {
  applyView(cam, v, w, h);
  const wp = cam.unproject(sx, sy, 0);
  const rx = cam.rx(wp.x, wp.y) - (sx - w / 2) / newScale;
  const ry = cam.ry(wp.x, wp.y) - (sy - h / 2) / (newScale * cam.sinElev);
  return { scale: newScale, cx: rx * cam.cosYaw + ry * cam.sinYaw, cy: -rx * cam.sinYaw + ry * cam.cosYaw };
}

/* ───────────── Dokunma → yapı ───────────── */

function cross(o: Pt, a: Pt, b: Pt): number { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
/** Dışbükey zarf (monotone chain). */
export function convexHull(points: readonly Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const lo: Pt[] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const up: Pt[] = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return lo.concat(up);
}
export function pointInConvex(poly: readonly Pt[], x: number, y: number): boolean {
  if (poly.length < 3) return false;
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    if (c === 0) continue;
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s; else if (s !== sign) return false;
  }
  return true;
}

/** Yapının ekrandaki dokunma alanı (taban + yükseklik prizmasının zarfı). */
export function buildingHull(cam: IsoCamera, b: Pick<BuildingInst, 'kind' | 'x' | 'y' | 'rot'>, height: number): Pt[] {
  const f = footprint(b);
  const pts: Pt[] = [];
  for (const z of [0, height]) for (const [x, y] of [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.d], [f.x, f.y + f.d]]) pts.push(cam.project(x, y, z));
  return convexHull(pts);
}

/** Boyama sırası anahtarı: büyük = kameraya yakın = sonra çizilir. */
export const depthKey = (cam: IsoCamera, b: Pick<BuildingInst, 'kind' | 'x' | 'y' | 'rot'>): number => {
  const f = footprint(b);
  return cam.depth(f.x + f.w / 2, f.y + f.d / 2);
};

/** (sx, sy) noktasındaki en öndeki yapıyı bulur. `heightOf` yapının dünya yüksekliğini verir. */
export function pickBuilding(cam: IsoCamera, buildings: readonly BuildingInst[], sx: number, sy: number, heightOf: (b: BuildingInst) => number): BuildingInst | null {
  let best: BuildingInst | null = null, bestKey = -Infinity;
  for (const b of buildings) {
    if (!pointInConvex(buildingHull(cam, b, heightOf(b)), sx, sy)) continue;
    const k = depthKey(cam, b);
    if (k > bestKey) { best = b; bestKey = k; }
  }
  return best;
}

/** Ekran noktasının zemindeki kare koordinatı (tam sayıya yuvarlanmamış). */
export const groundPoint = (cam: IsoCamera, sx: number, sy: number): Pt => cam.unproject(sx, sy, 0);

/**
 * Yerleştirme: zemin noktası → yapının sol-üst karesi (ızgaraya oturur).
 * Satın alınmış arazi yoksa yapı alanına kıstırılır (eski davranış); arazi varsa kıstırma YOKTUR: yer geçerli değilse
 * önizleme kırmızı görünür ve onaylanamaz (parsel sınırları `canPlace` ile denetlenir).
 */
export function snapPlacement(kind: BuildingInst['kind'], wx: number, wy: number, rot: 0 | 1 = 0, bounds: FarmBounds = farmBounds()): { x: number; y: number } {
  const f = footprint({ kind, x: 0, y: 0, rot });
  const x = Math.round(wx - f.w / 2), y = Math.round(wy - f.d / 2);
  if (bounds.land) return { x, y };
  return {
    x: Math.min(bounds.max - f.w, Math.max(bounds.min, x)),
    y: Math.min(bounds.max - f.d, Math.max(bounds.min, y)),
  };
}

/* ───────────── Yapı durumu ───────────── */

export interface BuildStatus { phase: 'idle' | 'building' | 'upgrading'; frac: number; leftSec: number; toLevel: number }
export function buildStatus(b: Pick<BuildingInst, 'level' | 'upgrading'>, now: number): BuildStatus {
  const u = b.upgrading;
  if (!u) return { phase: 'idle', frac: 1, leftSec: 0, toLevel: b.level };
  const total = Math.max(1, u.endsAt - u.startedAt);
  return {
    phase: b.level < 1 ? 'building' : 'upgrading',
    frac: Math.min(1, Math.max(0, (now - u.startedAt) / total)),
    leftSec: Math.max(0, Math.ceil((u.endsAt - now) / 1000)),
    toLevel: u.toLevel,
  };
}

/** Üretim yapısının baloncuğu: dolu oranı ve gösterilip gösterilmeyeceği. */
export function producerBubble(b: BuildingInst, now: number): { show: boolean; amount: number; frac: number; full: boolean } {
  if (!isProducer(b.kind) || b.level < 1 || b.upgrading) return { show: false, amount: 0, frac: 0, full: false };
  const cap = levelDef(b.kind, b.level).capacity ?? 0;
  const amount = Math.floor(stored(b, now));
  const frac = cap > 0 ? Math.min(1, amount / cap) : 0;
  return { show: amount >= Math.max(1, Math.ceil(cap * 0.05)), amount, frac, full: frac >= 0.999 };
}

/* ───────────── HUD modeli ───────────── */

export interface HudModel {
  level: number; name: string; xpFrac: number; trophies: number;
  builders: { free: number; total: number };
  gold: { value: number; cap: number; frac: number };
  essence: number; gems: number;
  rewardsReady: boolean;
}

export function hudModel(save: SaveData, now: number): HudModel {
  const cap = walletCap(save);
  return {
    level: save.profile.level, name: save.profile.name,
    xpFrac: Math.min(1, save.profile.xp / Math.max(1, xpForNext(save.profile.level))),
    trophies: save.res.trophies,
    builders: { free: freeBuilders(save), total: totalBuilders(save) },
    gold: { value: save.res.gold, cap, frac: cap > 0 ? Math.min(1, save.res.gold / cap) : 0 },
    essence: save.res.essence, gems: save.res.gems,
    rewardsReady: save.chests.some(c => !!c && chestReady(c, now)) || freeChestReady(save, now) || dailyStatus(save, now).canClaim
      || save.quests.list.some(q => !q.claimed && q.progress >= (B.quests.find(d => d.id === q.id)?.goal ?? Infinity)),
  };
}

/* ───────────── Yürüme ızgarası ve yol bulma (canlılar için) ───────────── */

/** Yapı alanı içindeki her kare: 1 = yürünemez (bina, duvar, inşaat alanı). Kare (cx, cy) dünya [cx, cx+1) × [cy, cy+1) aralığıdır. */
export interface WalkGrid { min: number; max: number; size: number; blocked: Uint8Array }

/** `reserved`: yapı olmasa da yürünemeyen dikdörtgenler (ör. açık tarla alanı). */
export function buildWalkGrid(buildings: readonly Pick<BuildingInst, 'kind' | 'x' | 'y' | 'rot'>[], bounds: FarmBounds = farmBounds(), reserved: readonly { x: number; y: number; w: number; d: number }[] = []): WalkGrid {
  const size = bounds.max - bounds.min;
  const g: WalkGrid = { min: bounds.min, max: bounds.max, size, blocked: new Uint8Array(size * size) };
  for (const r of reserved) {
    for (let y = r.y; y < r.y + r.d; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (cellInGrid(g, x, y)) g.blocked[(y - g.min) * size + (x - g.min)] = 1;
    }
  }
  for (const b of buildings) {
    const f = footprint(b);
    for (let y = f.y; y < f.y + f.d; y++) for (let x = f.x; x < f.x + f.w; x++) {
      if (cellInGrid(g, x, y)) g.blocked[(y - g.min) * size + (x - g.min)] = 1;
    }
  }
  return g;
}
export const cellInGrid = (g: WalkGrid, cx: number, cy: number): boolean => cx >= g.min && cy >= g.min && cx < g.max && cy < g.max;
export const cellBlocked = (g: WalkGrid, cx: number, cy: number): boolean => !cellInGrid(g, cx, cy) || g.blocked[(cy - g.min) * g.size + (cx - g.min)] === 1;
export const cellOf = (wx: number, wy: number): Pt => ({ x: Math.floor(wx), y: Math.floor(wy) });
export const cellCenter = (c: Pt): Pt => ({ x: c.x + 0.5, y: c.y + 0.5 });

const NEIGH: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Köşeden kesmeyen 8 yönlü A*. Başlangıç karesi yürünemez olsa bile çıkış yapılabilir. Hedef yürünemezse ya da erişilemezse null.
 *  Dönen yol başlangıç hariç kare MERKEZLERİDİR (başlangıç = hedef ise boş dizi). */
export function findPath(g: WalkGrid, from: Pt, to: Pt): Pt[] | null {
  const s = cellOf(from.x, from.y), e = cellOf(to.x, to.y);
  if (cellBlocked(g, e.x, e.y)) return null;
  if (!cellInGrid(g, s.x, s.y)) return null;
  if (s.x === e.x && s.y === e.y) return [];
  const n = g.size, idx = (x: number, y: number): number => (y - g.min) * n + (x - g.min);
  const gs = new Float64Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), closed = new Uint8Array(n * n);
  const open: { i: number; f: number }[] = [];
  const hf = (x: number, y: number): number => { const dx = Math.abs(x - e.x), dy = Math.abs(y - e.y); return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy); };
  gs[idx(s.x, s.y)] = 0; open.push({ i: idx(s.x, s.y), f: hf(s.x, s.y) });
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[bi].f || (open[k].f === open[bi].f && open[k].i < open[bi].i)) bi = k;
    const cur = open.splice(bi, 1)[0];
    if (closed[cur.i]) continue;
    closed[cur.i] = 1;
    const cx = g.min + (cur.i % n), cy = g.min + Math.floor(cur.i / n);
    if (cx === e.x && cy === e.y) {
      const out: Pt[] = [];
      for (let i = cur.i; i !== idx(s.x, s.y); i = prev[i]) out.push(cellCenter({ x: g.min + (i % n), y: g.min + Math.floor(i / n) }));
      return out.reverse();
    }
    for (const [dx, dy] of NEIGH) {
      const nx = cx + dx, ny = cy + dy;
      if (cellBlocked(g, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (cellBlocked(g, cx + dx, cy) || cellBlocked(g, cx, cy + dy))) continue;   // köşeden kesme yok
      const ni = idx(nx, ny);
      if (closed[ni]) continue;
      const ng = gs[cur.i] + (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
      if (ng < gs[ni]) { gs[ni] = ng; prev[ni] = cur.i; open.push({ i: ni, f: ng + hf(nx, ny) }); }
    }
  }
  return null;
}

/** Başlangıç karesinden yürünerek ulaşılabilen tüm serbest kareler (başlangıç dahil, yürünebilirse). */
export function reachableCells(g: WalkGrid, from: Pt): Pt[] {
  const s = cellOf(from.x, from.y), n = g.size, seen = new Uint8Array(n * n), out: Pt[] = [], q: Pt[] = [];
  if (!cellInGrid(g, s.x, s.y)) return out;
  seen[(s.y - g.min) * n + (s.x - g.min)] = 1; q.push(s);
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (!cellBlocked(g, c.x, c.y)) out.push(c);
    for (const [dx, dy] of NEIGH) {
      const nx = c.x + dx, ny = c.y + dy;
      if (cellBlocked(g, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (cellBlocked(g, c.x + dx, c.y) || cellBlocked(g, c.x, c.y + dy))) continue;
      const i = (ny - g.min) * n + (nx - g.min);
      if (seen[i]) continue;
      seen[i] = 1; q.push({ x: nx, y: ny });
    }
  }
  return out;
}

/** (wx, wy) noktasına en yakın yürünebilir kare (halka halka arar). Hiç yoksa null. */
export function nearestFreeCell(g: WalkGrid, wx: number, wy: number): Pt | null {
  const c = cellOf(wx, wy);
  for (let r = 0; r <= g.size; r++) {
    let best: Pt | null = null, bd = Infinity;
    for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) {
      if (Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) !== r || cellBlocked(g, x, y)) continue;
      const d = Math.hypot(x + 0.5 - wx, y + 0.5 - wy);
      if (d < bd || (d === bd && best && (y < best.y || (y === best.y && x < best.x)))) { best = { x, y }; bd = d; }
    }
    if (best) return best;
  }
  return null;
}

/** Yapının dört yanındaki (köşeler dahil) serbest kareler: işçinin duracağı yerler. */
export function standCellsAround(g: WalkGrid, f: { x: number; y: number; w: number; d: number }): Pt[] {
  const out: Pt[] = [];
  for (let y = f.y - 1; y <= f.y + f.d; y++) for (let x = f.x - 1; x <= f.x + f.w; x++) {
    if (x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.d) continue;
    if (!cellBlocked(g, x, y)) out.push({ x, y });
  }
  return out;
}

/** Izgaranın parmak izi: yapılar değişmedikçe aynı kalır (yeniden hesaplamayı atlamak için). */
export const walkSignature = (buildings: readonly Pick<BuildingInst, 'kind' | 'x' | 'y' | 'rot'>[], bounds: FarmBounds): string =>
  `${bounds.min}-${bounds.max}|` + buildings.map(b => `${b.kind[0]}${b.x},${b.y},${b.rot ?? 0}`).sort().join(';');

/* ───────────── Dokunma: yapı seçimi canlılardan bağımsızdır ───────────── */

export interface TapResult<C> { building: BuildingInst | null; creature: C | null }
/** Bir dokunuşun iki sonucu AYRI hesaplanır: canlıya dokunmak yapı seçmeyi/taşımayı asla engellemez. */
export function resolveTap<C>(
  cam: IsoCamera, buildings: readonly BuildingInst[], sx: number, sy: number,
  heightOf: (b: BuildingInst) => number, pickCreature: (sx: number, sy: number) => C | null,
): TapResult<C> {
  return { building: pickBuilding(cam, buildings, sx, sy, heightOf), creature: pickCreature(sx, sy) };
}
