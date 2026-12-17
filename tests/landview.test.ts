// Genişleyen üs görünümü: görünür parseller, LOD, etiket demiri/çakışma, parsel paneli modeli, "Üssüme Dön".
// Çalıştırma:  npx tsx --test tests/landview.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFarmCamera } from '../src/iso/camera';
import { applyView, clampView, defaultView, fitScale, panBy, zoomAt, ZOOM_MIN } from '../src/app/pure/farmview';
import {
  LOD_DETAIL_MIN, LOD_MEDIUM_MIN, MAX_VISIBLE_PLOTS, homeView, lodFor, needsHomeButton, placeLabels, plotAnchor, plotAtScreen, plotCorners, plotLook, plotPanelModel, visiblePlots,
} from '../src/app/pure/landview';
import { defaultExt } from '../shared/contract/v3';
import { newSave } from '../shared/save';
import { claimLand, landExpansionCost, plotId, worldPlotAt } from '../shared/world';
import type { SaveData } from '../shared/types';

const T0 = new Date(2026, 11, 9, 12).getTime();
const W = 390, H = 844;
const fresh = (seed = 4321): SaveData => { const s = newSave(T0, seed); s.ext = defaultExt(seed); s.res.gold = 1_000_000; return s; };
const camAt = (scaleFactor: number, cx = 8, cy = 8, w = W, h = H) => {
  const cam = makeFarmCamera();
  const fit = fitScale(cam, w);
  applyView(cam, { scale: fit * scaleFactor, cx, cy }, w, h);
  return cam;
};

test('LOD: eşikler tutarlı ve en uzak yakınlaştırmada "far"', () => {
  assert.equal(lodFor(LOD_DETAIL_MIN), 'detail');
  assert.equal(lodFor(LOD_DETAIL_MIN - 0.01), 'medium');
  assert.equal(lodFor(LOD_MEDIUM_MIN), 'medium');
  assert.equal(lodFor(LOD_MEDIUM_MIN - 0.01), 'far');
  const cam = makeFarmCamera();
  assert.equal(lodFor(fitScale(cam, W) * ZOOM_MIN), 'far');
  assert.equal(lodFor(defaultView(cam, W).scale), 'detail');
});

test('görünür parseller: ana parsel dahil, tekrarsız, merkeze yakın olan önce ve sayı sınırlı', () => {
  for (const f of [3.2, 1.4, 1, 0.5, ZOOM_MIN]) {
    const cam = camAt(f);
    const list = visiblePlots(cam, W, H, 60);
    const keys = list.map(p => `${p.gx},${p.gy}`);
    assert.equal(new Set(keys).size, keys.length, 'tekrar var');
    assert.ok(list.length >= 1 && list.length <= MAX_VISIBLE_PLOTS, `f=${f}: ${list.length}`);
    assert.deepEqual(list[0], { gx: 0, gy: 0 }, 'merkez ana parselde: ilk sırada olmalı');
  }
  // uzaklaştıkça daha çok parsel görünür
  assert.ok(visiblePlots(camAt(ZOOM_MIN), W, H, 0).length > visiblePlots(camAt(1.4), W, H, 0).length);
  // en uzak yakınlaştırmada en az iki halka (5×5'in önemli kısmı) çevre var
  assert.ok(visiblePlots(camAt(ZOOM_MIN), W, H, 0).length >= 16);
});

test('görünür parseller: dört yönde ve negatif koordinatlarda da üretilir (son duvar yok)', () => {
  for (const [cx, cy] of [[-400, 8], [400, 8], [8, -400], [8, 400], [-2500, -2500], [1_000_000 * 16, -1_000_000 * 16]] as const) {
    const cam = camAt(1, cx, cy);
    const list = visiblePlots(cam, W, H, 0);
    assert.ok(list.length > 0, `${cx},${cy}`);
    const mid = list[0];
    assert.ok(Math.abs(mid.gx * 16 + 8 - cx) < 24 && Math.abs(mid.gy * 16 + 8 - cy) < 24, `${cx},${cy} -> ${mid.gx},${mid.gy}`);
  }
});

test('ekran noktası → parsel, parsel köşeleriyle tutarlı', () => {
  const cam = camAt(0.6, 8, 8);
  for (const [gx, gy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1], [-1, -1], [2, 1], [-3, 2]] as const) {
    const c = plotCorners(cam, gx, gy);
    const mid = { x: (c[0].x + c[2].x) / 2, y: (c[0].y + c[2].y) / 2 };
    assert.deepEqual(plotAtScreen(cam, mid.x, mid.y), { gx, gy });
  }
});

