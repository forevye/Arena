import test from 'node:test';
import assert from 'node:assert/strict';
import { IsoCamera, makeFarmCamera } from '../src/iso/camera';
import {
  applyView, buildStatus, buildingHull, clampView, convexHull, defaultView, fitScale, hudModel, panBy, pickBuilding,
  pointInConvex, producerBubble, snapPlacement, zoomAt, ZOOM_MAX, ZOOM_MIN, VIEW_LIMIT, type View,
} from '../src/app/pure/farmview';
import { newSave } from '../shared/save';
import { BUILD_MAX, BUILD_MIN, findFreeSpot, freeBuilders, startUpgrade, totalBuilders } from '../shared/rules/farm';
import type { BuildingInst } from '../shared/types';

const T0 = Date.UTC(2026, 11, 11, 9, 0, 0);
const W = 390, H = 640;
const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('Görünüm: merkez noktası ekran ortasına düşer', () => {
  const cam = makeFarmCamera();
  const v = defaultView(cam, W);
  applyView(cam, v, W, H);
  const p = cam.project(v.cx, v.cy, 0);
  near(p.x, W / 2); near(p.y, H / 2);
});

test('Görünüm: en uzak uzaklaştırmada tüm yapı alanı ekran genişliğine sığar', () => {
  const cam = makeFarmCamera();
  for (const w of [320, 360, 390, 480]) {
    const v = clampView({ ...defaultView(cam, w), scale: 1 }, cam, w);   // en küçük ölçeğe kıstır
    assert.equal(v.scale, fitScale(cam, w) * ZOOM_MIN);
    applyView(cam, v, w, H);
    const left = cam.project(BUILD_MIN, BUILD_MAX, 0).x, right = cam.project(BUILD_MAX, BUILD_MIN, 0).x;
    assert.ok(left >= 0 && right <= w, `w=${w}: ${left}..${right}`);
  }
});

test('Görünüm: açılış yakınlığı izin verilen aralıktadır', () => {
  const cam = makeFarmCamera();
  const d = defaultView(cam, W);
  assert.deepEqual(clampView(d, cam, W), d);
});

test('Yakınlaştırma: parmağın altındaki dünya noktası sabit kalır', () => {
  const cam = makeFarmCamera();
  let v: View = defaultView(cam, W);
  applyView(cam, v, W, H);
  const before = cam.unproject(300, 200, 0);
  v = zoomAt(v, cam, v.scale * 1.7, 300, 200, W, H);
  applyView(cam, v, W, H);
  const after = cam.unproject(300, 200, 0);
  near(before.x, after.x, 1e-6); near(before.y, after.y, 1e-6);
});

test('Kaydırma: sürükleme dünyayı parmakla aynı yönde taşır', () => {
  const cam = makeFarmCamera();
  const v0 = defaultView(cam, W); applyView(cam, v0, W, H);
  const p0 = cam.project(8, 8, 0);
  const v1 = panBy(v0, cam, 40, -25, W, H); applyView(cam, v1, W, H);
  const p1 = cam.project(8, 8, 0);
  near(p1.x - p0.x, 40, 1e-6); near(p1.y - p0.y, -25, 1e-6);
});

test('Kıstırma: ölçek sınırlı, kaydırma sınırsız (son duvar yok) ve bozuk sayılar güvenli', () => {
  const cam = makeFarmCamera();
  const fit = fitScale(cam, W);
  const big = clampView({ scale: 9999, cx: 99, cy: -99 }, cam, W);
  assert.ok(big.scale <= fit * ZOOM_MAX + 1e-9);
  assert.equal(big.cx, 99, 'ada dışına kaydırma engellenmez'); assert.equal(big.cy, -99);
  const small = clampView({ scale: 0.1, cx: 8, cy: 8 }, cam, W);
  assert.ok(small.scale >= fit * ZOOM_MIN - 1e-9);
  const far = clampView({ scale: fit, cx: 1e12, cy: -1e12 }, cam, W);
  assert.equal(far.cx, VIEW_LIMIT); assert.equal(far.cy, -VIEW_LIMIT);
  const bad = clampView({ scale: NaN, cx: NaN, cy: Infinity }, cam, W);
  assert.ok(Number.isFinite(bad.scale) && Number.isFinite(bad.cx) && Number.isFinite(bad.cy));
});

test('Kaydırma: dört yönde ve negatif koordinatlara da sınırsız gidilir', () => {
  const cam = makeFarmCamera();
  let v = defaultView(cam, W);
  for (const [dx, dy] of [[400, 0], [-400, 0], [0, 400], [0, -400]] as const) {
    for (let i = 0; i < 30; i++) v = clampView(panBy(v, cam, dx, dy, W, H), cam, W);
  }
  assert.ok(Number.isFinite(v.cx) && Number.isFinite(v.cy));
  const left = clampView(panBy(defaultView(cam, W), cam, 4000, 0, W, H), cam, W);
  assert.ok(left.cx < -50 || left.cy > 60, `${left.cx},${left.cy}`);
});

test('Dışbükey zarf ve nokta testi', () => {
  const hull = convexHull([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 5, y: 5 }]);
  assert.equal(hull.length, 4);
  assert.equal(pointInConvex(hull, 5, 5), true);
  assert.equal(pointInConvex(hull, 11, 5), false);
  assert.equal(pointInConvex(hull, -1, -1), false);
});

const mk = (id: string, kind: BuildingInst['kind'], x: number, y: number): BuildingInst => ({ id, kind, x, y, level: 1, rot: 0 });
const heightOf = (b: BuildingInst): number => (b.kind === 'tower' ? 3 : 1.6);

