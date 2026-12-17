// SAHİBİ: HESAP 03. Üretim (değirmen/fırın/kazan), sipariş panosu, tezgâh ve saatli kervan kuralları.
// Kurallar: zaman hep `now` ile, rastgelelik hep tohumdan (shared/rng.ts); başarısız işlem kaydı DEĞİŞTİRMEZ.
// Tüm sayılar shared/balance/trade.json içindedir. Mal fiyatları tohum maliyetinden (cropInfo) türetilir:
// hiçbir mal, tohum maliyetinin sabit bir katından fazlasına satılamaz (sonsuz para döngüsü yok).
import type { SaveData } from '../types';
import {
  ANIMAL_PRODUCT_IDS, CROP_IDS, FARM_PRODUCT_IDS, ITEM_IDS, ITEM_NAMES, addItem, ensureExt, itemCount, takeItems,
  type AnimalProductId, type CropId, type FarmHarvestId, type FactoryId, type FactoryInfo, type GoodId, type ItemId, type Order, type Res, type StallSlot,
} from '../contract/v3';
import { cropInfo } from '../garden';
import { addGold, addXp, questEvent } from '../rules/progress';
import { hashStr, mulberry32, rngInt, rngRange, weighted, type Rng } from '../rng';
import cfgJson from '../balance/trade.json' with { type: 'json' };
import { hasResearch, eventProgress } from '../progression';
import { availableAnimalProducts } from '../livestock';
import { FARM_ASSET_BY_ID, HARVEST_PRICES } from '../living-world';

type Need = Partial<Record<ItemId, number>>;
const C = cfgJson;
const OK: Res = { ok: true };
const fail = (reason: string): Res => ({ ok: false, reason });

/* ───────────── yardımcılar ───────────── */

export function fmtMs(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec} sn`;
  const min = Math.floor(sec / 60);
  if (min < 60) return sec % 60 ? `${min} dk ${sec % 60} sn` : `${min} dk`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} sa ${min % 60} dk` : `${h} sa`;
}
const isCrop = (id: ItemId): id is CropId => (CROP_IDS as readonly string[]).includes(id);
const isItem = (id: unknown): id is ItemId => typeof id === 'string' && (ITEM_IDS as readonly string[]).includes(id);
const needText = (need: Need): string =>
  (Object.entries(need) as [ItemId, number][]).map(([id, n]) => `${n} ${ITEM_NAMES[id]}`).join(', ');
const missingOf = (s: SaveData, need: Need): Need => {
  const out: Need = {};
  for (const [id, n] of Object.entries(need) as [ItemId, number][]) {
    const lack = n - itemCount(s, id);
    if (lack > 0) out[id] = lack;
  }
  return out;
};

/* ───────────── binalar ve tarifler ───────────── */

const FACTORIES: readonly FactoryInfo[] = C.factories.map(f => ({
  id: f.id as FactoryId, name: f.name, input: { ...f.input } as Need, output: f.output as GoodId, ms: f.ms, unlockLevel: f.unlockLevel,
}));
export const factories = (): readonly FactoryInfo[] => FACTORIES;
export const MAX_JOBS_PER_FACTORY: number = C.maxJobsPerFactory;
const factoryOf = (id: FactoryId): FactoryInfo | undefined => FACTORIES.find(f => f.id === id);

/* ───────────── fiyatlar ───────────── */

/** Bir malın temel değeri (altın, kesirli). Bitki: tohum maliyeti ÷ verim × marj. İşlenmiş mal: girdilerin değeri × (1 + marj). */
export function basePrice(item: ItemId): number {
  const animalValue: Partial<Record<AnimalProductId, number>> = { egg: 8, milk: 16, wool: 24, honey: 32 };
  if (Object.hasOwn(animalValue, item)) return animalValue[item as AnimalProductId]!;
  if (item === 'feed') return 11;
  if (item === 'cheese') return 40;
  if ((FARM_PRODUCT_IDS as readonly string[]).includes(item)) return HARVEST_PRICES[item as FarmHarvestId];
  if (isCrop(item)) {
    const c = cropInfo(item);
    return Math.max(C.values.minBase, (c.seedCost / Math.max(1, c.yield)) * C.values.cropMargin);
  }
  const f = FACTORIES.find(x => x.output === item);
  if (!f) return C.values.minBase;
  let sum = 0;
  for (const [id, n] of Object.entries(f.input) as [ItemId, number][]) sum += basePrice(id) * n;
  return Math.max(C.values.minBase, sum * (1 + C.values.factoryMargin));
}
/** Tezgâhta birim fiyat aralığı (tam sayı altın). */
export function priceRange(item: ItemId): { min: number; max: number } {
  const base = basePrice(item);
  const min = Math.max(1, Math.floor(base * C.values.priceMinMult));
  const max = Math.max(min + 1, Math.ceil(base * C.values.priceMaxMult));
  return { min, max };
}

