// SAHİBİ: HESAP 02. Tarım kuralları: saf fonksiyonlar, zaman her zaman `now` ile gelir.
// Başarısız her işlem kaydı hiç değiştirmez.
import type { SaveData } from '../types';
import {
  CROP_IDS, ITEM_NAMES, MAX_FIELDS, MAX_SILO_LEVEL, START_FIELDS,
  addItem, defaultExt, ensureExt,
  type CropId, type CropInfo, type GardenState, type Planting, type Res,
} from '../contract/v3';
import { addXp } from '../rules/progress';
import data from '../balance/garden.json';

const fail = (reason: string): Res => ({ ok: false, reason });
const isCrop = (id: unknown): id is CropId => CROP_IDS.includes(id as CropId);

/** Yalnızca okuma: `ext` yoksa kayda yazmadan varsayılan bahçeyi verir. */
const view = (s: SaveData): GardenState => s.ext?.garden ?? defaultExt().garden;
const validField = (g: GardenState, field: number): boolean =>
  Number.isInteger(field) && field >= 0 && field < g.fields.length && field < MAX_FIELDS;
const plantingAt = (s: SaveData, field: number): Planting | null => {
  const g = view(s);
  return validField(g, field) ? g.fields[field] ?? null : null;
};

export const cropInfo = (id: CropId): CropInfo => ({ id, ...data.crops[id] });

export function plant(s: SaveData, field: number, crop: CropId, now: number): Res {
  const g = view(s);
  if (!validField(g, field)) return fail('Geçersiz tarla.');
  if (!isCrop(crop)) return fail('Bilinmeyen bitki.');
  if (!Number.isFinite(now)) return fail('Geçersiz zaman.');
  if (g.fields[field]) return fail('Bu tarla dolu.');
  const info = cropInfo(crop);
  if (s.profile.level < info.unlockLevel) return fail(`${ITEM_NAMES[crop]} için seviye ${info.unlockLevel} gerekli.`);
  if (info.seedCost > 0 && s.res.gold < info.seedCost) return fail('Yeterli altının yok.');
  s.res.gold -= info.seedCost;
  ensureExt(s).garden.fields[field] = { crop, plantedAt: now };
  return { ok: true };
}

/** Hasada kalan süre (ms). Boş/geçersiz tarlada null. */
export function remainingMs(s: SaveData, field: number, now: number): number | null {
  const p = plantingAt(s, field);
  if (!p || !isCrop(p.crop)) return null;
  const { growMs } = cropInfo(p.crop);
  // Saat geri alınmışsa kalan süre toplam büyüme süresini aşmaz.
  return Math.min(growMs, Math.max(0, p.plantedAt + growMs - now));
}

export function harvest(s: SaveData, field: number, now: number): Res {
  if (!validField(view(s), field)) return fail('Geçersiz tarla.');
  const p = plantingAt(s, field);
  if (!p) return fail('Bu tarla boş.');
  if (!isCrop(p.crop)) return fail('Bilinmeyen bitki.');
  const left = remainingMs(s, field, now);
  if (left !== 0) return fail('Ekin henüz olgunlaşmadı.');
  const info = cropInfo(p.crop);
  // Ambarda ürünün TAMAMINA yer yoksa hiçbir şey alınmaz, ekin tarlada kalır.
  if (!addItem(s, p.crop, info.yield)) return fail('Ambar dolu. Yer aç ya da ambarı yükselt.');
  ensureExt(s).garden.fields[field] = null;
  addXp(s, info.xp);
  return { ok: true };
}

/** 0: filiz (boş tarlada da 0), 1: gelişiyor, 2: hasada hazır. */
export function growthStage(s: SaveData, field: number, now: number): 0 | 1 | 2 {
  const p = plantingAt(s, field);
  const left = remainingMs(s, field, now);
  if (!p || left === null) return 0;
  if (left === 0) return 2;
  return 1 - left / cropInfo(p.crop).growMs >= data.growingStageAt ? 1 : 0;
}

/** Sıradaki ambar yükseltmesinin altın bedeli; en üst seviyedeyse null. */
export function siloUpgradeCost(s: SaveData): number | null {
  const level = view(s).siloLevel;
  return level < MAX_SILO_LEVEL ? data.siloUpgradeCosts[level] ?? null : null;
}

export function upgradeSilo(s: SaveData): Res {
  const cost = siloUpgradeCost(s);
  if (cost === null) return fail('Ambar en üst seviyede.');
  if (s.res.gold < cost) return fail('Yeterli altının yok.');
  s.res.gold -= cost;
  ensureExt(s).garden.siloLevel++;
  return { ok: true };
}

/** Sıradaki tarlanın gereken seviyesi ve bedeli; tüm tarlalar açıksa null. */
export function nextFieldUnlock(s: SaveData): { level: number; cost: number } | null {
  const count = view(s).fields.length;
  if (count >= MAX_FIELDS) return null;
  const next = data.fieldUnlocks[Math.max(0, count - START_FIELDS)];
  return next ? { ...next } : null;
}

export function unlockField(s: SaveData): Res {
  const next = nextFieldUnlock(s);
  if (!next) return fail('Tüm tarlalar açık.');
  if (s.profile.level < next.level) return fail(`Yeni tarla için seviye ${next.level} gerekli.`);
  if (s.res.gold < next.cost) return fail('Yeterli altının yok.');
  s.res.gold -= next.cost;
  ensureExt(s).garden.fields.push(null);
  return { ok: true };
}
