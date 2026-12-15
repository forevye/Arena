// Hesap 03 — üretim, sipariş, tezgâh, kervan testleri. Çalıştır: tsx --test tests/trade.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../shared/save';
import { CROP_IDS, ITEM_IDS, ensureExt, addItem, itemCount, siloCapacity, type FactoryId, type ItemId, type Order } from '../shared/contract/v3';
import { cropInfo } from '../shared/garden';
import {
  basePrice, canFulfill, cancelStall, caravanStatus, collectJob, collectStall, factories, fulfillCaravan, fulfillOrder, listOnStall,
  priceRange, producibleItems, refreshTrade, stallBuyer, stallSaleMs, stallStatus, startJob, MAX_JOBS_PER_FACTORY, STALL_MAX_QTY,
} from '../shared/trade';
import cfg from '../shared/balance/trade.json';

const H = 3600 * 1000;
const MIN = 60 * 1000;
/** Kervan penceresinin tam başı (3 saatlik dilimin başlangıcı). */
const SLOT0 = 4000 * cfg.caravan.periodMs;
const T0 = SLOT0 + 10 * MIN; // pencerenin içi

function mk(level = 30, seed = 12345) {
  const s = newSave(T0, seed);
  ensureExt(s).world.seed = seed;
  ensureExt(s).garden.siloLevel = 5; // kapasite 175
  s.profile.level = level;
  s.res.gold = 0;
  return s;
}
const snap = (s: unknown): string => JSON.stringify(s);
const give = (s: ReturnType<typeof mk>, need: Partial<Record<ItemId, number>>): void => {
  for (const [id, n] of Object.entries(need) as [ItemId, number][]) assert.equal(addItem(s, id, n), true);
};
const fillSilo = (s: ReturnType<typeof mk>): void => {
  const cap = siloCapacity(ensureExt(s).garden.siloLevel);
  const free = cap - ITEM_IDS.reduce((n, id) => n + itemCount(s, id), 0);
  if (free > 0) assert.equal(addItem(s, 'bone_pumpkin', free), true);
};
const failsWithoutChange = (s: ReturnType<typeof mk>, fn: () => { ok: boolean; reason?: string }): string => {
  const before = snap(s);
  const r = fn();
  assert.equal(r.ok, false);
  assert.ok(typeof r.reason === 'string' && r.reason.length > 0);
  assert.equal(snap(s), before, 'başarısız işlem kaydı değiştirmemeli');
  return r.reason as string;
};

/* ───────────── tarifler ve işler ───────────── */

test('Tarifler: değirmen buğdaydan un, fırın undan ekmek, kazan mantar+gülden iksir yapar', () => {
  const f = Object.fromEntries(factories().map(x => [x.id, x]));
  assert.deepEqual(Object.keys(f).sort(), ['bakery', 'cauldron', 'dairy', 'feedmill', 'mill']);
  assert.equal(f.mill.output, 'flour'); assert.deepEqual(Object.keys(f.mill.input), ['ash_wheat']);
  assert.equal(f.bakery.output, 'bread'); assert.deepEqual(Object.keys(f.bakery.input), ['flour']);
  assert.equal(f.cauldron.output, 'potion'); assert.deepEqual(Object.keys(f.cauldron.input).sort(), ['blood_rose', 'moon_mushroom']);
  assert.equal(MAX_JOBS_PER_FACTORY, 2);
});

test('İş başlatma: girdiyi alır, hazır olunca toplanır; erken toplama ve ikinci toplama olmaz', () => {
  const s = mk(); give(s, { ash_wheat: 4 });
  const mill = factories().find(x => x.id === 'mill')!;
  assert.equal(startJob(s, 'mill', T0).ok, true);
  assert.equal(itemCount(s, 'ash_wheat'), 4 - mill.input.ash_wheat!);
  const job = ensureExt(s).trade.jobs[0];
  assert.equal(job.readyAt, T0 + mill.ms);
  failsWithoutChange(s, () => collectJob(s, job.id, T0 + mill.ms - 1));
  assert.equal(collectJob(s, job.id, T0 + mill.ms).ok, true);
  assert.equal(itemCount(s, 'flour'), 1);
  failsWithoutChange(s, () => collectJob(s, job.id, T0 + mill.ms + 1000)); // çift tahsilat yok
  assert.equal(itemCount(s, 'flour'), 1);
});

