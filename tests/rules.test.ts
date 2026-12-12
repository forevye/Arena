import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALS, CARDS, MAX_ANIMALS, DECK_SIZE, addToReserve, armyTotal, checkArmy, checkDeck, checkDeckArmy, suggestReserve, ReserveTracker, removeFromReserve } from '../shared/rules';
import { canPlace, build, buildFencePath, clearDecor, defaultFarm, expandFarm, expansionInfo, farmBounds, placementCells, findFreeSpot } from '../shared/rules/farm';
import { upgradeCard, upgradeCheck, grantCard, copiesNeeded } from '../shared/rules/cards';
import { newSave, normalizeSave } from '../shared/save';
import { placeholderIcons } from '../src/art/icons';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

test('GDD#1: oyuncu 10’dan fazla hayvan seçemez', () => {
  const r: Record<string, number> = {};
  for (let i = 0; i < MAX_ANIMALS; i++) assert.equal(addToReserve(r, 'goat').ok, true);
  assert.equal(armyTotal(r), MAX_ANIMALS);
  const over = addToReserve(r, 'pig');
  assert.equal(over.ok, false);
  assert.match(over.reason ?? '', /en fazla 10/);
  assert.equal(checkArmy({ goat: 11 }).ok, false);
});

test('GDD#2: farklı türlere dağıtılan 10 hayvan doğru sayılır', () => {
  const r = { goat: 3, pig: 2, cow: 1, chicken: 2, zebra: 2 };
  const c = checkArmy(r);
  assert.equal(c.total, 10); assert.equal(c.ok, true);
  assert.equal(checkArmy({ ...r, bear: 1 }).ok, false);
});

test('GDD#3: hayvan ölünce 10’luk rezerv geri dolmaz', () => {
  const t = new ReserveTracker({ goat: 3, pig: 2, cow: 1, chicken: 2, sheep: 2 });
  let spawned = 0;
  for (const id of ['goat', 'goat', 'goat', 'pig', 'pig', 'cow', 'chicken', 'chicken', 'sheep', 'sheep']) spawned += t.spawn(id);
  assert.equal(spawned, 10);
  assert.equal(t.deployed, 10);
  // hepsi öldü varsay: geri verme yöntemi yok, tekrar çıkarılamaz
  assert.equal(t.spawn('goat'), 0);
  assert.equal(t.leftTotal(), 0);
});

test('GDD#4: çağrılan ek hayvan da 10 sınırına dahildir', () => {
  const t = new ReserveTracker({ goat: 9 });
  assert.equal(t.spawn('goat', 9), 9);
  assert.equal(t.summon(2), 0, 'sınırı aşacak çağırma gerçekleşmez');
  assert.equal(t.summon(1), 1);
  assert.equal(t.summon(1), 0);
  assert.equal(t.deployed, 10);
});

test('GDD#4b: rezerv 10’dan büyük verilse bile tavan 10 kalır', () => {
  const t = new ReserveTracker({ goat: 8, pig: 8 });
  assert.equal(t.initial, 10);
  assert.equal(t.spawn('goat', 8) + t.spawn('pig', 2), 10);
  assert.equal(t.spawn('pig', 1), 0);
});

test('GDD#5: büyü kartı hayvan sayacını etkilemez / orduya büyü eklenemez', () => {
  assert.equal(addToReserve({}, 'lightning').ok, false);
  assert.equal(checkArmy({ lightning: 1 } as Record<string, number>).ok, false);
  const t = new ReserveTracker({ goat: 2 });
  assert.equal(t.deployed, 0);
  assert.equal(t.leftTotal(), 2);
});

test('GDD#6: arena destesi 8 karttan fazla olamaz, tekrar edemez', () => {
  const ids = CARDS.map(c => c.id);
  assert.equal(checkDeck(ids.slice(0, DECK_SIZE)).ok, true);
  assert.equal(checkDeck(ids.slice(0, DECK_SIZE + 1)).ok, false);
  assert.equal(checkDeck(['goat', 'goat']).ok, false);
  assert.equal(checkDeck(ids.slice(0, 7), () => true, true).ok, false);
});

