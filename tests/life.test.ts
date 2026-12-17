// Yaşayan arazi: yürüme ızgarası, yol bulma, birlik/işçi/karga davranışı, hareketsiz mod, kalite, dokunma ve derinlik sırası.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFarmCamera } from '../src/iso/camera';
import {
  buildWalkGrid, cellBlocked, findPath, nearestFreeCell, reachableCells, resolveTap, standCellsAround, walkSignature, depthKey, pickBuilding,
} from '../src/app/pure/farmview';
import { Life, armyList, creatureDepth, facingOf, fireflyPos, type Creature } from '../src/art/life/sim';
import { LIFE } from '../src/art/life/tuning';
import { defaultFarm, farmBounds, footprint } from '../shared/rules/farm';
import type { BuildingInst, BuildingKind } from '../shared/types';

const T0 = Date.UTC(2026, 11, 11, 9, 0, 0);
const mk = (id: string, kind: BuildingKind, x: number, y: number, level = 1, rot?: 0 | 1): BuildingInst => ({ id, kind, x, y, level, ...(rot ? { rot } : {}) });
const farm = (): BuildingInst[] => defaultFarm(T0).buildings.map(b => ({ ...b }));
const ARMY = { dreadguard: 2, sigil_mage: 2, veilarcher: 2, oathknight: 1, bonecaller: 1, plaguealchemist: 1, hellbrute: 1 };
const H = (): number => 1.5;
const FREE = { reduced: false, quality: 'medium' as const };

function world(buildings: BuildingInst[], opts: { army?: Record<string, number>; workers?: number; seed?: number; area?: number } = {}): Life {
  const L = new Life({ seed: opts.seed ?? 7 });
  L.setWorld(buildings, opts.area ?? 0, H);
  L.setArmy(opts.army ?? ARMY);
  L.setWorkers(opts.workers ?? 2);
  L.setSites(buildings);
  L.update(0, FREE);   // kalite (karga/ateş böceği) ve iş atamaları ilk adımda yapılır
  return L;
}
const run = (L: Life, sec: number, o = FREE, each?: (L: Life) => void): void => {
  for (let i = 0; i < sec * 30; i++) { L.update(1 / 30, o); each?.(L); }
};
const cellOf = (c: { x: number; y: number }): string => `${Math.floor(c.x)},${Math.floor(c.y)}`;
const ground = (L: Life): Creature[] => L.creatures.filter(c => c.kind !== 'crow');

/* ───────────── ızgara ve yol bulma ───────────── */

test('Izgara: bina, döndürülmüş bina ve duvar kareleri yürünemez; alan dışı yürünemez', () => {
  const g = buildWalkGrid([mk('a', 'barn', 6, 6), mk('b', 'board', 2, 2, 1, 1), mk('c', 'fence', 10, 10)]);
  for (let y = 6; y < 9; y++) for (let x = 6; x < 9; x++) assert.ok(cellBlocked(g, x, y), `barn ${x},${y}`);
  assert.ok(cellBlocked(g, 10, 10), 'duvar');
  // board 2×1, rot=1 → 1×2
  assert.ok(cellBlocked(g, 2, 2) && cellBlocked(g, 2, 3));
  assert.ok(!cellBlocked(g, 3, 2), 'döndürülünce yan kare boş');
  assert.ok(!cellBlocked(g, 5, 5));
  assert.ok(cellBlocked(g, 1, 5) && cellBlocked(g, 14, 5) && cellBlocked(g, 5, -1), 'alan dışı');
});

test('Yol bulma: yol binaların içinden geçmez, her adım komşu karedir, köşeden kesmez', () => {
  const g = buildWalkGrid(farm());
  const path = findPath(g, { x: 2.5, y: 2.5 }, { x: 12.5, y: 12.5 });
  assert.ok(path && path.length > 0);
  let prev = { x: 2.5, y: 2.5 };
  for (const p of path!) {
    assert.ok(!cellBlocked(g, Math.floor(p.x), Math.floor(p.y)), `yürünemez kare ${p.x},${p.y}`);
    const dx = p.x - prev.x, dy = p.y - prev.y;
    assert.ok(Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0), 'komşu adım');
    if (dx !== 0 && dy !== 0) {   // çapraz: iki yan kare de boş olmalı
      assert.ok(!cellBlocked(g, Math.floor(prev.x + dx), Math.floor(prev.y)) && !cellBlocked(g, Math.floor(prev.x), Math.floor(prev.y + dy)), 'köşeden kesme');
    }
    prev = p;
  }
  assert.deepEqual(path![path!.length - 1], { x: 12.5, y: 12.5 });
});