test('İş başlatma: eksik malzeme, düşük seviye, bilinmeyen bina → kayıt değişmez', () => {
  const s = mk(); give(s, { ash_wheat: 1 });
  assert.match(failsWithoutChange(s, () => startJob(s, 'mill', T0)), /eksik/i);
  failsWithoutChange(s, () => startJob(s, 'nope' as FactoryId, T0));
  const low = mk(1); give(low, { ash_wheat: 10 });
  assert.match(failsWithoutChange(low, () => startJob(low, 'mill', T0)), /seviye/);
});

test('Bina başına aynı anda en çok 2 iş; başka bina etkilenmez', () => {
  const s = mk(); give(s, { ash_wheat: 10, flour: 2 });
  assert.equal(startJob(s, 'mill', T0).ok, true);
  assert.equal(startJob(s, 'mill', T0).ok, true);
  assert.match(failsWithoutChange(s, () => startJob(s, 'mill', T0)), /en çok 2/);
  assert.equal(startJob(s, 'bakery', T0).ok, true);
  const ids = ensureExt(s).trade.jobs.map(j => j.id);
  assert.equal(new Set(ids).size, ids.length, 'iş kimlikleri benzersiz');
  // biri toplanınca yer açılır
  assert.equal(collectJob(s, ids[0], T0 + 10 * H).ok, true);
  assert.equal(startJob(s, 'mill', T0 + 10 * H).ok, true);
});

test('Dolu ambar: iş toplanamaz, iş ve envanter olduğu gibi kalır; yer açılınca toplanır', () => {
  const s = mk(); give(s, { ash_wheat: 2 });
  assert.equal(startJob(s, 'mill', T0).ok, true);
  fillSilo(s);
  const later = T0 + H;
  assert.match(failsWithoutChange(s, () => collectJob(s, ensureExt(s).trade.jobs[0].id, later)), /Ambar dolu/);
  assert.equal(ensureExt(s).trade.jobs.length, 1);
  ensureExt(s).garden.inventory.bone_pumpkin = 0;
  assert.equal(collectJob(s, ensureExt(s).trade.jobs[0].id, later).ok, true);
  assert.equal(itemCount(s, 'flour'), 1);
});

/* ───────────── fiyatlar ve sonsuz para döngüsü ───────────── */

test('Fiyatlar: tohumdan türer, aralık geçerli, işlenmiş mal girdilerinden en çok marj kadar değerli', () => {
  for (const id of ITEM_IDS) {
    const r = priceRange(id);
    assert.ok(Number.isInteger(r.min) && Number.isInteger(r.max) && r.min >= 1 && r.max > r.min, id);
  }
  for (const c of CROP_IDS) {
    const ci = cropInfo(c);
    // tüm verimin en yüksek fiyattan satışı, tohum maliyetinin sabit katını aşamaz (1 altın yuvarlama payıyla)
    const best = ci.yield * priceRange(c).max;
    assert.ok(best <= ci.yield * (Math.max(1, 1.5 * ci.seedCost / Math.max(1, ci.yield)) * 1.4 + 1), c);
  }
  for (const f of factories()) {
    const inputs = (Object.entries(f.input) as [ItemId, number][]).reduce((n, [id, q]) => n + basePrice(id) * q, 0);
    const out = basePrice(f.output);
    assert.ok(out >= inputs * 0.999, f.id + ': işlemek zarar etmemeli');
    assert.ok(out <= Math.max(1, inputs * 1.25) + 1e-9, f.id + ': işlemek sınırsız kâr vermemeli');
  }
});

test('Tezgâh süresi: pahalı fiyat daha geç satılır, çok adet daha geç satılır', () => {
  for (const id of ITEM_IDS) {
    const r = priceRange(id);
    let prev = -1;
    for (let p = r.min; p <= r.max; p++) { const t = stallSaleMs(id, 5, p); assert.ok(t >= prev, id); prev = t; }
    assert.ok(stallSaleMs(id, 5, r.max) > stallSaleMs(id, 5, r.min), id);
    assert.ok(stallSaleMs(id, 10, r.min) > stallSaleMs(id, 5, r.min), id);
  }
});