/** Oyuncunun seviyesinde ÜRETEBİLECEĞİ mallar (bitki açık + bina açık + girdiler üretilebilir). */
export function producibleItems(level: number, animalProducts: readonly AnimalProductId[] = [], farmProducts: readonly FarmHarvestId[] = []): ItemId[] {
  const set = new Set<ItemId>([...CROP_IDS.filter(c => cropInfo(c).unlockLevel <= level), ...animalProducts, ...farmProducts]);
  for (let pass = 0; pass < FACTORIES.length; pass++) {
    for (const f of FACTORIES) {
      if (level >= f.unlockLevel && !set.has(f.output) && (Object.keys(f.input) as ItemId[]).every(i => set.has(i))) set.add(f.output);
    }
  }
  return ITEM_IDS.filter(i => set.has(i));
}

/* ───────────── üretim işleri ───────────── */

export function startJob(s: SaveData, f: FactoryId, now: number): Res {
  const info = factoryOf(f);
  if (!info) return fail('Böyle bir bina yok.');
  if (!Number.isFinite(now)) return fail('Geçersiz zaman.');
  if (s.profile.level < info.unlockLevel) return fail(`${info.name} ${info.unlockLevel}. seviyede açılır.`);
  const t = ensureExt(s).trade;
  if (t.jobs.filter(j => j.factory === f).length >= MAX_JOBS_PER_FACTORY) return fail(`${info.name} aynı anda en çok ${MAX_JOBS_PER_FACTORY} iş yapabilir.`);
  const missing = missingOf(s, info.input);
  if (Object.keys(missing).length) return fail(`Malzeme eksik: ${needText(missing)}.`);
  if (!takeItems(s, info.input)) return fail('Malzeme alınamadı.');
  const workshops = Object.values(ensureExt(s).world.landUse ?? {}).filter(x => x === 'workshop').length;
  const researchMul = hasResearch(s, 'mechanization') ? 0.9 : 1;
  const duration = Math.round(info.ms * researchMul * Math.max(0.75, 1 - workshops * 0.02));
  t.jobs.push({ id: `j${t.nextId++}`, factory: f, output: info.output, readyAt: now + duration });
  return OK;
}

export function collectJob(s: SaveData, jobId: string, now: number): Res {
  const t = ensureExt(s).trade;
  const idx = t.jobs.findIndex(j => j.id === jobId);
  if (idx < 0) return fail('İş bulunamadı (zaten toplanmış olabilir).');
  const job = t.jobs[idx];
  if (now < job.readyAt) return fail(`Henüz hazır değil (kalan ${fmtMs(job.readyAt - now)}).`);
  const mastery = (t.mastery ??= {});
  const next = (mastery[job.factory] ?? 0) + 1;
  const bonus = next % 10 === 0 ? 1 : 0;
  if (!addItem(s, job.output, 1 + bonus)) return fail('Ambar dolu: önce yer aç, iş burada bekler.');
  mastery[job.factory] = next;
  t.jobs.splice(idx, 1);
  eventProgress(s, 'goods', 1 + bonus, now);
  questEvent(s, 'goods', 1 + bonus, now);
  return OK;
}

/* ───────────── sipariş ve kervan üretimi ───────────── */

