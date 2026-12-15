import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem, defaultExt, itemCount, inventoryCapacity } from '../shared/contract/v3';
import { newSave } from '../shared/save';
import { claimLand, developLand, LAND_DEVELOPMENTS, worldPlotAt } from '../shared/world';
import { buildPen, buyAnimals, collectPen, feedPen, livestockView } from '../shared/livestock';
import { claimEvent, eventProgress, eventView, unlockResearch, hasResearch } from '../shared/progression';
import { attackReserve, garrisonTotal, setGarrisonCount } from '../shared/rules/army';
import { CARD_MAP, isTroop } from '../shared/rules/data';
import type { SaveData } from '../shared/types';

const NOW = Date.UTC(2026, 11, 14, 12);
function fresh(): SaveData {
  const s = newSave(NOW, 8831);
  s.ext = defaultExt(8831);
  s.profile.level = 10;
  s.res.gold = 100_000;
  s.res.essence = 1_000;
  return s;
}
function adjacentEmpty(s: SaveData): string {
  const coords = new Set<string>(['0,0']);
  for (const id of s.ext!.world.ownedLand) {
    const m = /^w(-?\d+)_(-?\d+)$/.exec(id);
    if (m) coords.add(`${Number(m[1])},${Number(m[2])}`);
  }
  for (const key of coords) {
    const [x,y] = key.split(',').map(Number);
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
      const nx=x+dx, ny=y+dy;
      if (worldPlotAt(s,nx,ny,NOW).kind === 'empty') return `w${nx}_${ny}`;
    }
  }
  throw new Error('No adjacent empty land');
}
function buyAndDevelop(s: SaveData, kind: 'field'|'pasture'|'workshop'|'storage'|'decor'): string {
  const id = adjacentEmpty(s);
  assert.equal(claimLand(s,id).ok,true);
  assert.equal(developLand(s,id,kind).ok,true);
  return id;
}

test('Living World: purchased land can become field, pasture, workshop, storage and decor', () => {
  const s = fresh();
  const startFields = s.ext!.garden.fields.length;
  buyAndDevelop(s,'field');
  assert.equal(s.ext!.garden.fields.length,startFields+2);
  const pastureId = buyAndDevelop(s,'pasture');
  assert.equal(s.ext!.world.landUse![pastureId],'pasture');
  buyAndDevelop(s,'workshop');
  const beforeCap = inventoryCapacity(s);
  buyAndDevelop(s,'storage');
  assert.equal(inventoryCapacity(s),beforeCap+50);
  buyAndDevelop(s,'decor');
  assert.equal(Object.keys(s.ext!.world.landUse!).length,5);
  assert.equal(LAND_DEVELOPMENTS.length,5);
});

test('Living World: pasture unlocks livestock, feed creates timed products, collection credits silo', () => {
  const s = fresh();
  buyAndDevelop(s,'pasture');
  assert.equal(buildPen(s,'chicken').ok,true);
  assert.equal(buyAnimals(s,'chicken',2).ok,true);
  assert.equal(addItem(s,'feed',4),true);
  const feed = feedPen(s,'chicken',NOW);
  assert.equal(feed.ok,true);
  assert.equal(feed.feedUsed,4);
  assert.equal(livestockView(s,NOW).find(x=>x.def.id==='chicken')!.canCollect,false);
  const collected = collectPen(s,'chicken',NOW+90_000);
  assert.equal(collected.ok,true);
  assert.equal(collected.amount,4);
  assert.equal(itemCount(s,'egg'),4);
  assert.equal(addItem(s,'feed',4),true);
  assert.equal(livestockView(s,NOW+90_000).find(x=>x.def.id==='chicken')!.canFeed,true);
});

test('Living World: research is paid once and its effects are persisted', () => {
  const s=fresh();
  s.ext!.garden.siloLevel = 5;
  assert.equal(unlockResearch(s,'crop_science').ok,true);
  assert.equal(hasResearch(s,'crop_science'),true);
  const gold=s.res.gold;
  const again=unlockResearch(s,'crop_science');
  assert.equal(again.ok,false);
  assert.equal(s.res.gold,gold);
  assert.equal(unlockResearch(s,'storage').ok,true);
  assert.equal(inventoryCapacity(s),175+100);
});