test('Dokunma: yapının tepesine dokunmak da yapıyı seçer, boşluk null döner', () => {
  const cam = makeFarmCamera(30);
  const tower = mk('t', 'tower', 6, 6);
  applyView(cam, defaultView(cam, W), W, H);
  const top = cam.project(7, 7, 2.8);   // kulenin üst kısmı, zeminde değil
  assert.equal(pickBuilding(cam, [tower], top.x, top.y, heightOf)?.id, 't');
  assert.equal(pickBuilding(cam, [tower], 2, 2, heightOf), null);
});

test('Dokunma: üst üste binen alanlarda öndeki yapı seçilir', () => {
  const cam = makeFarmCamera(30);
  applyView(cam, defaultView(cam, W), W, H);
  const back = mk('back', 'tower', 6, 6);       // arkada, uzun
  const front = mk('front', 'storage', 8, 8);   // önde
  const p = cam.project(8.6, 8.6, 0.3);
  assert.equal(pickBuilding(cam, [back, front], p.x, p.y, heightOf)?.id, 'front');
});

test('Yerleştirme: ızgaraya oturur ve yapı alanına kıstırılır', () => {
  assert.deepEqual(snapPlacement('barn', 8, 8), { x: 7, y: 7 });
  const lo = snapPlacement('barn', -5, -5);
  assert.deepEqual(lo, { x: BUILD_MIN, y: BUILD_MIN });
  const hi = snapPlacement('barn', 99, 99);
  assert.deepEqual(hi, { x: BUILD_MAX - 3, y: BUILD_MAX - 3 });
  // 2×1 pano döndürülünce 1×2 olur
  assert.deepEqual(snapPlacement('board', 99, 99, 0), { x: BUILD_MAX - 2, y: BUILD_MAX - 1 });
  assert.deepEqual(snapPlacement('board', 99, 99, 1), { x: BUILD_MAX - 1, y: BUILD_MAX - 2 });
});

test('Yapı tıklama alanı döndürmeye uyar', () => {
  const cam = makeFarmCamera(30);
  applyView(cam, defaultView(cam, W), W, H);
  const a = buildingHull(cam, { kind: 'board', x: 4, y: 4, rot: 0 }, 1);
  const b = buildingHull(cam, { kind: 'board', x: 4, y: 4, rot: 1 }, 1);
  assert.notDeepEqual(a, b);
});

test('Yapı durumu: inşaat, geliştirme ve boşta', () => {
  assert.equal(buildStatus({ level: 2, upgrading: null }, T0).phase, 'idle');
  const b = { level: 0, upgrading: { toLevel: 1, startedAt: T0, endsAt: T0 + 10_000 } };
  const s = buildStatus(b, T0 + 2_500);
  assert.equal(s.phase, 'building'); near(s.frac, 0.25); assert.equal(s.leftSec, 8);
  const u = buildStatus({ level: 1, upgrading: { toLevel: 2, startedAt: T0, endsAt: T0 + 10_000 } }, T0 + 99_000);
  assert.equal(u.phase, 'upgrading'); assert.equal(u.frac, 1); assert.equal(u.leftSec, 0);
});

test('Üretim baloncuğu: eşik, doluluk ve geliştirme sırasında gizlenme', () => {
  const s = newSave(T0);
  const gf = s.farm.buildings.find(b => b.kind === 'goldfield')!;
  assert.equal(producerBubble(gf, T0).show, false);
  const later = T0 + 3 * 3600_000;           // 3 saat × 120/sa = 360 → kapasite 300 dolar
  const p = producerBubble(gf, later);
  assert.equal(p.show, true); assert.equal(p.full, true); assert.equal(p.amount, 300);
  gf.upgrading = { toLevel: 2, startedAt: T0, endsAt: later + 1000 };
  assert.equal(producerBubble(gf, later).show, false);
  assert.equal(producerBubble(s.farm.buildings.find(b => b.kind === 'barn')!, later).show, false);
});

test('HUD modeli: yeni kayıt için tutarlı değerler', () => {
  const s = newSave(T0);
  const m = hudModel(s, T0);
  assert.equal(m.level, 1);
  assert.equal(m.builders.total, totalBuilders(s));
  assert.equal(m.builders.free, freeBuilders(s));
  assert.ok(m.gold.cap >= m.gold.value && m.gold.frac >= 0 && m.gold.frac <= 1);
  assert.ok(m.xpFrac >= 0 && m.xpFrac <= 1);
  const r = startUpgrade(s, s.farm.buildings.find(b => b.kind === 'storage')!.id, T0);
  assert.equal(r.ok, true, r.reason);
  assert.equal(hudModel(s, T0).builders.free, m.builders.free - 1);
});

test('findFreeSpot: verilen noktaya en yakın boş yeri bulur', () => {
  const s = newSave(T0);
  const a = findFreeSpot(s.farm.buildings, 'storage', 0, { x: BUILD_MIN, y: BUILD_MIN })!;
  assert.ok(a.x <= BUILD_MIN + 1 && a.y <= BUILD_MIN + 1, JSON.stringify(a));
  const c = findFreeSpot(s.farm.buildings, 'storage')!;
  assert.ok(c);
});

test('Kamera sınıfı: unproject, project işleminin tersidir', () => {
  const cam = new IsoCamera({ yawDeg: 45, elevDeg: 30, scale: 37, ox: 11, oy: -4 });
  const p = cam.project(5.5, 9.25, 0);
  const q = cam.unproject(p.x, p.y, 0);
  near(q.x, 5.5); near(q.y, 9.25);
});
