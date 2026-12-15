// HESAP 01 — save.ext: varsayılan, eski kayıt, bozuk alanlar, sınırlar, gidiş-dönüş.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXT_LIMITS, SAVE_KEY, SaveBlockedError, cleanExt, inspectSave, migrateLegacy, newSave, normalizeSave, parseSave } from '../shared/save';
import { MAX_FIELDS, MAX_SILO_LEVEL, START_FIELDS, addItem, defaultExt, ensureExt, siloCapacity, takeItems } from '../shared/contract/v3';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const roundTrip = (s: unknown, now = 5000) => normalizeSave(clone(s), now);

/** ext alanı hiç olmayan (v2 ama sözleşme öncesi) kayıt */
function noExtSave(): any {
  const s: any = newSave(1000);
  delete s.ext;
  return s;
}
/** Elle doldurulmuş, tamamen geçerli ext */
function richExt() {
  const e = defaultExt(77);
  e.garden.fields = [{ crop: 'ash_wheat', plantedAt: 1000 }, null, { crop: 'blood_rose', plantedAt: 2000 }, null, null, null, null];
  e.garden.siloLevel = 2;
  e.garden.inventory = { ash_wheat: 5, flour: 3, potion: 0 };
  e.trade.jobs = [{ id: 'j1', factory: 'mill', output: 'flour', readyAt: 9000 }];
  e.trade.orders = [{ id: 'o1', need: { bread: 2, potion: 1 }, gold: 120, xp: 15 }];
  e.trade.stall[1] = { item: 'bread', qty: 4, price: 30, soldAt: 7000 };
  e.trade.caravan = { order: { id: 'c1', need: { flour: 6 }, gold: 400, xp: 40 }, endsAt: 99000 };
  e.trade.nextId = 5;
  e.world = { ...e.world, seed: 77, day: '2026-12-13', attacksToday: 2, lastAttackAt: { p1: 1000, p2: 2000 }, ownedLand: ['w1_0'], style: 'gothic', decorations: [{ id: 'tree-1', kind: 'cherry_tree', x: 4, y: 5, plantedAt: 1000, readyAt: 2000, harvests: 1 }], assetInventory: { apple_tree: 2 }, harvests: { cherry: 4, fruit_juice: 1 } };
  return e;
}

test('newSave: ext = defaultExt(seed); tohum aynı seed ile eşleşir', () => {
  const s = newSave(1000);
  assert.deepEqual(s.ext, defaultExt((1000 ^ 0x9e3779b9) >>> 0));
  assert.deepEqual(newSave(1000, 42).ext, defaultExt(42));
  assert.equal(s.ext!.garden.fields.length, START_FIELDS);
  assert.equal(s.ext!.trade.stall.length, 4);
  assert.equal(s.ext!.world.style, 'living');
  assert.deepEqual(s.ext!.world.decorations, []);
  assert.deepEqual(s.ext!.world.assetInventory, {});
  assert.deepEqual(s.ext!.world.harvests, {});
  assert.equal(s.v, 2);
  assert.equal(SAVE_KEY, 'cc2');
  // iki ayrı kayıt ext nesnesini paylaşmaz
  assert.notEqual(newSave(1000).ext, s.ext);
});

test('eski kayıt (ext yok) sorunsuz açılır; ensureExt ile aynı tohum', () => {
  const raw = noExtSave(), before = JSON.stringify(raw);
  assert.equal(inspectSave(raw), 'ok');
  const s = normalizeSave(raw, 2000);
  assert.equal(JSON.stringify(raw), before, 'girdi değişmemeli');
  assert.equal(s.v, 2);
  assert.deepEqual(s.ext, defaultExt(s.createdAt >>> 0));
  assert.equal(ensureExt(s), s.ext, 'ensureExt yeni ext üretmemeli');
  assert.ok(addItem(s, 'bread', 3) && takeItems(s, { bread: 2 }));
  assert.equal(ensureExt(s).garden.inventory.bread, 1);
  assert.deepEqual(roundTrip(s), s);
  assert.deepEqual(parseSave(JSON.stringify(raw), 2000)?.ext, defaultExt(raw.createdAt >>> 0));
});

test('v0.1 kaydı: ext oluşur; kayıtta ext varsa temizlenip korunur', () => {
  const a = normalizeSave({ gold: 5000, army: { goat: 4 } }, 1);
  assert.deepEqual(a.ext, defaultExt((1 ^ 0x9e3779b9) >>> 0));
  const raw: any = { gold: 5000, army: { goat: 4 }, ext: richExt() };
  raw.ext.garden.inventory.fake = 9;
  raw.ext.garden.fields[0].crop = 'ceviz';
  const b = normalizeSave(raw, 1);
  assert.deepEqual(b.ext!.garden.inventory, { ash_wheat: 5, flour: 3, potion: 0, cherry: 4, fruit_juice: 1 });
  assert.equal(b.ext!.garden.fields[0], null);
  assert.equal(b.ext!.world.seed, 77);
  assert.deepEqual(migrateLegacy({ gold: 1, ext: 'bozuk' }, 3).ext, defaultExt((3 ^ 0x9e3779b9) >>> 0));
});

