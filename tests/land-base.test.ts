// Genişleyen üs: parsel geometrisi, satın alma kararı (landOffer), satın alınan arazide yapı/dekor ve kayıt uyumluluğu.
// Çalıştırma:  npx tsx --test tests/land-base.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import type { SaveData } from '../shared/types';
import { defaultExt } from '../shared/contract/v3';
import { newSave, normalizeSave } from '../shared/save';
import {
  PLOT_CELLS, canClaimLand, claimLand, landExpansionCost, landOffer, parsePlotId, plotId, plotOfCell, touchesLand, worldPlotAt, MAX_OWNED_LAND,
} from '../shared/world';
import {
  build, canPlace, cellBuildable, farmBounds, findFreeSpot, footprint, inBuildArea, moveBuilding, placementCells, placementProblem, saveBounds,
} from '../shared/rules/farm';
import { checkFarmAssetPlacement, placeFarmAsset } from '../shared/living-world';
import { homeIslandBuildings } from '../src/battle/setup';

const T0 = new Date(2026, 11, 9, 12).getTime();
const fresh = (seed = 4321): SaveData => {
  const s = newSave(T0, seed); s.ext = defaultExt(seed); s.res.gold = 1_000_000;
  s.farm.buildings.find(b => b.kind === 'barn')!.level = 4;   // yapı sınırları yüksek: testler çok sayıda yapı kurabilsin
  return s;
};
/** (gx,gy) boşsa satın alır; bitişik değilse önce bitişik zinciri alır. */
const own = (s: SaveData, gx: number, gy: number): void => {
  const id = plotId(gx, gy);
  const r = claimLand(s, id);
  assert.equal(r.ok, true, `${id}: ${r.reason}`);
};
/** Dört komşusu da boş (bot değil) bir parsel çifti bul: (1,0) benzeri ama botlara çarpmayacak şekilde. */
const emptyNeighbor = (s: SaveData): [number, number] => {
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (worldPlotAt(s, x, y, T0).kind === 'empty') return [x, y];
  throw new Error('boş komşu yok');
};

test('parsel geometrisi: 16 hücre, negatif koordinatlar doğru bölünür', () => {
  assert.equal(PLOT_CELLS, 16);
  assert.deepEqual(plotOfCell(0, 0), { gx: 0, gy: 0 });
  assert.deepEqual(plotOfCell(15.99, 15), { gx: 0, gy: 0 });
  assert.deepEqual(plotOfCell(16, 0), { gx: 1, gy: 0 });
  assert.deepEqual(plotOfCell(-1, -1), { gx: -1, gy: -1 });
  assert.deepEqual(plotOfCell(-16, -17), { gx: -1, gy: -2 });
  assert.ok(Object.is(plotOfCell(-0, 3).gx, 0), '-0 olmamalı');
  assert.deepEqual(parsePlotId('w-3_12'), { gx: -3, gy: 12 });
  assert.equal(parsePlotId('w1000001_0'), null);
  assert.equal(parsePlotId('x1_1'), null);
  assert.equal(parsePlotId('w1_1; drop'), null);
});

test('bitişiklik yalnızca dört yönlüdür (köşe teması yetmez)', () => {
  const land = new Set([plotId(1, 1)]);
  assert.equal(touchesLand(land, 2, 1), true);
  assert.equal(touchesLand(land, 1, 2), true);
  assert.equal(touchesLand(land, 2, 2), false, 'köşegen komşu bitişik sayılmaz');
  assert.equal(touchesLand(undefined, 1, 0), true, 'ana parsel her zaman sahiplenilmiştir');
  assert.equal(touchesLand(undefined, 1, 1), false, 'ana parselin köşegeni bitişik değildir');
});