test('etiket demiri: tam görünen parselde merkez; kenara taşan parselde ekran içinde; görünmeyende null', () => {
  const cam = camAt(ZOOM_MIN, 8, 8);
  const full = plotAnchor(cam, 0, 0, W, H)!;
  const c = plotCorners(cam, 0, 0);
  assert.ok(Math.abs(full.x - (c[0].x + c[2].x) / 2) < 1 && Math.abs(full.y - (c[0].y + c[2].y) / 2) < 1);
  const zoomed = camAt(3.2, 8, 8);
  const part = plotAnchor(zoomed, 1, 0, W, H, 8, 400);
  if (part) assert.ok(part.x >= 8 && part.x <= W - 8 && part.y >= 8 && part.y <= H - 8);
  assert.equal(plotAnchor(camAt(1, 8, 8), 40, 40, W, H), null);
});

test('etiketler çakışmaz; öncelik korunur', () => {
  const cands = [
    { id: 'a', x: 100, y: 100, w: 80, h: 24, priority: 1 },
    { id: 'b', x: 110, y: 104, w: 80, h: 24, priority: 5 },
    { id: 'c', x: 300, y: 100, w: 80, h: 24, priority: 0 },
  ];
  const out = placeLabels(cands);
  assert.deepEqual(out.map(o => o.id).sort(), ['b', 'c']);
  for (const a of out) for (const b of out) if (a !== b) assert.ok(a.left + a.w <= b.left || b.left + b.w <= a.left || a.top + a.h <= b.top || b.top + b.h <= a.top);
  assert.equal(placeLabels(Array.from({ length: 100 }, (_, i) => ({ id: 'x' + i, x: i * 100, y: 0, w: 10, h: 10, priority: i })), 4, 10).length, 10);
});

test('parsel görünüşü: dört durum ayrışır', () => {
  assert.equal(plotLook('me', true), 'home');
  assert.equal(plotLook('land', true), 'owned');
  assert.equal(plotLook('bot', false), 'rival');
  assert.equal(plotLook('empty', true), 'buyable');
  assert.equal(plotLook('empty', false), 'locked');
});

test('parsel paneli: fiyat kuraldan gelir, eksik altın ve kilitli durum doğru bildirilir', () => {
  const s = fresh();
  const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([x, y]) => worldPlotAt(s, x, y, T0).kind === 'empty')!;
  const m = plotPanelModel(s, nb[0], nb[1], T0);
  assert.equal(m.look, 'buyable'); assert.equal(m.canBuy, true); assert.equal(m.price, landExpansionCost(s));
  s.res.gold = landExpansionCost(s) - 25;
  const poor = plotPanelModel(s, nb[0], nb[1], T0);
  assert.equal(poor.canBuy, false); assert.equal(poor.missing, 25); assert.match(poor.condition, /25 altın eksik/);
  s.res.gold = 1_000_000;
  const far = plotPanelModel(s, 30, 30, T0);
  assert.equal(far.look, 'locked'); assert.equal(far.canBuy, false); assert.equal(far.price, landExpansionCost(s)); assert.match(far.condition, /komşu/);
  assert.equal(plotPanelModel(s, 0, 0, T0).look, 'home');
  assert.equal(claimLand(s, plotId(nb[0], nb[1])).ok, true);
  const owned = plotPanelModel(s, nb[0], nb[1], T0);
  assert.equal(owned.look, 'owned'); assert.equal(owned.canBuy, false);
  const rival = [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].flatMap(gx => [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(gy => [gx, gy] as const)).find(([x, y]) => worldPlotAt(s, x, y, T0).kind === 'bot')!;
  const r = plotPanelModel(s, rival[0], rival[1], T0);
  assert.equal(r.look, 'rival'); assert.equal(r.tag, 'BOT'); assert.ok(r.rival && r.rival.farmId.length > 0);
});

test('"Üssüme Dön": uzaklaşınca görünür, üste dönünce gizlenir', () => {
  const cam = makeFarmCamera();
  const def = defaultView(cam, W);
  assert.equal(needsHomeButton(def, def.scale), false);
  assert.equal(needsHomeButton({ ...def, cx: 80, cy: -40 }, def.scale), true);
  assert.equal(needsHomeButton({ ...def, scale: def.scale * 0.3 }, def.scale), true);
  const back = homeView(def.scale);
  assert.equal(needsHomeButton(back, def.scale), false);
  // pan + zoom + eve dönüş
  let v = def;
  for (let i = 0; i < 12; i++) v = clampView(panBy(v, cam, 300, 120, W, H), cam, W);
  v = clampView(zoomAt(v, cam, v.scale * 0.4, 100, 100, W, H), cam, W);
  assert.equal(needsHomeButton(v, def.scale), true);
  assert.equal(needsHomeButton(clampView(homeView(def.scale), cam, W), def.scale), false);
});
