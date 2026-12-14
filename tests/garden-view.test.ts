// HESAP 04 — Tarla ve Pazar ekranlarının SAF görünüm modelleri + pencere temizliği.
// Kural işlevleri (shared/garden, shared/trade) başka hesapların; burada sahte kural işlevi verilir,
// böylece test taslakla da, gerçek kurallarla da aynı sonucu verir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../shared/save';
import { defaultExt, ensureExt, siloCapacity, MAX_FIELDS, MAX_SILO_LEVEL, type CropId, type CropInfo, type FactoryInfo, type TradeState } from '../shared/contract/v3';
import {
  canUnlockMoreFields, cellIndexOf, createStroke, cropOptions, fieldViews, gardenOf, inventoryList, pickDefaultCrop, remainingLabel,
  siloView, strokeSummary, type GardenDeps,
} from '../src/screens/garden/model';
import {
  caravanView, clampInt, clampPrice, factoryViews, listingTotal, needLines, nextTradeEvent, orderViews, sellableItems, stallViews,
  tradeNeedsRefresh, tradeOf, type TradeDeps,
} from '../src/screens/market/model';
import { createScope } from '../src/screens/garden/scope';

const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const MIN = 60_000;
const INFO: Record<CropId, CropInfo> = {
  ash_wheat: { id: 'ash_wheat', growMs: 10 * MIN, yield: 3, seedCost: 5, xp: 1, unlockLevel: 1 },
  bone_pumpkin: { id: 'bone_pumpkin', growMs: 30 * MIN, yield: 2, seedCost: 20, xp: 3, unlockLevel: 3 },
  moon_mushroom: { id: 'moon_mushroom', growMs: 60 * MIN, yield: 2, seedCost: 50, xp: 5, unlockLevel: 5 },
  blood_rose: { id: 'blood_rose', growMs: 90 * MIN, yield: 1, seedCost: 80, xp: 8, unlockLevel: 8 },
  shadow_grape: { id: 'shadow_grape', growMs: 120 * MIN, yield: 1, seedCost: 120, xp: 12, unlockLevel: 12 },
};
/** Sahte büyüme kuralı: süre dolunca 2, yarıyı geçince 1, yoksa 0. */
const GD: GardenDeps = {
  cropInfo: id => INFO[id],
  growthStage: (s, f, now) => {
    const p = s.ext!.garden.fields[f]; if (!p) return 0;
    const k = (now - p.plantedAt) / INFO[p.crop].growMs;
    return k >= 1 ? 2 : k >= 0.5 ? 1 : 0;
  },
};
const mk = () => { const s = newSave(T0); ensureExt(s); return s; };

test('Tarla modeli: kaydı DEĞİŞTİRMEZ (ext yokken varsayılan görünür)', () => {
  const s = newSave(T0);
  delete s.ext; // eski kayıt: yeni kayıtlarda ext artık hazır geliyor
  assert.equal(s.ext, undefined);
  assert.deepEqual(gardenOf(s).fields.length, defaultExt().garden.fields.length);
  fieldViews(s, T0, GD); siloView(s); inventoryList(s); tradeOf(s); orderViews(s); stallViews(s, T0); caravanView(s, T0);
  assert.equal(s.ext, undefined, 'görünüm hesabı ext oluşturmamalı');
});

test('Tarla görünümü: boş / büyüyor / hazır ve kalan süre', () => {
  const s = mk(); const g = s.ext!.garden;
  g.fields[0] = { crop: 'ash_wheat', plantedAt: T0 };                 // yeni ekildi
  g.fields[1] = { crop: 'ash_wheat', plantedAt: T0 - 5 * MIN };       // yarı yol
  g.fields[2] = { crop: 'ash_wheat', plantedAt: T0 - 11 * MIN };      // hazır
  const v = fieldViews(s, T0, GD);
  assert.equal(v.length, g.fields.length);
  assert.deepEqual(v[3]!.state, 'empty');
  assert.equal(v[0]!.state, 'growing'); assert.equal(v[0]!.remainingMs, 10 * MIN); assert.equal(v[0]!.progress, 0);
  assert.equal(v[1]!.state, 'growing'); assert.equal(v[1]!.stage, 1); assert.equal(v[1]!.remainingMs, 5 * MIN); assert.equal(v[1]!.progress, 0.5);
  assert.equal(v[2]!.state, 'ready'); assert.equal(v[2]!.remainingMs, 0); assert.equal(v[2]!.progress, 1);
  assert.notEqual(v[0]!.sig, v[1]!.sig, 'aşama değişince çizim imzası değişir');
  assert.equal(fieldViews(s, T0, GD)[0]!.sig, v[0]!.sig, 'aynı durumda imza sabit');
});