test('geçerli ext olduğu gibi korunur', () => {
  const raw = { ...newSave(1000), ext: richExt() };
  const s = normalizeSave(clone(raw), 2000);
  const expected = richExt();
  expected.garden.inventory.cherry = 4; expected.garden.inventory.fruit_juice = 1;
  expected.world.harvests = {};
  assert.deepEqual(s.ext, expected);
});

test('bozuk ext: tür hataları çökertmez, varsayılana düşer', () => {
  const d = defaultExt(1000 >>> 0);
  for (const bad of ['x', 7, null, [], true, [1, 2], { garden: 'x', trade: 5, world: [] }]) {
    const raw: any = noExtSave();
    raw.ext = bad;
    const s = normalizeSave(raw, 2000);
    assert.equal(s.ext!.garden.fields.length, START_FIELDS, JSON.stringify(bad));
    assert.deepEqual(s.ext, d, JSON.stringify(bad));
  }
  // kısmi ext: eksik parçalar varsayılanla tamamlanır
  const raw: any = noExtSave();
  raw.ext = { trade: { nextId: 9 } };
  const s = normalizeSave(raw, 2000);
  assert.equal(s.ext!.trade.nextId, 9);
  assert.deepEqual(s.ext!.garden, d.garden);
  assert.deepEqual(s.ext!.world, d.world);
  assert.deepEqual(s.ext!.trade.stall, [null, null, null, null]);
});

test('tarla ve depo: tanınmayan bitki/eşya atılır, sayılar sınırlanır', () => {
  const raw: any = noExtSave();
  raw.ext = { garden: {
    fields: [{ crop: 'ash_wheat', plantedAt: 10.6 }, { crop: 'nope', plantedAt: 5 }, { crop: 'blood_rose' }, { crop: 'moon_mushroom', plantedAt: -50 }, 'x', null, { crop: 'bone_pumpkin', plantedAt: Infinity }],
    siloLevel: 99,
    inventory: { ash_wheat: -4, bread: 2.6, flour: 'çok', potion: NaN, hayalet: 5, __proto__: { bread: 999 } },
  } };
  const g = normalizeSave(raw, 2000).ext!.garden;
  assert.deepEqual(g.fields, [{ crop: 'ash_wheat', plantedAt: 11 }, null, null, { crop: 'moon_mushroom', plantedAt: 0 }, null, null, null].map(f => f));
  assert.equal(g.siloLevel, MAX_SILO_LEVEL);
  assert.deepEqual(g.inventory, { ash_wheat: 0, bread: 3 });
  assert.equal(Object.hasOwn(g.inventory, 'hayalet'), false);
  assert.equal((g.inventory as any).potion, undefined);
});

test('tarla sayısı 12 ile sınırlı, en az başlangıç sayısı kadar', () => {
  const raw: any = noExtSave();
  raw.ext = { garden: { fields: Array.from({ length: 120 }, () => ({ crop: 'ash_wheat', plantedAt: 1 })) } };
  assert.equal(normalizeSave(raw, 2).ext!.garden.fields.length, MAX_FIELDS);
  raw.ext.garden.fields = [{ crop: 'ash_wheat', plantedAt: 1 }];
  const f = normalizeSave(raw, 2).ext!.garden.fields;
  assert.equal(f.length, START_FIELDS);
  assert.deepEqual(f[0], { crop: 'ash_wheat', plantedAt: 1 });
  raw.ext.garden.fields = 'bozuk';
  assert.equal(normalizeSave(raw, 2).ext!.garden.fields.length, START_FIELDS);
});

test('depo toplamı kapasiteyi aşamaz (silo seviyesine göre)', () => {
  const raw: any = noExtSave();
  raw.ext = { garden: { siloLevel: 0, inventory: { ash_wheat: 40, bone_pumpkin: 40, flour: 40 } } };
  const g = normalizeSave(raw, 2).ext!.garden;
  const total = Object.values(g.inventory).reduce((a, b) => a + (b ?? 0), 0);
  assert.equal(total, siloCapacity(0));
  assert.deepEqual(g.inventory, { ash_wheat: 40, bone_pumpkin: 10, flour: 0 });
  raw.ext.garden.siloLevel = 1; raw.ext.garden.inventory = { ash_wheat: 1e9 };
  assert.equal(normalizeSave(raw, 2).ext!.garden.inventory.ash_wheat, siloCapacity(1));
});

