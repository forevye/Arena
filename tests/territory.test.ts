// Üs ekranı arsa katmanı + ortak arsa paneli testleri. Çalıştırma:  npx tsx --test tests/territory.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import type { SaveData } from '../shared/types';
import { defaultExt } from '../shared/contract/v3';
import { newSave } from '../shared/save';
import { canClaimLand, claimLand, landClaimView, landExpansionCost, landFrontier, nearestBuyableLand, plotCoord, worldPlotAt } from '../shared/world';
import { farmBounds } from '../shared/rules/farm';
import { IsoCamera, makeFarmCamera } from '../src/iso/camera';
import { applyView, defaultView, fitScale } from '../src/app/pure/farmview';
import { ISLAND, PLOT_PITCH, TERRITORY_ZOOM_MIN, clampOpenView, isAwayFromHome, localCamera, overviewView, plotBox, plotCellAt, plotCenter, visibleCells } from '../src/screens/farm/territory';
import { buyableMap, missingGoldText, plotPanelModel } from '../src/screens/world/plot-model';

const T0 = new Date(2026, 11, 9, 12).getTime();
const fresh = (gold = 5000): SaveData => { const s = newSave(T0, 777); s.ext = defaultExt(777); s.res.gold = gold; return s; };
const bounds = farmBounds(0);
const cam = (): IsoCamera => makeFarmCamera();

/* ───────────── Kural katmanı ───────────── */

test('landClaimView: bitişik+boş+yeterli altın = buyable; fiyat canClaimLand ile AYNI', () => {
  const s = fresh();
  const free = landFrontier(s)[0];
  const v = landClaimView(s, free), c = canClaimLand(s, free);
  assert.equal(v.state, 'buyable');
  assert.equal(v.cost, c.cost);
  assert.equal(v.cost, landExpansionCost(s));
});

test('landClaimView: altın yetmezse poor + eksik miktar; bitişik değilse locked; sahip olunan owned; geçersiz invalid', () => {
  const s = fresh(10);
  const free = landFrontier(s)[0];
  const poor = landClaimView(s, free);
  assert.equal(poor.state, 'poor');
  assert.equal(poor.missing, (poor.cost ?? 0) - 10);
  assert.equal(landClaimView(s, 'w9_9').state, 'locked');
  assert.equal(landClaimView(s, 'w0_0').state, 'owned');
  assert.equal(landClaimView(s, 'abc').state, 'invalid');
  assert.equal(landClaimView(s, 'w99999999_0').state, 'invalid');
});

test('satın alma tek adımdır: altın bir kez düşer, arsa eklenir; ikinci deneme para almaz', () => {
  const s = fresh();
  const id = landFrontier(s)[0], cost = landExpansionCost(s), before = s.res.gold;
  const a = claimLand(s, id);
  assert.equal(a.ok, true);
  assert.equal(s.res.gold, before - cost);
  assert.ok(s.ext!.world.ownedLand.includes(id));
  const goldAfter = s.res.gold;
  const b = claimLand(s, id);                       // çift dokunuş / tekrar
  assert.equal(b.ok, false);
  assert.equal(s.res.gold, goldAfter);
  assert.equal(s.ext!.world.ownedLand.filter(x => x === id).length, 1);
});

test('başarısız satın alma altına ve arsa listesine dokunmaz (yetersiz altın, bitişik değil)', () => {
  const s = fresh(5);
  const id = landFrontier(s)[0];
  assert.equal(claimLand(s, id).ok, false);
  assert.equal(claimLand(s, 'w7_7').ok, false);
  assert.equal(s.res.gold, 5);
  assert.deepEqual(s.ext!.world.ownedLand, []);
});

test('fiyat arsa sayısıyla artar ve komşu çerçeve genişler (zincir)', () => {
  const s = fresh(1e6);
  const p0 = landExpansionCost(s);
  const first = landFrontier(s)[0];
  claimLand(s, first);
  assert.ok(landExpansionCost(s) > p0);
  const c = plotCoord(first)!;
  const next = landFrontier(s);
  assert.ok(next.length > 0 && !next.includes(first));
  // yeni satın alınan arsanın en az bir boş komşusu çerçevede
  assert.ok(next.some(id => { const k = plotCoord(id)!; return Math.abs(k.gx - c.gx) + Math.abs(k.gy - c.gy) === 1; }));
});