test('Tezgâh döngüsü: sınırsız malla bile saatlik gelir 4 göz × kural hızıyla sınırlı', () => {
  const s = mk(); const r = priceRange('ash_wheat');
  const qty = STALL_MAX_QTY;
  let t = T0, earned = 0;
  const end = T0 + H;
  while (t < end) {
    refreshTrade(s, t);
    for (let slot = 0; slot < 4; slot++) {
      if (stallStatus(s, slot, t).state === 'sold') { const g = s.res.gold; assert.equal(collectStall(s, slot, t).ok, true); earned += s.res.gold - g; }
      if (stallStatus(s, slot, t).state === 'empty') { ensureExt(s).garden.inventory.ash_wheat = qty; listOnStall(s, slot, 'ash_wheat', qty, r.max, t); }
    }
    t += 5000; // 5 sn adım
  }
  let bound = 0;
  for (let p = r.min; p <= r.max; p++) bound = Math.max(bound, (qty * p) / stallSaleMs('ash_wheat', qty, p));
  assert.ok(earned <= 4 * bound * H + 4 * qty * r.max, `kazanç ${earned}, sınır ${4 * bound * H}`);
  assert.equal(earned, s.res.gold);
});

/* ───────────── sipariş panosu ───────────── */

test('refreshTrade: 3 sipariş doldurur; saniyede bir çağrılsa da durum değişmez; aynı tohum aynı sonuç', () => {
  const a = mk(30, 777), b = mk(30, 777);
  refreshTrade(a, T0); refreshTrade(b, T0);
  assert.equal(ensureExt(a).trade.orders.length, 3);
  assert.equal(snap(ensureExt(a).trade), snap(ensureExt(b).trade), 'aynı tohum aynı pano');
  const after = snap(a);
  for (let i = 1; i <= 300; i++) refreshTrade(a, T0 + i * 1000);
  assert.equal(snap(a).replace(/"gold":\d+/, ''), after.replace(/"gold":\d+/, ''), 'pano yenilenmez');
  assert.equal(a.res.gold, 0, 'yenileme altın vermez');
  assert.equal(ensureExt(a).trade.orders.map(o => o.id).join(), ensureExt(b).trade.orders.map(o => o.id).join());
  const other = mk(30, 778); refreshTrade(other, T0);
  assert.notEqual(snap(ensureExt(other).trade.orders), snap(ensureExt(a).trade.orders), 'farklı tohum farklı pano');
});

test('Siparişler yalnızca oyuncunun seviyesinde üretilebilen malları ister', () => {
  for (const level of [1, 2, 5, 9, 30]) {
    for (let seed = 1; seed <= 40; seed++) {
      const s = mk(level, seed);
      refreshTrade(s, T0);
      const ok = new Set(producibleItems(level));
      for (const o of ensureExt(s).trade.orders) {
        assert.ok(Object.keys(o.need).length >= 1);
        for (const [id, n] of Object.entries(o.need)) { assert.ok(ok.has(id as ItemId), `seviye ${level}: ${id}`); assert.ok(Number.isInteger(n) && n > 0 && n <= cfg.orders.maxQtyPerItem); }
        if (ensureExt(s).trade.caravan) for (const id of Object.keys(ensureExt(s).trade.caravan!.order.need)) assert.ok(ok.has(id as ItemId), `kervan seviye ${level}: ${id}`);
      }
    }
  }
  // 1. seviyede hiçbir işlenmiş mal istenmez (binalar 2+ seviyede açılır)
  for (let seed = 1; seed <= 40; seed++) {
    const s = mk(1, seed); refreshTrade(s, T0);
    for (const o of ensureExt(s).trade.orders) for (const id of Object.keys(o.need)) assert.ok(!['flour', 'bread', 'potion'].includes(id));
  }
});

test('Sipariş ödülü mal değerinin sınırlı katıdır (sonsuz para yok)', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = mk(30, seed); refreshTrade(s, T0);
    const t = ensureExt(s).trade;
    for (const [o, mult, xpMax] of [...t.orders.map(x => [x, cfg.orders.mult[1], cfg.orders.xpMax] as const), ...(t.caravan ? [[t.caravan.order, cfg.caravan.mult[1], cfg.caravan.xpMax] as const] : [])]) {
      const value = (Object.entries(o.need) as [ItemId, number][]).reduce((n, [id, q]) => n + q * basePrice(id), 0);
      assert.ok(o.gold >= 1 && o.gold <= Math.ceil(value * mult), `${o.id}: ${o.gold} > ${value * mult}`);
      assert.ok(o.xp >= 1 && o.xp <= xpMax);
    }
  }
});