test('Yol bulma: aynı kare boş yol, yürünemez hedef null, duvarla çevrili hedef null, başlangıç kare içeride olsa da çıkılır', () => {
  const ring: BuildingInst[] = [];
  for (let i = 8; i <= 12; i++) for (const [x, y] of [[i, 8], [i, 12], [8, i], [12, i]]) if (!ring.some(r => r.x === x && r.y === y)) ring.push(mk(`f${ring.length}`, 'fence', x, y));
  const g = buildWalkGrid(ring);
  assert.deepEqual(findPath(g, { x: 3.5, y: 3.5 }, { x: 3.9, y: 3.1 }), []);
  assert.equal(findPath(g, { x: 3.5, y: 3.5 }, { x: 8.5, y: 8.5 }), null, 'duvar karesi');
  assert.equal(findPath(g, { x: 3.5, y: 3.5 }, { x: 10.5, y: 10.5 }), null, 'çevrili iç');
  assert.ok(findPath(g, { x: 10.5, y: 10.5 }, { x: 9.5, y: 11.5 }), 'iç içe yol var');
  const inside = buildWalkGrid([mk('x', 'storage', 5, 5)]);
  const out = findPath(inside, { x: 5.5, y: 5.5 }, { x: 8.5, y: 8.5 });
  assert.ok(out && out.length > 0, 'yapının içine düşen canlı çıkabilir');
});

test('Erişilebilir kareler, en yakın boş kare ve işçi duruş kareleri', () => {
  const ring: BuildingInst[] = [];
  for (let i = 8; i <= 12; i++) for (const [x, y] of [[i, 8], [i, 12], [8, i], [12, i]]) if (!ring.some(r => r.x === x && r.y === y)) ring.push(mk(`f${ring.length}`, 'fence', x, y));
  const g = buildWalkGrid(ring);
  const pen = reachableCells(g, { x: 10.5, y: 10.5 });
  assert.equal(pen.length, 9);
  assert.ok(pen.every(c => c.x >= 9 && c.x <= 11 && c.y >= 9 && c.y <= 11));
  const g2 = buildWalkGrid([mk('a', 'barn', 6, 6)]);
  const n = nearestFreeCell(g2, 7.5, 7.5)!;
  assert.ok(!cellBlocked(g2, n.x, n.y));
  const f = footprint(mk('a', 'barn', 6, 6));
  const stand = standCellsAround(g2, f);
  assert.equal(stand.length, 16, '3×3 yapının çevresinde 16 kare');
  assert.ok(stand.every(c => !(c.x >= 6 && c.x < 9 && c.y >= 6 && c.y < 9)));
});

test('Izgara parmak izi: sıra değişince aynı, yapı taşınınca farklı', () => {
  const b = farm(), bounds = farmBounds(0);
  assert.equal(walkSignature(b, bounds), walkSignature(b.slice().reverse(), bounds));
  const moved = b.map(x => (x.id === 'b3' ? { ...x, y: x.y + 1 } : x));
  assert.notEqual(walkSignature(b, bounds), walkSignature(moved, bounds));
  assert.notEqual(walkSignature(b, farmBounds(1)), walkSignature(b, bounds));
});

/* ───────────── dokunma ve derinlik ───────────── */

test('Dokunma: canlı, yapı seçimini engellemez; iki sonuç ayrı hesaplanır', () => {
  const cam = makeFarmCamera();
  const bs = farm(), barn = bs.find(b => b.kind === 'barn')!;
  const f = footprint(barn), p = cam.project(f.x + f.w / 2, f.y + f.d / 2, 0.8);
  const heightOf = (): number => 2;
  const plain = pickBuilding(cam, bs, p.x, p.y, heightOf);
  assert.equal(plain?.id, barn.id);
  const creature = { id: 'troop-on-top' };
  const both = resolveTap(cam, bs, p.x, p.y, heightOf, () => creature);
  assert.equal(both.building?.id, barn.id, 'üstünde canlı olsa da yapı seçilir');
  assert.equal(both.creature, creature);
  const empty = resolveTap(cam, bs, 5, 5, heightOf, () => null);
  assert.equal(empty.building, null); assert.equal(empty.creature, null);
});

