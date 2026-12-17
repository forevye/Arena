// Genişleyen üs görünümünün SAF mantığı (DOM yok, `npm test` ile Node'da sınanır):
//   • kameradan görünür parseller (yalnızca ekran + tampon üretilir/çizilir),
//   • ayrıntı düzeyi (LOD), etiket demiri ve çakışma eleme,
//   • parsel paneli modeli (fiyat/koşul metni kural katmanından gelir; arayüz fiyat hesaplamaz),
//   • "Üssüme Dön" düğmesinin gösterim koşulu.
import type { IsoCamera, Pt } from '../../iso/camera';
import type { SaveData } from '../../../shared/types';
import type { LandDevelopment } from '../../../shared/contract/v3';
import { LAND_DEVELOPMENTS, landOffer, worldPlotAt } from '../../../shared/world';
import { PLOT_CELLS, plotId } from '../../../shared/world/plots';
import type { View } from './farmview';

/* ───────────── Ayrıntı düzeyi ───────────── */

export type Lod = 'detail' | 'medium' | 'far';
/** `cam.scale` = piksel / hücre. Bu eşiklerin üstünde hücre ayrıntısı, altında düz parsel çizimi kullanılır. */
export const LOD_DETAIL_MIN = 14;
export const LOD_MEDIUM_MIN = 7;
export const lodFor = (scale: number): Lod => scale >= LOD_DETAIL_MIN ? 'detail' : scale >= LOD_MEDIUM_MIN ? 'medium' : 'far';

/** Tek karede en fazla kaç parsel işlenir (aşırı uzaklaştırmada bile bütçe sabit kalır). */
export const MAX_VISIBLE_PLOTS = 260;

/* ───────────── Parsel ↔ ekran ───────────── */

export interface PlotRef { gx: number; gy: number }

/** Parselin ekrandaki dört köşesi (elmas): sol-üst, sağ-üst, sağ-alt, sol-alt hücre köşeleri. */
export function plotCorners(cam: IsoCamera, gx: number, gy: number): [Pt, Pt, Pt, Pt] {
  const x0 = gx * PLOT_CELLS, y0 = gy * PLOT_CELLS, x1 = x0 + PLOT_CELLS, y1 = y0 + PLOT_CELLS;
  return [cam.project(x0, y0, 0), cam.project(x1, y0, 0), cam.project(x1, y1, 0), cam.project(x0, y1, 0)];
}

/** Ekran noktasının altındaki parsel. */
export function plotAtScreen(cam: IsoCamera, sx: number, sy: number): PlotRef {
  const g = cam.unproject(sx, sy, 0);
  return { gx: Math.floor(g.x / PLOT_CELLS) + 0, gy: Math.floor(g.y / PLOT_CELLS) + 0 };
}

/**
 * Ekran dikdörtgenini (artı `margin` piksel tampon) kesen parseller; görüntü merkezine yakın olanlar önce gelir.
 * Yalnızca bunlar üretilir/çizilir: dünya tek seferde belleğe alınmaz.
 */
export function visiblePlots(cam: IsoCamera, w: number, h: number, margin = 0, cap = MAX_VISIBLE_PLOTS): PlotRef[] {
  const corners = [cam.unproject(-margin, -margin, 0), cam.unproject(w + margin, -margin, 0), cam.unproject(w + margin, h + margin, 0), cam.unproject(-margin, h + margin, 0)];
  const gx0 = Math.floor(Math.min(...corners.map(c => c.x)) / PLOT_CELLS), gx1 = Math.floor(Math.max(...corners.map(c => c.x)) / PLOT_CELLS);
  const gy0 = Math.floor(Math.min(...corners.map(c => c.y)) / PLOT_CELLS), gy1 = Math.floor(Math.max(...corners.map(c => c.y)) / PLOT_CELLS);
  const center = cam.unproject(w / 2, h / 2, 0), cgx = center.x / PLOT_CELLS - 0.5, cgy = center.y / PLOT_CELLS - 0.5;
  const out: (PlotRef & { d: number })[] = [];
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
    const c = plotCorners(cam, gx, gy);
    const minX = Math.min(c[0].x, c[1].x, c[2].x, c[3].x), maxX = Math.max(c[0].x, c[1].x, c[2].x, c[3].x);
    const minY = Math.min(c[0].y, c[1].y, c[2].y, c[3].y), maxY = Math.max(c[0].y, c[1].y, c[2].y, c[3].y);
    if (maxX < -margin || minX > w + margin || maxY < -margin || minY > h + margin) continue;
    out.push({ gx: gx + 0, gy: gy + 0, d: Math.hypot(gx - cgx, gy - cgy) });
  }
  out.sort((a, b) => a.d - b.d || a.gy - b.gy || a.gx - b.gx);
  return out.slice(0, cap).map(({ gx, gy }) => ({ gx, gy }));
}

