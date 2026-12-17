import type { FarmAssetId, FarmBiome, FarmCraftRecipe, FarmHarvestId, FarmSeason } from '../contract/v3';
import { FARM_PRODUCT_IDS, addItem, ensureExt, itemCount, takeItems } from '../contract/v3';
import type { SaveData } from '../types';
import { mulberry32, hashStr } from '../rng';
import { FIELD_BLOCKED_REASON, FIELD_ZONE, overlapsFieldZone } from '../rules/field-zone';
import { footprint } from '../rules/farm';
import { decorTouchesFootprint, farmAssetRadius } from '../world/decor-geom';
import { isLandCell, cachedLandSet, plotOfCell } from '../world/plots';

export { farmAssetRadius };

export interface FarmAssetDef {
  id: FarmAssetId; name: string; description: string; price: number; icon: string;
  category: 'tree' | 'garden' | 'water' | 'path' | 'seasonal'; produces?: FarmHarvestId; growMs?: number;
}

/** Kalıcı satın alınabilir çiftlik varlıkları. Satın alma önce depoya ekler; oyuncu haritada kendisi yerleştirir. */
export const FARM_ASSETS: readonly FarmAssetDef[] = [
  { id: 'cherry_tree', name: 'Kiraz Ağacı', description: 'Pembe bahar çiçekleri açar, kiraz verir.', price: 1800, icon: '🌸', category: 'tree', produces: 'cherry', growMs: 7 * 60_000 },
  { id: 'apple_tree', name: 'Elma Ağacı', description: 'Kırmızı ve yeşil elmalar üretir.', price: 2100, icon: '🍎', category: 'tree', produces: 'apple', growMs: 8 * 60_000 },
  { id: 'peach_tree', name: 'Şeftali Ağacı', description: 'Yumuşak pembe şeftaliler verir.', price: 2300, icon: '🍑', category: 'tree', produces: 'peach', growMs: 9 * 60_000 },
  { id: 'pear_tree', name: 'Armut Ağacı', description: 'Altın-yeşil armut hasadı.', price: 2000, icon: '🍐', category: 'tree', produces: 'pear', growMs: 8 * 60_000 },
  { id: 'orange_tree', name: 'Portakal Ağacı', description: 'Turuncu meyveleriyle çiftliğe renk katar.', price: 2400, icon: '🍊', category: 'tree', produces: 'orange', growMs: 9 * 60_000 },
  { id: 'plum_tree', name: 'Erik Ağacı', description: 'Mor erik hasadı sağlar.', price: 2200, icon: '🫐', category: 'tree', produces: 'plum', growMs: 8 * 60_000 },
  { id: 'oak_tree', name: 'Meşe Ağacı', description: 'Geniş gölgelik veren büyük bir ağaç.', price: 1500, icon: '🌳', category: 'tree' },
  { id: 'willow_tree', name: 'Söğüt Ağacı', description: 'Nehir ve gölet kenarına yakışır.', price: 1650, icon: '🌿', category: 'tree' },
  { id: 'flower_bed', name: 'Renkli Çiçek Bahçesi', description: 'Papatya, lale, gül ve ayçiçeği.', price: 950, icon: '🌼', category: 'garden' },
  { id: 'lavender_bed', name: 'Lavanta Bahçesi', description: 'Lavanta toplar; arıların bal üretimini hızlandırır.', price: 1300, icon: '💜', category: 'garden', produces: 'lavender', growMs: 6 * 60_000 },
  { id: 'river', name: 'Kıvrımlı Dere', description: 'Komşu su parçalarıyla bağlanan akarsu parçası.', price: 2600, icon: '💧', category: 'water' },
  { id: 'waterfall', name: 'Küçük Şelale', description: 'Akarsu yakınında köpük ve akıntı animasyonu.', price: 3200, icon: '🌊', category: 'water' },
  { id: 'wood_bridge', name: 'Tahta Köprü', description: 'Dere veya nehir hattına yerleştirilen ahşap geçiş.', price: 1700, icon: '🪵', category: 'water' },
  { id: 'stone_bridge', name: 'Taş Köprü', description: 'Doğal taş kemerli su geçişi.', price: 2400, icon: '🪨', category: 'water' },
  { id: 'watermill', name: 'Su Değirmeni', description: 'Akarsu yanında dönen çarklı değirmen.', price: 3900, icon: '⚙️', category: 'water' },
  { id: 'lily_pond', name: 'Nilüferli Gölet', description: 'Nilüfer, balık ve su parıltıları.', price: 1900, icon: '🪷', category: 'water' },
  { id: 'duck_pond', name: 'Ördekli Gölet', description: 'Ördekler ve kurbağalar için yaşam alanı.', price: 2500, icon: '🦆', category: 'water' },
  { id: 'fountain', name: 'Taş Çeşme', description: 'Fıskiye ve sıçrama parçacıkları.', price: 2100, icon: '⛲', category: 'water' },
  { id: 'fishing_pier', name: 'Balıkçı İskelesi', description: 'Gölet veya nehir kıyısında balık tutma noktası.', price: 1800, icon: '🎣', category: 'water' },
  { id: 'stone_path', name: 'Taş Yol', description: 'Diğer yol parçalarına otomatik bağlanır.', price: 90, icon: '🪨', category: 'path' },
  { id: 'dirt_path', name: 'Toprak Patika', description: 'Doğal, yumuşak kıvrımlı patika.', price: 55, icon: '🟤', category: 'path' },
  { id: 'gravel_path', name: 'Çakıl Yol', description: 'Açık renkli çakıl taşlı yol.', price: 75, icon: '⚪', category: 'path' },
  { id: 'wood_walkway', name: 'Ahşap Yürüyüş Yolu', description: 'Su kıyılarına ve köprülere uyumlu tahta yol.', price: 120, icon: '🪵', category: 'path' },
  { id: 'spring_arch', name: 'Bahar Çiçek Kemeri', description: 'Çiçeklerle sarılı kemer; ilkbahar bahçesine renk katar.', price: 1450, icon: '🌸', category: 'seasonal' },
  { id: 'summer_lantern', name: 'Yaz Feneri', description: 'Sıcak yaz akşamları için dekoratif asma fener.', price: 1250, icon: '🏮', category: 'seasonal' },
  { id: 'autumn_bale', name: 'Sonbahar Hasat Süsü', description: 'Saman balyası, kabak ve hasat dekoru.', price: 1100, icon: '🎃', category: 'seasonal' },
  { id: 'winter_lights', name: 'Kış Işıkları', description: 'Kar ve mevsim geçişlerinde kullanılabilen ışık dizisi.', price: 1600, icon: '✨', category: 'seasonal' },
];
export const FARM_ASSET_BY_ID = Object.fromEntries(FARM_ASSETS.map(a => [a.id, a])) as Record<FarmAssetId, FarmAssetDef>;