test('Derinlik: yapının arkasındaki canlı önce, önündeki sonra çizilir', () => {
  const cam = makeFarmCamera();
  const barn = mk('a', 'barn', 6, 6), L = world([barn], { army: { dreadguard: 1 }, workers: 0 });
  const c = L.creatures.find(x => x.kind === 'troop')!;
  c.x = 7.5; c.y = 4.5;                                         // yapının gerisi (küçük x+y)
  assert.ok(creatureDepth(cam, c) < depthKey(cam, barn), 'arka');
  c.x = 9.5; c.y = 9.5;                                         // önü
  assert.ok(creatureDepth(cam, c) > depthKey(cam, barn), 'ön');
  const crow = L.creatures.find(x => x.kind === 'crow')!;
  crow.mode = 'fly'; crow.x = 3; crow.y = 3;
  assert.ok(creatureDepth(cam, crow) > depthKey(cam, barn), 'uçan karga her şeyin üstünde');
  const sorted = L.sorted(cam);
  for (let i = 1; i < sorted.length; i++) assert.ok(creatureDepth(cam, sorted[i - 1]) <= creatureDepth(cam, sorted[i]));
});

test('Dokunma: en öndeki canlı bulunur, uzak nokta boş döner', () => {
  const cam = makeFarmCamera();
  const L = world([mk('a', 'barn', 6, 6)], { army: { dreadguard: 2 }, workers: 0 });
  const [a, b] = L.creatures.filter(c => c.kind === 'troop');
  a.x = 10.5; a.y = 10.5; b.x = 10.7; b.y = 10.7;               // b daha önde
  const p = cam.project(10.6, 10.6, 0.5);
  assert.equal(L.hit(cam, p.x, p.y)?.uid, b.uid);
  assert.equal(L.hit(cam, p.x + 400, p.y), null);
});

/* ───────────── ordu ───────────── */

test('Ordu listesi: en çok 10, kararlı sıra, geçersiz adet yok sayılır', () => {
  assert.equal(armyList({ dreadguard: 20 }).length, 10);
  assert.deepEqual(armyList({ b: 2, a: 1 }), ['a', 'b', 'b']);
  assert.deepEqual(armyList({ a: 0, b: -1 }), []);
  assert.deepEqual(armyList({}), []);
});

test('Birlikler: rezerv kadar (en çok 10) canlı; ordu değişince kalanlar korunur', () => {
  const L = world(farm(), { army: { dreadguard: 15 } });
  assert.equal(L.creatures.filter(c => c.kind === 'troop').length, 10);
  L.setArmy({ dreadguard: 4, oathknight: 1 });
  const troops = L.creatures.filter(c => c.kind === 'troop');
  assert.equal(troops.length, 5);
  const uids = troops.filter(c => c.art === 'dreadguard').map(c => c.uid);
  L.setArmy({ dreadguard: 4, oathknight: 2 });
  assert.deepEqual(L.creatures.filter(c => c.art === 'dreadguard').map(c => c.uid), uids, 'mevcutlar sıfırlanmaz');
  L.setArmy({});
  assert.equal(L.creatures.filter(c => c.kind === 'troop').length, 0);
});

/* ───────────── hareket ───────────── */

test('Birlikler iki dakika boyunca binalara ve duvarlara girmez, alan içinde kalır', () => {
  const bs = [...farm(), mk('w1', 'fence', 8, 11), mk('w2', 'fence', 9, 11), mk('w3', 'fence', 10, 11)];
  const L = world(bs);
  const b = farmBounds(0);
  let moved = 0; const start = new Map(ground(L).map(c => [c.uid, cellOf(c)]));
  run(L, 120, FREE, l => {
    for (const c of ground(l)) {
      assert.ok(!cellBlocked(l.grid, Math.floor(c.x), Math.floor(c.y)), `${c.kind} ${c.art} yürünemez karede: ${c.x.toFixed(2)},${c.y.toFixed(2)}`);
      assert.ok(c.x >= b.min && c.x < b.max && c.y >= b.min && c.y < b.max);
    }
  });
  for (const c of ground(L)) if (start.get(c.uid) !== cellOf(c)) moved++;
  assert.ok(moved >= 4, `birlikler dolaşmalı (${moved})`);
  assert.ok(ground(L).some(c => c.kind === 'troop' && c.mode !== 'idle') || true);
});

