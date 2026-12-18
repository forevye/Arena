// Kayıt oluşturma, sürüm göçü ve içe aktarılan verinin temizlenmesi
import type { BuildingInst, BuildingKind, BotFarmSave, ChestSlot, ChestType, SaveData, TrainJob } from './types';
import { mulberry32, type Rng } from './rng';
import { B, BUILDING_MAP, CARD_MAP, DECK_SIZE, MAX_TROOPS, isTroop } from './rules/data';
import { defaultFarm, canPlace, farmBounds, isProducer, levelDef } from './rules/farm';
import { WORLD_LIMIT, isLandCell, type LandSet } from './world/plots';
import { addChest, ensureQuests, questDef } from './rules/progress';
import { cleanLive, defaultLive } from './liveops/state';
import { armyTotal, checkDeck, sanitizeReserveToDeck, suggestReserve } from './rules/army';
import { reconcileArmy } from './rules/training';
import {
  ANIMAL_IDS, CROP_IDS, ITEM_IDS, MAX_FIELDS, MAX_SILO_LEVEL, START_FIELDS, defaultExt, siloCapacity,
  FARM_PRODUCT_IDS, type AnimalId, type CropId, type ExtState, type FactoryId, type GardenState, type GoodId, type Job, type Order, type StallSlot, type TradeState, type WorldState, type LandDevelopment, type LivestockPen, type ResearchId, type FarmAssetId, type FarmDecoration, type FarmHarvestId, type FarmBiome, type FarmCraftJob, type WorkforceState, type ContractWorker, type WorkerSpecialty, type WorkerTask, type WanderingTrader, type TraderOffer,
} from './contract/v3';

export const SAVE_KEY = 'cc2';
export const LEGACY_KEY = 'cc';
export const CONTENT_REV = 6;
export const BACKUP_KEY = 'cc2.bak';
export const LEGACY_CARD_IDS: Readonly<Record<string, string>> = {
  goat: 'dreadguard', pig: 'sigil_mage', cow: 'oathknight', chicken: 'veilarcher', zebra: 'miregoblin', sheep: 'bonecaller', duck: 'plaguealchemist', horse: 'hellbrute', fox: 'shadeassassin', bear: 'obsidiangolem',
};
/** save.ext temizliğinin sınırları (sözleşmedeki MAX_FIELDS / MAX_SILO_LEVEL ayrıca kullanılır). */
export const EXT_LIMITS = {
  jobs: 30, orders: 10, stall: 4, lastAttackAt: 200, ownedLand: 10_000,
  id: 32, plotId: 64, day: 12,
  qty: siloCapacity(MAX_SILO_LEVEL), decorations: 64, price: 1e6, gold: 1e6, xp: 1e5, nextId: 1e9, attacksToday: 1000,
  maxTime: 8.64e15, // Date'in üst sınırı
} as const;
const FACTORY_IDS: readonly FactoryId[] = ['mill', 'bakery', 'cauldron', 'feedmill', 'dairy'];
const GOOD_IDS: readonly GoodId[] = ['flour', 'bread', 'potion', 'feed', 'cheese'];
const RESEARCH_IDS: readonly ResearchId[] = ['crop_science', 'animal_husbandry', 'mechanization', 'trade_network', 'fortification', 'storage'];
const LAND_USES: readonly LandDevelopment[] = ['field', 'pasture', 'workshop', 'storage', 'decor'];
const UNSAFE_KEYS: readonly string[] = ['__proto__', 'constructor', 'prototype'];

export type SaveStatus = 'ok' | 'legacy' | 'future' | 'corrupt';
export class SaveBlockedError extends Error {
  constructor(readonly status: 'future' | 'corrupt') { super('Kayıt engelli: ' + status); }
}
export function inspectSave(raw: unknown): SaveStatus {
  if (!isObj(raw)) return 'corrupt';
  if ((typeof raw.v === 'number' && raw.v > 2) || (typeof raw.contentRev === 'number' && raw.contentRev > CONTENT_REV)) return 'future';
  if (raw.v === undefined) return typeof raw.gold === 'number' || isObj(raw.army) ? 'legacy' : 'corrupt';
  const barn = isObj(raw.farm) && Array.isArray(raw.farm.buildings) && raw.farm.buildings.some(b => isObj(b) && b.kind === 'barn');
  return raw.v === 2 && isObj(raw.cards) && isObj(raw.res) && barn ? 'ok' : 'corrupt';
}

