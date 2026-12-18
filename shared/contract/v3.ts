// ORTAK SÖZLEŞME v3 — HİÇBİR HESAP BU DOSYAYI DEĞİŞTİRMEZ. Eksik görürsen raporuna yaz.
import type { BotFarmSave, SaveData } from '../types';

export type CropId = 'ash_wheat' | 'bone_pumpkin' | 'moon_mushroom' | 'blood_rose' | 'shadow_grape';
export type GoodId = 'flour' | 'bread' | 'potion' | 'feed' | 'cheese';
export type AnimalProductId = 'egg' | 'milk' | 'wool' | 'honey';
export type AnimalId = 'chicken' | 'cow' | 'sheep' | 'bee';
export type LandDevelopment = 'field' | 'pasture' | 'workshop' | 'storage' | 'decor';
export type WorldStyle = 'living' | 'gothic';
export type FarmSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type FarmAssetId =
  | 'cherry_tree' | 'apple_tree' | 'peach_tree' | 'pear_tree' | 'orange_tree' | 'plum_tree'
  | 'oak_tree' | 'willow_tree' | 'flower_bed' | 'lavender_bed'
  | 'river' | 'waterfall' | 'wood_bridge' | 'stone_bridge' | 'watermill'
  | 'lily_pond' | 'duck_pond' | 'fountain' | 'fishing_pier'
  | 'stone_path' | 'dirt_path' | 'gravel_path' | 'wood_walkway'
  | 'spring_arch' | 'summer_lantern' | 'autumn_bale' | 'winter_lights';
export type FarmHarvestId = 'cherry' | 'apple' | 'peach' | 'pear' | 'orange' | 'plum' | 'lavender' | 'fruit_juice' | 'fruit_jam' | 'lavender_sachet' | 'fresh_fish';
export type FarmBiome = 'meadow' | 'forest' | 'flower_glade' | 'pond' | 'river' | 'riverbank' | 'hill';
export type FarmCraftRecipe = 'fruit_juice' | 'fruit_jam' | 'lavender_sachet';
export interface FarmCraftJob { id: string; recipe: FarmCraftRecipe; startedAt: number; readyAt: number }
export interface FarmDecoration { id: string; kind: FarmAssetId; x: number; y: number; rot?: 0 | 1; plantedAt: number; readyAt: number; harvests: number }
export type ResearchId = 'crop_science' | 'animal_husbandry' | 'mechanization' | 'trade_network' | 'fortification' | 'storage';
export type ItemId = CropId | GoodId | AnimalProductId | FarmHarvestId;
export type FactoryId = 'mill' | 'bakery' | 'cauldron' | 'feedmill' | 'dairy';
export const CROP_IDS: readonly CropId[] = ['ash_wheat', 'bone_pumpkin', 'moon_mushroom', 'blood_rose', 'shadow_grape'];
export const ANIMAL_IDS: readonly AnimalId[] = ['chicken', 'cow', 'sheep', 'bee'];
export const ANIMAL_PRODUCT_IDS: readonly AnimalProductId[] = ['egg', 'milk', 'wool', 'honey'];
export const FARM_PRODUCT_IDS: readonly FarmHarvestId[] = ['cherry', 'apple', 'peach', 'pear', 'orange', 'plum', 'lavender', 'fruit_juice', 'fruit_jam', 'lavender_sachet', 'fresh_fish'];
export const ITEM_IDS: readonly ItemId[] = [...CROP_IDS, 'flour', 'bread', 'potion', 'feed', 'cheese', ...ANIMAL_PRODUCT_IDS, ...FARM_PRODUCT_IDS];
export const ITEM_NAMES: Record<ItemId, string> = {
  ash_wheat: 'Kül Buğdayı', bone_pumpkin: 'Kemik Kabağı', moon_mushroom: 'Ay Mantarı', blood_rose: 'Kan Gülü',
  shadow_grape: 'Gölge Üzümü', flour: 'Un', bread: 'Ekmek', potion: 'İksir', feed: 'Hayvan Yemi', cheese: 'Peynir',
  egg: 'Yumurta', milk: 'Süt', wool: 'Yün', honey: 'Bal',
  cherry: 'Kiraz', apple: 'Elma', peach: 'Şeftali', pear: 'Armut', orange: 'Portakal', plum: 'Erik', lavender: 'Lavanta',
  fruit_juice: 'Karışık Meyve Suyu', fruit_jam: 'Ev Yapımı Reçel', lavender_sachet: 'Lavanta Kesesi', fresh_fish: 'Taze Balık',
};
export const MAX_FIELDS = 96;
export const START_FIELDS = 6;
export const MAX_SILO_LEVEL = 20;
export const siloCapacity = (level: number, landBonus = 0): number => 50 + 25 * level + Math.max(0, Math.min(2000, Math.floor(landBonus)));
export const inventoryCapacity = (s: SaveData): number => siloCapacity(s.ext?.garden.siloLevel ?? 0, (s.ext?.garden.landStorage ?? 0) + ((s.ext?.progression.researched.includes('storage') ?? false) ? 100 : 0));

export interface LivestockPen { animal: AnimalId; count: number; level: number; readyAt: number; pendingQty: number }
export interface LivestockState { pens: Partial<Record<AnimalId, LivestockPen>> }
export interface EventProgress { week: string; harvests: number; animalProducts: number; goods: number; orders: number; wins: number; claimed: boolean }
export interface ProgressionState { researched: ResearchId[]; event: EventProgress }