test('Sipariş teslimi: eksik malzemede reddedilir; teslimde altın+XP verir, malı alır, yenisi gelir; çift teslim olmaz', () => {
  const s = mk(); refreshTrade(s, T0);
  const t = ensureExt(s).trade;
  const o = t.orders[0] as Order;
  assert.equal(canFulfill(s, o), false);
  assert.match(failsWithoutChange(s, () => fulfillOrder(s, o.id, T0)), /eksik/i);
  failsWithoutChange(s, () => fulfillOrder(s, 'olmayan', T0));
  give(s, o.need);
  assert.equal(canFulfill(s, o), true);
  const lv0 = s.profile.level, xp0 = s.profile.xp;
  assert.equal(fulfillOrder(s, o.id, T0).ok, true);
  assert.equal(s.res.gold, o.gold);
  assert.ok(s.profile.level > lv0 || s.profile.xp > xp0, 'XP verilmeli');
  for (const id of Object.keys(o.need) as ItemId[]) assert.equal(itemCount(s, id), 0);
  assert.equal(t.orders.length, 3, 'yeni sipariş geldi');
  assert.ok(!t.orders.some(x => x.id === o.id));
  give(s, o.need);
  const gold = s.res.gold;
  failsWithoutChange(s, () => fulfillOrder(s, o.id, T0 + 1000)); // aynı kimlik ikinci kez
  assert.equal(s.res.gold, gold);
});

/* ───────────── tezgâh ───────────── */

test('Tezgâha koyma: geçersiz göz/adet/fiyat/yetersiz mal/dolu göz → kayıt değişmez', () => {
  const s = mk(); give(s, { ash_wheat: 5 });
  const r = priceRange('ash_wheat');
  failsWithoutChange(s, () => listOnStall(s, -1, 'ash_wheat', 1, r.min, T0));
  failsWithoutChange(s, () => listOnStall(s, 4, 'ash_wheat', 1, r.min, T0));
  failsWithoutChange(s, () => listOnStall(s, 1.5, 'ash_wheat', 1, r.min, T0));
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', 0, r.min, T0));
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', STALL_MAX_QTY + 1, r.min, T0));
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', 1, r.min - 1, T0));
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', 1, r.max + 1, T0));
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', 1, r.min + 0.5, T0));
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', 6, r.min, T0)); // elde 5 var
  failsWithoutChange(s, () => listOnStall(s, 0, 'nope' as ItemId, 1, r.min, T0));
  assert.equal(listOnStall(s, 0, 'ash_wheat', 2, r.min, T0).ok, true);
  assert.equal(itemCount(s, 'ash_wheat'), 3);
  failsWithoutChange(s, () => listOnStall(s, 0, 'ash_wheat', 1, r.min, T0)); // göz dolu
});

test('Tezgâh tahsilatı: erken olmaz, zamanında tam bir kez ödenir, çift tahsilat yok', () => {
  const s = mk(); give(s, { ash_wheat: 6 });
  const r = priceRange('ash_wheat');
  assert.equal(listOnStall(s, 2, 'ash_wheat', 6, r.max, T0).ok, true);
  const slot = ensureExt(s).trade.stall[2]!;
  assert.equal(slot.soldAt, T0 + stallSaleMs('ash_wheat', 6, r.max));
  assert.equal(stallStatus(s, 2, T0).state, 'selling');
  failsWithoutChange(s, () => collectStall(s, 2, slot.soldAt - 1));
  failsWithoutChange(s, () => collectStall(s, 0, slot.soldAt)); // boş göz
  failsWithoutChange(s, () => collectStall(s, 9, slot.soldAt)); // geçersiz göz
  assert.equal(stallStatus(s, 2, slot.soldAt).state, 'sold');
  assert.equal(collectStall(s, 2, slot.soldAt).ok, true);
  assert.equal(s.res.gold, 6 * r.max);
  assert.equal(ensureExt(s).trade.stall[2], null);
  failsWithoutChange(s, () => collectStall(s, 2, slot.soldAt + H));
  refreshTrade(s, slot.soldAt + 2 * H);
  assert.equal(s.res.gold, 6 * r.max, 'yenileme ikinci kez ödemez');
  assert.equal(stallBuyer(slot).isBot, true);
});

test('Elle şişirilmiş tezgâh kaydı kural sınırından fazla ödemez', () => {
  const s = mk();
  ensureExt(s).trade.stall[0] = { item: 'ash_wheat', qty: 999, price: 999999, soldAt: T0 };
  assert.equal(collectStall(s, 0, T0).ok, true);
  assert.equal(s.res.gold, STALL_MAX_QTY * priceRange('ash_wheat').max);
});