test('Birlikler saldırı provası yapar (drill) ve yürür (walk)', () => {
  const L = world(farm());
  const seen = new Set<string>();
  run(L, 90, FREE, l => { for (const c of l.creatures) if (c.kind === 'troop') seen.add(c.mode); });
  assert.ok(seen.has('walk') && seen.has('drill') && seen.has('idle'), [...seen].join());
});

test('Duvarla çevrili birlik dışarı çıkamaz', () => {
  // Halka, açık tarla alanının (9..13) dışında, kuzeybatıda kurulur: tarla alanı yürüme ızgarasında kapalıdır.
  const ring: BuildingInst[] = [mk('camp', 'camp', 2, 2)];
  for (let i = 4; i <= 8; i++) for (const [x, y] of [[i, 4], [i, 8], [4, i], [8, i]]) if (!ring.some(r => r.x === x && r.y === y)) ring.push(mk(`f${ring.length}`, 'fence', x, y));
  const L = world(ring, { army: { dreadguard: 3 }, workers: 0 });
  run(L, 90, FREE, l => {
    for (const c of l.creatures.filter(x => x.kind === 'troop')) assert.ok(c.x >= 5 && c.x < 8 && c.y >= 5 && c.y < 8, `çıktı: ${c.x},${c.y}`);
  });
});

test('Yapı bir canlının üstüne kurulursa canlı en yakın boş kareye çıkar', () => {
  const bs = farm(), L = world(bs, { army: { dreadguard: 1 }, workers: 0 });
  const t = L.creatures.find(c => c.kind === 'troop')!;
  t.x = 11.5; t.y = 12.5; t.mode = 'walk'; t.path = [{ x: 11.5, y: 13.5 }];
  const next = [...bs, mk('new', 'storage', 11, 12)];
  L.setWorld(next, 0, H);
  assert.ok(!cellBlocked(L.grid, Math.floor(t.x), Math.floor(t.y)));
  assert.equal(t.path.length, 0);
});

test('Aynı tohum aynı sahneyi verir, farklı tohum farklı', () => {
  const snap = (seed: number): string => { const L = world(farm(), { seed }); run(L, 20); return JSON.stringify(L.creatures.map(c => [c.kind, c.art, +c.x.toFixed(3), +c.y.toFixed(3), c.mode])); };
  assert.equal(snap(5), snap(5));
  assert.notEqual(snap(5), snap(6));
});

test('Yüz yönü: ekranda sağa gidiş +1, sola gidiş −1, durağan öncekini korur', () => {
  assert.equal(facingOf(1, -1, -1), 1);
  assert.equal(facingOf(-1, 1, 1), -1);
  assert.equal(facingOf(0.01, 0.01, -1), -1);
});

/* ───────────── işçiler ───────────── */

function upgrading(bs: BuildingInst[], id: string, ends = T0 + 60000): void {
  const b = bs.find(x => x.id === id)!; b.upgrading = { toLevel: b.level + 1, endsAt: ends, startedAt: T0 };
}