const mapId = (id: unknown): unknown => typeof id === 'string' && Object.hasOwn(LEGACY_CARD_IDS, id) ? LEGACY_CARD_IDS[id] : id;
/** Eski kart ID'lerini yenilerine çevirir. Saf ve idempotent; tanınmayan kartlar legacyCards'ta saklanır. */
export function migrateContentIds(input: Record<string, unknown>): Record<string, unknown> {
  const raw = JSON.parse(JSON.stringify(input)) as Record<string, any>;
  const cards: Record<string, any> = {}, kept: Record<string, any> = {};
  const all = [...Object.entries(isObj(raw.legacyCards) ? raw.legacyCards : {}), ...Object.entries(isObj(raw.cards) ? raw.cards : {})];
  for (const [old, v] of all) {
    if (!isObj(v) || ['__proto__', 'constructor', 'prototype'].includes(old)) continue;
    const id = mapId(old) as string;
    if (!Object.hasOwn(CARD_MAP, id)) { kept[old] = { lv: num(v.lv, 1), n: num(v.n, 0) }; continue; }
    const prev = cards[id];
    cards[id] = { lv: Math.max(prev?.lv ?? 1, int(v.lv, 1, 1, B.maxCardLevel)), n: Math.min(1e6, (prev?.n ?? 0) + int(v.n, 0, 0, 1e6)) };
  }
  if (isObj(raw.cards)) raw.cards = cards;
  if (Object.keys(kept).length) raw.legacyCards = kept; else delete raw.legacyCards;
  if (isObj(raw.army)) {
    const src = isObj(raw.army.reserve) ? raw.army.reserve : raw.army;
    const out: Record<string, number> = {};
    for (const [id, n] of Object.entries(src)) { const k = mapId(id) as string; out[k] = Math.min(MAX_TROOPS, (out[k] ?? 0) + num(n, 0, 0)); }
    if (isObj(raw.army.reserve)) raw.army.reserve = out; else raw.army = out;
  }
  for (const key of ['deck', 'raidSpells']) if (Array.isArray(raw[key])) raw[key] = Array.from(new Set(raw[key].map(mapId)));
  if (isObj(raw.profile)) raw.profile.avatar = mapId(raw.profile.avatar);
  if (isObj(raw.clan)) raw.clan.requestCard = mapId(raw.clan.requestCard);
  if (isObj(raw.raid) && Array.isArray(raw.raid.opponents)) for (const o of raw.raid.opponents) if (isObj(o)) o.avatar = mapId(o.avatar);
  return raw;
}

const TAG_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeTag(rng: Rng): string {
  let s = 'CF-';
  for (let i = 0; i < 6; i++) s += TAG_CHARS[Math.floor(rng() * TAG_CHARS.length)];
  return s;
}

export function newSave(now: number, seed: number = (now ^ 0x9e3779b9) >>> 0): SaveData {
  const rng = mulberry32(seed);
  const cards: SaveData['cards'] = {};
  for (const id of B.starterCards) cards[id] = { lv: 1, n: 0 };
  const save: SaveData = {
    v: 2, contentRev: CONTENT_REV, createdAt: now, lastSeen: now,
    profile: { name: 'Oyuncu' + (100 + Math.floor(rng() * 900)), tag: makeTag(rng), avatar: 'dreadguard', level: 1, xp: 0 },
    res: { gold: B.startGold, gems: B.startGems, essence: B.startEssence, trophies: 0, bestTrophies: 0 },
    cards,
    army: { reserve: { ...B.starterReserve }, ready: { ...B.starterReserve }, queue: [] },
    deck: [...B.starterDeck],
    raidSpells: ['lightning', 'heal', 'haste'],
    farm: defaultFarm(now),
    chests: Array.from({ length: B.chestSlots }, () => null as ChestSlot | null),
    freeChestAt: now + 15 * 60 * 1000,
    daily: { lastClaimDay: '', streak: 0 },
    quests: { day: '', list: [] },
    achievements: {},
    stats: { battles: 0, wins: 0, losses: 0, draws: 0, arenaWins: 0, raidWins: 0, stars: 0, cardsPlayed: 0, spellsCast: 0, goldEarned: 0, damage: 0, towersDestroyed: 0 },
    raid: { opponents: [], cooldowns: {}, seed },
    botWins: { day: '', n: 0 },
    settings: { sound: true, vibrate: true, quality: 'auto', reducedMotion: false },
    flags: { tutorialDone: false, seen: {} },
    clan: { chat: [], requestCard: null, requestAt: 0 },
    ext: defaultExt(seed),
    live: defaultLive(),
  };
  for (const t of B.starterChests) addChest(save, t as ChestType, now, true);
  ensureQuests(save, now, rng);
  return save;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number, min = -Infinity, max = Infinity): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
const int = (v: unknown, d: number, min = -Infinity, max = Infinity): number => Math.round(num(v, d, min, max));
const str = (v: unknown, d: string, max = 40): string => typeof v === 'string' && v.trim() ? v.slice(0, max) : d;

/* ── save.ext temizliği: her alt alan tek tek doğrulanır, girdi değiştirilmez ── */
const tm = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(EXT_LIMITS.maxTime, Math.max(0, v))) : null;
const qty = (v: unknown, max: number = EXT_LIMITS.qty): number | null => typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(0, v))) : null;
const extId = (v: unknown): string | null => typeof v === 'string' && v.trim() ? v.slice(0, EXT_LIMITS.id) : null;
const pickId = <T extends string>(list: readonly T[], v: unknown): T | null => typeof v === 'string' && (list as readonly string[]).includes(v) ? v as T : null;