/** Çokgeni dikdörtgene kırpar (Sutherland–Hodgman). */
function clipRect(poly: readonly Pt[], x0: number, y0: number, x1: number, y1: number): Pt[] {
  const edges: { inside: (p: Pt) => boolean; cut: (a: Pt, b: Pt) => Pt }[] = [
    { inside: p => p.x >= x0, cut: (a, b) => ({ x: x0, y: a.y + (b.y - a.y) * (x0 - a.x) / (b.x - a.x) }) },
    { inside: p => p.x <= x1, cut: (a, b) => ({ x: x1, y: a.y + (b.y - a.y) * (x1 - a.x) / (b.x - a.x) }) },
    { inside: p => p.y >= y0, cut: (a, b) => ({ x: a.x + (b.x - a.x) * (y0 - a.y) / (b.y - a.y), y: y0 }) },
    { inside: p => p.y <= y1, cut: (a, b) => ({ x: a.x + (b.x - a.x) * (y1 - a.y) / (b.y - a.y), y: y1 }) },
  ];
  let out = [...poly];
  for (const e of edges) {
    const input = out; out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i], b = input[(i + 1) % input.length], ai = e.inside(a), bi = e.inside(b);
      if (ai && bi) out.push(b);
      else if (ai && !bi) out.push(e.cut(a, b));
      else if (!ai && bi) { out.push(e.cut(a, b)); out.push(b); }
    }
    if (!out.length) break;
  }
  return out;
}
const areaOf = (p: readonly Pt[]): number => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.y - b.x * a.y; } return Math.abs(s) / 2; };
const centroidOf = (p: readonly Pt[]): Pt => {
  let cx = 0, cy = 0, a2 = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = a.x * b.y - b.x * a.y; cx += (a.x + b.x) * c; cy += (a.y + b.y) * c; a2 += c; }
  if (Math.abs(a2) < 1e-6) return { x: p[0].x, y: p[0].y };
  return { x: cx / (3 * a2), y: cy / (3 * a2) };
};

/**
 * Etiket demiri: parselin EKRANDA GÖRÜNEN kısmının ağırlık merkezi. Parsel kenara taşsa bile etiket görünür kalır.
 * Görünen alan `minArea` pikselkareden küçükse null (etiket çizilmez).
 */
export function plotAnchor(cam: IsoCamera, gx: number, gy: number, w: number, h: number, pad = 0, minArea = 900): Pt | null {
  const clipped = clipRect(plotCorners(cam, gx, gy), pad, pad, w - pad, h - pad);
  if (clipped.length < 3 || areaOf(clipped) < minArea) return null;
  return centroidOf(clipped);
}

/* ───────────── Etiket çakışma elemesi ───────────── */

export interface LabelCand { id: string; x: number; y: number; w: number; h: number; priority: number }
export interface LabelBox extends LabelCand { left: number; top: number }
/** Öncelik sırasıyla yerleştirir; önceki bir etiketle (pad kadar payla) çakışan elenir. Üst sınır: `max`. */
export function placeLabels(cands: readonly LabelCand[], pad = 4, max = 48): LabelBox[] {
  const sorted = [...cands].sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : 1));
  const out: LabelBox[] = [];
  for (const c of sorted) {
    if (out.length >= max) break;
    const box: LabelBox = { ...c, left: c.x - c.w / 2, top: c.y - c.h / 2 };
    if (out.some(o => box.left < o.left + o.w + pad && box.left + box.w + pad > o.left && box.top < o.top + o.h + pad && box.top + box.h + pad > o.top)) continue;
    out.push(box);
  }
  return out;
}

/* ───────────── Parsel durumu (çizim + panel için tek tanım) ───────────── */

export type PlotLook = 'home' | 'owned' | 'buyable' | 'locked' | 'rival';
/**
 * Bir parselin görünüşü: `buyable` = boş + bitişik (satın alınabilir), `locked` = boş ama bitişik değil,
 * `rival` = bot ülkesi. `touches` adlı küme/işlev kural katmanıyla aynı bitişiklik tanımını kullanır.
 */
