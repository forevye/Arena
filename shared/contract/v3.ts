// ORTAK SÖZLEŞME v3 — HİÇBİR HESAP BU DOSYAYI DEĞİŞTİRMEZ. Eksik görürsen raporuna yaz.
import type { BotFarmSave, SaveData } from '../types';

export type CropId = 'ash_wheat' | 'bone_pumpkin' | 'moon_mushroom' | 'blood_rose' | 'shadow_grape';
export type GoodId = 'flour' | 'bread' | 'potion';
export type ItemId = CropId | GoodId;
export type FactoryId = 'mill' | 'bakery' | 'cauldron';
export const CROP_IDS: readonly CropId[] = ['ash_wheat', 'bone_pumpkin', 'moon_mushroom', 'blood_rose', 'shadow_grape'];
export const ITEM_IDS: readonly ItemId[] = [...CROP_IDS, 'flour', 'bread', 'potion'];
export const ITEM_NAMES: Record<ItemId, string> = {
  ash_wheat: 'Kül Buğdayı', bone_pumpkin: 'Kemik Kabağı', moon_mushroom: 'Ay Mantarı', blood_rose: 'Kan Gülü',
  shadow_grape: 'Gölge Üzümü', flour: 'Un', bread: 'Ekmek', potion: 'İksir',
};
export const MAX_FIELDS = 12;
export const START_FIELDS = 6;
export const MAX_SILO_LEVEL = 5;
export const siloCapacity = (level: number): number => 50 + 25 * level;

export interface Res { ok: boolean; reason?: string }

/* ── kayıt ek alanı: save.ext (tüm zamanlar ms) ── */
export interface Planting { crop: CropId; plantedAt: number }
export interface GardenState { fields: (Planting | null)[]; inventory: Partial<Record<ItemId, number>>; siloLevel: number }
export interface Job { id: string; factory: FactoryId; output: GoodId; readyAt: number }
export interface Order { id: string; need: Partial<Record<ItemId, number>>; gold: number; xp: number }
export interface StallSlot { item: ItemId; qty: number; price: number; soldAt: number }
export interface Caravan { order: Order; endsAt: number }
export interface TradeState { jobs: Job[]; orders: Order[]; stall: (StallSlot | null)[]; caravan: Caravan | null; nextId: number }
export interface WorldState { seed: number; day: string; attacksToday: number; lastAttackAt: Record<string, number> }
export interface ExtState { garden: GardenState; trade: TradeState; world: WorldState }

export function defaultExt(seed = 1): ExtState {
  return {
    garden: { fields: Array.from({ length: START_FIELDS }, () => null), inventory: {}, siloLevel: 0 },
    trade: { jobs: [], orders: [], stall: [null, null, null, null], caravan: null, nextId: 1 },
    world: { seed, day: '', attacksToday: 0, lastAttackAt: {} },
  };
}
export const ensureExt = (s: SaveData): ExtState => (s.ext ??= defaultExt(s.createdAt >>> 0));

/* ── envanter: tek yetkili yol ── */
export const itemCount = (s: SaveData, id: ItemId): number => ensureExt(s).garden.inventory[id] ?? 0;
export const totalItems = (s: SaveData): number => ITEM_IDS.reduce((n, id) => n + itemCount(s, id), 0);
export function addItem(s: SaveData, id: ItemId, n: number): boolean {
  const g = ensureExt(s).garden;
  if (!Number.isInteger(n) || n <= 0 || totalItems(s) + n > siloCapacity(g.siloLevel)) return false;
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
  id: string; gx: number; gy: number; kind: 'me' | 'bot' | 'empty';
  name: string; level: number; trophies: number;
  farm?: BotFarmSave;          // bot ise: mevcut 'startRaid' akışına verilir
  rebuildUntil?: number;
}

/* ── modül imzaları (index.ts dosyaları bunları uygular) ── */
export interface CropInfo { id: CropId; growMs: number; yield: number; seedCost: number; xp: number; unlockLevel: number }
export interface FactoryInfo { id: FactoryId; name: string; input: Partial<Record<ItemId, number>>; output: GoodId; ms: number; unlockLevel: number }
