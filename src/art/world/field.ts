// AÇIK TARLA (Hay Day düzeni) — hisar haritasındaki 5×5'lik ayrılmış alanda parsel parsel sürülmüş toprak yatakları.
// Her parsel 1 ızgara karesidir: yükseltilmiş toprak yatağı + sıra sıra çizgiler + 2×2 ekin. Boş/kilitli parseller da görünür:
// sıradaki açılabilir parsel "+" ile parlar, kalanlar soluk çerçevedir. Ekinler önbellekli sprite'tır (kare başına ağır çizim yok).
// Bu dosya yalnızca ÇİZER; kayda dokunmaz. Ekme/biçme farm ekranında shared/garden kurallarıyla yapılır.
import type { IsoCamera } from '../../iso/camera';
import { groundRect, poly, roundRectPath, shadow } from '../../iso/draw';
import { mulberry32 } from '../../../shared/rng';
import type { CropId, FarmSeason } from '../../../shared/contract/v3';
import { FIELD_SLOTS, FIELD_ZONE, fieldCell, fieldIndexAt } from '../../../shared/rules/field-zone';
import { drawCrop, itemIconUrl } from '../garden';
import { mix } from '../palette';

const INK = '#2B1D26';

export interface PlotView {
  state: 'empty' | 'growing' | 'ready';
  crop: CropId | null; stage: 0 | 1 | 2;
  /** 0..1 */ progress: number;
  /** Kalan süre metni (ör. "3 dk"); hazırsa boş. */ label: string;
}
export interface FieldScene {
  plots: readonly PlotView[];
  /** Sıradaki açılabilir parsel (yoksa null). `label`: "Sv 12 · 800" gibi kısa metin. */
  next: { index: number; label: string; affordable: boolean } | null;
  style: 'living' | 'gothic';
  season: FarmSeason;
  t: number;
  /** Tarla modu açık: süre etiketleri ve vurgu görünür. */ active: boolean;
  selected: number | null;
  /** Süre hapı gösterilecek (yeni dokunulan) parsel. */ inspect: number | null;
}
export interface FieldItem { key: number; draw: () => void }

interface Pal { apron: string; apronEdge: string; rim: string; side: string; side2: string; soil: string; hi: string; furrow: string; wood: string; woodHi: string }
const LIVING: Pal = { apron: 'rgba(214,182,120,.62)', apronEdge: 'rgba(122,84,40,.7)', rim: '#80542F', side: '#6C4326', side2: '#563620', soil: '#9C6B3D', hi: 'rgba(255,222,165,.32)', furrow: '#68411F', wood: '#9B6A3C', woodHi: '#C79257' };
const GOTHIC: Pal = { apron: 'rgba(86,70,84,.6)', apronEdge: 'rgba(30,20,34,.75)', rim: '#4A3A44', side: '#3F3039', side2: '#32252E', soil: '#665261', hi: 'rgba(200,170,210,.22)', furrow: '#3B2C36', wood: '#5E4A52', woodHi: '#7A6470' };

const lineW = (cam: IsoCamera, k: number): number => Math.max(1, cam.scale * k);