export const HARVEST_NAMES: Record<FarmHarvestId, string> = {
  cherry: 'Kiraz', apple: 'Elma', peach: 'Şeftali', pear: 'Armut', orange: 'Portakal', plum: 'Erik', lavender: 'Lavanta',
  fruit_juice: 'Karışık Meyve Suyu', fruit_jam: 'Ev Yapımı Reçel', lavender_sachet: 'Lavanta Kesesi', fresh_fish: 'Taze Balık',
};
export const HARVEST_ICONS: Record<FarmHarvestId, string> = {
  cherry: '🍒', apple: '🍎', peach: '🍑', pear: '🍐', orange: '🍊', plum: '🫐', lavender: '💜',
  fruit_juice: '🧃', fruit_jam: '🍯', lavender_sachet: '🪻', fresh_fish: '🐟',
};
export const HARVEST_PRICES: Record<FarmHarvestId, number> = {
  cherry: 24, apple: 22, peach: 27, pear: 23, orange: 28, plum: 25, lavender: 26,
  fruit_juice: 95, fruit_jam: 110, lavender_sachet: 105, fresh_fish: 34,
};

const SEASONS: readonly FarmSeason[] = ['spring', 'summer', 'autumn', 'winter'];
export function seasonAt(now: number, createdAt: number): FarmSeason {
  const week = Math.max(0, Math.floor((now - createdAt) / (7 * 24 * 60 * 60 * 1000)));
  return SEASONS[week % SEASONS.length];
}
export const SEASON_NAMES: Record<FarmSeason, string> = { spring: 'İlkbahar', summer: 'Yaz', autumn: 'Sonbahar', winter: 'Kış' };
export const SEASON_ICONS: Record<FarmSeason, string> = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' };

