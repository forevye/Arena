// ÜS EKRANINDAKİ ARSA KATMANI — saf geometri ve kamera mantığı (DOM/Canvas yok; `npm test` ile Node'da sınanır).
//
// Düzen: 16×16'lık ana ada, (0,0) numaralı parseldir. Diğer parseller aynı boyutta kare "plak"lardır ve aralarında
// PLOT_GAP birimlik boşluk (köprü/yol) bulunur. Parsel (gx, gy), dünya haritasındaki `w{gx}_{gy}` ile AYNIDIR;
// yani burada ikinci bir arazi sistemi yoktur, yalnızca aynı veri farklı ölçekte çizilir.
//
//   parsel (gx, gy) plağı:  x ∈ [gx·PITCH, gx·PITCH + ISLAND)   y ∈ [gy·PITCH, gy·PITCH + ISLAND)
import type { IsoCamera } from '../../iso/camera';
import { GRID_W, type FarmBounds } from '../../../shared/rules/farm';
import { ZOOM_MAX, fitScale, type View } from '../../app/pure/farmview';

/** Ana adanın (ve her parselin) kenar uzunluğu — çizim ızgarası birimi. */
export const ISLAND = GRID_W;
/** Parseller arası boşluk: sahip olunan komşuları bağlayan köprü bu aralığa çizilir. */
export const PLOT_GAP = 2;
export const PLOT_PITCH = ISLAND + PLOT_GAP;
/** Üs ekranında en uzak görünüm (sığdırma ölçeğinin katı): yaklaşık 3×3 parsel görünür. */
export const TERRITORY_ZOOM_MIN = 0.3;
/** Kamera merkezi bu parsel sayısından öteye gidemez (canClaimLand ile aynı sınır). */
export const TERRITORY_LIMIT = 1_000_000;
/** Bir karede çizilecek en çok parsel: uzaklaştırma sınırı bunu zaten korur, bu yalnızca sigortadır. */
export const MAX_VISIBLE_CELLS = 220;

export interface PlotCell { gx: number; gy: number }
export interface PlotBox { x: number; y: number; w: number; d: number }

export const cellId = (gx: number, gy: number): string => `w${gx}_${gy}`;
export const plotBox = (gx: number, gy: number): PlotBox => ({ x: gx * PLOT_PITCH, y: gy * PLOT_PITCH, w: ISLAND, d: ISLAND });
export const plotCenter = (gx: number, gy: number): { x: number; y: number } => ({ x: gx * PLOT_PITCH + ISLAND / 2, y: gy * PLOT_PITCH + ISLAND / 2 });

/** Üs dünyasındaki bir noktanın bulunduğu parsel hücresi; `onSlab` nokta plağın üzerindeyse (boşlukta değilse) doğrudur. */
export function plotCellAt(x: number, y: number): PlotCell & { onSlab: boolean } {
  const gx = Math.floor(x / PLOT_PITCH), gy = Math.floor(y / PLOT_PITCH);
  const lx = x - gx * PLOT_PITCH, ly = y - gy * PLOT_PITCH;
  return { gx, gy, onSlab: lx < ISLAND && ly < ISLAND };
}

/** Ana adanın merkezi (kamera "eve dön" noktası). */
export const islandCenter = (bounds: FarmBounds): { x: number; y: number } => ({ x: (bounds.min + bounds.max) / 2, y: (bounds.min + bounds.max) / 2 });

/** Serbest kamera: yakınlaşma aralığı geniş, merkez neredeyse sınırsız. Yapı yerleştirme kuralları ayrıca `snapPlacement` ile korunur. */
export function clampOpenView(v: View, cam: IsoCamera, viewW: number, bounds: FarmBounds): View {
  const fit = fitScale(cam, viewW, bounds);
  const scale = Math.min(fit * ZOOM_MAX, Math.max(fit * TERRITORY_ZOOM_MIN, v.scale));
  const lim = TERRITORY_LIMIT * PLOT_PITCH;
  const safe = (n: number): number => (Number.isFinite(n) ? Math.min(lim, Math.max(-lim, n)) : 0);
  return { scale, cx: safe(v.cx), cy: safe(v.cy) };
}