test('landFrontier yalnızca boş parsel verir; nearestBuyableLand en yakını seçer', () => {
  const s = fresh();
  for (const id of landFrontier(s)) { const c = plotCoord(id)!; assert.equal(worldPlotAt(s, c.gx, c.gy, T0).kind, 'empty'); }
  const near = nearestBuyableLand(s, 3, 0)!, d = (id: string): number => { const c = plotCoord(id)!; return Math.hypot(c.gx - 3, c.gy); };
  for (const id of landFrontier(s)) assert.ok(d(near) <= d(id));
});

test('buyableMap: fiyat landClaimView ile aynı; yetersiz altında affordable=false', () => {
  const rich = fresh(), poor = fresh(1);
  const m = buyableMap(rich), id = landFrontier(rich)[0];
  assert.equal(m.get(id)?.price, landClaimView(rich, id).cost);
  assert.equal(m.get(id)?.affordable, true);
  assert.equal(buyableMap(poor).get(id)?.affordable, false);
});

/* ───────────── Panel modeli (tek ve anlaşılır etkileşim modeli) ───────────── */

test('panel: satın alınabilir arsa → tek birincil eylem "Satın Al" ve fiyat', () => {
  const s = fresh();
  const id = landFrontier(s)[0], c = plotCoord(id)!;
  const m = plotPanelModel(s, worldPlotAt(s, c.gx, c.gy, T0), T0);
  assert.deepEqual(m.actions.map(a => a.id), ['buy']);
  assert.equal(m.actions[0].disabled, false);
  assert.equal(m.price?.cost, landExpansionCost(s));
});

test('panel: altın yetersiz → düğme devre dışı ve eksik miktar yazılır', () => {
  const s = fresh(10);
  const id = landFrontier(s)[0], c = plotCoord(id)!;
  const m = plotPanelModel(s, worldPlotAt(s, c.gx, c.gy, T0), T0);
  assert.equal(m.actions[0].disabled, true);
  assert.equal(m.price?.affordable, false);
  assert.equal(m.note?.text, missingGoldText(landExpansionCost(s) - 10));
  assert.match(m.note!.text, /altın eksik/);
});

test('panel: bitişik olmayan boş arsa kilitli açıklaması verir, satın alma eylemi YOKTUR', () => {
  const s = fresh();
  const m = plotPanelModel(s, worldPlotAt(s, 9, 9, T0), T0);
  assert.equal(m.title, 'Kilitli Arsa');
  assert.ok(!m.actions.some(a => a.id === 'buy'));
});

test('panel: hiçbir panelde ikiden fazla eylem yok; sahip olunan boş arsa "Geliştir" sunar', () => {
  const s = fresh(1e6);
  const id = landFrontier(s)[0];
  claimLand(s, id);
  const c = plotCoord(id)!;
  const land = plotPanelModel(s, worldPlotAt(s, c.gx, c.gy, T0), T0);
  assert.equal(land.actions[0].id, 'develop');
  for (let gx = -4; gx <= 4; gx++) for (let gy = -4; gy <= 4; gy++) {
    const m = plotPanelModel(s, worldPlotAt(s, gx, gy, T0), T0);
    assert.ok(m.actions.length <= 2, `${gx},${gy}`);
  }
});

test('panel: rakip (BOT) → Rakibi Görüntüle + Saldır; saldırı başka yerde satın alma sunmaz', () => {
  const s = fresh();
  let botPlot = null as ReturnType<typeof worldPlotAt> | null;
  for (let gx = -6; gx <= 6 && !botPlot; gx++) for (let gy = -6; gy <= 6 && !botPlot; gy++) { const p = worldPlotAt(s, gx, gy, T0); if (p.kind === 'bot' && p.farm) botPlot = p; }
  assert.ok(botPlot);
  const m = plotPanelModel(s, botPlot!, T0);
  assert.deepEqual(m.actions.map(a => a.id), ['inspect', 'attack']);
  assert.ok(!m.actions.some(a => a.id === 'buy'));
});

/* ───────────── Üs ekranı geometrisi ───────────── */