function cleanNeed(raw: unknown): Order['need'] {
  const need: Order['need'] = {};
  if (!isObj(raw)) return need;
  for (const id of ITEM_IDS) {
    if (!Object.hasOwn(raw, id)) continue;
    const n = qty(raw[id]);
    if (n !== null && n > 0) need[id] = n;
  }
  return need;
}
function cleanOrder(raw: unknown): Order | null {
  if (!isObj(raw)) return null;
  const id = extId(raw.id), need = cleanNeed(raw.need);
  if (id === null || Object.keys(need).length === 0) return null;
  return { id, need, gold: qty(raw.gold, EXT_LIMITS.gold) ?? 0, xp: qty(raw.xp, EXT_LIMITS.xp) ?? 0 };
}
/** Kimliği geçerli, tekrarsız ve en fazla `max` kayıt bırakır. */
function cleanList<T extends { id: string }>(raw: unknown, max: number, clean: (r: unknown) => T | null): T[] {
  const out: T[] = [];
  if (!Array.isArray(raw)) return out;
  const seen = new Set<string>();
  for (const r of raw) {
    if (out.length >= max) break;
    const v = clean(r);
    if (!v || seen.has(v.id)) continue;
    seen.add(v.id); out.push(v);
  }
  return out;
}
function cleanJob(raw: unknown): Job | null {
  if (!isObj(raw)) return null;
  const id = extId(raw.id), factory = pickId(FACTORY_IDS, raw.factory), output = pickId(GOOD_IDS, raw.output), readyAt = tm(raw.readyAt);
  return id === null || factory === null || output === null || readyAt === null ? null : { id, factory, output, readyAt };
}
function cleanStall(raw: unknown): StallSlot | null {
  if (!isObj(raw)) return null;
  const item = pickId(ITEM_IDS, raw.item), n = qty(raw.qty), price = qty(raw.price, EXT_LIMITS.price), soldAt = tm(raw.soldAt);
  return item === null || !n || !price || soldAt === null ? null : { item, qty: n, price, soldAt };
}