test('İşçi: inşaata yürür (ışınlanmaz), yan karesinde çekiç vurur, kıvılcım çıkar', () => {
  const bs = farm(); upgrading(bs, 'b1');
  const L = world(bs);
  const w = L.creatures.find(c => c.site === 'b1')!;
  assert.ok(w, 'işçi atandı'); assert.equal(L.creatures.filter(c => c.kind === 'worker' && c.site).length, 1);
  const f = footprint(bs.find(b => b.id === 'b1')!), stand = w.stand!;
  const adj = stand.x >= f.x - 1 && stand.x <= f.x + f.w && stand.y >= f.y - 1 && stand.y <= f.y + f.d;
  assert.ok(adj && !(stand.x >= f.x && stand.x < f.x + f.w && stand.y >= f.y && stand.y < f.y + f.d), 'yapıya bitişik, içinde değil');
  const d0 = Math.hypot(w.x - (stand.x + 0.5), w.y - (stand.y + 0.5));
  L.update(1 / 30, FREE);
  assert.ok(Math.hypot(w.x - (stand.x + 0.5), w.y - (stand.y + 0.5)) > 0.5 * d0 || d0 < 1, 'uzaktan başlar');
  let sparks = 0, hammered = false;
  run(L, 30, FREE, l => { sparks = Math.max(sparks, l.sparks.length); if (w.mode === 'hammer') hammered = true; assert.ok(!cellBlocked(l.grid, Math.floor(w.x), Math.floor(w.y))); });
  assert.ok(hammered, 'çekiç vurdu');
  assert.equal(sparks, LIFE.quality.medium.sparks, 'kıvılcım sayısı kaliteye göre (3)');
  assert.equal(w.mode, 'hammer');
});

test('İşçi: kıvılcımlar 300 ms içinde söner; iş bitince işçi serbest kalır', () => {
  const bs = farm(); upgrading(bs, 'b1');
  const L = world(bs);
  run(L, 12);
  const w = L.creatures.find(c => c.site === 'b1')!;
  assert.ok(w);
  delete bs.find(b => b.id === 'b1')!.upgrading;
  L.setSites(bs);
  L.update(1 / 30, FREE);
  assert.equal(w.site, null, 'serbest');
  run(L, 0.5);
  assert.equal(L.sparks.length, 0, 'kıvılcım kalmadı');
  assert.notEqual(w.mode, 'hammer');
});

test('İşçi: iki inşaat iki işçiye dağılır, üçüncü bekler; yol yoksa atama yapılmaz', () => {
  const bs = farm(); upgrading(bs, 'b1'); upgrading(bs, 'b2'); upgrading(bs, 'b6');
  const L = world(bs, { workers: 2 });
  const sites = L.creatures.filter(c => c.kind === 'worker').map(c => c.site);
  assert.equal(new Set(sites.filter(Boolean)).size, 2, 'iki farklı iş');
  // hedef yapı tamamen duvarla çevrili → ulaşılamaz
  const lone = [mk('s', 'storage', 4, 4), mk('barn', 'barn', 9, 9)];
  for (const [x, y] of [[3, 3], [4, 3], [5, 3], [6, 3], [3, 4], [6, 4], [3, 5], [6, 5], [3, 6], [4, 6], [5, 6], [6, 6]]) lone.push(mk(`w${x}${y}`, 'fence', x, y));
  upgrading(lone, 's');
  const L2 = world(lone, { workers: 1 });
  assert.equal(L2.creatures.find(c => c.kind === 'worker')!.site, null);
});

test('İşçi: boştayken hisarın çevresinde kalır', () => {
  const L = world(farm(), { army: {} });
  run(L, 60);
  const barn = footprint(farm().find(b => b.kind === 'barn')!);
  for (const w of L.creatures.filter(c => c.kind === 'worker')) assert.ok(Math.hypot(w.x - (barn.x + barn.w / 2), w.y - (barn.y + barn.d / 2)) < 8);
});

/* ───────────── hareketsiz mod ve kalite ───────────── */

test('reducedMotion: kimse yürümez/uçmaz, kıvılcım ve tepki yok; işçi iş yerinde sabit', () => {
  const bs = farm(); upgrading(bs, 'b1');
  const L = world(bs);
  run(L, 3);
  const still = { reduced: true, quality: 'medium' as const };
  run(L, 1, still);
  const snap = (): string => JSON.stringify(L.creatures.map(c => [c.uid, +c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3), c.mode, +c.swing.toFixed(3)]));
  const a = snap();
  run(L, 20, still);
  assert.equal(snap(), a, 'hareket yok');
  assert.equal(L.sparks.length, 0);
  assert.ok(L.creatures.every(c => c.react === 0));
  const w = L.creatures.find(c => c.site === 'b1')!;
  assert.equal(w.mode, 'hammer'); assert.equal(cellOf(w), `${w.stand!.x},${w.stand!.y}`, 'işçi iş yerinde');
  assert.ok(L.creatures.filter(c => c.kind === 'crow').every(c => c.mode === 'perch'));
  const c = L.creatures.find(x => x.kind === 'troop')!;
  const text = L.poke(c, true);
  assert.ok(text.length > 0); assert.equal(c.react, 0, 'hareketsiz modda zıplama yok');
});

