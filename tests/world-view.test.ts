import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorldPlot } from '../shared/contract/v3';
import {
  PLOT_SIZE, ROAD_WIDTH, SCALE_MAX, SCALE_MIN, applyView, blockOf, blockPad, buildingHeight, canShowAttack, centerOn, clampView, createDisposer, drawOrder,
  fitScaleFor, groundDetails, hitPlot, makeWorldCamera, panBy, pinchOf, pinchStep, placePlots, plotBadge, plotRect, rebuildLeftMs, shortName,
  visiblePlots, wheelFactor, worldBounds, zoomAt, type View,
} from '../src/screens/world/layout';

const W = 360, H = 560;
const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const mk = (gx: number, gy: number, kind: WorldPlot['kind'] = 'bot', level = 5): WorldPlot =>
  ({ id: `p${gx}_${gy}`, gx, gy, kind, name: `Parsel ${gx},${gy}`, level, trophies: 100 + level, ...(kind === 'bot' ? { farm: { id: `f${gx}${gy}`, botId: 'b', name: 'x', avatar: 'a', seed: 1, power: 10, trophies: 100 } } : {}) });
const grid = (n: number): WorldPlot[] => { const a: WorldPlot[] = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a.push(mk(x, y, x === 0 && y === 0 ? 'me' : 'bot')); return a; };

test('Yerleşim: parseller çakışmaz, 4\'lü kareler arasında yol payı vardır', () => {
  const rs = grid(4).map(p => plotRect(p.gx, p.gy));
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    assert.ok(a.x + a.w <= b.x + 1e-9 || b.x + b.w <= a.x + 1e-9 || a.y + a.h <= b.y + 1e-9 || b.y + b.h <= a.y + 1e-9, 'çakışma');
  }
  const gapIn = plotRect(1, 0).x - (plotRect(0, 0).x + PLOT_SIZE), gapRoad = plotRect(2, 0).x - (plotRect(1, 0).x + PLOT_SIZE);
  near(gapRoad, ROAD_WIDTH); assert.ok(gapRoad > gapIn * 4);
});

test('Yerleşim: negatif koordinatlar aynı kareye doğru düşer', () => {
  assert.deepEqual(blockOf(-1, -2), { bx: -1, by: -1 });
  assert.deepEqual(blockOf(-3, 0), { bx: -2, by: 0 });
  assert.ok(plotRect(-1, 0).x < plotRect(0, 0).x);
  const pad = blockPad(0, 0), r = plotRect(0, 0);
  assert.ok(pad.x < r.x && pad.y < r.y && pad.x + pad.w > plotRect(1, 1).x + PLOT_SIZE);
});

test('Sınırlar: boş liste çökmez, doluda tüm parselleri kapsar', () => {
  const b0 = worldBounds([]); assert.ok(b0.maxX > b0.minX);
  const placed = placePlots(grid(4)), b = worldBounds(placed);
  for (const p of placed) assert.ok(p.rect.x >= b.minX && p.rect.x + p.rect.w <= b.maxX && p.rect.y >= b.minY && p.rect.y + p.rect.h <= b.maxY);
});

test('Görünüm: merkez noktası ekran ortasına düşer', () => {
  const cam = makeWorldCamera(), v: View = { scale: 20, cx: 11, cy: 7 };
  applyView(cam, v, W, H);
  const p = cam.project(v.cx, v.cy, 0); near(p.x, W / 2); near(p.y, H / 2);
});

test('Kaydırma: parmakla sağa çekince içerik sağa gider (merkez sola)', () => {
  const cam = makeWorldCamera(), b = worldBounds(placePlots(grid(8)));
  const v: View = { scale: 20, cx: 15, cy: 15 };
  applyView(cam, v, W, H);
  const before = cam.project(10, 10, 0);
  const v2 = panBy(v, cam, 50, 30, b);
  applyView(cam, v2, W, H);
  const after = cam.project(10, 10, 0);
  near(after.x - before.x, 50, 1e-4); near(after.y - before.y, 30, 1e-4);
});