function cleanGarden(raw: unknown, fb: GardenState, researchStorage = false): GardenState {
  if (!isObj(raw)) return fb;
  const fields: GardenState['fields'] = Array.isArray(raw.fields) ? raw.fields.slice(0, MAX_FIELDS).map(f => {
    const crop = isObj(f) ? pickId<CropId>(CROP_IDS, f.crop) : null, plantedAt = isObj(f) ? tm(f.plantedAt) : null;
    return crop !== null && plantedAt !== null ? { crop, plantedAt } : null;
  }) : [];
  while (fields.length < START_FIELDS) fields.push(null); // en az başlangıç tarlaları
  const siloLevel = int(raw.siloLevel, 0, 0, MAX_SILO_LEVEL);
  const landStorage = int(raw.landStorage, 0, 0, 2000);
  const inventory: GardenState['inventory'] = {};
  let room = siloCapacity(siloLevel, landStorage + (researchStorage ? 100 : 0));
  if (isObj(raw.inventory)) for (const id of ITEM_IDS) {
    if (!Object.hasOwn(raw.inventory, id)) continue;
    const n = qty(raw.inventory[id], room);
    if (n === null) continue;
    inventory[id] = n; room -= n; // toplam depo kapasitesini aşamaz
  }
  return { fields, inventory, siloLevel, landStorage };
}
function cleanTrade(raw: unknown, fb: TradeState): TradeState {
  if (!isObj(raw)) return fb;
  const stall: TradeState['stall'] = Array.from({ length: EXT_LIMITS.stall }, (_, i) => Array.isArray(raw.stall) ? cleanStall(raw.stall[i]) : null);
  const co = isObj(raw.caravan) ? cleanOrder(raw.caravan.order) : null, endsAt = isObj(raw.caravan) ? tm(raw.caravan.endsAt) : null;
  const mastery: Partial<Record<FactoryId, number>> = {};
  if (isObj(raw.mastery)) for (const id of FACTORY_IDS) {
    if (Object.hasOwn(raw.mastery, id)) mastery[id] = int(raw.mastery[id], 0, 0, 1e7);
  }
  return {
    jobs: cleanList(raw.jobs, EXT_LIMITS.jobs, cleanJob),
    orders: cleanList(raw.orders, EXT_LIMITS.orders, cleanOrder),
    stall,
    caravan: co && endsAt !== null ? { order: co, endsAt } : null,
    nextId: int(raw.nextId, fb.nextId, 1, EXT_LIMITS.nextId), mastery,
  };
}
function cleanWorld(raw: unknown, fb: WorldState): WorldState {
  if (!isObj(raw)) return fb;
  const attacks: [string, number][] = [];
  if (isObj(raw.lastAttackAt)) for (const [k, v] of Object.entries(raw.lastAttackAt)) {
    const t = tm(v);
    if (t !== null && k && k.length <= EXT_LIMITS.plotId && !UNSAFE_KEYS.includes(k)) attacks.push([k, t]);
  }
  // sınırı aşarsa en yeni saldırılar kalır (koruma süreleri bozulmasın)
  attacks.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const seed = typeof raw.seed === 'number' && Number.isFinite(raw.seed) ? Math.round(raw.seed) >>> 0 : fb.seed;
  const ownedLand = Array.isArray(raw.ownedLand)
    ? Array.from(new Set(raw.ownedLand.filter((v): v is string => typeof v === 'string' && /^w-?\d+_-?\d+$/.test(v) && v.length <= EXT_LIMITS.plotId))).slice(0, EXT_LIMITS.ownedLand)
    : [];
  const landSet: LandSet = new Set(ownedLand);
  const landUse: Record<string, LandDevelopment> = {};
  if (isObj(raw.landUse)) for (const [id, use] of Object.entries(raw.landUse)) {
    if (ownedLand.includes(id) && LAND_USES.includes(use as LandDevelopment) && Object.keys(landUse).length < EXT_LIMITS.ownedLand) landUse[id] = use as LandDevelopment;
  }
  const ASSETS: readonly FarmAssetId[] = ['cherry_tree', 'apple_tree', 'peach_tree', 'pear_tree', 'orange_tree', 'plum_tree', 'oak_tree', 'willow_tree', 'flower_bed', 'lavender_bed', 'river', 'waterfall', 'wood_bridge', 'stone_bridge', 'watermill', 'lily_pond', 'duck_pond', 'fountain', 'fishing_pier', 'stone_path', 'dirt_path', 'gravel_path', 'wood_walkway', 'spring_arch', 'summer_lantern', 'autumn_bale', 'winter_lights'];
  const HARVESTS: readonly FarmHarvestId[] = FARM_PRODUCT_IDS;
  const decorations: FarmDecoration[] = [];
  if (Array.isArray(raw.decorations)) for (const item of raw.decorations) {
    if (decorations.length >= EXT_LIMITS.decorations || !isObj(item) || typeof item.id !== 'string' || !item.id.trim() || item.id.length > 80 || !ASSETS.includes(item.kind as FarmAssetId)) continue;
    // Konum ana adada (0..16) ya da satın alınmış bir parselde olmalı; aksi halde eski davranış: ana adaya kıstırılır (öğe kaybolmaz).
    const LIM = WORLD_LIMIT * 16 + 16;
    let x = num(item.x, -1, -LIM, LIM), y = num(item.y, -1, -LIM, LIM);
    const plantedAt = tm(item.plantedAt), readyAt = tm(item.readyAt);
    if (x === -1 && typeof item.x !== 'number') continue;
    if (y === -1 && typeof item.y !== 'number') continue;
    const onHome = x >= 0 && y >= 0 && x <= 16 && y <= 16;
    if (!onHome && !isLandCell(landSet, Math.floor(x), Math.floor(y))) { x = Math.min(16, Math.max(0, x)); y = Math.min(16, Math.max(0, y)); }
    if (plantedAt === null || readyAt === null || decorations.some(d => d.id === item.id)) continue;
    decorations.push({ id: item.id, kind: item.kind as FarmAssetId, x, y, ...(item.rot === 1 ? { rot: 1 as const } : item.rot === 0 ? { rot: 0 as const } : {}), plantedAt, readyAt, harvests: int(item.harvests, 0, 0, 1e6) });
  }
  const assetInventory: Partial<Record<FarmAssetId, number>> = {};
  if (isObj(raw.assetInventory)) for (const id of ASSETS) {
    const n = qty(raw.assetInventory[id], 100);
    if (n !== null && n > 0) assetInventory[id] = n;
  }
  const harvests: Partial<Record<FarmHarvestId, number>> = {};
  if (isObj(raw.harvests)) for (const id of HARVESTS) {
    const n = qty(raw.harvests[id], 1e6);
    if (n !== null && n > 0) harvests[id] = n;
  }
  const biomes: Record<string, FarmBiome> = {};
  const BIOME_IDS: readonly FarmBiome[] = ['meadow', 'forest', 'flower_glade', 'pond', 'river', 'riverbank', 'hill'];
  if (isObj(raw.biomes)) for (const [key, value] of Object.entries(raw.biomes)) {
    if (/^\d{1,2},\d{1,2}$/.test(key) && BIOME_IDS.includes(value as FarmBiome) && Object.keys(biomes).length < 256) biomes[key] = value as FarmBiome;
  }
  const craftJobs: FarmCraftJob[] = [];
  const RECIPES = ['fruit_juice', 'fruit_jam', 'lavender_sachet'] as const;
  if (Array.isArray(raw.craftJobs)) for (const j of raw.craftJobs.slice(0, 12)) {
    if (!isObj(j) || typeof j.id !== 'string' || !RECIPES.includes(j.recipe as typeof RECIPES[number])) continue;
    const startedAt = tm(j.startedAt), readyAt = tm(j.readyAt);
    if (startedAt !== null && readyAt !== null && readyAt >= startedAt && !craftJobs.some(x => x.id === j.id)) craftJobs.push({ id: j.id.slice(0, 48), recipe: j.recipe as FarmCraftJob['recipe'], startedAt, readyAt });
  }
  const world: WorldState = {
    seed, day: str(raw.day, '', EXT_LIMITS.day), attacksToday: int(raw.attacksToday, 0, 0, EXT_LIMITS.attacksToday),
    lastAttackAt: Object.fromEntries(attacks.slice(0, EXT_LIMITS.lastAttackAt)), ownedLand, landUse,
    style: raw.style === 'gothic' ? 'gothic' : 'living', decorations, assetInventory, harvests,
    biomes, craftJobs, fishReadyAt: tm(raw.fishReadyAt) ?? 0,
    seasonalFestival: isObj(raw.seasonalFestival) ? { key: str(raw.seasonalFestival.key, '', 32), progress: int(raw.seasonalFestival.progress, 0, 0, 1000), claimed: raw.seasonalFestival.claimed === true } : { key: '', progress: 0, claimed: false },
  };
  return world;
}
/** `raw.ext` yoksa ya da bozuksa `fb` (varsayılan ext) kullanılır; alt alanlar ayrı ayrı onarılır. Girdiyi değiştirmez. */
function cleanLivestock(raw: unknown, fb: ExtState['livestock']): ExtState['livestock'] {
  if (!isObj(raw) || !isObj(raw.pens)) return fb;
  const pens: ExtState['livestock']['pens'] = {};
  for (const id of ANIMAL_IDS) {
    const v = raw.pens[id];
    if (!isObj(v) || v.animal !== id) continue;
    pens[id] = { animal: id, count: int(v.count, 0, 0, 40), level: int(v.level, 1, 1, 5), readyAt: tm(v.readyAt) ?? 0, pendingQty: int(v.pendingQty, 0, 0, 100) };
  }
  return { pens };
}
function cleanProgression(raw: unknown, fb: ExtState['progression']): ExtState['progression'] {
  if (!isObj(raw)) return fb;
  const v = isObj(raw.event) ? raw.event : {};
  const researched = Array.isArray(raw.researched) ? Array.from(new Set(raw.researched.filter((x): x is ResearchId => typeof x === 'string' && RESEARCH_IDS.includes(x as ResearchId)))).slice(0, RESEARCH_IDS.length) : [];
  return { researched, event: { week: str(v.week, '', 16), harvests: int(v.harvests, 0, 0, 1e6), animalProducts: int(v.animalProducts, 0, 0, 1e6), goods: int(v.goods, 0, 0, 1e6), orders: int(v.orders, 0, 0, 1e6), wins: int(v.wins, 0, 0, 1e6), claimed: v.claimed === true } };
}
const WORKER_SPECIALTIES: readonly WorkerSpecialty[] = ['miner', 'builder', 'farmer'];
const WORKER_TASKS: readonly WorkerTask[] = ['mine', 'construction', 'farm'];
const WORKER_ASSETS: readonly FarmAssetId[] = ['cherry_tree', 'apple_tree', 'peach_tree', 'pear_tree', 'orange_tree', 'plum_tree', 'oak_tree', 'willow_tree', 'flower_bed', 'lavender_bed', 'river', 'waterfall', 'wood_bridge', 'stone_bridge', 'watermill', 'lily_pond', 'duck_pond', 'fountain', 'fishing_pier', 'stone_path', 'dirt_path', 'gravel_path', 'wood_walkway', 'spring_arch', 'summer_lantern', 'autumn_bale', 'winter_lights'];
function cleanWorkforce(raw: unknown, fb: WorkforceState): WorkforceState {
  if (!isObj(raw)) return fb;
  const workers: ContractWorker[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.workers)) for (const v of raw.workers.slice(0, 4)) {
    if (!isObj(v)) continue;
    const id = extId(v.id), specialty = pickId(WORKER_SPECIALTIES, v.specialty), hiredAt = tm(v.hiredAt);
    if (!id || !specialty || hiredAt === null || seen.has(id)) continue;
    seen.add(id);
    let assignment: ContractWorker['assignment'] = null;
    if (isObj(v.assignment)) {
      const task = pickId(WORKER_TASKS, v.assignment.task), startedAt = tm(v.assignment.startedAt), readyAt = tm(v.assignment.readyAt);
      const targetBuildingId = extId(v.assignment.targetBuildingId);
      if (task && startedAt !== null && readyAt !== null && readyAt >= startedAt) assignment = { task, startedAt, readyAt, ...(targetBuildingId ? { targetBuildingId } : {}) };
    }
    workers.push({ id, name: str(v.name, 'Çiftlik işçisi', 28), specialty, hiredAt, missionsDone: int(v.missionsDone, 0, 0, 1e6), assignment });
  }
  let trader: WorkforceState['trader'] = null;
  if (isObj(raw.trader)) {
    const id = extId(raw.trader.id), arrivedAt = tm(raw.trader.arrivedAt), leavesAt = tm(raw.trader.leavesAt);
    if (id && arrivedAt !== null && leavesAt !== null && leavesAt >= arrivedAt) {
      const offers: TraderOffer[] = [];
      if (Array.isArray(raw.trader.offers)) for (const o of raw.trader.offers.slice(0, 5)) {
        if (!isObj(o)) continue;
        const oid = extId(o.id), kind = o.kind, price = qty(o.price, 1e6);
        if (!oid || price === null || price < 1 || offers.some(x => x.id === oid)) continue;
        if (kind === 'worker') {
          const specialty = pickId(WORKER_SPECIALTIES, o.specialty);
          if (specialty) offers.push({ id: oid, kind, specialty, price });
        } else if (kind === 'asset') {
          const asset = pickId(WORKER_ASSETS, o.asset);
          if (asset) offers.push({ id: oid, kind, asset, price });
        }
      }
      trader = { id, name: str(raw.trader.name, 'Gezgin Tüccar', 32), arrivedAt, leavesAt, offers };
    }
  }
  return { workers, trader, nextTraderAt: tm(raw.nextTraderAt) ?? 0, nextId: int(raw.nextId, 1, 1, 1e9) };
}