test('Ambar görünümü: doluluk, dolu mu, en üst seviye', () => {
  const s = mk(); const g = s.ext!.garden;
  g.inventory = { ash_wheat: 10, flour: 5 };
  let v = siloView(s);
  assert.equal(v.used, 15); assert.equal(v.cap, siloCapacity(0)); assert.equal(v.full, false); assert.equal(v.maxed, false);
  assert.ok(Math.abs(v.frac - 15 / siloCapacity(0)) < 1e-9);
  g.inventory = { ash_wheat: siloCapacity(0) };
  assert.equal(siloView(s).full, true); assert.equal(siloView(s).frac, 1);
  g.siloLevel = MAX_SILO_LEVEL; g.inventory = {};
  v = siloView(s);
  assert.equal(v.maxed, true); assert.equal(v.cap, siloCapacity(MAX_SILO_LEVEL)); assert.equal(v.frac, 0);
});

test('Tarla sayısı: üst sınırda yeni tarla açılamaz', () => {
  const s = mk();
  assert.equal(canUnlockMoreFields(s), true);
  s.ext!.garden.fields = Array.from({ length: MAX_FIELDS }, () => null);
  assert.equal(canUnlockMoreFields(s), false);
});

test('Tohum seçenekleri: seviye kilidi ve para yetmemesi; varsayılan seçim', () => {
  const s = mk(); s.profile.level = 3; s.res.gold = 10;
  const o = cropOptions(s, GD);
  assert.equal(o.length, 5);
  const by = (id: CropId) => o.find(x => x.id === id)!;
  assert.equal(by('ash_wheat').locked, false); assert.equal(by('ash_wheat').poor, false);
  assert.equal(by('bone_pumpkin').locked, false); assert.equal(by('bone_pumpkin').poor, true);
  assert.equal(by('moon_mushroom').locked, true);
  assert.equal(pickDefaultCrop(o, null), 'ash_wheat');
  assert.equal(pickDefaultCrop(o, 'bone_pumpkin'), 'bone_pumpkin', 'açık önceki seçim korunur');
  assert.equal(pickDefaultCrop(o, 'shadow_grape'), 'ash_wheat', 'kilitli önceki seçim düşer');
});

test('Ambar listesi: yalnızca sıfırdan fazla olanlar, sözleşme sırasıyla', () => {
  const s = mk(); s.ext!.garden.inventory = { potion: 2, ash_wheat: 4, bread: 0 };
  assert.deepEqual(inventoryList(s).map(l => `${l.id}:${l.n}`), ['ash_wheat:4', 'potion:2']);
});

test('Sürükleme: her hücre yalnızca bir kez işlenir; özet metinleri', () => {
  const st = createStroke();
  assert.equal(st.visit(2), true); assert.equal(st.visit(2), false); assert.equal(st.visit(3), true);
  st.win(); st.win(); st.fail('Ambar dolu.'); st.fail('Ambar dolu.'); st.fail('Altının yetmiyor.');
  assert.equal(st.ok, 2); assert.deepEqual([...st.reasons], ['Ambar dolu.', 'Altının yetmiyor.'], 'aynı sebep bir kez');
  assert.deepEqual(strokeSummary('plant', 'Kül Buğdayı', 3, []), { text: '3 tarla ekildi (Kül Buğdayı)', kind: 'ok' });
  assert.deepEqual(strokeSummary('harvest', '', 2, []), { text: '2 tarla biçildi', kind: 'ok' });
  assert.deepEqual(strokeSummary('harvest', '', 2, ['Ambar dolu.']), { text: '2 tarla biçildi · Ambar dolu.', kind: 'ok' });
  assert.deepEqual(strokeSummary('plant', 'X', 0, ['Altının yetmiyor.']), { text: 'Altının yetmiyor.', kind: 'warn' });
  assert.equal(strokeSummary('plant', 'X', 0, []), null);
});