test('Yakınlaştırma: parmağın altındaki dünya noktası yerinde kalır, ölçek sınırlanır', () => {
  const cam = makeWorldCamera(), b = worldBounds(placePlots(grid(8)));
  const v: View = { scale: 20, cx: 15, cy: 15 };
  applyView(cam, v, W, H);
  const sx = 90, sy = 400, w0 = cam.unproject(sx, sy, 0);
  const v2 = zoomAt(v, 1.5, sx, sy, W, H, b);
  near(v2.scale, 30);
  const cam2 = makeWorldCamera(v2.scale); applyView(cam2, v2, W, H);
  const q = cam2.project(w0.x, w0.y, 0); near(q.x, sx, 1e-4); near(q.y, sy, 1e-4);
  assert.equal(zoomAt(v, 1000, sx, sy, W, H, b).scale, SCALE_MAX);
  assert.equal(zoomAt(v, 0.0001, sx, sy, W, H, b).scale, SCALE_MIN);
});

test('Kıstırma: merkez harita sınırından fazla taşamaz', () => {
  const b = worldBounds(placePlots(grid(4)));
  const v = clampView({ scale: 20, cx: 9999, cy: -9999 }, b);
  assert.ok(v.cx < b.maxX + 10 && v.cy > b.minY - 10);
  const c = centerOn({ scale: 20, cx: 0, cy: 0 }, 5, 6, b); near(c.cx, 5); near(c.cy, 6);
  const fit = fitScaleFor(b, W, H); assert.ok(fit >= SCALE_MIN && fit <= SCALE_MAX);
});

test('Jest: iki parmak çarpanı ve orta nokta kayması; tekerlek yönü', () => {
  const a = pinchOf({ x: 0, y: 0 }, { x: 100, y: 0 }), c = pinchOf({ x: -10, y: 10 }, { x: 150, y: 10 });
  const st = pinchStep(a, c);
  near(st.factor, 1.6); near(st.dx, 20); near(st.dy, 10);
  assert.equal(pinchStep({ d: 0, mx: 0, my: 0 }, c).factor, 1);
  assert.ok(wheelFactor(-100) > 1 && wheelFactor(100) < 1 && wheelFactor(0) === 1);
});

test('Görünürlük: yalnızca ekrana değen parseller seçilir, uzak olanlar elenir', () => {
  const placed = placePlots(grid(30)), cam = makeWorldCamera(24);
  const v: View = { scale: 24, cx: placed[0].cx, cy: placed[0].cy };
  applyView(cam, v, W, H);
  const vis = visiblePlots(cam, placed, W, H);
  assert.ok(vis.length > 0 && vis.length < placed.length / 4, `görünen ${vis.length}/${placed.length}`);
  assert.ok(vis.some(p => p.plot.kind === 'me'));
  const far = placed.find(p => p.plot.gx === 29 && p.plot.gy === 29)!;
  assert.ok(!vis.includes(far));
});

test('Çizim sırası: uzaktan yakına', () => {
  const placed = placePlots(grid(3)), cam = makeWorldCamera(20), o = drawOrder(cam, placed);
  for (let i = 1; i < o.length; i++) assert.ok(cam.depth(o[i - 1].cx, o[i - 1].cy) <= cam.depth(o[i].cx, o[i].cy));
});

test('Dokunma: parsel ortasına dokunmak o parseli verir; boşluğa/yola dokunmak null', () => {
  const placed = placePlots(grid(4)), cam = makeWorldCamera(24);
  applyView(cam, { scale: 24, cx: placed[5].cx, cy: placed[5].cy }, W, H);
  for (const p of placed.slice(0, 8)) {
    const s = cam.project(p.cx, p.cy, buildingHeight(p.plot.kind, p.plot.level) * 0.5);
    assert.equal(hitPlot(cam, placed, s.x, s.y)?.plot.id, p.plot.id, p.plot.id);
  }
  const road = plotRect(1, 0).x + PLOT_SIZE + (plotRect(2, 0).x - plotRect(1, 0).x - PLOT_SIZE) / 2;
  const rs = cam.project(road, plotRect(0, 0).y + 2, 0);
  assert.equal(hitPlot(cam, placed, rs.x, rs.y), null);
  assert.equal(hitPlot(cam, placed, -500, -500), null);
});

