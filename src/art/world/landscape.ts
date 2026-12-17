// Üs çevresindeki SINIRSIZ arazi: parsel zeminleri (LOD'lu), yabani doğa / rakip kaleleri ve ekran-uzayı rozetleri.
// Işık sol-üsttedir (gölgeler sağ-altta); malzeme dili ana üsle aynıdır: çim, toprak, taş, ahşap.
// Yalnızca görünür parseller çizilir (çağıran `visiblePlots` ile süzer). Hiçbir dış varlık kullanılmaz: her şey kodla çizilir.
import type { ThemeId } from '../../../shared/types';
import type { FarmSeason, WorldStyle } from '../../../shared/contract/v3';
import type { IsoCamera, Pt } from '../../iso/camera';
import { alpha, darken, lighten, mix, poly, roundRectPath } from '../../iso/draw';
import { PLOT_CELLS } from '../../../shared/world/plots';
import { placeLabels, plotAnchor, plotCorners, type LabelCand, type Lod, type PlotLook } from '../../app/pure/landview';
import { drawFarmGround, hash2 } from './terrain';
import { INK_G, worldTheme } from './theme';
import type { SceneryItem, SceneryKind } from './types';

type Ctx = CanvasRenderingContext2D;

export interface LandPlot { gx: number; gy: number; look: PlotLook; name?: string; level?: number }
export interface LandStyle { theme: ThemeId; style: WorldStyle; season: FarmSeason }

const plotSeed = (gx: number, gy: number): number => hash2(gx * 7 + 3, gy * 13 + 5);
const originOf = (p: { gx: number; gy: number }): { x: number; y: number } => ({ x: p.gx * PLOT_CELLS, y: p.gy * PLOT_CELLS });

/* ───────────── Zemin ───────────── */

/** Parselin görünüşüne göre zemin üstü ton (sahipli: yok; satın alınabilir: sıcak ışık; kilitli: sisli; rakip: kızıl). */
function tintOf(look: PlotLook): string | null {
  switch (look) {
    case 'buyable': return alpha('#FFE9A8', 0.12);
    case 'locked': return alpha('#1B2440', 0.30);
    case 'rival': return alpha('#7A1530', 0.26);
    default: return null;
  }
}

function plotBorder(ctx: Ctx, q: readonly Pt[], look: PlotLook, k: number): void {
  if (look === 'home') return;   // ana üsün kendi rün çerçevesi var
  ctx.save();
  ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y); ctx.closePath();
  ctx.lineJoin = 'round';
  if (look === 'owned') { ctx.strokeStyle = alpha('#FFE27A', 0.7); ctx.lineWidth = Math.max(1.4, k * 0.06); ctx.stroke(); }
  else if (look === 'buyable') { ctx.setLineDash([Math.max(7, k * 0.5), Math.max(5, k * 0.34)]); ctx.strokeStyle = alpha('#FFD35C', 0.95); ctx.lineWidth = Math.max(1.8, k * 0.08); ctx.stroke(); }
  else if (look === 'rival') { ctx.strokeStyle = alpha('#B02A48', 0.95); ctx.lineWidth = Math.max(1.8, k * 0.08); ctx.stroke(); }
  else { ctx.setLineDash([Math.max(5, k * 0.3), Math.max(6, k * 0.4)]); ctx.strokeStyle = alpha('#FFFFFF', 0.28); ctx.lineWidth = Math.max(1.2, k * 0.045); ctx.stroke(); }
  ctx.restore();
}