const isWater = (id: FarmAssetId): boolean => ['river', 'waterfall', 'lily_pond', 'duck_pond'].includes(id);
const nearWater = (s: SaveData, x: number, y: number, radius: number): boolean => {
  const placedWater = ensureExt(s).world.decorations.some(d => isWater(d.kind) && Math.hypot(d.x - x, d.y - y) <= radius);
  if (placedWater) return true;
  // Seeded riverbanks count as real water frontage too; otherwise generated river tiles
  // would be purely decorative and could never support a bridge, pier or watermill.
  const biomes = ensureFarmBiomes(s);
  for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 16; gx++) {
    const biome = biomes[`${gx},${gy}`];
    if ((biome === 'river' || biome === 'riverbank') && Math.hypot(gx + 0.5 - x, gy + 0.5 - y) <= radius + 0.35) return true;
  }
  return false;
};

/** Yerleştirme ön kontrolü: arazi sınırı, bina/dekor çakışması ve suya bağlı öğelerin çevre şartları. */
export function checkFarmAssetPlacement(s: SaveData, id: FarmAssetId, x: number, y: number, excludeId?: string): { ok: boolean; reason?: string } {
  const world = ensureExt(s).world;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, reason: 'Öğe çiftlik sınırlarının dışında kalıyor.' };
  // Konum ana adanın içinde (eskisi gibi kenar payıyla) ya da SATIN ALINMIŞ bir parselin içinde olmalı.
  const cell = plotOfCell(Math.floor(x), Math.floor(y));
  const onHome = cell.gx === 0 && cell.gy === 0;
  if (onHome ? (x < 0.35 || y < 0.35 || x > 15.65 || y > 15.65) : !isLandCell(cachedLandSet(world.ownedLand), Math.floor(x), Math.floor(y))) return { ok: false, reason: onHome ? 'Öğe çiftlik sınırlarının dışında kalıyor.' : 'Öğe, satın aldığın toprakların dışında kalıyor.' };
  const r = farmAssetRadius(id);
  if (overlapsFieldZone(x - r, y - r, r * 2, r * 2, 0.15)) return { ok: false, reason: FIELD_BLOCKED_REASON };
  // Gerçek ayak iziyle çakışma; büyük yapıların altına dekor yerleşmesini engeller.
  for (const b of s.farm.buildings) {
    if (decorTouchesFootprint(x, y, r, footprint(b))) return { ok: false, reason: 'Bu konum mevcut bir yapıyla çakışıyor.' };
  }
  for (const other of world.decorations) {
    if (other.id === excludeId) continue;
    // Köprüler ve iskeleler suyun üstüne/kenarına oturur; suyla çakışma burada tasarım gereğidir.
    const distance = Math.hypot(other.x - x, other.y - y);
    const waterConnection = isWater(other.kind) && ['wood_bridge', 'stone_bridge', 'fishing_pier', 'watermill', 'waterfall'].includes(id);
    if (waterConnection) continue;
    // Nehir parçaları komşu hücrelerde birleşebilir; üst üste binmeleri yine engellenir.
    if (id === 'river' && other.kind === 'river' && distance >= 0.72 && distance <= 1.65) continue;
    const min = Math.max(0.5, r * 0.7 + farmAssetRadius(other.kind) * 0.55);
    if (distance < min) return { ok: false, reason: 'Bu konum başka bir çiftlik öğesine çok yakın.' };
  }
  if ((id === 'wood_bridge' || id === 'stone_bridge') && !nearWater(s, x, y, 1.75)) return { ok: false, reason: 'Köprü yalnızca nehir veya gölet geçişine yerleştirilebilir.' };
  if (id === 'fishing_pier' && !nearWater(s, x, y, 1.7)) return { ok: false, reason: 'İskele için yakınında gölet veya nehir kıyısı olmalı.' };
  if (id === 'watermill' && !nearWater(s, x, y, 2.1)) return { ok: false, reason: 'Su değirmeni akarsu veya gölet yakınına kurulmalı.' };
  if (id === 'waterfall' && !nearWater(s, x, y, 1.8)) return { ok: false, reason: 'Şelale mevcut su hattına bağlanmalı.' };
  return { ok: true };
}

