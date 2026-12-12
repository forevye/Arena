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

export const ZOOM_MIN = 0.85;     // sığdırma ölçeğinin katı: tüm yapı alanı ekrana sığar
export const ZOOM_DEFAULT = 1.4; // açılış yakınlığı: yapılar ayrıntı görünecek kadar büyük, kaydırarak gezilir
export const ZOOM_MAX = 3.2;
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

export function clampView(v: View, cam: IsoCamera, viewW: number, bounds: FarmBounds = farmBounds()): View {
  const fit = fitScale(cam, viewW, bounds);
  const scale = Math.min(fit * ZOOM_MAX, Math.max(fit * ZOOM_MIN, v.scale));
  const lo = bounds.min - 1.5, hi = bounds.max + 1.5;
  return { scale, cx: Math.min(hi, Math.max(lo, v.cx)), cy: Math.min(hi, Math.max(lo, v.cy)) };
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

/** Yerleştirme: zemin noktası → yapının sol-üst karesi. Yapı alanı içine kıstırılır. */
export function snapPlacement(kind: BuildingInst['kind'], wx: number, wy: number, rot: 0 | 1 = 0, bounds: FarmBounds = farmBounds()): { x: number; y: number } {
  const f = footprint({ kind, x: 0, y: 0, rot });
  const x = Math.round(wx - f.w / 2), y = Math.round(wy - f.d / 2);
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