test('Living World: weekly event counts objectives and pays reward once', () => {
  const s=fresh();
  eventProgress(s,'harvests',12,NOW);
  eventProgress(s,'animalProducts',6,NOW);
  eventProgress(s,'goods',5,NOW);
  eventProgress(s,'orders',3,NOW);
  eventProgress(s,'wins',2,NOW);
  assert.equal(eventView(s,NOW).complete,true);
  const beforeGold=s.res.gold;
  assert.equal(claimEvent(s,NOW).ok,true);
  assert.equal(s.res.gold,beforeGold+2400);
  assert.equal(claimEvent(s,NOW).ok,false);
});

test('Living World: garrison removes assigned troops from raid reserve and respects six-unit cap', () => {
  const s=fresh();
  const troop=Object.keys(s.army.reserve).find(id=>s.army.reserve[id]>0 && CARD_MAP[id] && isTroop(CARD_MAP[id]));
  assert.ok(troop);
  const before=attackReserve(s)[troop!] ?? 0;
  assert.equal(setGarrisonCount(s,troop!,1).ok,true);
  assert.equal(garrisonTotal(s.army.garrison),1);
  assert.equal(attackReserve(s)[troop!] ?? 0,before-1);
  assert.equal(setGarrisonCount(s,troop!,999).ok,false);
});

import { buyFarmAsset, placeFarmAsset, craftFarmGood, collectFarmCraft, harvestFarmAsset, seasonAt, storeFarmAsset, sellFarmHarvest, ensureFarmBiomes, castFishingLine, collectFish } from '../shared/living-world';

test('Living World: orchard assets are bought into storage, freely placed, harvested and crafted on a timer', () => {
  const s = fresh();
  const bought = buyFarmAsset(s, 'cherry_tree', NOW);
  assert.equal(bought.ok, true);
  assert.equal(s.ext!.world.decorations.length, 0);
  assert.equal(s.ext!.world.assetInventory.cherry_tree, 1);
  const placed = placeFarmAsset(s, 'cherry_tree', 1.5, 1.5, NOW);
  assert.equal(placed.ok, true);
  const tree = s.ext!.world.decorations[0]!;
  assert.equal(tree.kind, 'cherry_tree');
  assert.equal(harvestFarmAsset(s, tree.id, tree.readyAt - 1).ok, false);
  const harvested = harvestFarmAsset(s, tree.id, tree.readyAt);
  assert.equal(harvested.ok, true);
  assert.ok(itemCount(s, 'cherry') >= 1);
  assert.equal(addItem(s, 'apple', 1), true);
  assert.equal(addItem(s, 'peach', 1), true);
  const job = craftFarmGood(s, 'fruit_juice', NOW + 200_000);
  assert.equal(job.ok, true);
  assert.equal(itemCount(s, 'fruit_juice'), 0);
  assert.equal(collectFarmCraft(s, job.jobId!, NOW + 200_001).ok, false);
  assert.equal(collectFarmCraft(s, job.jobId!, NOW + 290_001).ok, true);
  assert.equal(itemCount(s, 'fruit_juice'), 1);
  const sold = sellFarmHarvest(s, 'fruit_juice', 1);
  assert.equal(sold.ok, true);
  assert.equal(itemCount(s, 'fruit_juice'), 0);
  assert.ok((sold.gold ?? 0) > 0);
});