test('Dokunma: arkadaki parselin üstüne taşan yakın yapının çatısına dokunmak yakın parseli seçer', () => {
  const placed = placePlots([mk(0, 0, 'bot', 20), mk(0, 1, 'bot', 20)]), cam = makeWorldCamera(40);
  applyView(cam, { scale: 40, cx: placed[1].cx, cy: placed[1].cy }, W, H);
  const front = placed.reduce((a, b) => (cam.depth(a.cx, a.cy) > cam.depth(b.cx, b.cy) ? a : b));
  const roof = cam.project(front.cx, front.cy, buildingHeight('bot', 20) + 0.5);
  assert.equal(hitPlot(cam, placed, roof.x, roof.y)?.plot.id, front.plot.id);
});

test('Zemin ayrıntıları: aynı tohum aynı sonuç; 2–3 leke; değerler parsel içinde', () => {
  const a = groundDetails(12345), b = groundDetails(12345), c = groundDetails(54321);
  assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  for (const seed of [1, 2, 3, 99, 4096]) {
    const g = groundDetails(seed);
    assert.ok(g.blotches.length >= 2 && g.blotches.length <= 3);
    for (const x of [...g.blotches, ...g.tufts]) assert.ok(x.u > 0 && x.u < 1 && x.v > 0 && x.v < 1);
  }
});

test('Parsel durumu: yeniden inşa, saldırı düğmesi yalnız bot + rakip verisiyle', () => {
  const t = 1_000_000, bot = mk(1, 0), rebuilding = { ...bot, rebuildUntil: t + 5000 }, me = mk(0, 0, 'me'), empty = mk(2, 0, 'empty', 0);
  assert.equal(plotBadge(bot, t), 'bot'); assert.equal(plotBadge(rebuilding, t), 'rebuilding'); assert.equal(plotBadge({ ...rebuilding, rebuildUntil: t - 1 }, t), 'bot');
  assert.equal(plotBadge(me, t), 'me'); assert.equal(plotBadge(empty, t), 'empty');
  assert.equal(rebuildLeftMs(rebuilding, t), 5000); assert.equal(rebuildLeftMs(bot, t), 0);
  assert.ok(canShowAttack(bot) && !canShowAttack(me) && !canShowAttack(empty) && !canShowAttack({ ...bot, farm: undefined }));
  assert.equal(buildingHeight('empty', 3), 0);
});

test('İsim kısaltma: uzun isim kesilir, emoji/Türkçe harf bozulmaz', () => {
  assert.equal(shortName('  Kısa  '), 'Kısa');
  const s = shortName('Çok Uzun Bir Parsel İsmi Burada', 10); assert.equal([...s].length, 10); assert.ok(s.endsWith('…'));
  assert.equal([...shortName('😀'.repeat(30), 5)].length, 5);
});

test('Temizlik: dispose tüm dinleyicileri kaldırır, ikinci çağrı zararsız, hata diğerlerini durdurmaz', () => {
  const target = new EventTarget(), d = createDisposer();
  let hits = 0, ran = 0;
  d.listen(target, 'ping', () => { hits++; });
  d.listen(target, 'ping', () => { hits++; }, { passive: false });
  d.add(() => { ran++; });
  d.add(() => { throw new Error('bilerek'); });
  d.add(() => { ran++; });
  assert.equal(d.size, 5);
  target.dispatchEvent(new Event('ping')); assert.equal(hits, 2);
  const origErr = console.error; console.error = () => {};
  try { d.dispose(); d.dispose(); } finally { console.error = origErr; }
  target.dispatchEvent(new Event('ping'));
  assert.equal(hits, 2, 'dinleyici sızdı'); assert.equal(ran, 2); assert.ok(d.disposed);
  d.listen(target, 'ping', () => { hits++; }); target.dispatchEvent(new Event('ping'));
  assert.equal(hits, 2, 'kapanmış toplayıcıya dinleyici eklenmemeli');
});