type OrderKind = 'order' | 'caravan';
function makeOrder(id: string, rng: Rng, level: number, exclude: ReadonlySet<ItemId>, kind: OrderKind, animalProducts: readonly AnimalProductId[] = [], farmProducts: readonly FarmHarvestId[] = []): Order | null {
  const pool = producibleItems(level, animalProducts, farmProducts);
  if (!pool.length) return null;
  const cfg = kind === 'order' ? C.orders : C.caravan;
  const qtyCfg = C.orders.qty;
  let cand = pool.filter(i => !exclude.has(i));
  if (!cand.length) cand = pool;
  const kinds = Math.min(cand.length, rngInt(rng, cfg.kinds[0], cfg.kinds[1]));
  const bonus = Math.floor(level / C.orders.qtyBonusEveryLevels);
  const scale = kind === 'caravan' ? C.caravan.qtyScale : 1;
  const need: Need = {};
  let value = 0;
  for (let k = 0; k < kinds; k++) {
    const item = weighted(rng, cand.map(i => ({ w: isCrop(i) ? C.orders.weights.crop : C.orders.weights.good, v: i })));
    cand = cand.filter(i => i !== item);
    let range: number[] | undefined;
    if (isCrop(item)) range = qtyCfg.crop;
    else if ((ANIMAL_PRODUCT_IDS as readonly string[]).includes(item)) range = qtyCfg[item as keyof typeof qtyCfg] as number[];
    else if ((FARM_PRODUCT_IDS as readonly string[]).includes(item)) range = [1, kind === 'caravan' ? 2 : 3];
    else range = qtyCfg[item as GoodId] as number[] | undefined;
    if (!range || range.length < 2) continue;
    const qty = Math.min(C.orders.maxQtyPerItem, Math.max(1, Math.round(rngInt(rng, range[0], range[1] + bonus) * scale)));
    need[item] = qty;
    value += qty * basePrice(item);
  }
  const mult = rngRange(rng, cfg.mult[0], cfg.mult[1]);
  const gold = Math.max(1, Math.round(value * mult));
  const xp = Math.min(cfg.xpMax, Math.max(1, Math.round(gold * cfg.xpPerGold)));
  return { id, need, gold, xp };
}

const orderRng = (s: SaveData, tag: string, n: number | string): Rng => mulberry32(hashStr(`${ensureExt(s).world.seed}|${tag}|${n}`));

/** Oyuncunun elinde siparişi karşılayacak mal var mı? (arayüz için) */
export const canFulfill = (s: SaveData, o: Order): boolean => Object.keys(missingOf(s, o.need)).length === 0;

/* ───────────── kervan ───────────── */

const caravanSlot = (now: number): number => Math.floor(now / C.caravan.periodMs);
const DONE_SUFFIX = 'x';
const isDone = (o: Order): boolean => o.id.endsWith(DONE_SUFFIX);

export interface CaravanStatus { state: 'none' | 'here' | 'done' | 'expired'; endsAt?: number; nextArrivalAt: number; order?: Order }
/** Arayüz için: kervan şu an burada mı, teslim edildi mi, bir sonraki ne zaman geliyor. */
export function caravanStatus(s: SaveData, now: number): CaravanStatus {
  const c = ensureExt(s).trade.caravan;
  const nextArrivalAt = (caravanSlot(now) + 1) * C.caravan.periodMs;
  if (!c) return { state: 'none', nextArrivalAt };
  if (now >= c.endsAt) return { state: 'expired', endsAt: c.endsAt, nextArrivalAt };
  return { state: isDone(c.order) ? 'done' : 'here', endsAt: c.endsAt, nextArrivalAt, order: c.order };
}

/* ───────────── yenileme ───────────── */

const validSlot = (x: StallSlot | null): x is StallSlot =>
  !!x && isItem(x.item) && Number.isInteger(x.qty) && x.qty > 0 && Number.isFinite(x.price) && x.price > 0 && Number.isFinite(x.soldAt);

/**
 * Panoyu doldurur, süresi dolan kervanı kaldırıp saati gelen kervanı getirir, tezgâh dizisini düzenler.
 * İDEMPOTENTTİR: aynı `now` ile (ya da saniyede bir) çağrılsa durum değişmez; ödül/altın VERMEZ.
 * Satılan tezgâh gözleri altınını `collectStall` ile alır (çift tahsilat olmaması için otomatik ödeme yok).
 */
function availableFarmProducts(s: SaveData): FarmHarvestId[] {
  const world = ensureExt(s).world, out = new Set<FarmHarvestId>();
  for (const d of world.decorations) {
    const def = FARM_ASSET_BY_ID[d.kind];
    if (def?.produces) out.add(def.produces);
    if (d.kind === 'fishing_pier') out.add('fresh_fish');
  }
  const fruitTrees = world.decorations.filter(d => ['cherry_tree', 'apple_tree', 'peach_tree', 'pear_tree', 'orange_tree', 'plum_tree'].includes(d.kind)).length;
  if (fruitTrees >= 2) out.add('fruit_juice');
  if (fruitTrees >= 3) out.add('fruit_jam');
  if (world.decorations.some(d => d.kind === 'lavender_bed')) out.add('lavender_sachet');
  return FARM_PRODUCT_IDS.filter(id => out.has(id));
}