/* ───────────── Ekin sprite önbelleği ───────────── */
interface Sprite { cv: HTMLCanvasElement; ax: number; ay: number; w: number; h: number }
const sprites = new Map<string, Sprite>();
const STEP = 8, MAX_SPRITES = 60;
function cropSprite(crop: CropId, stage: 0 | 1 | 2, px: number): Sprite {
  const key = `${crop}|${stage}|${px}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const w = Math.ceil(px * 1.5), h = Math.ceil(px * 1.45), cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  const ax = w / 2, ay = h - px * 0.14;
  drawCrop(c, crop, stage, ax, ay, px);
  const sp = { cv, ax, ay, w, h };
  if (sprites.size >= MAX_SPRITES) sprites.delete(sprites.keys().next().value as string);
  sprites.set(key, sp);
  return sp;
}

const iconImgs = new Map<string, HTMLImageElement>();
function cropIcon(crop: CropId): HTMLImageElement | null {
  let img = iconImgs.get(crop);
  if (!img) { img = new Image(); const url = itemIconUrl(crop); if (url) img.src = url; iconImgs.set(crop, img); }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/* ───────────── Zemin: apron, çit, yataklar ───────────── */
function drawBed(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, pal: Pal, season: FarmSeason, lit: boolean): void {
  const lw = lineW(cam, 0.028), h = 0.075, x0 = x + 0.1, x1 = x + 0.9, y0 = y + 0.1, y1 = y + 0.9;
  const frost = season === 'winter' ? 0.28 : 0;
  const soil = frost ? mix(pal.soil, '#DDE8F2', frost) : pal.soil;
  groundRect(ctx, cam, x + 0.03, y + 0.03, 0.94, 0.94, pal.rim, INK, lw);                                                          // dış çerçeve (kenar toprağı)
  poly(ctx, [cam.project(x0, y1, 0), cam.project(x1, y1, 0), cam.project(x1, y1, h), cam.project(x0, y1, h)], pal.side, INK, lw * 0.8);  // ön-sol yüz
  poly(ctx, [cam.project(x1, y0, 0), cam.project(x1, y1, 0), cam.project(x1, y1, h), cam.project(x1, y0, h)], pal.side2, INK, lw * 0.8); // ön-sağ yüz
  groundRect(ctx, cam, x0, y0, x1 - x0, y1 - y0, lit ? mix(soil, '#FFE9B0', 0.18) : soil, INK, lw * 0.8, h);                         // üst yüz
  // sol-üst ışık şeridi (arka kenarlar)
  poly(ctx, [cam.project(x0, y0, h), cam.project(x1, y0, h), cam.project(x1 - 0.07, y0 + 0.07, h), cam.project(x0 + 0.07, y0 + 0.07, h)], pal.hi, null);
  poly(ctx, [cam.project(x0, y0, h), cam.project(x0 + 0.07, y0 + 0.07, h), cam.project(x0 + 0.07, y1 - 0.07, h), cam.project(x0, y1, h)], pal.hi, null);
  // sıra çizgileri (x yönünde): koyu oluk + hemen önünde açık kenar
  ctx.lineCap = 'round';
  for (let j = 0; j < 4; j++) {
    const yy = y0 + 0.14 + j * 0.2, a = cam.project(x0 + 0.08, yy, h), b = cam.project(x1 - 0.08, yy, h);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = pal.furrow; ctx.lineWidth = lineW(cam, 0.05); ctx.stroke();
    const a2 = cam.project(x0 + 0.08, yy + 0.055, h), b2 = cam.project(x1 - 0.08, yy + 0.055, h);
    ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.strokeStyle = 'rgba(255,225,170,.28)'; ctx.lineWidth = lineW(cam, 0.022); ctx.stroke();
  }
}

function drawGhostBed(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, strong: boolean, t: number): void {
  const pulse = strong ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
  ctx.save();
  groundRect(ctx, cam, x + 0.08, y + 0.08, 0.84, 0.84, strong ? `rgba(255,236,170,${0.22 + pulse * 0.16})` : 'rgba(110,80,40,.10)', null, 1);
  ctx.setLineDash([cam.scale * 0.14, cam.scale * 0.1]);
  groundRect(ctx, cam, x + 0.08, y + 0.08, 0.84, 0.84, null, strong ? `rgba(255,244,200,${0.7 + pulse * 0.3})` : 'rgba(255,255,255,.34)', strong ? 2 : 1.2);
  ctx.restore();
}

function post(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, h: number, pal: Pal): void {
  const b = cam.project(x, y, 0), t = cam.project(x, y, h), w = lineW(cam, 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(t.x, t.y); ctx.strokeStyle = INK; ctx.lineWidth = w + 2.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(t.x, t.y); ctx.strokeStyle = pal.wood; ctx.lineWidth = w; ctx.stroke();
}
function rail(ctx: CanvasRenderingContext2D, cam: IsoCamera, x0: number, y0: number, x1: number, y1: number, z: number, pal: Pal): void {
  const a = cam.project(x0, y0, z), b = cam.project(x1, y1, z), w = lineW(cam, 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = INK; ctx.lineWidth = w + 2.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = pal.woodHi; ctx.lineWidth = w; ctx.stroke();
}

/** Zemin katmanı: alan zemini, arka çitler ve tüm parsel yatakları (ekinler `fieldItems` ile ayrı sıralanır). */
export function drawFieldGround(ctx: CanvasRenderingContext2D, cam: IsoCamera, st: FieldScene): void {
  const pal = st.style === 'gothic' ? GOTHIC : LIVING, z = FIELD_ZONE, m = 0.32;
  ctx.save();
  groundRect(ctx, cam, z.x - m, z.y - m, z.w + m * 2, z.d + m * 2, pal.apron, pal.apronEdge, lineW(cam, 0.04));
  if (st.active) { ctx.setLineDash([cam.scale * 0.2, cam.scale * 0.12]); groundRect(ctx, cam, z.x - m, z.y - m, z.w + m * 2, z.d + m * 2, null, 'rgba(255,255,255,.75)', 2); ctx.setLineDash([]); }
  ctx.restore();
  // arka çit: kuzey (y sabit) ve batı (x sabit) kenar — ekinlerin gerisinde kalır
  const fx0 = z.x - m, fy0 = z.y - m, fx1 = z.x + z.w + m, fy1 = z.y + z.d + m;
  rail(ctx, cam, fx0, fy0, fx1, fy0, 0.2, pal); rail(ctx, cam, fx0, fy0, fx1, fy0, 0.36, pal);
  rail(ctx, cam, fx0, fy0, fx0, fy1, 0.2, pal); rail(ctx, cam, fx0, fy0, fx0, fy1, 0.36, pal);
  for (let i = 0; i <= z.w + 1; i++) post(ctx, cam, fx0 + i * ((fx1 - fx0) / (z.w + 1)), fy0, 0.46, pal);
  for (let j = 1; j <= z.d + 1; j++) post(ctx, cam, fx0, fy0 + j * ((fy1 - fy0) / (z.d + 1)), 0.46, pal);
  for (let i = 0; i < FIELD_SLOTS; i++) {
    const c = fieldCell(i)!;
    if (i < st.plots.length) drawBed(ctx, cam, c.x, c.y, pal, st.season, st.selected === i);
    else drawGhostBed(ctx, cam, c.x, c.y, st.next?.index === i, st.t);
  }
  if (st.selected !== null && st.selected < FIELD_SLOTS) { const c = fieldCell(st.selected)!; groundRect(ctx, cam, c.x + 0.02, c.y + 0.02, 0.96, 0.96, null, 'rgba(255,255,255,.95)', 2.4); }
}

/* ───────────── Ayakta duran parçalar: ekinler + tabela (derinliğe göre sıralanır) ───────────── */
const PLANTS: readonly [number, number][] = [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]];
const SIZE_BY_STAGE = [0.46, 0.6, 0.74] as const;

function drawPlot(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, p: PlotView, idx: number, t: number): void {
  if (!p.crop) return;
  const dpr = Math.max(1, ctx.getTransform().a), css = cam.scale * SIZE_BY_STAGE[p.stage];
  const px = Math.max(STEP, Math.round(css * dpr / STEP) * STEP), sp = cropSprite(p.crop, p.stage, px);
  const scale = css / px;
  for (let n = 0; n < PLANTS.length; n++) {
    const o = PLANTS[n], g = cam.project(x + o[0], y + o[1], 0.075);
    const sway = p.stage === 0 ? 0 : Math.sin(t * 1.7 + idx * 1.3 + n * 0.9) * 0.035;
    ctx.save(); ctx.translate(g.x, g.y); ctx.transform(1, 0, sway, 1, 0, 0);
    ctx.drawImage(sp.cv, -sp.ax * scale, -sp.ay * scale, sp.w * scale, sp.h * scale);
    ctx.restore();
  }
  if (p.state === 'ready') {
    // hasada hazır: yatağın üstünde yumuşak altın ışıltı + yanıp sönen küçük yıldızlar
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + idx);
    const c = cam.project(x + 0.5, y + 0.5, 0.1);
    ctx.save(); ctx.globalAlpha = 0.25 + pulse * 0.2; ctx.fillStyle = '#FFE58A';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, cam.scale * 0.5, cam.scale * 0.5 * cam.sinElev, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const r = mulberry32(idx * 977 + 13);
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.3 + r() * 6) % 2, a = ph < 1 ? ph : 2 - ph, q = cam.project(x + 0.2 + r() * 0.6, y + 0.2 + r() * 0.6, 0.35 + r() * 0.25);
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#FFF6C8'; ctx.translate(q.x, q.y);
      const s = cam.scale * 0.06 * (0.6 + a * 0.6);
      ctx.beginPath(); ctx.moveTo(0, -s * 2); ctx.lineTo(s * 0.5, -s * 0.5); ctx.lineTo(s * 2, 0); ctx.lineTo(s * 0.5, s * 0.5); ctx.lineTo(0, s * 2); ctx.lineTo(-s * 0.5, s * 0.5); ctx.lineTo(-s * 2, 0); ctx.lineTo(-s * 0.5, -s * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
}

function drawSign(ctx: CanvasRenderingContext2D, cam: IsoCamera, pal: Pal, plotCount: number, active: boolean): void {
  const x = FIELD_ZONE.x + FIELD_ZONE.w + 0.55, y = FIELD_ZONE.y + FIELD_ZONE.d - 1.4;
  shadow(ctx, cam, x, y, 0.3, 0.2, 0.25);
  post(ctx, cam, x, y, 0.62, pal);
  const t = cam.project(x, y, 0.82), h = Math.max(14, cam.scale * 0.46), label = active ? 'TARLA' : `TARLA · ${plotCount}`;
  ctx.save();
  ctx.font = `800 ${Math.max(9, Math.round(h * 0.56))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.max(34, ctx.measureText(label).width + h * 0.7);
  roundRectPath(ctx, t.x - w / 2, t.y - h / 2, w, h, h * 0.28);
  ctx.fillStyle = pal.woodHi; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#3A2414'; ctx.fillText(label, t.x, t.y + 0.5);
  ctx.restore();
}

/** Ekinler ve tabela: ana sahne sıralamasına katılmak için derinlik anahtarıyla döner. */
export function fieldItems(ctx: CanvasRenderingContext2D, cam: IsoCamera, st: FieldScene): FieldItem[] {
  const pal = st.style === 'gothic' ? GOTHIC : LIVING, out: FieldItem[] = [];
  for (let i = 0; i < st.plots.length && i < FIELD_SLOTS; i++) {
    const p = st.plots[i];
    if (!p.crop) continue;
    const c = fieldCell(i)!;
    out.push({ key: cam.depth(c.x + 0.5, c.y + 0.5), draw: () => drawPlot(ctx, cam, c.x, c.y, p, i, st.t) });
  }
  out.push({ key: cam.depth(FIELD_ZONE.x + FIELD_ZONE.w + 0.55, FIELD_ZONE.y + FIELD_ZONE.d - 1.4), draw: () => drawSign(ctx, cam, pal, st.plots.length, st.active) });
  return out;
}

/** En üst katman: süre etiketleri (tarla modunda) ve sıradaki parselin "+" balonu. */
export function drawFieldOverlay(ctx: CanvasRenderingContext2D, cam: IsoCamera, st: FieldScene): void {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (st.inspect !== null && st.inspect < st.plots.length && st.inspect < FIELD_SLOTS && st.plots[st.inspect].state === 'growing') {
    const p = st.plots[st.inspect], c = fieldCell(st.inspect)!;
    const q = cam.project(c.x + 0.5, c.y + 0.5, 0.95), w = Math.max(46, cam.scale * 1.1), h = Math.max(16, cam.scale * 0.42);
    roundRectPath(ctx, q.x - w / 2, q.y - h / 2, w, h, h / 2); ctx.fillStyle = 'rgba(43,32,25,.92)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    roundRectPath(ctx, q.x - w / 2 + 3, q.y + h / 2 - 6, Math.max(4, (w - 6) * p.progress), 3.5, 1.75); ctx.fillStyle = '#8FD65A'; ctx.fill();
    ctx.font = `800 ${Math.max(9, Math.round(cam.scale * 0.32))}px system-ui, sans-serif`; ctx.fillStyle = '#FFF5D8'; ctx.fillText(p.label, q.x, q.y - 2);
  }
  for (let i = 0; i < st.plots.length && i < FIELD_SLOTS; i++) {
    const p = st.plots[i];
    if (p.state !== 'ready' || !p.crop) continue;
    const c = fieldCell(i)!, q = cam.project(c.x + 0.5, c.y + 0.5, 1.0 + 0.06 * Math.sin(st.t * 3 + i)), r = Math.max(10, cam.scale * 0.32);
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fillStyle = '#FFF6D6'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    const img = cropIcon(p.crop);
    if (img) ctx.drawImage(img, q.x - r * 0.78, q.y - r * 0.78, r * 1.56, r * 1.56);
  }
  const n = st.next;
  if (n && n.index < FIELD_SLOTS) {
    const c = fieldCell(n.index)!, bob = Math.sin(st.t * 3) * 2, q = cam.project(c.x + 0.5, c.y + 0.5, 0.55);
    const w = Math.max(52, cam.scale * 1.7), h = Math.max(19, cam.scale * 0.62);
    ctx.translate(0, bob);
    roundRectPath(ctx, q.x - w / 2, q.y - h / 2, w, h, h / 2);
    ctx.fillStyle = n.affordable ? '#4CBB5A' : '#7A7094'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = `800 ${Math.max(10, Math.round(h * 0.52))}px system-ui, sans-serif`; ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2.4; ctx.strokeText(`+ ${n.label}`, q.x, q.y + 0.5); ctx.fillText(`+ ${n.label}`, q.x, q.y + 0.5);
  }
  ctx.restore();
}

/** Ekran noktasının (dokunuş) düştüğü parsel yuvası (0..24); alan dışındaysa null. Ekin boyu için biraz yukarı da denenir. */
export function plotAtScreen(cam: IsoCamera, sx: number, sy: number): number | null {
  for (const z of [0.16, 0]) {
    const g = cam.unproject(sx, sy, z), i = fieldIndexAt(g.x, g.y);
    if (i !== null) return i;
  }
  return null;
}

/** Alanın dünya merkezi (kamerayı oraya odaklamak için). */
export const fieldCenter = (): { x: number; y: number } => ({ x: FIELD_ZONE.x + FIELD_ZONE.w / 2, y: FIELD_ZONE.y + FIELD_ZONE.d / 2 });
