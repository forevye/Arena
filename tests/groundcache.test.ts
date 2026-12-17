// Zemin katmanı önbelleği: kaydırma yeniden çizim gerektirmez; ölçek/imza değişince ya da pay aşılınca gerekir; gerdirme eşlemesi kesindir.
// Çalıştırma:  npx tsx --test tests/groundcache.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFarmCamera } from '../src/iso/camera';
import { applyView } from '../src/app/pure/farmview';
import { layerCovers, layerMargin, layerOrigin, stretchRect, type LayerState } from '../src/app/pure/groundcache';

const W = 390, H = 700;
const state = (cam: { scale: number; ox: number; oy: number }, sig = 'a'): LayerState => ({ scale: cam.scale, ox: cam.ox, oy: cam.oy, w: W, h: H, margin: layerMargin(W, H), sig });

test('Önbellek: küçük kaydırma yeniden kullanılır, pay aşılınca yenilenir', () => {
  const cam = makeFarmCamera(); applyView(cam, { scale: 40, cx: 8, cy: 8 }, W, H);
  const c = state(cam);
  assert.ok(layerCovers(c, cam, W, H, 'a'));
  const m = c.margin;
  assert.ok(layerCovers(c, { scale: cam.scale, ox: cam.ox + m * 0.8, oy: cam.oy - m * 0.8 }, W, H, 'a'));
  assert.ok(!layerCovers(c, { scale: cam.scale, ox: cam.ox + m * 0.9, oy: cam.oy }, W, H, 'a'));
  assert.ok(!layerCovers(c, { scale: cam.scale * 1.01, ox: cam.ox, oy: cam.oy }, W, H, 'a'), 'ölçek değişti');
  assert.ok(!layerCovers(c, cam, W, H, 'b'), 'imza (kayıt/tema) değişti');
  assert.ok(!layerCovers(null, cam, W, H, 'a'));
});

test('Önbellek: bitmap ekranı kenar payı içinde tamamen örter', () => {
  const cam = makeFarmCamera(); applyView(cam, { scale: 40, cx: 8, cy: 8 }, W, H);
  const c = state(cam);
  for (const [dx, dy] of [[0, 0], [60, -40], [-80, 80]]) {
    const moved = { scale: cam.scale, ox: cam.ox + dx, oy: cam.oy + dy };
    assert.ok(layerCovers(c, moved, W, H, 'a'));
    const o = layerOrigin(c, moved);
    assert.ok(o.x <= 0 && o.y <= 0 && o.x + W + 2 * c.margin >= W && o.y + H + 2 * c.margin >= H, 'ekran bitmap içinde');
  }
});

test('Gerdirme eşlemesi: dünya noktası eski bitmap konumundan yeni ekran konumuna kesin gider', () => {
  const cam = makeFarmCamera(); applyView(cam, { scale: 30, cx: 20, cy: 5 }, W, H);
  const c = state(cam);
  const P = { x: 22, y: 9 };
  const s0 = cam.project(P.x, P.y, 0);
  const cam2 = makeFarmCamera(); applyView(cam2, { scale: 45, cx: 21, cy: 6 }, W, H);
  const s1 = cam2.project(P.x, P.y, 0);
  const r = stretchRect(c, cam2.scale, cam2.ox, cam2.oy);
  // eski bitmap içinde s0 noktası (x0 = -margin kökenli) → gerdirilmiş dikdörtgende karşılığı
  const fx = (s0.x + c.margin) / (W + 2 * c.margin), fy = (s0.y + c.margin) / (H + 2 * c.margin);
  assert.ok(Math.abs(r.x + fx * r.w - s1.x) < 1e-6 && Math.abs(r.y + fy * r.h - s1.y) < 1e-6);
  assert.ok(Math.abs(r.k - 1.5) < 1e-9);
});

test('Pay: küçük ekranda alt sınır, büyük ekranda üst sınır', () => {
  assert.equal(layerMargin(200, 300), 96);
  assert.equal(layerMargin(2000, 2000), 220);
});