export function refreshTrade(s: SaveData, now: number): void {
  if (!Number.isFinite(now)) return;
  const ext = ensureExt(s), t = ext.trade, level = s.profile.level;

  // tezgâh: 4 göz, bozuk kayıtları boşalt
  if (!Array.isArray(t.stall)) t.stall = [];
  while (t.stall.length < C.stall.slots) t.stall.push(null);
  for (let i = 0; i < t.stall.length; i++) if (t.stall[i] && !validSlot(t.stall[i])) t.stall[i] = null;

  // kervan: süresi dolanı kaldır, saati geldiyse yenisini getir (teslim edilmiş kervan 'x' işaretiyle pencere boyunca kalır)
  if (t.caravan && now >= t.caravan.endsAt) t.caravan = null;
  if (!t.caravan) {
    const slot = caravanSlot(now), start = slot * C.caravan.periodMs;
    if (now < start + C.caravan.stayMs) {
      const o = makeOrder(`k${slot}`, orderRng(s, 'k', slot), level, new Set(), 'caravan', availableAnimalProducts(s), availableFarmProducts(s));
      if (o) t.caravan = { order: o, endsAt: start + C.caravan.stayMs };
    }
  }

  // sipariş panosu: 3'e tamamla (aynı mallardan kaçınarak)
  while (t.orders.length < C.orders.count) {
    const exclude = new Set<ItemId>();
    for (const o of t.orders) for (const id of Object.keys(o.need) as ItemId[]) exclude.add(id);
    const id = `o${t.nextId}`;
    const o = makeOrder(id, orderRng(s, 'o', t.nextId), level, exclude, 'order', availableAnimalProducts(s), availableFarmProducts(s));
    if (!o) break;
    t.nextId++;
    t.orders.push(o);
  }
}

/* ───────────── sipariş / kervan teslimi ───────────── */

function pay(s: SaveData, o: Order, now: number): void {
  const plazas = Object.values(s.ext?.world.landUse ?? {}).filter(x => x === 'decor').length;
  const multiplier = (hasResearch(s, 'trade_network') ? 1.1 : 1) * (1 + Math.min(0.15, plazas * 0.03));
  addGold(s, Math.round(o.gold * multiplier)); addXp(s, o.xp); eventProgress(s, 'orders', 1, now);
  questEvent(s, 'order', 1, now);
}

export function fulfillOrder(s: SaveData, orderId: string, now: number): Res {
  const t = ensureExt(s).trade;
  const idx = t.orders.findIndex(o => o.id === orderId);
  if (idx < 0) return fail('Sipariş bulunamadı (zaten teslim edilmiş olabilir).');
  const o = t.orders[idx];
  const missing = missingOf(s, o.need);
  if (Object.keys(missing).length) return fail(`Malzeme eksik: ${needText(missing)}.`);
  if (!takeItems(s, o.need)) return fail('Malzeme alınamadı.');
  t.orders.splice(idx, 1);
  pay(s, o, now);
  refreshTrade(s, now); // yeni sipariş gelir
  return OK;
}

export function fulfillCaravan(s: SaveData, now: number): Res {
  const t = ensureExt(s).trade;
  const c = t.caravan;
  if (!c) return fail('Şu an kervan yok.');
  if (now >= c.endsAt) return fail('Kervan yoluna devam etti.');
  if (isDone(c.order)) return fail('Bu kervanla zaten ticaret yaptın.');
  const missing = missingOf(s, c.order.need);
  if (Object.keys(missing).length) return fail(`Malzeme eksik: ${needText(missing)}.`);
  if (!takeItems(s, c.order.need)) return fail('Malzeme alınamadı.');
  pay(s, c.order, now);
  c.order = { ...c.order, id: c.order.id + DONE_SUFFIX }; // pencere bitene dek 'teslim edildi' işareti: ikinci ödül yok
  return OK;
}

/* ───────────── tezgâh ───────────── */

export const STALL_SLOTS: number = C.stall.slots;
export const STALL_MAX_QTY: number = C.stall.maxQty;