test('Hücre dizini: geçersiz değerler null', () => {
  assert.equal(cellIndexOf('0'), 0); assert.equal(cellIndexOf('11'), 11);
  for (const bad of [undefined, '', 'x', '-1', '1.5']) assert.equal(cellIndexOf(bad), null, String(bad));
});

test('Geri sayım yazısı', () => {
  assert.equal(remainingLabel(T0, T0), 'Hazır');
  assert.equal(remainingLabel(T0 - 5, T0, 'Bitti'), 'Bitti');
  assert.equal(remainingLabel(T0 + 45_000, T0), '45sn');
  assert.equal(remainingLabel(T0 + 5 * MIN, T0), '5dk');
});

test('Pencere kapsamı: kapanınca her temizleyici tam bir kez, ters sırayla çalışır; sonradan eklenen hemen çalışır', () => {
  const sc = createScope(); const log: string[] = [];
  sc.add(() => log.push('a')); sc.add(() => log.push('b'));
  const off = sc.add(() => log.push('iptal'));
  off();
  assert.equal(sc.size, 2);
  sc.add(() => { throw new Error('bozuk temizleyici'); });
  const origErr = console.error; console.error = () => {};
  try { sc.dispose(); sc.dispose(); } finally { console.error = origErr; }
  assert.deepEqual(log, ['b', 'a'], 'hatalı temizleyici diğerlerini engellemez, ikinci dispose etkisiz');
  assert.equal(sc.disposed, true); assert.equal(sc.size, 0);
  sc.add(() => log.push('geç')); assert.deepEqual(log, ['b', 'a', 'geç']);
});

/* ───────────── PAZAR ───────────── */
const FACT: FactoryInfo[] = [
  { id: 'mill', name: 'Değirmen', input: { ash_wheat: 3 }, output: 'flour', ms: 2 * MIN, unlockLevel: 1 },
  { id: 'bakery', name: 'Fırın', input: { flour: 2, blood_rose: 1 }, output: 'bread', ms: 5 * MIN, unlockLevel: 4 },
];
const TD: TradeDeps = { factories: () => FACT, priceRange: item => (item === 'potion' ? { min: 20, max: 60 } : { min: 4, max: 10 }) };

test('Eşya satırları: elde olan/gereken ve eksik işareti', () => {
  const s = mk(); s.ext!.garden.inventory = { ash_wheat: 2, flour: 5 };
  const l = needLines(s, { ash_wheat: 3, flour: 2, potion: 0 });
  assert.deepEqual(l.map(x => [x.item, x.have, x.need, x.ok]), [['ash_wheat', 2, 3, false], ['flour', 5, 2, true]]);
});

test('Üretim görünümü: seviye kilidi, malzeme yeterliliği, bitmiş iş', () => {
  const s = mk(); s.profile.level = 2; s.ext!.garden.inventory = { ash_wheat: 3 };
  s.ext!.trade.jobs = [{ id: 'j1', factory: 'mill', output: 'flour', readyAt: T0 - 1 }, { id: 'j2', factory: 'mill', output: 'flour', readyAt: T0 + 90_000 }];
  const v = factoryViews(s, T0, TD);
  assert.equal(v[0]!.locked, false); assert.equal(v[0]!.canStart, true);
  assert.deepEqual(v[0]!.jobs.map(j => [j.job.id, j.ready, j.remainingMs]), [['j1', true, 0], ['j2', false, 90_000]]);
  assert.equal(v[1]!.locked, true); assert.equal(v[1]!.canStart, false);
  s.ext!.garden.inventory = { ash_wheat: 1 };
  assert.equal(factoryViews(s, T0, TD)[0]!.canStart, false, 'malzeme eksik');
  s.profile.level = 4; s.ext!.garden.inventory = { flour: 2, blood_rose: 1 };
  assert.equal(factoryViews(s, T0, TD)[1]!.canStart, true);
});

test('Sipariş görünümü: tüm kalemler tamamsa teslim edilebilir; boş istek teslim edilemez', () => {
  const s = mk(); s.ext!.garden.inventory = { bread: 2 };
  s.ext!.trade.orders = [{ id: 'o1', need: { bread: 2 }, gold: 30, xp: 4 }, { id: 'o2', need: { bread: 3 }, gold: 40, xp: 5 }, { id: 'o3', need: {}, gold: 1, xp: 1 }];
  assert.deepEqual(orderViews(s).map(o => o.canFulfill), [true, false, false]);
});