export function cleanExt(raw: unknown, fb: ExtState): ExtState {
  if (!isObj(raw)) return fb;
  const progression = cleanProgression(raw.progression, fb.progression);
  const garden = cleanGarden(raw.garden, fb.garden, progression.researched.includes('storage'));
  const world = cleanWorld(raw.world, fb.world);
  // v4 doğa stokları ayrı alandaydı. v5'te tek yetkili stok ambar envanteridir;
  // eski ürünler kaybolmadan birleştirilir ve iki yerde sayılmaması için legacy alan boşaltılır.
  for (const id of FARM_PRODUCT_IDS) {
    const legacy = world.harvests[id] ?? 0;
    if (legacy > 0) {
      const room = Math.max(0, siloCapacity(garden.siloLevel, (garden.landStorage ?? 0) + (progression.researched.includes('storage') ? 100 : 0)) - Object.values(garden.inventory).reduce((a, n) => a + (n ?? 0), 0));
      const moved = Math.min(room, legacy);
      if (moved > 0) garden.inventory[id] = (garden.inventory[id] ?? 0) + moved;
      const remaining = legacy - moved;
      if (remaining > 0) world.harvests[id] = remaining;
      else delete world.harvests[id];
    }
  }
  return { garden, trade: cleanTrade(raw.trade, fb.trade), world, livestock: cleanLivestock(raw.livestock, fb.livestock), progression, workforce: cleanWorkforce(raw.workforce, fb.workforce) };
}