test('iş, sipariş, tezgâh sınırları: 30 / 10 / 4', () => {
  const raw: any = noExtSave();
  raw.ext = { trade: {
    jobs: Array.from({ length: 80 }, (_, i) => ({ id: 'j' + i, factory: 'mill', output: 'flour', readyAt: i })),
    orders: Array.from({ length: 25 }, (_, i) => ({ id: 'o' + i, need: { bread: 1 }, gold: 1, xp: 1 })),
    stall: Array.from({ length: 9 }, () => ({ item: 'bread', qty: 1, price: 1, soldAt: 1 })),
  } };
  const t = normalizeSave(raw, 2).ext!.trade;
  assert.equal(t.jobs.length, EXT_LIMITS.jobs);
  assert.equal(t.orders.length, EXT_LIMITS.orders);
  assert.equal(t.stall.length, 4);
  assert.equal(t.jobs[0].id, 'j0');
  raw.ext.trade.stall = [null];
  assert.equal(normalizeSave(raw, 2).ext!.trade.stall.length, 4);
});

test('iş / sipariş / tezgâh / kervan: geçersiz kayıtlar atılır, sayılar sınırlanır', () => {
  const raw: any = noExtSave();
  raw.ext = { trade: {
    jobs: [
      { id: 'a', factory: 'mill', output: 'flour', readyAt: 5 },
      { id: 'b', factory: 'forge', output: 'flour', readyAt: 5 },
      { id: 'c', factory: 'mill', output: 'ash_wheat', readyAt: 5 },
      { id: '', factory: 'mill', output: 'flour', readyAt: 5 },
      { id: 'd', factory: 'bakery', output: 'bread', readyAt: 'yarın' },
      { id: 'a', factory: 'bakery', output: 'bread', readyAt: 6 },
      null, 7, 'x',
      { id: 'e', factory: 'cauldron', output: 'potion', readyAt: -9 },
    ],
    orders: [
      { id: 'o1', need: { bread: 2, hayalet: 4, flour: 0, potion: -3 }, gold: 5e9, xp: -5 },
      { id: 'o2', need: { hayalet: 4 }, gold: 1, xp: 1 },
      { id: 'o3', need: {}, gold: 1, xp: 1 },
      { id: 'o1', need: { bread: 1 }, gold: 1, xp: 1 },
      { need: { bread: 1 }, gold: 1, xp: 1 },
    ],
    stall: [
      { item: 'bread', qty: 99999, price: 1e12, soldAt: 3 },
      { item: 'kılıç', qty: 1, price: 1, soldAt: 3 },
      { item: 'flour', qty: 0, price: 5, soldAt: 3 },
      { item: 'flour', qty: 2, price: 0, soldAt: 3 },
    ],
    caravan: { order: { id: 'c', need: { bread: 1 }, gold: 1, xp: 1 }, endsAt: 'x' },
    nextId: -3,
  } };
  const t = normalizeSave(raw, 2).ext!.trade;
  assert.deepEqual(t.jobs.map(j => j.id), ['a', 'e']);
  assert.equal(t.jobs[0].readyAt, 5);
  assert.equal(t.jobs[1].readyAt, 0);
  assert.deepEqual(t.orders, [{ id: 'o1', need: { bread: 2 }, gold: EXT_LIMITS.gold, xp: 0 }]);
  assert.deepEqual(t.stall, [{ item: 'bread', qty: EXT_LIMITS.qty, price: EXT_LIMITS.price, soldAt: 3 }, null, null, null]);
  assert.equal(t.caravan, null);
  assert.equal(t.nextId, 1);
  raw.ext.trade.caravan = { order: { id: 'c', need: { bread: 1 }, gold: 1, xp: 1 }, endsAt: 500 };
  assert.deepEqual(normalizeSave(raw, 2).ext!.trade.caravan, { order: { id: 'c', need: { bread: 1 }, gold: 1, xp: 1 }, endsAt: 500 });
  raw.ext.trade.caravan = { order: { id: 'c', need: {} }, endsAt: 500 };
  assert.equal(normalizeSave(raw, 2).ext!.trade.caravan, null);
});