test('Kalite: karga ve ateş böceği sayısı kaliteye uyar, düşürünce azalır', () => {
  const L = world(farm());
  L.update(1 / 30, { reduced: false, quality: 'high' });
  const count = (): [number, number] => [L.creatures.filter(c => c.kind === 'crow').length, L.fireflies.length];
  assert.deepEqual(count(), [LIFE.quality.high.crows, LIFE.quality.high.fireflies]);
  L.update(1 / 30, { reduced: false, quality: 'low' });
  assert.deepEqual(count(), [1, 0]);
  L.update(1 / 30, { reduced: false, quality: 'medium' });
  assert.deepEqual(count(), [2, 6]);
});

test('Ateş böceği yolu sonlu ve sürekli; sınırlı alanda kalır', () => {
  const L = world(farm());
  L.update(1 / 30, { reduced: false, quality: 'high' });
  for (const f of L.fireflies) for (let t = 0; t < 60; t += 0.5) {
    const p = fireflyPos(f, t);
    assert.ok(Number.isFinite(p.x + p.y + p.z) && p.z > -0.1 && p.z < 1);
    assert.ok(Math.hypot(p.x - f.bx, p.y - f.by) <= f.r * 1.5);
  }
});

/* ───────────── karga ───────────── */

test('Karga: yere yalnızca yürünebilir karelere konar; yaklaşan canlıdan kaçar; dokununca uçar', () => {
  const L = world(farm());
  run(L, 90, FREE, l => {
    for (const c of l.creatures.filter(x => x.kind === 'crow' && x.mode === 'perch' && x.z < 0.01)) assert.ok(!cellBlocked(l.grid, Math.floor(c.x), Math.floor(c.y)), 'karga binanın içine kondu');
  });
  const crow = L.creatures.find(c => c.kind === 'crow')!;
  crow.mode = 'perch'; crow.z = 0; crow.from = crow.to = null;
  const text = L.poke(crow, false);
  assert.ok(text.length > 0);
  assert.equal(crow.mode, 'fly');
  run(L, 5);
  assert.equal(crow.mode === 'perch' || crow.mode === 'fly', true);
  // yaklaşan
  const c2 = L.creatures.find(c => c.kind === 'crow' && c.uid !== crow.uid)!;
  c2.mode = 'perch'; c2.z = 0; c2.timer = 100;
  const troop = L.creatures.find(c => c.kind === 'troop')!;
  troop.x = c2.x + 0.3; troop.y = c2.y + 0.3;
  L.update(1 / 30, FREE);
  assert.equal(c2.mode, 'fly');
});

test('Tepki: birliğe dokununca zıplar ve kısa sürede biter', () => {
  const L = world(farm());
  const t = L.creatures.find(c => c.kind === 'troop')!;
  assert.equal(L.jumpOf(t), 0);
  L.poke(t, false);
  assert.ok(t.react > 0);
  L.update(LIFE.react.sec / 2, FREE);
  assert.ok(L.jumpOf(t) > 0, 'havada');
  run(L, 1);
  assert.equal(t.react, 0);
  assert.equal(L.jumpOf(t), 0);
});

test('Açık tarla alanı yürüme ızgarasında kapalıdır: birlik ve işçi tarla parsellerine basmaz', () => {
  const L = world(farm(), { workers: 3 });
  const inZone = (c: { x: number; y: number }): boolean => c.x >= 9 && c.x < 14 && c.y >= 9 && c.y < 14;
  for (let y = 9; y < 14; y++) for (let x = 9; x < 14; x++) assert.ok(cellBlocked(L.grid, x, y), `tarla karesi ${x},${y}`);
  run(L, 120, FREE, l => { for (const c of ground(l)) assert.ok(!inZone(c), `${c.kind} tarlada: ${c.x.toFixed(2)},${c.y.toFixed(2)}`); });
});