/** Tüm komşu parsellerin göründüğü "genel bakış": ada merkezde, en uzak yakınlıkta. */
export function overviewView(cam: IsoCamera, viewW: number, bounds: FarmBounds): View {
  const c = islandCenter(bounds);
  return { scale: fitScale(cam, viewW, bounds) * TERRITORY_ZOOM_MIN * 1.15, cx: c.x, cy: c.y };
}

/** Kamera üsten uzaklaştı mı? (Üssüme dön düğmesi bunun için görünür.) */
export function isAwayFromHome(v: View, cam: IsoCamera, viewW: number, bounds: FarmBounds): boolean {
  const c = islandCenter(bounds), fit = fitScale(cam, viewW, bounds);
  return Math.hypot(v.cx - c.x, v.cy - c.y) > ISLAND * 0.7 || v.scale < fit * 0.8;
}

/**
 * Ekranda görünen (veya az sonra görünecek) parsel hücreleri. Önce ekran köşelerinden hücre aralığı bulunur,
 * sonra her plağın ekrandaki sınır kutusu ekranla kesişiyor mu diye bakılır. `margin` piksel payı (yükseklik/etiket için).
 * Sonuç uzaktan yakına (boyama sırası) dizilidir.
 */
export function visibleCells(cam: IsoCamera, w: number, h: number, margin = 40): PlotCell[] {
  const corners = [cam.unproject(-margin, -margin), cam.unproject(w + margin, -margin), cam.unproject(w + margin, h + margin), cam.unproject(-margin, h + margin)];
  const xs = corners.map(c => c.x), ys = corners.map(c => c.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  if (![minX, maxX, minY, maxY].every(Number.isFinite)) return [];
  const gx0 = Math.ceil((minX - ISLAND) / PLOT_PITCH), gx1 = Math.floor(maxX / PLOT_PITCH);
  const gy0 = Math.ceil((minY - ISLAND) / PLOT_PITCH), gy1 = Math.floor(maxY / PLOT_PITCH);
  const out: (PlotCell & { depth: number })[] = [];
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const b = plotBox(gx, gy);
      const pts = [cam.project(b.x, b.y), cam.project(b.x + b.w, b.y), cam.project(b.x + b.w, b.y + b.d), cam.project(b.x, b.y + b.d)];
      const px0 = Math.min(...pts.map(p => p.x)), px1 = Math.max(...pts.map(p => p.x));
      const py0 = Math.min(...pts.map(p => p.y)), py1 = Math.max(...pts.map(p => p.y));
      if (px1 < -margin || px0 > w + margin || py1 < -margin || py0 > h + margin) continue;
      out.push({ gx, gy, depth: cam.depth(b.x + b.w / 2, b.y + b.d / 2) });
    }
  }
  out.sort((a, b) => a.depth - b.depth);
  return out.slice(0, MAX_VISIBLE_CELLS).map(({ gx, gy }) => ({ gx, gy }));
}

/**
 * Büyütülmüş "yerel kamera": yerel (u,v,w) koordinatı, dünyadaki (ox + f·u, oy + f·v, f·w) noktasına denk gelir.
 * Dünya haritasının 4×4'lük parsel çizimi (zemin, yapı, işaretler) hiçbir değişiklik yapmadan 16×16'lık plağa uygulanır.
 */
export function localCamera(base: IsoCamera, ox: number, oy: number, f: number): IsoCamera {
  const k = base.clone();
  k.scale = base.scale * f;
  k.ox = 0; k.oy = 0;
  const p = base.project(ox, oy, 0);
  k.ox = p.x; k.oy = p.y;     // yerel (0,0,0) → dünya (ox,oy,0)
  return k;
}

/** İki bitişik parseli bağlayan köprü şeridi (dünya birimi), `dir`: 0=+x, 1=+y komşuya doğru. */
export function bridgeBox(gx: number, gy: number, dir: 0 | 1): PlotBox {
  const b = plotBox(gx, gy), half = 1.3, mid = ISLAND / 2;
  return dir === 0 ? { x: b.x + ISLAND, y: b.y + mid - half, w: PLOT_GAP, d: half * 2 } : { x: b.x + mid - half, y: b.y + ISLAND, w: half * 2, d: PLOT_GAP };
}