test('dünya: lastAttackAt en fazla 200 anahtar (en yeniler kalır), tehlikeli anahtarlar atılır', () => {
  const raw: any = noExtSave();
  const last: Record<string, unknown> = {};
  for (let i = 0; i < 300; i++) last['p' + i] = 1000 + i;
  last.bozuk = 'x'; last[''] = 5; last['u'.repeat(200)] = 9;
  raw.ext = { world: { seed: -1, day: 5, attacksToday: 1e9, lastAttackAt: JSON.parse(JSON.stringify({ ...last, ['__proto__']: 1 })) } };
  Object.defineProperty(raw.ext.world.lastAttackAt, '__proto__', { value: 123, enumerable: true });
  const w = normalizeSave(raw, 2).ext!.world;
  const keys = Object.keys(w.lastAttackAt);
  assert.equal(keys.length, EXT_LIMITS.lastAttackAt);
  assert.ok(keys.includes('p299') && !keys.includes('p0') && !keys.includes('p99'));
  assert.ok(keys.includes('p100'));
  assert.ok(!keys.includes('bozuk') && !keys.includes('') && !keys.includes('__proto__'));
  assert.equal(Object.getPrototypeOf(w.lastAttackAt), Object.prototype);
  assert.equal(w.seed, 0xffffffff);
  assert.equal(w.day, '');
  assert.equal(w.attacksToday, EXT_LIMITS.attacksToday);
});

test('dünya: tohum yoksa varsayılan, alanlar tamamlanır', () => {
  const raw: any = noExtSave();
  raw.ext = { world: { day: '2026-12-13', attacksToday: 2.4 } };
  const w = normalizeSave(raw, 2).ext!.world;
  assert.equal(w.seed, 1000 >>> 0);
  assert.equal(w.day, '2026-12-13');
  assert.equal(w.attacksToday, 2);
  assert.deepEqual(w.lastAttackAt, {});
});

test('cleanExt girdiyi değiştirmez ve idempotenttir', () => {
  const messy: any = { garden: { fields: [{ crop: 'ash_wheat', plantedAt: 5, ekstra: 1 }], inventory: { bread: 3, x: 1 }, siloLevel: 1 }, trade: { jobs: [{ id: 'z', factory: 'mill', output: 'flour', readyAt: 1 }] }, bilinmeyen: 1 };
  const before = JSON.stringify(messy);
  const fb = defaultExt(9);
  const once = cleanExt(messy, fb);
  assert.equal(JSON.stringify(messy), before);
  assert.deepEqual(cleanExt(clone(once), fb), once);
  assert.ok(!('bilinmeyen' in once) && !('ekstra' in once.garden.fields[0]!));
  assert.deepEqual(fb, defaultExt(9), 'varsayılan değişmemeli');
});

test('gidiş-dönüş: kaydet → yükle aynı veri (oyun işlevleriyle değişmiş kayıt dahil)', () => {
  const s = newSave(1000);
  s.ext = richExt();
  assert.ok(addItem(s, 'flour', 4) && takeItems(s, { flour: 7 })); // 3+4-7 = 0 → sıfır girdisi kalır
  assert.equal(s.ext.garden.inventory.flour, 0);
  const first = normalizeSave(clone(s), 2000);
  const expected = clone(s.ext!);
  expected.garden.inventory.cherry = 4; expected.garden.inventory.fruit_juice = 1;
  expected.world.harvests = {};
  assert.deepEqual(first.ext, expected);
  assert.equal(first.ext!.world.style, 'gothic');
  assert.deepEqual(first.ext!.world.decorations, s.ext!.world.decorations);
  assert.deepEqual(first.ext!.world.assetInventory, s.ext!.world.assetInventory);
  assert.deepEqual(first.ext!.world.harvests, {});
  assert.deepEqual(roundTrip(first, 2000), first);
  assert.deepEqual(parseSave(JSON.stringify(first), 2000), first);
  // eski kayıttan çıkan sonuç da kararlıdır
  const old = normalizeSave(noExtSave(), 2000);
  assert.deepEqual(normalizeSave(clone(old), 2000), old);
});

test('bozuk/gelecek sürüm koruması aynen: ext ne olursa olsun', () => {
  assert.throws(() => normalizeSave({ ...newSave(1), v: 3 }, 2), (e: unknown) => e instanceof SaveBlockedError && e.status === 'future');
  assert.throws(() => normalizeSave({ ...newSave(1), contentRev: 6 }, 2), (e: unknown) => e instanceof SaveBlockedError && e.status === 'future');
  assert.throws(() => normalizeSave({ ...newSave(1), farm: { buildings: [] }, ext: richExt() }, 2), (e: unknown) => e instanceof SaveBlockedError && e.status === 'corrupt');
  assert.throws(() => normalizeSave({ ext: richExt() }, 2), SaveBlockedError);
  assert.equal(parseSave(JSON.stringify({ ...newSave(1), v: 9 }), 1), null);
  assert.equal(parseSave('{bozuk', 1), null);
  assert.equal(inspectSave({ ...newSave(1), ext: 'bozuk' }), 'ok', 'bozuk ext kaydı engellemez, onarılır');
});