export interface Res { ok: boolean; reason?: string }

/* ── kayıt ek alanı: save.ext (tüm zamanlar ms) ── */
export interface Planting { crop: CropId; plantedAt: number }
export interface GardenState { fields: (Planting | null)[]; inventory: Partial<Record<ItemId, number>>; siloLevel: number; landStorage?: number }
export interface Job { id: string; factory: FactoryId; output: GoodId; readyAt: number }
export interface Order { id: string; need: Partial<Record<ItemId, number>>; gold: number; xp: number }
export interface StallSlot { item: ItemId; qty: number; price: number; soldAt: number }
export interface Caravan { order: Order; endsAt: number }
export interface TradeState { jobs: Job[]; orders: Order[]; stall: (StallSlot | null)[]; caravan: Caravan | null; nextId: number; mastery?: Partial<Record<FactoryId, number>> }
export type WorkerSpecialty = 'miner' | 'builder' | 'farmer';
export type WorkerTask = 'mine' | 'construction' | 'farm';
export interface WorkerAssignment { task: WorkerTask; startedAt: number; readyAt: number; targetBuildingId?: string }
export interface ContractWorker { id: string; name: string; specialty: WorkerSpecialty; hiredAt: number; missionsDone: number; assignment: WorkerAssignment | null }
export type TraderOffer =
  | { id: string; kind: 'worker'; specialty: WorkerSpecialty; price: number }
  | { id: string; kind: 'asset'; asset: FarmAssetId; price: number };
export interface WanderingTrader { id: string; name: string; arrivedAt: number; leavesAt: number; offers: TraderOffer[] }
export interface WorkforceState { workers: ContractWorker[]; trader: WanderingTrader | null; nextTraderAt: number; nextId: number }
export interface WorldState { seed: number; day: string; attacksToday: number; lastAttackAt: Record<string, number>; ownedLand: string[]; landUse?: Record<string, LandDevelopment>; style: WorldStyle; decorations: FarmDecoration[]; assetInventory: Partial<Record<FarmAssetId, number>>; harvests: Partial<Record<FarmHarvestId, number>>; biomes?: Record<string, FarmBiome>; craftJobs?: FarmCraftJob[]; fishReadyAt?: number; seasonalFestival?: { key: string; progress: number; claimed: boolean } }
export interface ExtState { garden: GardenState; trade: TradeState; world: WorldState; livestock: LivestockState; progression: ProgressionState; workforce: WorkforceState }

export function defaultExt(seed = 1): ExtState {
  return {
    garden: { fields: Array.from({ length: START_FIELDS }, () => null), inventory: {}, siloLevel: 0, landStorage: 0 },
    trade: { jobs: [], orders: [], stall: [null, null, null, null], caravan: null, nextId: 1, mastery: {} },
    world: { seed, day: '', attacksToday: 0, lastAttackAt: {}, ownedLand: [], landUse: {}, style: 'living', decorations: [], assetInventory: {}, harvests: {}, biomes: {}, craftJobs: [], fishReadyAt: 0, seasonalFestival: { key: '', progress: 0, claimed: false } },
    livestock: { pens: {} },
    progression: { researched: [], event: { week: '', harvests: 0, animalProducts: 0, goods: 0, orders: 0, wins: 0, claimed: false } },
    workforce: { workers: [], trader: null, nextTraderAt: 0, nextId: 1 },
  };
}
export const ensureExt = (s: SaveData): ExtState => (s.ext ??= defaultExt(s.createdAt >>> 0));

/* ── envanter: tek yetkili yol ── */
export const itemCount = (s: SaveData, id: ItemId): number => ensureExt(s).garden.inventory[id] ?? 0;
export const totalItems = (s: SaveData): number => ITEM_IDS.reduce((n, id) => n + itemCount(s, id), 0);
export function addItem(s: SaveData, id: ItemId, n: number): boolean {
  const g = ensureExt(s).garden;
  if (!Number.isInteger(n) || n <= 0 || totalItems(s) + n > inventoryCapacity(s)) return false;
  g.inventory[id] = (g.inventory[id] ?? 0) + n;
  return true;
}
/** Ya hepsini alır ya hiçbirini. */
export function takeItems(s: SaveData, need: Partial<Record<ItemId, number>>): boolean {
  const entries = Object.entries(need) as [ItemId, number][];
  if (entries.some(([id, n]) => !Number.isInteger(n) || n <= 0 || itemCount(s, id) < n)) return false;
  for (const [id, n] of entries) ensureExt(s).garden.inventory[id]! -= n;
  return true;
}

/* ── dünya ── */
export const PROTECTION_MS = 3 * 24 * 3600 * 1000;
export const PROTECTED_DAILY_ATTACKS = 3;
export const BOT_REBUILD_MS = 4 * 3600 * 1000;
export interface WorldPlot {
  id: string; gx: number; gy: number; kind: 'me' | 'land' | 'bot' | 'empty';
  name: string; level: number; trophies: number;
  farm?: BotFarmSave;          // bot ise: mevcut 'startRaid' akışına verilir
  rebuildUntil?: number;
  development?: LandDevelopment;
}

/* ── modül imzaları (index.ts dosyaları bunları uygular) ── */
export interface CropInfo { id: CropId; growMs: number; yield: number; seedCost: number; xp: number; unlockLevel: number }
export interface FactoryInfo { id: FactoryId; name: string; input: Partial<Record<ItemId, number>>; output: GoodId; ms: number; unlockLevel: number }