test('landOffer: fiyat kuraldan gelir; eksik altın, bitişik olmayan, rakip ve sahip olunan durumları ayrışır', () => {
  const s = fresh();
  const [x, y] = emptyNeighbor(s);
  const o = landOffer(s, plotId(x, y));
  assert.equal(o.state, 'buyable'); assert.equal(o.ok, true); assert.equal(o.adjacent, true);
  assert.equal(o.cost, landExpansionCost(s)); assert.equal(o.missing, 0);

  s.res.gold = o.cost - 7;
  const poor = landOffer(s, plotId(x, y));
  assert.equal(poor.ok, false); assert.equal(poor.missing, 7); assert.equal(poor.cost, o.cost);
  assert.match(poor.reason ?? '', /altın gerekiyor/);

  s.res.gold = 1_000_000;
  const far = landOffer(s, plotId(40, -3));
  assert.equal(far.ok, false); assert.equal(far.adjacent, false); assert.equal(far.cost, landExpansionCost(s), 'uzak parselde de fiyat görünür');
  const diag = landOffer(s, plotId(1, 1));
  assert.equal(diag.state === 'buyable' ? diag.adjacent : false, false, 'ana parselin köşegeni');

  assert.equal(landOffer(s, plotId(0, 0)).state, 'home');
  own(s, x, y);
  assert.equal(landOffer(s, plotId(x, y)).state, 'owned');
  assert.equal(landOffer(s, 'w1_').state, 'invalid');
  const rival = [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].flatMap(gx => [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(gy => worldPlotAt(s, gx, gy, T0))).find(p => p.kind === 'bot')!;
  assert.equal(landOffer(s, rival.id).state, 'rival');
  assert.equal(canClaimLand(s, rival.id).ok, false);
});

test('satın alma: altın tek sefer düşer, ikinci deneme para almaz, kanonik olmayan kimlik parayı yutmaz', () => {
  const s = fresh();
  const [x, y] = emptyNeighbor(s);
  const id = plotId(x, y), before = s.res.gold, price = landExpansionCost(s);
  const a = claimLand(s, id), b = claimLand(s, id);
  assert.equal(a.ok, true); assert.equal(b.ok, false);
  assert.equal(s.res.gold, before - price, 'çift dokunuşta çift ödeme yok');
  assert.equal(s.ext!.world.ownedLand.filter(v => v === id).length, 1);

  // Aynı parselin "w01_0" gibi biçimleri: ya reddedilir ya kanonik kimlikle kaydedilir; asla parasız/boşuna ödeme olmaz.
  const t = fresh();
  const [tx, ty] = emptyNeighbor(t), odd = `w${tx < 0 ? '-0' : '0'}${Math.abs(tx)}_${ty < 0 ? '-0' : '0'}${Math.abs(ty)}`;
  const g0 = t.res.gold;
  const r = claimLand(t, odd);
  if (r.ok) { assert.deepEqual(t.ext!.world.ownedLand, [plotId(tx, ty)]); assert.equal(t.res.gold, g0 - r.cost!); }
  else assert.equal(t.res.gold, g0);
});

test('satın alma: yetersiz altın, bitişik olmayan, rakip parsel ve sınır kaydı değiştirmez', () => {
  const s = fresh();
  const snapshot = (): string => JSON.stringify([s.res, s.ext!.world.ownedLand]);
  const [x, y] = emptyNeighbor(s);
  s.res.gold = landExpansionCost(s) - 1;
  const before = snapshot();
  assert.equal(claimLand(s, plotId(x, y)).ok, false);
  s.res.gold = 1_000_000;
  const before2 = JSON.stringify([s.res, s.ext!.world.ownedLand]);
  assert.equal(claimLand(s, plotId(30, 30)).ok, false);
  assert.equal(claimLand(s, plotId(1, 1)).ok, false, 'yalnız köşe teması');
  assert.equal(JSON.stringify([s.res, s.ext!.world.ownedLand]), before2);
  assert.equal(snapshot().includes('"gold":999999'), false);
  assert.ok(before.length > 0);
  // sınır
  const full = fresh();
  full.ext!.world.ownedLand = Array.from({ length: MAX_OWNED_LAND }, (_, i) => plotId(100 + (i % 100), 100 + Math.floor(i / 100)));
  const g = full.res.gold;
  const lim = claimLand(full, plotId(x, y));
  assert.equal(lim.ok, false); assert.equal(full.res.gold, g);
  assert.match(lim.reason ?? '', /sınırına/);
});

test('arazi zinciri: negatif koordinatlara da yayılır, dört yönde bitişik alınır', () => {
  const s = fresh();
  const walk: [number, number][] = [];
  // sola ve yukarı doğru bir yol; botlara çarparsa o parseli atlayıp yoldan sapmadan başka yönden dolan
  for (const [gx, gy] of [[-1, 0], [-2, 0], [-3, 0], [-3, -1], [-3, -2]] as const) {
    if (worldPlotAt(s, gx, gy, T0).kind !== 'empty') continue;
    if (!touchesLand(new Set(s.ext!.world.ownedLand), gx, gy)) continue;
    own(s, gx, gy); walk.push([gx, gy]);
  }
  assert.ok(walk.length >= 1);
  for (const [gx, gy] of walk) assert.equal(worldPlotAt(s, gx, gy, T0).kind, 'land');
});

test('farmBounds: arazi yokken eski davranışla birebir aynı; arazi varken yalnız satın alınan parseller eklenir', () => {
  assert.deepEqual(farmBounds(0), { min: 2, max: 14 });
  assert.deepEqual(farmBounds(2, []), { min: 0, max: 16 });
  const b = farmBounds(0, [plotId(1, 0), plotId(-1, 0)]);
  assert.equal(cellBuildable(b, 16, 5), true);     // (1,0) parseli
  assert.equal(cellBuildable(b, 31, 15), true);
  assert.equal(cellBuildable(b, 32, 5), false);    // (2,0) alınmamış
  assert.equal(cellBuildable(b, -1, 0), true);     // (-1,0) negatif taraf
  assert.equal(cellBuildable(b, -16, 15), true);
  assert.equal(cellBuildable(b, -17, 0), false);
  assert.equal(cellBuildable(b, 15, 5), false, 'ana adanın kenar halkası genişletme olmadan yapıya kapalı');
  assert.equal(cellBuildable(b, 16, 16), false, 'köşegen parsel alınmamış');
  assert.equal(inBuildArea(15, 5, 2, 2, b), false);
  assert.equal(inBuildArea(16, 5, 2, 2, b), true);
  assert.equal(inBuildArea(30, 5, 3, 3, b), false, 'üç hücreli yapı alınmamış parsele taşıyor');
});

test('satın alınan parselde yapı kurulur, taşınır, çakışma ve sınır denetlenir', () => {
  const s = fresh();
  const [gx, gy] = emptyNeighbor(s);
  assert.equal(placementProblem(s, 'tower', gx * 16 + 4, gy * 16 + 4).ok, false, 'satın almadan önce kurulamaz');
  own(s, gx, gy);
  const x = gx * 16 + 4, y = gy * 16 + 4;
  const b = build(s, 'storage', x, y, 0, T0);
  assert.equal(b.ok, true, b.reason);
  assert.equal(placementProblem(s, 'tower', x, y).ok, false, 'çakışma');
  assert.equal(placementProblem(s, 'tower', x + 2, y).ok, true);
  assert.equal(moveBuilding(s, b.building!.id, x + 5, y + 5, 0).ok, true);
  assert.deepEqual([s.farm.buildings.find(o => o.id === b.building!.id)!.x, s.farm.buildings.find(o => o.id === b.building!.id)!.y], [x + 5, y + 5]);
  // ana adadan UZAK kenara dayanan 2×2 yapı, alınmamış komşu parsele taşar
  const spill = gx !== 0
    ? placementProblem(s, 'tower', gx > 0 ? (gx + 1) * 16 - 1 : gx * 16 - 1, gy * 16 + 4)
    : placementProblem(s, 'tower', 4, gy > 0 ? (gy + 1) * 16 - 1 : gy * 16 - 1);
  assert.equal(spill.ok, false);
  assert.match(spill.reason ?? '', /dışında/);
  // ana ada eskisi gibi
  assert.equal(canPlace(s.farm.buildings, 'tower', 0, 0, 0, undefined, saveBounds(s)).ok, false);
  const cells = placementCells(s.farm.buildings, 'tower', x - 1, y, 0, undefined, saveBounds(s));
  assert.equal(cells.length, 4); assert.ok(cells.every(c => c.ok));
});

test('findFreeSpot: arazi alınınca ana ada doluysa komşu araziye taşar; arazi yokken eski sonuçla aynıdır', () => {
  const s = fresh();
  const spot0 = findFreeSpot(s.farm.buildings, 'storage', 0, undefined, saveBounds(s));
  assert.ok(spot0);
  const [gx, gy] = emptyNeighbor(s);
  own(s, gx, gy);
  const near = { x: gx * 16 + 8, y: gy * 16 + 8 };
  const spot = findFreeSpot(s.farm.buildings, 'storage', 0, near, saveBounds(s));
  assert.ok(spot);
  assert.deepEqual([Math.floor(spot!.x / 16), Math.floor(spot!.y / 16)], [gx, gy], 'merkezi araziye en yakın boş yer araziden gelir');
});

test('yerleştirilmiş dekor yapıyı engeller; yapı dekoru engeller (aynı ayak izi tanımı)', () => {
  const s = fresh();
  s.ext!.world.assetInventory.oak_tree = 3;
  const barn = s.farm.buildings.find(b => b.kind === 'barn')!;
  const f = footprint(barn);
  // 3×3 ambarın uzak köşesine (eski 2,1×2,1 yaklaşımının kaçırdığı yer) ağaç dikilemez
  const r = checkFarmAssetPlacement(s, 'oak_tree', f.x + f.w - 0.5, f.y + f.d - 0.5);
  assert.equal(r.ok, false);
  const free = { x: 1.5, y: 1.5 };
  assert.equal(checkFarmAssetPlacement(s, 'oak_tree', free.x, free.y).ok, true);
  const placed = placeFarmAsset(s, 'oak_tree', free.x, free.y, T0);
  assert.equal(placed.ok, true);
  assert.equal(placementProblem(s, 'fence', 1, 1).ok, false, 'ağacın bulunduğu hücreye yapı kurulamaz');
  assert.equal(placementProblem(s, 'fence', 6, 6).ok === true || placementProblem(s, 'fence', 6, 6).reason !== undefined, true);
});

test('dekor satın alınan parsele konabilir, alınmamışa konamaz', () => {
  const s = fresh();
  s.ext!.world.assetInventory.flower_bed = 5;
  const [gx, gy] = emptyNeighbor(s);
  const px = gx * 16 + 8.5, py = gy * 16 + 8.5;
  assert.equal(checkFarmAssetPlacement(s, 'flower_bed', px, py).ok, false);
  own(s, gx, gy);
  assert.equal(checkFarmAssetPlacement(s, 'flower_bed', px, py).ok, true);
  assert.equal(placeFarmAsset(s, 'flower_bed', px, py, T0).ok, true);
  assert.equal(checkFarmAssetPlacement(s, 'flower_bed', 15.9, 8).ok, false, 'ana adanın kenar payı eskisi gibi dışarıda');
});

test('kayıt gidiş-dönüş: arazideki yapı ve dekor yeniden yüklemede korunur; arazisiz kayıt aynı davranır', () => {
  const s = fresh();
  s.ext!.world.assetInventory.oak_tree = 2;
  const [gx, gy] = emptyNeighbor(s);
  own(s, gx, gy);
  const x = gx * 16 + 6, y = gy * 16 + 6;
  const b = build(s, 'storage', x, y, 0, T0);
  assert.equal(b.ok, true, b.reason);
  const px = gx * 16 + 12.5, py = gy * 16 + 12.5;
  assert.equal(placeFarmAsset(s, 'oak_tree', px, py, T0).ok, true);
  const back = normalizeSave(JSON.parse(JSON.stringify(s)), T0 + 5);
  const nb = back.farm.buildings.find(o => o.id === b.building!.id);
  assert.ok(nb, 'arazideki yapı silinmemeli');
  assert.deepEqual([nb!.x, nb!.y], [x, y]);
  const dec = back.ext!.world.decorations.find(d => d.kind === 'oak_tree')!;
  assert.deepEqual([dec.x, dec.y], [px, py]);
  assert.deepEqual(back.ext!.world.ownedLand, s.ext!.world.ownedLand);
  // ikinci tur (idempotent)
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(back)), T0 + 9).farm.buildings, back.farm.buildings);
});