export function plotLook(kind: 'me' | 'land' | 'bot' | 'empty', adjacent: boolean): PlotLook {
  return kind === 'me' ? 'home' : kind === 'land' ? 'owned' : kind === 'bot' ? 'rival' : adjacent ? 'buyable' : 'locked';
}

/* ───────────── Parsel paneli modeli ───────────── */

export interface PlotPanelModel {
  id: string; gx: number; gy: number;
  look: PlotLook;
  title: string;
  /** Kısa durum/koşul satırı. */
  condition: string;
  /** Kuraldaki fiyat (yalnızca satın alınabilir/kilitli parsellerde). */
  price?: number;
  /** Eksik altın (>0 ise düğme kapalı, yazı kırmızı). */
  missing?: number;
  /** `SATIN AL` düğmesi etkin mi? */
  canBuy: boolean;
  reason?: string;
  tag?: 'BOT' | 'SEN';
  level?: number; trophies?: number;
  development?: { id: LandDevelopment; name: string; icon: string } | null;
  /** Rakip parsel bilgisi (saldırı akışı mevcut kurallarla yürür). */
  rival?: { name: string; farmId: string; power: number; rebuildUntil?: number };
}

export function plotPanelModel(save: SaveData, gx: number, gy: number, now: number): PlotPanelModel {
  const id = plotId(gx, gy), plot = worldPlotAt(save, gx, gy, now), coord = `${gx}, ${gy}`;
  const base = { id, gx, gy };
  if (plot.kind === 'me') return { ...base, look: 'home', title: plot.name || 'Üssüm', condition: 'Ana üssün', canBuy: false, tag: 'SEN', level: plot.level, trophies: plot.trophies };
  if (plot.kind === 'land') {
    const dev = plot.development ? LAND_DEVELOPMENTS.find(d => d.id === plot.development) : undefined;
    return {
      ...base, look: 'owned', title: 'Senin toprağın', canBuy: false,
      condition: dev ? `${dev.icon} ${dev.name} · yapı kurabilirsin` : 'Yapı ve dekor kurabilirsin · geliştirilebilir',
      development: dev ? { id: dev.id, name: dev.name, icon: dev.icon } : null,
    };
  }
  if (plot.kind === 'bot') {
    return {
      ...base, look: 'rival', title: plot.name || 'Rakip ülke', canBuy: false, tag: 'BOT', level: plot.level, trophies: plot.trophies,
      condition: plot.rebuildUntil && plot.rebuildUntil > now ? 'Yeniden inşa ediliyor' : 'Saldırıya açık',
      ...(plot.farm ? { rival: { name: plot.name, farmId: plot.farm.id, power: plot.farm.power, ...(plot.rebuildUntil ? { rebuildUntil: plot.rebuildUntil } : {}) } } : {}),
    };
  }
  const o = landOffer(save, id);
  const adjacent = o.adjacent;
  const title = plot.name && plot.name.trim() ? plot.name : 'Boş arazi';
  if (o.ok) return { ...base, look: 'buyable', title, condition: `Bitişik arazi · (${coord})`, price: o.cost, missing: 0, canBuy: true };
  if (!adjacent) return { ...base, look: 'locked', title, condition: 'Önce komşu araziyi satın al', price: o.cost, missing: o.missing, canBuy: false, reason: o.reason };
  if (o.missing > 0) return { ...base, look: 'buyable', title, condition: `${o.missing.toLocaleString('tr-TR')} altın eksik`, price: o.cost, missing: o.missing, canBuy: false, reason: o.reason };
  return { ...base, look: 'buyable', title, condition: o.reason ?? 'Şu an satın alınamıyor', price: o.cost, missing: 0, canBuy: false, reason: o.reason };
}

/* ───────────── "Üssüme Dön" ───────────── */

export const HOME_CENTER = PLOT_CELLS / 2;
/** Üs ekranın dışında ya da çok uzaklaşılmışsa "Üssüme Dön" düğmesi görünür. */
export function needsHomeButton(view: View, defaultScale: number): boolean {
  return Math.hypot(view.cx - HOME_CENTER, view.cy - HOME_CENTER) > 9 || view.scale < defaultScale * 0.5;
}
/** Üssüme dön: yakınlığı açılış ölçeğine, merkezi ana parselin ortasına (ya da verilen yapıya) getirir. */
export const homeView = (defaultScale: number, at: { x: number; y: number } = { x: HOME_CENTER, y: HOME_CENTER }): View => ({ scale: defaultScale, cx: at.x, cy: at.y });