export function buyFarmAsset(s: SaveData, id: FarmAssetId, _now: number): { ok: boolean; reason?: string; stored?: number } {
  const def = FARM_ASSET_BY_ID[id];
  if (!def) return { ok: false, reason: 'Bu dekor artık mağazada yok.' };
  const world = ensureExt(s).world;
  const stored = world.assetInventory[id] ?? 0;
  if (stored >= 100) return { ok: false, reason: 'Bu öğeden depoda en fazla 100 adet saklanabilir.' };
  if (s.res.gold < def.price) return { ok: false, reason: `${def.price.toLocaleString('tr-TR')} altın gerekiyor.` };
  s.res.gold -= def.price;
  world.assetInventory[id] = stored + 1;
  return { ok: true, stored: stored + 1 };
}

export function placeFarmAsset(s: SaveData, id: FarmAssetId, x: number, y: number, now: number, rot: 0 | 1 = 0): { ok: boolean; reason?: string; placedId?: string } {
  const world = ensureExt(s).world, stored = world.assetInventory[id] ?? 0;
  if (stored <= 0) return { ok: false, reason: 'Bu öğe çiftlik deposunda bulunmuyor.' };
  if (world.decorations.length >= 64) return { ok: false, reason: 'Çiftlikte en fazla 64 özel öğe bulunabilir.' };
  const valid = checkFarmAssetPlacement(s, id, x, y);
  if (!valid.ok) return valid;
  world.assetInventory[id] = stored - 1;
  const suffix = world.decorations.length + 1;
  const placedId = `farm-${(world.seed >>> 0).toString(36)}-${suffix}-${Math.floor(now).toString(36)}`;
  const def = FARM_ASSET_BY_ID[id];
  world.decorations.push({ id: placedId, kind: id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, rot, plantedAt: now, readyAt: def.growMs ? now + def.growMs : 0, harvests: 0 });
  return { ok: true, placedId };
}

export function moveFarmAsset(s: SaveData, placedId: string, x: number, y: number, rot?: 0 | 1): { ok: boolean; reason?: string } {
  const world = ensureExt(s).world, asset = world.decorations.find(d => d.id === placedId);
  if (!asset) return { ok: false, reason: 'Çiftlik öğesi bulunamadı.' };
  const valid = checkFarmAssetPlacement(s, asset.kind, x, y, placedId);
  if (!valid.ok) return valid;
  asset.x = Math.round(x * 100) / 100; asset.y = Math.round(y * 100) / 100;
  if (rot !== undefined) asset.rot = rot;
  return { ok: true };
}

export function storeFarmAsset(s: SaveData, placedId: string): { ok: boolean; reason?: string } {
  const world = ensureExt(s).world, i = world.decorations.findIndex(d => d.id === placedId);
  if (i < 0) return { ok: false, reason: 'Dekor bulunamadı.' };
  const asset = world.decorations[i];
  if (!asset) return { ok: false, reason: 'Dekor kaldırılamadı.' };
  const stored = world.assetInventory[asset.kind] ?? 0;
  if (stored >= 100) return { ok: false, reason: 'Bu öğenin deposu dolu; önce depodan bir adet yerleştir.' };
  world.decorations.splice(i, 1);
  world.assetInventory[asset.kind] = stored + 1;
  return { ok: true };
}

export function harvestFarmAsset(s: SaveData, id: string, now: number): { ok: boolean; reason?: string; amount?: number; product?: FarmHarvestId } {
  const world = ensureExt(s).world, asset = world.decorations.find(d => d.id === id);
  if (!asset) return { ok: false, reason: 'Bu çiftlik öğesi bulunamadı.' };
  const def = FARM_ASSET_BY_ID[asset.kind];
  if (!def.produces || !def.growMs) return { ok: false, reason: 'Bu öğe dekorasyon amaçlıdır.' };
  if (asset.readyAt > now) return { ok: false, reason: `Hasada ${Math.ceil((asset.readyAt - now) / 60000)} dakika var.` };
  const season = seasonAt(now, s.createdAt);
  const favored: Partial<Record<FarmHarvestId, FarmSeason>> = { cherry: 'spring', peach: 'summer', orange: 'summer', apple: 'autumn', pear: 'autumn', plum: 'autumn', lavender: 'summer' };
  const favoredSeason = favored[def.produces];
  if (favoredSeason && favoredSeason !== season) return { ok: false, reason: `${HARVEST_NAMES[def.produces]} hasadı için ${SEASON_NAMES[favoredSeason]} mevsimini beklemelisin.` };
  const inSeason = favoredSeason === season;
  const amount = inSeason ? 3 : 1;
  if (!addItem(s, def.produces, amount)) return { ok: false, reason: 'Ambar dolu; hasat ürünleri kaybolmasın diye ağaçta bırakıldı.' };
  asset.harvests++; asset.readyAt = now + Math.round(def.growMs * (inSeason ? 0.85 : 1.25));
  progressSeasonalFestival(s, amount, now);
  return { ok: true, amount, product: def.produces };
}