/** Bir tezgâh teklifinin satılma süresi (ms): pahalı = geç, çok adet = geç. */
export function stallSaleMs(item: ItemId, qty: number, price: number): number {
  const { min, max } = priceRange(item);
  const t = max === min ? 0 : Math.min(1, Math.max(0, (price - min) / (max - min)));
  const mul = C.stall.delayMulMin + (C.stall.delayMulMax - C.stall.delayMulMin) * t;
  return Math.round(qty * C.stall.perUnitMs * mul);
}

export function listOnStall(s: SaveData, slot: number, item: ItemId, qty: number, price: number, now: number): Res {
  const t = ensureExt(s).trade;
  if (!Number.isInteger(slot) || slot < 0 || slot >= C.stall.slots) return fail('Geçersiz tezgâh gözü.');
  if (!isItem(item)) return fail('Geçersiz ürün.');
  if (!Number.isInteger(qty) || qty < 1 || qty > C.stall.maxQty) return fail(`Adet 1 ile ${C.stall.maxQty} arasında olmalı.`);
  const r = priceRange(item);
  if (!Number.isInteger(price) || price < r.min || price > r.max) return fail(`Birim fiyat ${r.min} ile ${r.max} altın arasında olmalı.`);
  if (!Number.isFinite(now)) return fail('Geçersiz zaman.');
  while (t.stall.length < C.stall.slots) t.stall.push(null);
  if (t.stall[slot]) return fail('Bu göz dolu.');
  if (itemCount(s, item) < qty) return fail(`Yeterli ${ITEM_NAMES[item]} yok.`);
  if (!takeItems(s, { [item]: qty })) return fail('Ürün alınamadı.');
  t.stall[slot] = { item, qty, price, soldAt: now + stallSaleMs(item, qty, price) };
  return OK;
}

export function collectStall(s: SaveData, slot: number, now: number): Res {
  const t = ensureExt(s).trade;
  if (!Number.isInteger(slot) || slot < 0 || slot >= C.stall.slots) return fail('Geçersiz tezgâh gözü.');
  const x = t.stall[slot] ?? null;
  if (!x) return fail('Bu gözde ürün yok.');
  if (!validSlot(x)) return fail('Bu gözdeki kayıt bozuk.');
  if (now < x.soldAt) return fail(`Henüz satılmadı (kalan ${fmtMs(x.soldAt - now)}).`);
  // Kayıt elle şişirilmiş olsa bile ödeme kural sınırını aşamaz.
  const qty = Math.min(x.qty, C.stall.maxQty), price = Math.min(x.price, priceRange(x.item).max);
  addGold(s, qty * price);
  t.stall[slot] = null;
  return OK;
}

/** Satılmamış ürünü geri alır (satıldıysa altını `collectStall` ile alınır). Ambar doluysa olmaz. */
export function cancelStall(s: SaveData, slot: number, now: number): Res {
  const t = ensureExt(s).trade;
  if (!Number.isInteger(slot) || slot < 0 || slot >= C.stall.slots) return fail('Geçersiz tezgâh gözü.');
  const x = t.stall[slot] ?? null;
  if (!x) return fail('Bu gözde ürün yok.');
  if (!validSlot(x)) return fail('Bu gözdeki kayıt bozuk.');
  if (now >= x.soldAt) return fail('Ürün satıldı: altını topla.');
  if (!addItem(s, x.item, x.qty)) return fail('Ambar dolu: ürünü geri koyacak yer yok.');
  t.stall[slot] = null;
  return OK;
}

export type StallState = 'empty' | 'selling' | 'sold';
export function stallStatus(s: SaveData, slot: number, now: number): { state: StallState; remainingMs: number; gold: number } {
  const x = ensureExt(s).trade.stall[slot] ?? null;
  if (!x || !validSlot(x)) return { state: 'empty', remainingMs: 0, gold: 0 };
  const gold = Math.min(x.qty, C.stall.maxQty) * Math.min(x.price, priceRange(x.item).max);
  return now >= x.soldAt ? { state: 'sold', remainingMs: 0, gold } : { state: 'selling', remainingMs: x.soldAt - now, gold };
}
/** Alıcı her zaman BOT'tur; arayüz adın yanında kırmızı "BOT" etiketi göstermelidir. */
export function stallBuyer(x: StallSlot): { name: string; isBot: true } {
  return { name: C.stall.buyers[hashStr(`${x.item}|${x.soldAt}|${x.price}`) % C.stall.buyers.length], isBot: true };
}