test('Tezgâhtan geri alma: satılmamışsa mal döner; satıldıysa ya da ambar doluysa olmaz', () => {
  const s = mk(); give(s, { ash_wheat: 4 });
  const r = priceRange('ash_wheat');
  listOnStall(s, 0, 'ash_wheat', 4, r.min, T0);
  fillSilo(s);
  assert.match(failsWithoutChange(s, () => cancelStall(s, 0, T0)), /Ambar dolu/);
  ensureExt(s).garden.inventory.bone_pumpkin = 0;
  failsWithoutChange(s, () => cancelStall(s, 0, T0 + 10 * H)); // satıldı
  assert.equal(cancelStall(s, 0, T0).ok, true);
  assert.equal(itemCount(s, 'ash_wheat'), 4);
  assert.equal(s.res.gold, 0);
  failsWithoutChange(s, () => cancelStall(s, 0, T0));
});

test('refreshTrade bozuk tezgâh gözünü boşaltır, diziyi 4 göze tamamlar', () => {
  const s = mk();
  const t = ensureExt(s).trade;
  t.stall = [{ item: 'ash_wheat', qty: -3, price: 5, soldAt: 1 }, { item: 'zzz' as ItemId, qty: 1, price: 1, soldAt: 1 }];
  refreshTrade(s, T0);
  assert.equal(t.stall.length, 4);
  assert.ok(t.stall.every(x => x === null));
});

/* ───────────── kervan ───────────── */

test('Kervan: pencere içinde gelir, dışında yok; teslimde bir kez ödenir; pencere boyunca yenilemeyle geri gelmez', () => {
  const s = mk();
  refreshTrade(s, T0);
  const t = ensureExt(s).trade;
  assert.ok(t.caravan, 'kervan geldi');
  assert.equal(t.caravan!.endsAt, SLOT0 + cfg.caravan.stayMs);
  assert.equal(caravanStatus(s, T0).state, 'here');
  const need = t.caravan!.order.need, gold = t.caravan!.order.gold;
  assert.match(failsWithoutChange(s, () => fulfillCaravan(s, T0)), /eksik/i);
  give(s, need);
  assert.equal(fulfillCaravan(s, T0).ok, true);
  assert.equal(s.res.gold, gold);
  assert.equal(caravanStatus(s, T0).state, 'done');
  give(s, need);
  failsWithoutChange(s, () => fulfillCaravan(s, T0 + MIN)); // çift tahsilat yok
  for (let i = 1; i <= 100; i++) refreshTrade(s, T0 + i * 1000);
  assert.equal(s.res.gold, gold);
  assert.equal(caravanStatus(s, T0 + 2000).state, 'done');
});

test('Süresi dolmuş kervan: teslim edilemez, yenilemede kalkar; sonraki dilimde yenisi gelir', () => {
  const s = mk();
  refreshTrade(s, T0);
  const c = ensureExt(s).trade.caravan!;
  give(s, c.order.need);
  const late = c.endsAt;
  assert.match(failsWithoutChange(s, () => fulfillCaravan(s, late)), /yoluna/);
  assert.equal(caravanStatus(s, late).state, 'expired');
  refreshTrade(s, late + MIN);
  assert.equal(ensureExt(s).trade.caravan, null, 'pencere dışında kervan yok');
  assert.equal(caravanStatus(s, late + MIN).state, 'none');
  failsWithoutChange(s, () => fulfillCaravan(s, late + MIN));
  const next = SLOT0 + cfg.caravan.periodMs + MIN;
  refreshTrade(s, next);
  const n = ensureExt(s).trade.caravan!;
  assert.ok(n && n.order.id !== c.order.id && n.endsAt === SLOT0 + cfg.caravan.periodMs + cfg.caravan.stayMs);
  assert.equal(caravanStatus(s, next).nextArrivalAt, SLOT0 + 2 * cfg.caravan.periodMs);
});

test('Uzun süre kapalı kalan oyun: yalnızca şu anki pencerenin kervanı gelir, birikmiş ödül yok', () => {
  const s = mk();
  refreshTrade(s, T0);
  const old = ensureExt(s).trade.caravan!;
  refreshTrade(s, T0 + 100 * H);
  const c = ensureExt(s).trade.caravan;
  assert.ok(c === null || c.order.id !== old.order.id);
  assert.equal(s.res.gold, 0);
  assert.equal(ensureExt(s).trade.orders.length, 3);
});