test('Living World: seasons cycle without removing planted assets; flower beds boost bee production', () => {
  const s = fresh();
  const spring = seasonAt(NOW, NOW);
  const summer = seasonAt(NOW + 7 * 24 * 60 * 60 * 1000, NOW);
  assert.equal(spring, 'spring');
  assert.equal(summer, 'summer');
  assert.equal(buyFarmAsset(s, 'apple_tree', NOW).ok, true);
  assert.equal(placeFarmAsset(s, 'apple_tree', 1.5, 1.5, NOW).ok, true);
  assert.equal(buyFarmAsset(s, 'lavender_bed', NOW).ok, true);
  assert.equal(placeFarmAsset(s, 'lavender_bed', 3.2, 1.5, NOW).ok, true);
  assert.equal(s.ext!.world.decorations.length, 2);
  buyAndDevelop(s, 'pasture');
  assert.equal(buildPen(s, 'bee').ok, true);
  assert.equal(addItem(s, 'feed', 2), true);
  const started = feedPen(s, 'bee', NOW);
  assert.equal(started.ok, true);
  assert.equal(s.ext!.livestock.pens.bee!.readyAt - NOW, Math.round(20 * 60_000 * 0.82));
  assert.equal(s.ext!.world.decorations.length, 2);
});

test('Living World: purchased trees and seasonal decorations can be stored and reused without paying twice', () => {
  const s = fresh();
  assert.equal(buyFarmAsset(s, 'willow_tree', NOW).ok, true);
  const placed = placeFarmAsset(s, 'willow_tree', 1.5, 1.5, NOW);
  assert.equal(placed.ok, true);
  assert.equal(storeFarmAsset(s, placed.placedId!).ok, true);
  assert.equal(s.ext!.world.decorations.length, 0);
  assert.equal(s.ext!.world.assetInventory.willow_tree, 1);
  s.res.gold = 0;
  const restored = placeFarmAsset(s, 'willow_tree', 1.5, 1.5, NOW + 1);
  assert.equal(restored.ok, true);
  assert.equal(s.ext!.world.assetInventory.willow_tree, 0);
  assert.equal(s.ext!.world.decorations.length, 1);
});

test('Living World: seeded biomes are stable and connected river cells persist', () => {
  const a = ensureFarmBiomes(fresh()), b = ensureFarmBiomes(fresh());
  assert.deepEqual(a, b);
  assert.equal(Object.keys(a).length, 256);
  assert.ok(Object.values(a).includes('forest'));
  assert.ok(Object.values(a).includes('river'));
});

test('Living World: fishing pier yields fish into shared inventory', () => {
  const s = fresh();
  assert.equal(buyFarmAsset(s, 'duck_pond', NOW).ok, true);
  assert.equal(placeFarmAsset(s, 'duck_pond', 1.5, 1.5, NOW).ok, true);
  assert.equal(buyFarmAsset(s, 'fishing_pier', NOW).ok, true);
  assert.equal(placeFarmAsset(s, 'fishing_pier', 2.8, 1.5, NOW).ok, true);
  assert.equal(castFishingLine(s, NOW).ok, true);
  assert.equal(collectFish(s, NOW + 45_001).ok, true);
  assert.ok(itemCount(s, 'fresh_fish') >= 1);
});

test('Living World: an asset is never lost when its storage is already full', () => {
  const s = fresh();
  assert.equal(buyFarmAsset(s, 'willow_tree', NOW).ok, true);
  const placed = placeFarmAsset(s, 'willow_tree', 1.5, 1.5, NOW);
  assert.equal(placed.ok, true);
  s.ext!.world.assetInventory.willow_tree = 100;
  const stored = storeFarmAsset(s, placed.placedId!);
  assert.equal(stored.ok, false);
  assert.equal(s.ext!.world.decorations.length, 1);
  assert.equal(s.ext!.world.assetInventory.willow_tree, 100);
});

test('Living World: out-of-season orchard harvest waits instead of yielding the wrong crop', () => {
  const s = fresh();
  assert.equal(buyFarmAsset(s, 'cherry_tree', NOW).ok, true);
  const placed = placeFarmAsset(s, 'cherry_tree', 1.5, 1.5, NOW);
  assert.equal(placed.ok, true);
  const summer = NOW + 7 * 24 * 60 * 60 * 1000;
  const result = harvestFarmAsset(s, placed.placedId!, summer);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? '', /İlkbahar/);
  assert.equal(itemCount(s, 'cherry'), 0);
});