export const FARM_CRAFTS: readonly { id: FarmCraftRecipe; name: string; icon: string; inputs: Partial<Record<FarmHarvestId, number>>; durationMs: number; output: FarmHarvestId }[] = [
  { id: 'fruit_juice', name: 'Karışık Meyve Suyu', icon: '🧃', inputs: { cherry: 1, apple: 1, peach: 1 }, durationMs: 90_000, output: 'fruit_juice' },
  { id: 'fruit_jam', name: 'Ev Yapımı Reçel', icon: '🍯', inputs: { apple: 2, pear: 1, plum: 1 }, durationMs: 150_000, output: 'fruit_jam' },
  { id: 'lavender_sachet', name: 'Lavanta Kesesi', icon: '🪻', inputs: { lavender: 2 }, durationMs: 60_000, output: 'lavender_sachet' },
];
export function craftFarmGood(s: SaveData, recipe: FarmCraftRecipe, now = Date.now()): { ok: boolean; reason?: string; jobId?: string } {
  const world = ensureExt(s).world, def = FARM_CRAFTS.find(x => x.id === recipe);
  if (!def) return { ok: false, reason: 'Tarif bulunamadı.' };
  const jobs = world.craftJobs ??= [];
  if (jobs.length >= 3) return { ok: false, reason: 'Atölyede en fazla 3 üretim işi sıraya alınabilir.' };
  if (!takeItems(s, def.inputs)) {
    const missing = Object.entries(def.inputs).map(([k, n]) => `${Math.max(0, (n ?? 0) - itemCount(s, k as FarmHarvestId))} ${HARVEST_NAMES[k as FarmHarvestId]}`).filter(x => !x.startsWith('0 '));
    return { ok: false, reason: `Malzeme eksik: ${missing.join(', ')}.` };
  }
  const startedAt = now, readyAt = now + def.durationMs;
  const id = `farm-job-${world.seed.toString(36)}-${startedAt.toString(36)}-${jobs.length}`;
  jobs.push({ id, recipe, startedAt, readyAt });
  return { ok: true, jobId: id };
}
export function collectFarmCraft(s: SaveData, jobId: string, now: number): { ok: boolean; reason?: string; product?: FarmHarvestId } {
  const world = ensureExt(s).world, jobs = world.craftJobs ??= [], i = jobs.findIndex(j => j.id === jobId);
  if (i < 0) return { ok: false, reason: 'Üretim işi bulunamadı.' };
  const job = jobs[i]!;
  if (job.readyAt > now) return { ok: false, reason: `Üretim ${Math.ceil((job.readyAt - now) / 1000)} saniye sonra tamamlanacak.` };
  const def = FARM_CRAFTS.find(x => x.id === job.recipe)!;
  if (!addItem(s, def.output, 1)) return { ok: false, reason: 'Ambar dolu; ürün atölyede bekliyor.' };
  jobs.splice(i, 1); progressSeasonalFestival(s, 1, now);
  return { ok: true, product: def.output };
}

export function sellFarmHarvest(s: SaveData, id: FarmHarvestId, amount = 1): { ok: boolean; gold?: number; reason?: string } {
  const n = Math.max(1, Math.min(99, Math.floor(amount)));
  if (!takeItems(s, { [id]: n })) return { ok: false, reason: 'Satılacak ürün miktarı yetersiz.' };
  const gold = HARVEST_PRICES[id] * n; s.res.gold += gold;
  return { ok: true, gold };
}

