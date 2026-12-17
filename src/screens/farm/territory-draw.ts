// ÜS EKRANINDAKİ ARSA KATMANININ ÇİZİMİ.
// Parsel zemini, işaretler (kilit / "+ fiyat"), bot kaleleri ve levhalar için Dünya haritasının çizim kodu
// (`../world/draw`) BÜYÜTÜLMÜŞ yerel kameralarla yeniden kullanılır: iki ekranda aynı parsel aynı görünür, ikinci bir
// çizim sistemi yoktur. Burada yalnızca plak yan yüzleri (yüzen ada altı), köprüler ve katman sırası vardır.
import type { IsoCamera } from '../../iso/camera';
import type { WorldPlot } from '../../../shared/contract/v3';
import { hashStr } from '../../../shared/rng';
import type { GothicTheme } from '../../art/world/theme';
import { drawBuilding, drawBuyFlash, drawGround, drawPlate, drawPlotMark, type DrawState } from '../world/draw';
import type { Placed } from '../world/layout';
import { ISLAND, bridgeBox, localCamera, plotBox, plotCenter, type PlotBox } from './territory';

const LOCAL = 4;                   // Dünya haritasındaki parsel kenarı
const F = ISLAND / LOCAL;          // yerel kameranın büyütme çarpanı
const FB = 1.5;                    // bot kalesinin büyütme çarpanı (plağa göre küçük kalır, ada yapılarını bastırmaz)
const INK = '#2A1B24';
const DETAIL = 0.32;               // büyütülmüş kamerada çim/çizgi ayrıntı ölçeği

export interface TerritoryState {
  w: number; h: number; t: number; now: number; reduced: boolean;
  selectedId: string | null;
  buyable: ReadonlyMap<string, { price: number; affordable: boolean }>;
  flashes: readonly { id: string; age: number }[];
  th: GothicTheme;
}
export type TerritoryLayer = 'back' | 'front';
type Ctx = CanvasRenderingContext2D;

/** Ana adaya göre plağın arkada mı önde mi olduğu: arkadakiler adadan ÖNCE, öndekiler adadan SONRA çizilir. */
export const layerOf = (gx: number, gy: number): TerritoryLayer => (gx + gy <= 0 ? 'back' : 'front');