test('GDD#7: deste hayvanları ile rezerv uyumlu olmalı', () => {
  const deck = ['goat', 'pig', 'cow', 'chicken', 'sheep', 'duck', 'heal', 'lightning'];
  assert.equal(checkDeckArmy(deck, { goat: 5, pig: 5 }).ok, false, 'destede olup rezervde olmayan');
  assert.equal(checkDeckArmy(deck, { goat: 3, pig: 2, cow: 1, chicken: 2, sheep: 1, duck: 1 }).ok, true);
  assert.equal(checkDeckArmy(deck, { goat: 3, pig: 2, cow: 1, chicken: 2, sheep: 1, duck: 1, bear: 0 }).ok, true);
  assert.equal(checkDeckArmy(deck, { goat: 3, pig: 2, cow: 1, chicken: 1, sheep: 1, duck: 1, bear: 1 }).ok, false, 'rezervde olup destede olmayan');
  const sug = suggestReserve(deck);
  assert.equal(armyTotal(sug), 10);
  assert.equal(checkDeckArmy(deck, sug).ok, true);
});

test('GDD#8: sahip olunmayan kart kullanılamaz', () => {
  const s = newSave(NOW);
  const owned = (id: string) => (s.cards[id]?.lv ?? 0) >= 1;
  assert.equal(owned('bear'), false);
  assert.equal(checkDeck([...s.deck.slice(0, 7), 'bear'], owned).ok, false);
  assert.equal(checkArmy({ bear: 1 }, owned).ok, false);
  assert.equal(addToReserve({}, 'bear', owned).ok, false);
});

test('GDD#9: geliştirme maliyeti karşılanmıyorsa kart yükselmez', () => {
  const s = newSave(NOW);
  s.cards.goat = { lv: 1, n: 5 }; s.res.gold = 0;
  assert.equal(upgradeCheck(s, 'goat').ok, false);
  assert.equal(upgradeCard(s, 'goat').ok, false);
  assert.equal(s.cards.goat.lv, 1); assert.equal(s.cards.goat.n, 5);
  s.res.gold = 1000;
  const need = copiesNeeded(ANIMALS.find(a => a.id === 'goat')!, 1)!;
  const r = upgradeCard(s, 'goat');
  assert.equal(r.ok, true);
  assert.equal(s.cards.goat.lv, 2); assert.equal(s.cards.goat.n, 5 - need);
  assert.equal(s.res.gold, 1000 - r.gold);
  // kopya yetmezse
  s.cards.goat.n = 0;
  assert.equal(upgradeCard(s, 'goat').ok, false);
});

test('Büyü yükseltmek büyü özü ister, altın istemez', () => {
  const s = newSave(NOW);
  s.cards.heal = { lv: 1, n: 5 }; s.res.essence = 0; const g = s.res.gold;
  assert.equal(upgradeCard(s, 'heal').ok, false);
  s.res.essence = 100;
  assert.equal(upgradeCard(s, 'heal').ok, true);
  assert.equal(s.res.gold, g);
});

test('Maksimum seviyeye ulaşan kart daha fazla yükselmez', () => {
  const s = newSave(NOW);
  s.cards.pig = { lv: 8, n: 999 };
  const c = upgradeCheck(s, 'pig');
  assert.equal(c.ok, false); assert.equal(c.maxed, true);
});

test('İlk kopya kartı keşfeder, kalan kopyalar birikir', () => {
  const s = newSave(NOW);
  assert.equal(grantCard(s, 'bear', 5).discovered, true);
  assert.deepEqual(s.cards.bear, { lv: 1, n: 4 });
  assert.equal(grantCard(s, 'bear', 2).discovered, false);
  assert.equal(s.cards.bear.n, 6);
});

test('GDD#19: çiftlikte yapılar üst üste binemez, alan dışına konamaz', () => {
  const f = defaultFarm(NOW);
  const barn = f.buildings.find(b => b.kind === 'barn')!;
  assert.equal(canPlace(f.buildings, 'tower', barn.x, barn.y).ok, false);
  assert.equal(canPlace(f.buildings, 'tower', 0, 0).ok, false);
  assert.equal(canPlace(f.buildings, 'tower', 13, 13).ok, false, '2x2 yapı sağ alt köşeden taşar');
  assert.equal(canPlace(f.buildings, 'fence', 13, 13).ok, true);
  assert.equal(canPlace(f.buildings, 'tower', barn.x, barn.y, 0, barn.id).ok, true, 'kendi yerini yok sayınca (taşıma) boştur');
  const cells = placementCells(f.buildings, 'tower', barn.x, barn.y);
  assert.equal(cells.length, 4); assert.ok(cells.every(c => !c.ok));
  const spot = findFreeSpot(f.buildings, 'fence');
  assert.ok(spot && canPlace(f.buildings, 'fence', spot.x, spot.y).ok);
});

test('Başlangıç çiftliği geçerli: yapılar çakışmıyor ve alan içinde', () => {
  const f = defaultFarm(NOW);
  const placed: typeof f.buildings = [];
  for (const b of f.buildings) {
    assert.equal(canPlace(placed, b.kind, b.x, b.y, b.rot ?? 0).ok, true, `${b.kind} @${b.x},${b.y}`);
    placed.push(b);
  }
});