/** Deste ve orduyu birbiriyle ve sahip olunan kartlarla uyumlu hale getirir. */
export function repairDeckAndArmy(save: SaveData): void {
  const owned = (id: string) => (save.cards[id]?.lv ?? 0) >= 1;
  let deck = Array.from(new Set(save.deck)).filter(id => CARD_MAP[id] && owned(id)).slice(0, DECK_SIZE);
  if (deck.length < DECK_SIZE) {
    for (const id of B.starterDeck) { if (deck.length >= DECK_SIZE) break; if (owned(id) && !deck.includes(id)) deck.push(id); }
    for (const c of B.cards) { if (deck.length >= DECK_SIZE) break; if (owned(c.id) && !deck.includes(c.id)) deck.push(c.id); }
  }
  if (!checkDeck(deck, owned).ok) deck = deck.slice(0, DECK_SIZE);
  save.deck = deck;
  let reserve = sanitizeReserveToDeck(save.army.reserve, deck);
  // her deste birliğinin en az 1 adedi olmalı; toplam 10'u aşmamalı
  if (armyTotal(reserve) > MAX_TROOPS || deck.some(id => isTroop(CARD_MAP[id]) && !reserve[id])) reserve = suggestReserve(deck, reserve);
  save.army.reserve = reserve;
  reconcileArmy(save);
  const spells = save.raidSpells.filter(id => CARD_MAP[id] && !isTroop(CARD_MAP[id]) && owned(id));
  save.raidSpells = Array.from(new Set(spells)).slice(0, B.raid.spellSlots);
}

function cleanFarm(raw: unknown, now: number, fallback: SaveData['farm'], land?: LandSet): SaveData['farm'] {
  if (!isObj(raw) || !Array.isArray(raw.buildings)) return fallback;
  const out: BuildingInst[] = [];
  let nextId = int(raw.nextId, 0, 0, 1e6);
  const areaLevel = int(raw.areaLevel, 0, 0, 2);
  const bounds = farmBounds(areaLevel, land);   // satın alınmış arazideki yapılar yeniden yüklemede silinmez
  for (const r of raw.buildings) {
    if (!isObj(r)) continue;
    const kind = r.kind as BuildingKind;
    if (!BUILDING_MAP[kind]) continue;
    const d = BUILDING_MAP[kind];
    const rot: 0 | 1 = r.rot === 1 ? 1 : 0;
    const x = int(r.x, 0), y = int(r.y, 0);
    if (!canPlace(out, kind, x, y, rot, undefined, bounds).ok) continue;
    const up = isObj(r.upgrading) ? { toLevel: int(r.upgrading.toLevel, 1, 1, d.maxLevel), endsAt: num(r.upgrading.endsAt, now), startedAt: num(r.upgrading.startedAt, now) } : null;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.slice(0, 24) : 'b' + nextId++;
    const b: BuildingInst = { id, kind, x, y, level: int(r.level, up ? 0 : 1, 0, d.maxLevel), rot };
    if (up) b.upgrading = up;
    if (b.level < 1 && !up) b.level = 1;
    if (isProducer(kind)) { b.prodAt = num(r.prodAt, now); b.stock = num(r.stock, 0, 0, levelDef(kind, Math.max(1, b.level)).capacity ?? 0); }
    if (out.some(o => o.id === b.id)) b.id = 'b' + nextId++ + '_m';
    out.push(b);
  }
  if (!out.some(b => b.kind === 'barn')) return fallback;
  const clearedDecor = Array.isArray(raw.clearedDecor)
    ? Array.from(new Set(raw.clearedDecor.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64))).slice(0, 256)
    : undefined;
  return { buildings: out, nextId: Math.max(nextId, out.length), ...(areaLevel > 0 ? { areaLevel } : {}), ...(clearedDecor?.length ? { clearedDecor } : {}) };
}