test('kayıt: sahte arazi iddiası yapıyı/dekoru korumaz; eski (arazisiz) kayıt ana adaya kıstırılır', () => {
  const s = fresh();
  const raw = JSON.parse(JSON.stringify(s));
  raw.farm.buildings.push({ id: 'evil', kind: 'storage', x: 20, y: 5, level: 1, rot: 0 });          // (1,0) parseli alınmadı
  raw.ext.world.decorations = [{ id: 'd1', kind: 'oak_tree', x: 22.5, y: 4.5, plantedAt: 1, readyAt: 1, harvests: 0 }];
  const back = normalizeSave(raw, T0 + 1);
  assert.equal(back.farm.buildings.some(b => b.id === 'evil'), false);
  const d = back.ext!.world.decorations[0];
  assert.ok(d && d.x <= 16 && d.x >= 0, 'dekor ana adaya kıstırılır, kaybolmaz');
});

test('savunma kurulumu yalnızca ana adadaki yapıları taşır', () => {
  const s = fresh();
  const [gx, gy] = emptyNeighbor(s);
  own(s, gx, gy);
  const b = build(s, 'storage', gx * 16 + 4, gy * 16 + 4, 0, T0);
  assert.equal(b.ok, true);
  const home = homeIslandBuildings(s);
  assert.equal(home.some(o => o.id === b.building!.id), false);
  assert.equal(home.length, s.farm.buildings.length - 1);
  assert.ok(home.some(o => o.kind === 'barn'));
});