test('plotCellAt: ada (0,0); boşluk plak değildir; negatif koordinatlar doğru', () => {
  assert.deepEqual(plotCellAt(8, 8), { gx: 0, gy: 0, onSlab: true });
  assert.equal(plotCellAt(ISLAND + 0.5, 8).onSlab, false);                // 2 birimlik köprü aralığı
  assert.deepEqual(plotCellAt(PLOT_PITCH + 1, 1), { gx: 1, gy: 0, onSlab: true });
  assert.deepEqual(plotCellAt(-3, -3), { gx: -1, gy: -1, onSlab: true });
  assert.equal(plotCellAt(-1, 5).onSlab, false);                           // -1 komşu plağın sağındaki boşluktur
  const c = plotCenter(-2, 3);
  assert.deepEqual(plotCellAt(c.x, c.y), { gx: -2, gy: 3, onSlab: true });
});

test('parsel kimliği dünya haritasıyla aynıdır: Üs katmanındaki hücre = w{gx}_{gy}', () => {
  const s = fresh();
  const b = plotBox(2, -1);
  const c = plotCellAt(b.x + 1, b.y + 1);
  assert.equal(worldPlotAt(s, c.gx, c.gy, T0).id, 'w2_-1');
});

function viewCam(scaleMul: number, cx = 8, cy = 8): IsoCamera {
  const k = cam(); const w = 360, h = 700;
  const v = defaultView(k, w, bounds);
  applyView(k, { scale: v.scale * scaleMul, cx, cy }, w, h);
  return k;
}

test('visibleCells: varsayılan görünümde ada görünür ve komşu parseller de vardır; uzaktan yakına sıralı', () => {
  const k = viewCam(1), cells = visibleCells(k, 360, 700);
  assert.ok(cells.some(c => c.gx === 0 && c.gy === 0));
  assert.ok(cells.length > 1, 'komşu parseller her zaman görünür olmalı');
  const depth = (c: { gx: number; gy: number }): number => { const p = plotCenter(c.gx, c.gy); return k.depth(p.x, p.y); };
  for (let i = 1; i < cells.length; i++) assert.ok(depth(cells[i - 1]) <= depth(cells[i]));
});

test('visibleCells: kamera uzağa kayınca yeni parseller üretilir (sonsuz harita); sayı sınırlı kalır', () => {
  const far = viewCam(0.4, 5000, -3000), cells = visibleCells(far, 360, 700);
  assert.ok(cells.length > 0 && cells.length <= 220);
  assert.ok(cells.every(c => Math.abs(c.gx) > 100));
  const wide = visibleCells(viewCam(TERRITORY_ZOOM_MIN / 1.4), 360, 700);
  assert.ok(wide.length <= 220);
});

test('clampOpenView: yakınlaşma aralığı korunur, merkez serbest; NaN merkeze çekilir', () => {
  const k = cam(), fit = fitScale(k, 360, bounds);
  const lo = clampOpenView({ scale: 0.0001, cx: 1e12, cy: -1e12 }, k, 360, bounds);
  assert.ok(Math.abs(lo.scale - fit * TERRITORY_ZOOM_MIN) < 1e-9);
  assert.ok(Math.abs(lo.cx) <= 1e6 * PLOT_PITCH);
  const free = clampOpenView({ scale: fit, cx: 500, cy: -500 }, k, 360, bounds);
  assert.equal(free.cx, 500); assert.equal(free.cy, -500);          // eskiden ada sınırına kenetlenirdi
  assert.equal(clampOpenView({ scale: NaN, cx: NaN, cy: NaN }, k, 360, bounds).cx, 0);
});

test('isAwayFromHome / overviewView', () => {
  const k = cam(), d = defaultView(k, 360, bounds);
  assert.equal(isAwayFromHome({ ...d, cx: 8, cy: 8 }, k, 360, bounds), false);
  assert.equal(isAwayFromHome({ ...d, cx: 60, cy: 8 }, k, 360, bounds), true);
  const o = overviewView(k, 360, bounds);
  assert.equal(isAwayFromHome(o, k, 360, bounds), true);              // genel bakışta "Üssüm" görünür
  assert.ok(o.scale < d.scale);
});

test('localCamera: yerel kamera 4×4 parseli 16×16 plağa birebir oturtur', () => {
  const k = viewCam(1), b = plotBox(1, 0), f = ISLAND / 4, lc = localCamera(k, b.x, b.y, f);
  for (const [u, v, w] of [[0, 0, 0], [4, 0, 0], [4, 4, 0], [2, 1, 1]] as const) {
    const a = lc.project(u, v, w), e = k.project(b.x + f * u, b.y + f * v, f * w);
    assert.ok(Math.abs(a.x - e.x) < 1e-6 && Math.abs(a.y - e.y) < 1e-6);
  }
});