/** Ham veriyi (localStorage veya içe aktarma) güvenli bir SaveData'ya dönüştürür. */
export function normalizeSave(raw: unknown, now: number): SaveData {
  const base = newSave(now);
  const status = inspectSave(raw);
  if (status === 'future' || status === 'corrupt' || !isObj(raw)) throw new SaveBlockedError(status === 'future' ? 'future' : 'corrupt');
  if (status === 'legacy') return migrateLegacy(raw, now);
  raw = migrateContentIds(raw);
  if (!isObj(raw)) return base;
  const s = base;
  s.createdAt = num(raw.createdAt, now); s.lastSeen = num(raw.lastSeen, now);
  if (isObj(raw.profile)) s.profile = {
    name: str(raw.profile.name, s.profile.name, 16), tag: str(raw.profile.tag, s.profile.tag, 12),
    avatar: Object.hasOwn(CARD_MAP, String(raw.profile.avatar)) && isTroop(CARD_MAP[String(raw.profile.avatar)]) ? String(raw.profile.avatar) : 'dreadguard',
    level: int(raw.profile.level, 1, 1, B.maxPlayerLevel), xp: int(raw.profile.xp, 0, 0, 1e7),
  };
  if (isObj(raw.res)) s.res = {
    gold: int(raw.res.gold, s.res.gold, 0, 1e9), gems: int(raw.res.gems, s.res.gems, 0, 1e7), essence: int(raw.res.essence, s.res.essence, 0, 1e7),
    trophies: int(raw.res.trophies, 0, 0, 1e5), bestTrophies: int(raw.res.bestTrophies, 0, 0, 1e5),
  };
  s.res.bestTrophies = Math.max(s.res.bestTrophies, s.res.trophies);
  if (isObj(raw.cards)) {
    const cards: SaveData['cards'] = {};
    for (const [id, v] of Object.entries(raw.cards)) if (CARD_MAP[id] && isObj(v)) cards[id] = { lv: int(v.lv, 1, 1, B.maxCardLevel), n: int(v.n, 0, 0, 1e6) };
    // başlangıç kartları hiçbir zaman kaybolmaz (bozuk kayıtta da oynanabilir bir koleksiyon kalsın)
    for (const id of B.starterCards) if (!cards[id]) cards[id] = { lv: 1, n: 0 };
    s.cards = cards;
  }
  if (isObj(raw.army) && isObj(raw.army.reserve)) {
    const r: Record<string, number> = {};
    for (const [id, n] of Object.entries(raw.army.reserve)) if (CARD_MAP[id] && isTroop(CARD_MAP[id])) r[id] = int(n, 0, 0, MAX_TROOPS);
    s.army.reserve = r;
    if (isObj(raw.army.garrison)) {
      const g: Record<string, number> = {}; let total = 0;
      for (const [id, n] of Object.entries(raw.army.garrison)) {
        if (!CARD_MAP[id] || !isTroop(CARD_MAP[id])) continue;
        const count = Math.min(r[id] ?? 0, int(n, 0, 0, MAX_TROOPS), MAX_TROOPS - total);
        if (count > 0) { g[id] = count; total += count; }
      }
      s.army.garrison = g;
    }
    // Eğitim durumu: eski kayıtta yok → plan eğitilmiş sayılır (reconcileArmy). Değerler orada budanır.
    if (isObj(raw.army.ready)) s.army.ready = { ...(raw.army.ready as Record<string, number>) }; else delete s.army.ready;
    s.army.queue = Array.isArray(raw.army.queue) ? (raw.army.queue as TrainJob[]) : [];
  }
  if (Array.isArray(raw.deck)) s.deck = raw.deck.filter((x): x is string => typeof x === 'string');
  if (Array.isArray(raw.raidSpells)) s.raidSpells = raw.raidSpells.filter((x): x is string => typeof x === 'string');
  // ext (satın alınmış araziler dahil) hisardan ÖNCE temizlenir: arazideki yapılar ancak böyle doğrulanabilir.
  s.ext = cleanExt(raw.ext, defaultExt(s.createdAt >>> 0)); // ext'i olmayan eski kayıtta ensureExt ile aynı tohum
  s.farm = cleanFarm(raw.farm, now, s.farm, new Set(s.ext.world.ownedLand));
  if (Array.isArray(raw.chests)) s.chests = Array.from({ length: B.chestSlots }, (_, i) => {
    const c = (raw.chests as unknown[])[i];
    if (!isObj(c) || !B.chests.some(t => t.id === c.type)) return null;
    const slot: ChestSlot = { uid: str(c.uid, 'c' + i, 24), type: c.type as ChestType, readyAt: num(c.readyAt, now) };
    if (c.fromFree === true) slot.fromFree = true;
    return slot;
  });
  s.freeChestAt = num(raw.freeChestAt, s.freeChestAt);
  if (isObj(raw.daily)) s.daily = { lastClaimDay: str(raw.daily.lastClaimDay, '', 12), streak: int(raw.daily.streak, 0, 0, 1000) };
  if (isObj(raw.quests) && Array.isArray(raw.quests.list)) s.quests = {
    day: str(raw.quests.day, '', 12),
    list: raw.quests.list.filter(isObj).filter(q => typeof q.id === 'string' && !!questDef(q.id)).map(q => ({ id: String(q.id), progress: int(q.progress, 0, 0, questDef(String(q.id))?.goal ?? 1e6), claimed: !!q.claimed })),
  };
  if (isObj(raw.achievements)) { s.achievements = {}; for (const [k, v] of Object.entries(raw.achievements)) if (v === true && B.achievements.some(a => a.id === k)) s.achievements[k] = true; }
  if (isObj(raw.stats)) for (const k of Object.keys(s.stats) as (keyof SaveData['stats'])[]) s.stats[k] = int(raw.stats[k], 0, 0, 1e9);
  if (isObj(raw.raid)) {
    const opp: BotFarmSave[] = Array.isArray(raw.raid.opponents) ? raw.raid.opponents.filter(isObj).slice(0, 6).map(o => ({
      id: str(o.id, 'f0', 24), botId: B.bots.some(b => b.id === o.botId) ? String(o.botId) : 'acemi', name: str(o.name, 'Bot'), avatar: str(o.avatar, 'veilarcher', 24),
      seed: int(o.seed, 1), power: int(o.power, 1, 1, 5), trophies: int(o.trophies, 0, 0, 1e5),
    })) : [];
    const cd: Record<string, number> = {};
    if (isObj(raw.raid.cooldowns)) for (const [k, v] of Object.entries(raw.raid.cooldowns)) cd[k.slice(0, 24)] = num(v, 0);
    s.raid = { opponents: opp, cooldowns: cd, seed: int(raw.raid.seed, s.raid.seed) };
  }
  if (isObj(raw.botWins)) s.botWins = { day: str(raw.botWins.day, '', 12), n: int(raw.botWins.n, 0, 0, 1e5) };
  if (isObj(raw.settings)) {
    const q = raw.settings.quality;
    s.settings = {
      sound: raw.settings.sound !== false, vibrate: raw.settings.vibrate !== false,
      quality: q === 'low' || q === 'medium' || q === 'high' ? q : 'auto', reducedMotion: raw.settings.reducedMotion === true,
    };
  }
  if (isObj(raw.flags)) s.flags = { tutorialDone: raw.flags.tutorialDone === true, seen: isObj(raw.flags.seen) ? Object.fromEntries(Object.keys(raw.flags.seen).slice(0, 50).map(k => [k, true as const])) : {} };
  if (isObj(raw.clan)) s.clan = {
    chat: Array.isArray(raw.clan.chat) ? raw.clan.chat.filter(isObj).slice(-50).map(m => ({ id: str(m.id, 'm', 20), t: num(m.t, now), text: str(m.text, '', 140), mine: true as const })) : [],
    requestCard: typeof raw.clan.requestCard === 'string' && Object.hasOwn(CARD_MAP, raw.clan.requestCard) ? raw.clan.requestCard : null,
    requestAt: num(raw.clan.requestAt, 0),
  };
  if (isObj(raw.legacyCards)) s.legacyCards = raw.legacyCards as SaveData['legacyCards'];
  s.ext = cleanExt(raw.ext, defaultExt(s.createdAt >>> 0)); // eski kayıtlar için güvenli ext varsayılanı
  s.live = cleanLive(raw.live, now);                        // varsa doğrulanır, yoksa güvenli liveops varsayılanı
  repairDeckAndArmy(s);
  ensureQuests(s, now, mulberry32(now));
  return s;
}