/** Orta/uzak ayrıntı: düz taban + birkaç leke (hücre ayrıntısı yok). */
function flatGround(ctx: Ctx, cam: IsoCamera, p: LandPlot, lod: Lod, th: ReturnType<typeof worldTheme>): void {
  const q = plotCorners(cam, p.gx, p.gy), seed = plotSeed(p.gx, p.gy), groomed = p.look === 'home' || p.look === 'owned';
  const base = groomed ? lighten(th.groundA, 0.04) : mix(th.groundA, th.groundB, 0.25 + seed * 0.5);
  poly(ctx, q, base, null, 0);
  if (lod === 'far') return;
  const k = cam.scale, o = originOf(p);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y); ctx.closePath(); ctx.clip();
  const shade = alpha(th.groundB, 0.7), moss = alpha(th.moss, groomed ? 0.3 : 0.45), dirt = alpha(th.dirt, groomed ? 0.22 : 0.3);
  const buckets: [string, [number, number, number, number][]][] = [[shade, []], [moss, []], [dirt, []]];
  for (let n = 0; n < 26; n++) {
    const h1 = hash2(p.gx * 31 + n, p.gy * 17 + 3), h2 = hash2(p.gx * 13 + 5, p.gy * 29 + n * 3), h3 = hash2(n + 40, p.gx + p.gy * 5);
    const c = cam.project(o.x + 0.5 + h1 * 15, o.y + 0.5 + h2 * 15, 0), r = (0.9 + h3 * 1.6) * k;
    buckets[h3 < 0.4 ? 0 : h3 < 0.8 ? 1 : 2][1].push([c.x, c.y, r, r * cam.sinElev]);
  }
  for (const [color, list] of buckets) {
    ctx.beginPath();
    for (const [x, y, rx, ry] of list) { ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.restore();
}

/**
 * Bir parselin zemin katmanını çizer (önbellekli zemin katmanı içinde çağrılır; her karede değil).
 * `home`: ana üs için yapı alanı sınırları (rün çerçevesi). Ana üs ve sahipli parseller işlenmiş çim, diğerleri yabanıl görünür.
 */
export function drawPlotGround(ctx: Ctx, cam: IsoCamera, p: LandPlot, lod: Lod, st: LandStyle, home: { min: number; max: number }): void {
  const th = worldTheme(st.theme, st.style, st.season), q = plotCorners(cam, p.gx, p.gy), o = originOf(p);
  if (lod === 'detail') {
    const sc = cam.shifted(o.x, o.y);
    if (p.look === 'home') drawFarmGround(ctx, sc, st.theme, PLOT_CELLS, PLOT_CELLS, 0, home, st.style, st.season, { skirts: false, edge: false });
    else drawFarmGround(ctx, sc, st.theme, PLOT_CELLS, PLOT_CELLS, 0, { min: 99, max: 99 }, st.style, st.season, { skirts: false, frame: false, paths: false, edge: false, hx: p.gx * 29 + 101, hy: p.gy * 31 + 57 });
  } else flatGround(ctx, cam, p, lod, th);
  const tint = tintOf(p.look);
  if (tint) { poly(ctx, q, tint, tint, 1); }   // 1 px kontur: komşu parseller arasındaki ince çatlağı kapatır
  plotBorder(ctx, q, p.look, cam.scale);
}

/** Tüm görünür parsellerin zemini; önce tek renk taban (çatlak kalmasın), sonra parseller. */
export function drawLandGround(ctx: Ctx, cam: IsoCamera, plots: readonly LandPlot[], lod: Lod, st: LandStyle, home: { min: number; max: number }, w: number, h: number): void {
  const th = worldTheme(st.theme, st.style, st.season);
  ctx.fillStyle = th.groundA; ctx.fillRect(-4, -4, w + 8, h + 8);
  for (const p of plots) drawPlotGround(ctx, cam, p, lod, st, home);
}

/* ───────────── Yabani doğa (derinlik sıralı sahne öğeleri) ───────────── */

const sceneryCache = new Map<string, SceneryItem[]>();
/** Yabanıl parsel öğeleri; koordinat ve temadan türediği için kararlı. `density` 0..1 (düşük kalite = az ağaç). */
export function landScenery(p: LandPlot, theme: ThemeId, density = 1): SceneryItem[] {
  if (p.look === 'home' || p.look === 'owned') return [];
  const key = `${p.gx},${p.gy}|${theme}|${p.look}|${density.toFixed(1)}`;
  const hit = sceneryCache.get(key);
  if (hit) return hit;
  const o = originOf(p), out: SceneryItem[] = [];
  const n = Math.max(2, Math.round((p.look === 'locked' ? 10 : p.look === 'buyable' ? 6 : 8) * density));
  const pine = theme === 'snow' || theme === 'forest';
  for (let i = 0; i < n; i++) {
    const h1 = hash2(p.gx * 53 + i * 7, p.gy * 41 + 11), h2 = hash2(p.gx * 19 + 3, p.gy * 61 + i * 5), h3 = hash2(i * 3 + 9, p.gx * 11 + p.gy * 23);
    const x = o.x + 1.2 + h1 * 13.6, y = o.y + 1.2 + h2 * 13.6;
    if (p.look === 'rival' && Math.abs(x - o.x - 8) < 3.2 && Math.abs(y - o.y - 8) < 3.2) continue;   // kalenin altı boş kalsın
    const kind: SceneryKind = h3 < 0.5 ? (pine && h1 > 0.35 ? 'pine' : 'tree') : h3 < 0.68 ? 'rock' : h3 < 0.82 ? 'bush' : h3 < 0.92 ? 'flowers' : 'stump';
    out.push({ kind, x, y, s: 0.78 + h2 * 0.34, v: Math.floor(h3 * 90) });
  }
  if (sceneryCache.size > 900) sceneryCache.clear();
  sceneryCache.set(key, out);
  return out;
}

/** Rakip parselin kalesi: ana üsün ambarıyla aynı sanat dili, seviyeye göre büyür. */
export function rivalKeep(p: LandPlot): { kind: 'barn'; x: number; y: number; level: number } {
  const o = originOf(p);
  return { kind: 'barn', x: o.x + 6.5, y: o.y + 6.5, level: Math.max(1, Math.min(4, p.level ?? 1)) };
}

/** Orta ayrıntıda ağaç/kale yerine tek geçişli basit şekiller (sprite yok; parsel başına sabit sayıda). */
export function drawFlatNature(ctx: Ctx, cam: IsoCamera, p: LandPlot, th: ReturnType<typeof worldTheme>): void {
  if (p.look === 'home' || p.look === 'owned') return;
  const o = originOf(p), k = cam.scale, canopy = ctx;
  void canopy;
  const trunks: Pt[] = [], crowns: Pt[] = [], rocks: Pt[] = [];
  for (let i = 0; i < 7; i++) {
    const h1 = hash2(p.gx * 53 + i * 7, p.gy * 41 + 11), h2 = hash2(p.gx * 19 + 3, p.gy * 61 + i * 5), h3 = hash2(i * 3 + 9, p.gx * 11 + p.gy * 23);
    const x = o.x + 1.2 + h1 * 13.6, y = o.y + 1.2 + h2 * 13.6;
    if (p.look === 'rival' && Math.abs(x - o.x - 8) < 3.2 && Math.abs(y - o.y - 8) < 3.2) continue;
    (h3 < 0.62 ? crowns : rocks).push(cam.project(x, y, 0));
    if (h3 < 0.62) trunks.push(cam.project(x, y, 0));
  }
  ctx.save();
  ctx.fillStyle = alpha('#2B1B10', 0.22);
  ctx.beginPath(); for (const t of trunks) { ctx.moveTo(t.x + k * 0.9, t.y + k * 0.18); ctx.ellipse(t.x + k * 0.5, t.y + k * 0.18, k * 0.9, k * 0.3, 0, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = darken(th.leaf, 0.1);
  ctx.beginPath(); for (const c of crowns) { ctx.moveTo(c.x + k * 0.8, c.y - k * 0.9); ctx.arc(c.x, c.y - k * 0.9, k * 0.8, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = th.leaf;
  ctx.beginPath(); for (const c of crowns) { ctx.moveTo(c.x - k * 0.1 + k * 0.55, c.y - k * 1.1); ctx.arc(c.x - k * 0.1, c.y - k * 1.1, k * 0.55, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = th.stone;
  ctx.beginPath(); for (const r of rocks) { ctx.moveTo(r.x + k * 0.45, r.y); ctx.ellipse(r.x, r.y, k * 0.45, k * 0.26, 0, 0, Math.PI * 2); } ctx.fill();
  ctx.restore();
}

/* ───────────── Ekran-uzayı rozetleri ───────────── */

/** Kilit simgesi (kod çizimi): gövde + kulp. */
export function lockGlyph(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string = INK_G): void {
  ctx.save();
  ctx.lineWidth = Math.max(1.4, s * 0.16); ctx.strokeStyle = ink; ctx.fillStyle = fill; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.34, Math.PI, 0); ctx.stroke();
  roundRectPath(ctx, x - s * 0.5, y - s * 0.12, s, s * 0.78, s * 0.16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y + s * 0.2, s * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
/** Kale simgesi (kod çizimi): mazgallı kule. */
export function castleGlyph(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string = INK_G): void {
  ctx.save();
  ctx.lineWidth = Math.max(1.3, s * 0.12); ctx.strokeStyle = ink; ctx.fillStyle = fill; ctx.lineJoin = 'round';
  const w = s * 1.1, h = s * 0.9, x0 = x - w / 2, y0 = y - h / 2, m = w / 5;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + h); ctx.lineTo(x0, y0 + h * 0.18); ctx.lineTo(x0 + m, y0 + h * 0.18); ctx.lineTo(x0 + m, y0); ctx.lineTo(x0 + m * 2, y0); ctx.lineTo(x0 + m * 2, y0 + h * 0.18);
  ctx.lineTo(x0 + m * 3, y0 + h * 0.18); ctx.lineTo(x0 + m * 3, y0); ctx.lineTo(x0 + m * 4, y0); ctx.lineTo(x0 + m * 4, y0 + h * 0.18); ctx.lineTo(x0 + w, y0 + h * 0.18); ctx.lineTo(x0 + w, y0 + h);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(x - m * 0.5, y0 + h); ctx.lineTo(x - m * 0.5, y0 + h * 0.62); ctx.arc(x, y0 + h * 0.62, m * 0.5, Math.PI, 0); ctx.lineTo(x + m * 0.5, y0 + h); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export interface OverlayOpts {
  w: number; h: number; t: number; lod: Lod; reduced: boolean;
  selected: { gx: number; gy: number } | null;
  /** Biçimlenmiş fiyat metni ("460", "1,2B"): yalnızca satın alınabilir parsellerde gösterilir. */
  price: string;
  /** Alt sınır (px): arayüz (alt panel / eylem çubuğu) altında kalan bölgeye etiket konmaz. */
  safeBottom?: number; safeTop?: number;
  burst: { gx: number; gy: number; age: number } | null;
}

/** Seçili parsel vurgusu, fiyat/kilit/rakip rozetleri ve satın alma patlaması. Çakışan rozetler elenir. */
export function drawLandOverlay(ctx: Ctx, cam: IsoCamera, plots: readonly LandPlot[], o: OverlayOpts): void {
  const k = cam.scale;
  // seçili parsel
  if (o.selected) {
    const q = plotCorners(cam, o.selected.gx, o.selected.gy), pulse = o.reduced ? 0.5 : 0.5 + Math.sin(o.t * 4) * 0.25;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y); ctx.closePath();
    ctx.fillStyle = alpha('#FFFFFF', 0.08 + pulse * 0.08); ctx.fill();
    ctx.lineJoin = 'round'; ctx.strokeStyle = alpha('#FFFFFF', 0.95); ctx.lineWidth = Math.max(2, k * 0.08); ctx.stroke();
    ctx.restore();
  }
  const top = o.safeTop ?? 0, bottom = o.h - (o.safeBottom ?? 0);
  ctx.font = '800 12px "Baloo 2", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cands: (LabelCand & { p: LandPlot })[] = [];
  const small: { p: LandPlot; at: Pt }[] = [];
  for (const p of plots) {
    if (p.look === 'home' || p.look === 'owned') continue;
    const sel = !!o.selected && o.selected.gx === p.gx && o.selected.gy === p.gy;
    const at = plotAnchor(cam, p.gx, p.gy, o.w, o.h, 26, 1400);
    if (!at || at.y < top + 14 || at.y > bottom - 14) { continue; }
    if (p.look === 'locked') {
      if (o.lod === 'far' || sel) small.push({ p, at });
      else cands.push({ id: `${p.gx},${p.gy}`, x: at.x, y: at.y, w: 26, h: 26, priority: 10, p });
      continue;
    }
    if (p.look === 'buyable') {
      const w = Math.max(54, ctx.measureText(o.price).width + 40);
      cands.push({ id: `${p.gx},${p.gy}`, x: at.x, y: at.y, w, h: 26, priority: sel ? 90 : 50, p });
    } else if (p.look === 'rival') {
      if (o.lod === 'far' && !sel) { small.push({ p, at }); continue; }   // uzakta isim levhası yerine küçük kale simgesi
      const nm = (p.name ?? 'Rakip').slice(0, 14), w = Math.max(64, ctx.measureText(nm).width + 62);
      cands.push({ id: `${p.gx},${p.gy}`, x: at.x, y: at.y - (o.lod === 'detail' ? k * 2.4 : 0), w, h: 26, priority: sel ? 80 : 30, p });
    }
  }
  const placed = placeLabels(cands, 4, 36), byId = new Map(cands.map(c => [c.id, c.p]));
  for (const b of placed) {
    const p = byId.get(b.id)!;
    if (p.look === 'locked') { lockGlyph(ctx, b.x, b.y, 15, alpha('#C9CEDD', 0.95)); continue; }
    ctx.save();
    roundRectPath(ctx, b.left, b.top, b.w, b.h, 13); ctx.fillStyle = p.look === 'rival' ? 'rgba(58,16,30,.92)' : 'rgba(30,22,28,.9)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = p.look === 'rival' ? '#D8506C' : '#FFD35C'; ctx.stroke();
    if (p.look === 'buyable') {
      lockGlyph(ctx, b.left + 15, b.y - 1, 13, '#FFD35C');
      ctx.fillStyle = '#FFF3C4'; ctx.textAlign = 'left'; ctx.fillText(o.price, b.left + 27, b.y + 1);
    } else {
      castleGlyph(ctx, b.left + 16, b.y, 14, '#E87A8E');
      ctx.fillStyle = '#FFE3E8'; ctx.textAlign = 'left'; ctx.fillText((p.name ?? 'Rakip').slice(0, 14), b.left + 30, b.y + 1);
    }
    ctx.restore();
  }
  for (const s of small) { if (s.p.look === 'rival') castleGlyph(ctx, s.at.x, s.at.y, 18, '#E87A8E'); else lockGlyph(ctx, s.at.x, s.at.y, Math.max(11, Math.min(18, k * 1.6)), alpha('#E8ECFA', 0.95)); }
  // satın alma patlaması: genişleyen halkalar + parlama
  if (o.burst && o.burst.age < 1.1) {
    const a = o.burst.age, q = plotCorners(cam, o.burst.gx, o.burst.gy), c = { x: (q[0].x + q[2].x) / 2, y: (q[0].y + q[2].y) / 2 };
    const w = Math.hypot(q[1].x - q[3].x, q[1].y - q[3].y) / 2;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y); ctx.closePath();
    ctx.fillStyle = alpha('#FFF3B0', Math.max(0, 0.5 - a * 0.5)); ctx.fill();
    for (let i = 0; i < 2; i++) {
      const r = Math.max(0, a - i * 0.18); if (r <= 0) continue;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, w * (0.2 + r * 0.9), w * (0.2 + r * 0.9) * cam.sinElev * 1.1, 0, 0, Math.PI * 2);
      ctx.strokeStyle = alpha('#FFE27A', Math.max(0, 0.9 - r * 0.85)); ctx.lineWidth = 3.5 - r * 2; ctx.stroke();
    }
    ctx.restore();
  }
}