test('Yeni kayıt: başlangıç koleksiyonu ve deste geçerli', () => {
  const s = newSave(NOW);
  const owned = (id: string) => (s.cards[id]?.lv ?? 0) >= 1;
  assert.equal(checkDeck(s.deck, owned, true).ok, true);
  assert.equal(checkArmy(s.army.reserve, owned).ok, true);
  assert.equal(checkDeckArmy(s.deck, s.army.reserve).ok, true);
  assert.equal(armyTotal(s.army.reserve), 10);
});

test('Orduyu azaltmak / çıkarmak', () => {
  const r = { goat: 1 };
  assert.equal(removeFromReserve(r, 'goat'), true);
  assert.deepEqual(r, {});
  assert.equal(removeFromReserve(r, 'goat'), false);
});

test('Çiftlik inşası: altın düşer, süre varsa çırak ister', () => {
  const s = newSave(NOW);
  s.res.gold = 5000;
  const before = s.farm.buildings.length;
  const r = build(s, 'fence', 4, 12, 0, NOW);
  assert.equal(r.ok, true);
  assert.equal(s.farm.buildings.length, before + 1);
  assert.equal(s.res.gold, 5000 - 10);
  assert.equal(build(s, 'fence', 4, 12, 0, NOW).ok, false, 'aynı yere ikinci kez');
  s.res.gold = 0;
  assert.equal(build(s, 'fence', 5, 12, 0, NOW).ok, false, 'altın yok');
});


test('Üs alanı genişletme: eski sınır korunur, yükseltme yeni halkayı açar', () => {
  const s = newSave(NOW);
  assert.deepEqual(farmBounds(s.farm.areaLevel), { min: 2, max: 14 });
  const locked = expansionInfo(s);
  assert.equal(locked.ok, false);
  s.res.gold = 5000;
  const expanded = expandFarm(s);
  assert.equal(expanded.ok, true);
  assert.deepEqual(farmBounds(s.farm.areaLevel), { min: 1, max: 15 });
  assert.equal(canPlace(s.farm.buildings, 'fence', 1, 1, 0, undefined, farmBounds(s.farm.areaLevel)).ok, true);
  const edgeBuild = build(s, 'fence', 1, 1, 0, NOW);
  assert.equal(edgeBuild.ok, true, 'genişletilen kenarda gerçekten yapı kurulabilmeli');
  assert.deepEqual([edgeBuild.building?.x, edgeBuild.building?.y], [1, 1]);
  const restored = normalizeSave(JSON.parse(JSON.stringify(s)), NOW + 1);
  assert.equal(restored.farm.areaLevel, 1);
  assert.equal(restored.res.gold, s.res.gold);
});

test('Dekor sökme: ödül bir kez verilir ve kimlik kayda eklenir', () => {
  const s = newSave(NOW);
  const before = s.res.gold;
  const first = clearDecor(s, 'd:meadow:0:0', 'tree');
  assert.equal(first.ok, true);
  assert.ok(first.gold > 0);
  assert.equal(s.farm.clearedDecor?.includes('d:meadow:0:0'), true);
  const second = clearDecor(s, 'd:meadow:0:0', 'tree');
  assert.equal(second.ok, false);
  assert.equal(s.res.gold, before + first.gold);
  const restored = normalizeSave(JSON.parse(JSON.stringify(s)), NOW + 1);
  assert.equal(restored.farm.clearedDecor?.includes('d:meadow:0:0'), true);
});

test('Çit hattı: çoklu döşeme tek işlemde kurulur, hatalı hat kısmi harcama yapmaz', () => {
  const s = newSave(NOW);
  const spot = findFreeSpot(s.farm.buildings, 'fence')!;
  const before = s.res.gold;
  const result = buildFencePath(s, [{ x: spot.x, y: spot.y }, { x: spot.x + 1, y: spot.y }], NOW);
  assert.equal(result.ok, true, result.reason);
  assert.equal(result.buildings.length, 2);
  assert.equal(s.res.gold, before - 20);
  const gold = s.res.gold;
  const invalid = buildFencePath(s, [{ x: -10, y: -10 }, { x: -9, y: -10 }], NOW);
  assert.equal(invalid.ok, false);
  assert.equal(s.res.gold, gold);
});

test('Tüm ikon adları özgün SVG çizimine sahiptir; harfli yer tutucu kalmadı', () => {
  assert.deepEqual(placeholderIcons(), []);
});