test('Tezgâh görünümü: boş / satışta / satıldı (soldAt iki yorumda da çalışır)', () => {
  const s = mk();
  s.ext!.trade.stall = [
    null,
    { item: 'bread', qty: 2, price: 7, soldAt: 0 },              // satışta (zaman bilinmiyor)
    { item: 'bread', qty: 1, price: 9, soldAt: T0 + 60_000 },     // satışta, 60sn sonra
    { item: 'potion', qty: 3, price: 25, soldAt: T0 - 1000 },     // satıldı
  ];
  const v = stallViews(s, T0);
  assert.deepEqual(v.map(x => x.state), ['empty', 'listed', 'listed', 'sold']);
  assert.equal(v[1]!.remainingMs, null); assert.equal(v[2]!.remainingMs, 60_000);
  assert.equal(v[1]!.total, 14); assert.equal(v[3]!.total, 75);
});

test('Tezgâh yardımcıları: satılabilir ürünler, fiyat/adet sınırları, toplam', () => {
  const s = mk(); s.ext!.garden.inventory = { bread: 2, potion: 1 };
  assert.deepEqual(sellableItems(s).map(x => x.id), ['bread', 'potion']);
  assert.equal(clampPrice('potion', 5, TD), 20); assert.equal(clampPrice('potion', 99, TD), 60); assert.equal(clampPrice('potion', 33.4, TD), 33);
  assert.equal(clampPrice('bread', NaN, TD), 4);
  assert.equal(clampPrice('bread', 7, { ...TD, priceRange: () => ({ min: 5, max: 3 }) }), 5, 'ters aralıkta alt sınır esas');
  assert.equal(clampInt(0, 1, 5), 1); assert.equal(clampInt(9, 1, 5), 5); assert.equal(clampInt(2.6, 1, 5), 3);
  assert.equal(listingTotal(3, 7), 21); assert.equal(listingTotal(-2, 7), 0);
});

test('Kervan görünümü: yok / yolda / süresi dolmuş', () => {
  const s = mk();
  assert.equal(caravanView(s, T0), null);
  s.ext!.garden.inventory = { potion: 1 };
  s.ext!.trade.caravan = { order: { id: 'c1', need: { potion: 1 }, gold: 100, xp: 10 }, endsAt: T0 + 3 * MIN };
  let v = caravanView(s, T0)!;
  assert.equal(v.canFulfill, true); assert.equal(v.expired, false); assert.equal(v.remainingMs, 3 * MIN);
  v = caravanView(s, T0 + 3 * MIN)!;
  assert.equal(v.expired, true); assert.equal(v.canFulfill, false, 'süresi dolan kervana teslim edilmez'); assert.equal(v.remainingMs, 0);
});

test('Tazeleme zamanı: bir sonraki olay ve gerek kontrolü', () => {
  const t: TradeState = { jobs: [{ id: 'j', factory: 'mill', output: 'flour', readyAt: T0 + 5000 }], orders: [{ id: 'o', need: { bread: 1 }, gold: 1, xp: 1 }],
    stall: [{ item: 'bread', qty: 1, price: 5, soldAt: T0 + 2000 }, null, null, null], caravan: { order: { id: 'c', need: { bread: 1 }, gold: 1, xp: 1 }, endsAt: T0 + 9000 }, nextId: 3 };
  assert.equal(nextTradeEvent(t, T0), T0 + 2000);
  assert.equal(nextTradeEvent(t, T0 + 2000), T0 + 5000, 'geçmişteki olay sayılmaz');
  assert.equal(nextTradeEvent(t, T0 + 9000), null);
  assert.equal(nextTradeEvent({ ...t, jobs: [], stall: [null, null, null, null], caravan: null }, T0), null);
  assert.equal(tradeNeedsRefresh(t, T0), false);
  assert.equal(tradeNeedsRefresh(t, T0 + 9000), true, 'kervan süresi doldu');
  assert.equal(tradeNeedsRefresh({ ...t, orders: [] }, T0), true, 'pano boş');
  assert.equal(tradeNeedsRefresh({ ...t, caravan: null }, T0), true, 'kervan yok');
});