/** v0.1 kaydı ({gold, army}) → v2. Eski ordudaki birlikler koleksiyona seviye 1 olarak eklenir. */
export function migrateLegacy(raw: Record<string, unknown>, now: number): SaveData {
  raw = migrateContentIds(raw);
  const s = newSave(now);
  if (typeof raw.gold === 'number' && Number.isFinite(raw.gold)) s.res.gold = Math.max(s.res.gold, Math.min(1e6, Math.round(raw.gold)));
  if (isObj(raw.army)) {
    const reserve: Record<string, number> = {};
    let total = 0;
    for (const [id, n] of Object.entries(raw.army)) {
      const c = CARD_MAP[id];
      if (!c || !isTroop(c) || typeof n !== 'number' || n <= 0) continue;
      const take = Math.min(Math.floor(n), MAX_TROOPS - total);
      if (take <= 0) break;
      reserve[id] = take; total += take;
      if (!s.cards[id]) s.cards[id] = { lv: 1, n: 0 };
    }
    if (total > 0) {
      s.army.reserve = reserve;
      delete s.army.ready;   // eski kayıt: plan eğitilmiş sayılır (reconcileArmy)
      const troops = Object.keys(reserve);
      const spells = s.deck.filter(id => !isTroop(CARD_MAP[id]));
      s.deck = [...troops, ...spells].slice(0, DECK_SIZE);
    }
  }
  if (s.ext) s.ext = cleanExt(raw.ext, s.ext);
  repairDeckAndArmy(s);
  return s;
}

export function parseSave(json: string | null, now: number): SaveData | null {
  if (!json) return null;
  try { return normalizeSave(JSON.parse(json), now); } catch { return null; }
}