/** Her kayıt için aynı tohum aynı yamalı kırsal biyomları ve bağlantılı doğu-batı akarsu koridorunu üretir. */
export function generateFarmBiomes(seed: number, width = 16, height = 16): Record<string, FarmBiome> {
  const rng = mulberry32((seed ^ hashStr('living-biomes-v1')) >>> 0);
  const riverY: number[] = [];
  let ry = Math.floor(height * (0.28 + rng() * 0.34));
  for (let x = 0; x < width; x++) {
    if (x > 0 && rng() < 0.55) ry += rng() < 0.5 ? -1 : 1; ry = Math.max(2, Math.min(height - 3, ry));
    // açık tarla alanının (ve 1 karelik kıyı şeridinin) kuzeyinde kal: nehir tarlalardan geçmesin
    if (x >= FIELD_ZONE.x - 1 && x <= FIELD_ZONE.x + FIELD_ZONE.w) ry = Math.min(ry, FIELD_ZONE.y - 2);
    riverY.push(ry);
  }
  const forestSeeds = Array.from({ length: 5 }, () => ({ x: rng() * width, y: rng() * height, r: 2.2 + rng() * 2.2 }));
  const flowerSeeds = Array.from({ length: 4 }, () => ({ x: rng() * width, y: rng() * height, r: 1.7 + rng() * 1.7 }));
  const hillSeeds = Array.from({ length: 3 }, () => ({ x: rng() * width, y: rng() * height, r: 2 + rng() * 2 }));
  const out: Record<string, FarmBiome> = {};
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dist = Math.abs(y - riverY[x]!);
    let biome: FarmBiome = 'meadow';
    if (dist < 0.46) biome = 'river';
    else if (dist < 1.25) biome = 'riverbank';
    else if (forestSeeds.some(p => Math.hypot((x - p.x) * 0.92, y - p.y) < p.r)) biome = 'forest';
    else if (flowerSeeds.some(p => Math.hypot(x - p.x, y - p.y) < p.r)) biome = 'flower_glade';
    else if (hillSeeds.some(p => Math.hypot(x - p.x, y - p.y) < p.r)) biome = 'hill';
    out[`${x},${y}`] = biome;
  }
  // Başlangıç yapı sahasının orta kısmı doğal çayırlık olarak bırakılır; oynanabilir alan değişmez.
  for (let y = 5; y < 11; y++) for (let x = 5; x < 11; x++) if (out[`${x},${y}`] !== 'river') out[`${x},${y}`] = 'meadow';
  // Açık tarla alanı (+1 kare pay) her zaman düz çayırdır: orman, tepe ve çiçek ormanı tarlaya karışmaz.
  for (let y = FIELD_ZONE.y - 1; y <= FIELD_ZONE.y + FIELD_ZONE.d; y++) for (let x = FIELD_ZONE.x - 1; x <= FIELD_ZONE.x + FIELD_ZONE.w; x++) {
    const k = `${x},${y}`;
    if (out[k] && out[k] !== 'river' && out[k] !== 'riverbank') out[k] = 'meadow';
  }
  return out;
}
/** Eski kayıtlarda nehir, kıyı, orman, tepe veya çiçek ormanı açık tarla alanına taşıyor mu? */
function biomesTouchFieldZone(b: Record<string, FarmBiome>): boolean {
  for (let y = FIELD_ZONE.y; y < FIELD_ZONE.y + FIELD_ZONE.d; y++) for (let x = FIELD_ZONE.x; x < FIELD_ZONE.x + FIELD_ZONE.w; x++) if (b[`${x},${y}`] !== 'meadow') return true;
  return false;
}
export function ensureFarmBiomes(s: SaveData): Record<string, FarmBiome> {
  const world = ensureExt(s).world;
  if (!world.biomes || Object.keys(world.biomes).length < 200 || biomesTouchFieldZone(world.biomes)) world.biomes = generateFarmBiomes(world.seed);   // eski kayıtta nehir/orman tarla alanına taşıyorsa aynı tohumdan yeniden üretilir
  return world.biomes;
}