const hex = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, t: number): string => {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

function worldState(st: TerritoryState): DrawState {
  return {
    w: st.w, h: st.h, t: st.t, now: st.now, reduced: st.reduced, selectedId: st.selectedId, protectedMe: false,
    buyable: st.buyable, flashes: [], lineScale: DETAIL,
    landTone: { base: st.th.groundA, tones: [st.th.groundB, st.th.moss, st.th.dirt] },
  };
}

function placedLocal(plot: WorldPlot): Placed {
  return { plot, rect: { x: 0, y: 0, w: LOCAL, h: LOCAL }, cx: LOCAL / 2, cy: LOCAL / 2, seed: hashStr(plot.id) };
}

function quad(ctx: Ctx, cam: IsoCamera, pts: [number, number, number][]): void {
  ctx.beginPath();
  pts.forEach(([x, y, z], i) => { const p = cam.project(x, y, z); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
  ctx.closePath();
}

/** Plağın altı: yüzen adanın aşağı doğru daralan kaya gövdesi. Kilitli parseller sisli/soluk görünür. */
function drawUnderside(ctx: Ctx, cam: IsoCamera, plot: WorldPlot, th: GothicTheme): void {
  const b = plotBox(plot.gx, plot.gy), x1 = b.x + b.w, y1 = b.y + b.d, c = plotCenter(plot.gx, plot.gy);
  const locked = plot.kind === 'empty';
  const left = locked ? mix(th.dirt, '#8E94AE', 0.5) : th.dirt, right = locked ? mix(th.dirtDark, '#5C6283', 0.5) : th.dirtDark;
  const depth = 3.4;
  ctx.lineJoin = 'round';
  quad(ctx, cam, [[b.x, y1, 0], [x1, y1, 0], [c.x, c.y, -depth]]);
  ctx.fillStyle = left; ctx.fill(); ctx.lineWidth = Math.max(1, cam.scale * 0.05); ctx.strokeStyle = INK; ctx.stroke();
  quad(ctx, cam, [[x1, y1, 0], [x1, b.y, 0], [c.x, c.y, -depth]]);
  ctx.fillStyle = right; ctx.fill(); ctx.stroke();
}

/** İki sahip olunan/ana parseli bağlayan tahta köprü. */
function drawBridge(ctx: Ctx, cam: IsoCamera, box: PlotBox, alongX: boolean, th: GothicTheme): void {
  const x1 = box.x + box.w, y1 = box.y + box.d;
  quad(ctx, cam, [[box.x, box.y, 0.02], [x1, box.y, 0.02], [x1, y1, 0.02], [box.x, y1, 0.02]]);
  ctx.fillStyle = th.wood; ctx.fill(); ctx.lineWidth = Math.max(1.2, cam.scale * 0.06); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = th.woodDark; ctx.lineWidth = Math.max(1, cam.scale * 0.04);
  const n = 5;
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const a = alongX ? cam.project(box.x + box.w * k, box.y, 0.03) : cam.project(box.x, box.y + box.d * k, 0.03);
    const z = alongX ? cam.project(box.x + box.w * k, y1, 0.03) : cam.project(x1, box.y + box.d * k, 0.03);
    ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y);
  }
  ctx.stroke();
}

/**
 * Bir katmanı (arka/ön) çizer. `plots`, ekrandaki parsellerin tamamıdır; (0,0) ana adadır ve burada çizilmez ama
 * köprü bağlantısı için bilinir. Sıra: gövde+zemin (uzaktan yakına) → köprüler → işaretler → bot kaleleri → levhalar.
 */
export function drawTerritory(ctx: Ctx, cam: IsoCamera, plots: readonly WorldPlot[], st: TerritoryState, layer: TerritoryLayer): void {
  const mine = new Set(plots.filter(p => p.kind === 'land' || p.kind === 'me').map(p => p.id));
  const slabs = plots.filter(p => !(p.gx === 0 && p.gy === 0) && layerOf(p.gx, p.gy) === layer)
    .sort((a, b) => cam.depth(plotCenter(a.gx, a.gy).x, plotCenter(a.gx, a.gy).y) - cam.depth(plotCenter(b.gx, b.gy).x, plotCenter(b.gx, b.gy).y));
  if (!slabs.length) return;
  const wst = worldState(st);

  for (const p of slabs) {
    drawUnderside(ctx, cam, p, st.th);
    const b = plotBox(p.gx, p.gy), lc = localCamera(cam, b.x, b.y, F), placed = placedLocal(p);
    drawGround(ctx, lc, placed, wst);
    if (p.kind === 'empty') {                                     // sis: henüz senin değil
      quad(ctx, cam, [[b.x, b.y, 0], [b.x + b.w, b.y, 0], [b.x + b.w, b.y + b.d, 0], [b.x, b.y + b.d, 0]]);
      ctx.fillStyle = 'rgba(205,214,235,0.26)'; ctx.fill();
    }
    const flash = st.flashes.find(f => f.id === p.id);
    if (flash) drawBuyFlash(ctx, lc, placed.rect, flash.age);
  }

  // köprüler: yan yana iki parselin İKİSİ de sana (veya ana adaya) aitse; daha yakın parselin katmanında çizilir
  const isMine = (gx: number, gy: number): boolean => (gx === 0 && gy === 0) || mine.has(`w${gx}_${gy}`);
  const candidates = new Set<string>();
  for (const p of slabs) { candidates.add(`${p.gx},${p.gy}`); candidates.add(`${p.gx - 1},${p.gy}`); candidates.add(`${p.gx},${p.gy - 1}`); }
  for (const key of candidates) {
    const [gx, gy] = key.split(',').map(Number);
    for (const dir of [0, 1] as const) {
      const nx = dir === 0 ? gx + 1 : gx, ny = dir === 1 ? gy + 1 : gy;
      if (layerOf(nx, ny) !== layer || !isMine(gx, gy) || !isMine(nx, ny)) continue;
      drawBridge(ctx, cam, bridgeBox(gx, gy, dir), dir === 0, st.th);
    }
  }

  for (const p of slabs) {                                          // kilit / "+ fiyat"
    if (p.kind !== 'empty') continue;
    const b = plotBox(p.gx, p.gy);
    drawPlotMark(ctx, localCamera(cam, b.x, b.y, F), placedLocal(p), wst);
  }
  const bots = slabs.filter(p => p.kind === 'bot');
  for (const p of bots) {                                           // rakip kaleleri
    const c = plotCenter(p.gx, p.gy), bc = localCamera(cam, c.x, c.y, FB);
    drawBuilding(ctx, bc, { plot: p, rect: { x: -2, y: -2, w: 4, h: 4 }, cx: 0, cy: 0, seed: hashStr(p.id) }, wst);
  }
  for (const p of bots) {
    const c = plotCenter(p.gx, p.gy), bc = localCamera(cam, c.x, c.y, FB);
    drawPlate(ctx, bc, { plot: p, rect: { x: -2, y: -2, w: 4, h: 4 }, cx: 0, cy: 0, seed: hashStr(p.id) }, wst);
  }
}