export function castFishingLine(s: SaveData, now: number): { ok: boolean; reason?: string; readyAt?: number } {
  const world = ensureExt(s).world, pier = world.decorations.find(d => d.kind === 'fishing_pier');
  if (!pier) return { ok: false, reason: 'Balık tutmak için önce balıkçı iskelesi kurmalısın.' };
  if (!nearWater(s, pier.x, pier.y, 1.7)) return { ok: false, reason: 'İskeleye bağlı bir gölet veya nehir kıyısı bulunamadı.' };
  if ((world.fishReadyAt ?? 0) > now) return { ok: false, reason: `Balık oltaya ${Math.ceil((world.fishReadyAt! - now) / 1000)} saniye sonra gelecek.` };
  world.fishReadyAt = now + 45_000;
  return { ok: true, readyAt: world.fishReadyAt };
}
export function collectFish(s: SaveData, now: number): { ok: boolean; reason?: string; amount?: number } {
  const world = ensureExt(s).world, readyAt = world.fishReadyAt ?? 0;
  if (!readyAt) return { ok: false, reason: 'Önce oltayı suya bırakmalısın.' };
  if (now < readyAt) return { ok: false, reason: `Balık bekleniyor: ${Math.ceil((readyAt - now) / 1000)} saniye.` };
  const rnd = mulberry32((world.seed ^ Math.floor(readyAt) ^ hashStr('fish-catch')) >>> 0);
  const amount = rnd() < 0.22 ? 2 : 1;
  if (!addItem(s, 'fresh_fish', amount)) return { ok: false, reason: 'Ambar dolu; balık oltada bekliyor.' };
  world.fishReadyAt = 0; progressSeasonalFestival(s, amount, now);
  return { ok: true, amount };
}

const FESTIVALS: Record<FarmSeason, { name: string; task: string; reward: number; icon: string }> = {
  spring: { name: 'Çiçek ve Arı Şenliği', task: 'Doğa ürünlerinden 8 adet topla.', reward: 900, icon: '🌸' },
  summer: { name: 'Yaz Meyve Festivali', task: 'Doğa ürünlerinden 8 adet topla.', reward: 1100, icon: '🍑' },
  autumn: { name: 'Bereket ve Hasat Panayırı', task: 'Doğa ürünlerinden 8 adet topla.', reward: 1300, icon: '🎃' },
  winter: { name: 'Kış Işıkları Festivali', task: 'Doğa ürünlerinden 8 adet topla.', reward: 1500, icon: '❄️' },
};
function festivalKey(now: number, createdAt: number): string { return `${seasonAt(now, createdAt)}-${Math.max(0, Math.floor((now - createdAt) / (7 * 86400_000)))}`; }
export function progressSeasonalFestival(s: SaveData, amount: number, now: number): void {
  const world = ensureExt(s).world, key = festivalKey(now, s.createdAt);
  if (!world.seasonalFestival || world.seasonalFestival.key !== key) world.seasonalFestival = { key, progress: 0, claimed: false };
  world.seasonalFestival.progress = Math.min(8, world.seasonalFestival.progress + Math.max(0, Math.floor(amount)));
}
export function seasonalFestivalView(s: SaveData, now: number): { season: FarmSeason; name: string; task: string; progress: number; goal: number; reward: number; icon: string; claimed: boolean; complete: boolean } {
  const season = seasonAt(now, s.createdAt), f = FESTIVALS[season], world = ensureExt(s).world, key = festivalKey(now, s.createdAt);
  if (!world.seasonalFestival || world.seasonalFestival.key !== key) world.seasonalFestival = { key, progress: 0, claimed: false };
  const progress = world.seasonalFestival.progress;
  return { season, ...f, progress, goal: 8, claimed: world.seasonalFestival.claimed, complete: progress >= 8 };
}
export function claimSeasonalFestival(s: SaveData, now: number): { ok: boolean; reason?: string } {
  const v = seasonalFestivalView(s, now), world = ensureExt(s).world;
  if (v.claimed) return { ok: false, reason: 'Bu festivalin ödülü zaten alındı.' };
  if (!v.complete) return { ok: false, reason: `Önce ${v.goal} doğa ürünü topla.` };
  s.res.gold += v.reward; s.profile.xp += 45;
  world.assetInventory.flower_bed = Math.min(100, (world.assetInventory.flower_bed ?? 0) + 1);
  world.seasonalFestival!.claimed = true;
  return { ok: true };
}
