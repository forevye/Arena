// Arena Living World — çiftlik hayvanları. Hayvanlar yemle beslenir, zamanla ürün üretir.
import type { SaveData } from '../types';
import { addItem, ensureExt, itemCount, takeItems, type AnimalId, type AnimalProductId, type LivestockPen } from '../contract/v3';
import { hasResearch, eventProgress } from '../progression';
import { questEvent } from '../rules/progress';

export interface AnimalDef { id: AnimalId; name: string; product: AnimalProductId; productName: string; icon: string; unlockLevel: number; penCost: number; animalCost: number; growMs: number; maxCount: number; }
export const ANIMALS: readonly AnimalDef[] = [
  { id: 'chicken', name: 'Tavuk Kümesi', product: 'egg', productName: 'Yumurta', icon: '🐔', unlockLevel: 2, penCost: 650, animalCost: 180, growMs: 90_000, maxCount: 12 },
  { id: 'cow', name: 'İnek Ahırı', product: 'milk', productName: 'Süt', icon: '🐄', unlockLevel: 4, penCost: 1800, animalCost: 450, growMs: 4 * 60_000, maxCount: 8 },
  { id: 'sheep', name: 'Koyun Ağılı', product: 'wool', productName: 'Yün', icon: '🐑', unlockLevel: 6, penCost: 3200, animalCost: 700, growMs: 12 * 60_000, maxCount: 6 },
  { id: 'bee', name: 'Arı Kovanı', product: 'honey', productName: 'Bal', icon: '🐝', unlockLevel: 8, penCost: 4800, animalCost: 900, growMs: 20 * 60_000, maxCount: 5 },
] as const;
const defOf = (id: AnimalId): AnimalDef => ANIMALS.find(a => a.id === id)!;
export const penOf = (s: SaveData, id: AnimalId): LivestockPen | null => s.ext?.livestock.pens[id] ?? null;
export const pastureCount = (s: SaveData): number => Object.values(s.ext?.world.landUse ?? {}).filter(x => x === 'pasture').length;
export function livestockView(s: SaveData, now: number): { def: AnimalDef; pen: LivestockPen | null; locked: boolean; leftMs: number; canFeed: boolean; canCollect: boolean; feedCost: number; productCount: number }[] {
  const pens = s.ext?.livestock.pens ?? {};
  const hasPasture = pastureCount(s) > 0;
  return ANIMALS.map(def => {
    const pen = pens[def.id] ?? null;
    const leftMs = pen?.readyAt ? Math.max(0, pen.readyAt - now) : 0;
    const feedCost = pen ? Math.max(1, Math.ceil(pen.count * (hasResearch(s, 'animal_husbandry') ? 0.75 : 1))) : 0;
    return { def, pen, locked: s.profile.level < def.unlockLevel, leftMs, canFeed: !!pen && !pen.readyAt && itemCount(s, 'feed') >= feedCost, canCollect: !!pen && !!pen.readyAt && leftMs === 0, feedCost, productCount: pen?.pendingQty ?? 0 };
  });
}
export function buildPen(s: SaveData, id: AnimalId): { ok: boolean; reason?: string } {
  const def = defOf(id), ext = ensureExt(s);
  if (s.profile.level < def.unlockLevel) return { ok: false, reason: `${def.name} seviye ${def.unlockLevel}'de açılır.` };
  if (pastureCount(s) < 1) return { ok: false, reason: 'Önce dünya haritasından bir araziyi Mera olarak geliştir.' };
  if (ext.livestock.pens[id]) return { ok: false, reason: 'Bu hayvan alanı zaten kurulu.' };
  if (s.res.gold < def.penCost) return { ok: false, reason: `${def.penCost} altın gerekiyor.` };
  s.res.gold -= def.penCost;
  ext.livestock.pens[id] = { animal: id, count: 2, level: 1, readyAt: 0, pendingQty: 0 };
  return { ok: true };
}
export function buyAnimals(s: SaveData, id: AnimalId, count = 1): { ok: boolean; reason?: string } {
  const def = defOf(id), pen = penOf(s, id);
  const n = Math.max(1, Math.min(5, Math.floor(count)));
  if (!pen) return { ok: false, reason: 'Önce hayvan alanını kur.' };
  if (pen.count + n > def.maxCount) return { ok: false, reason: `Bu alanda en fazla ${def.maxCount} hayvan olabilir.` };
  const cost = def.animalCost * n;
  if (s.res.gold < cost) return { ok: false, reason: `${cost} altın gerekiyor.` };
  s.res.gold -= cost; pen.count += n;
  return { ok: true };
}
export function feedPen(s: SaveData, id: AnimalId, now: number): { ok: boolean; reason?: string; feedUsed?: number } {
  const pen = penOf(s, id), def = defOf(id);
  if (!pen) return { ok: false, reason: 'Önce hayvan alanını kur.' };
  if (pen.readyAt > now) return { ok: false, reason: 'Hayvanlar zaten üretimde.' };
  if (pen.pendingQty > 0) return { ok: false, reason: 'Önce hazır ürünleri topla.' };
  const cost = Math.max(1, Math.ceil(pen.count * (hasResearch(s, 'animal_husbandry') ? 0.75 : 1)));
  if (!takeItems(s, { feed: cost })) return { ok: false, reason: `Beslemek için ${cost} yem gerekiyor.` };
  const workshop = Object.values(s.ext?.world.landUse ?? {}).filter(x => x === 'workshop').length;
  const flowerBonus = id === 'bee' && s.ext?.world.decorations.some(d => d.kind === 'flower_bed' || d.kind === 'lavender_bed') ? 0.82 : 1;
  const duration = Math.round(def.growMs * (hasResearch(s, 'animal_husbandry') ? 0.9 : 1) * Math.max(0.75, 1 - workshop * 0.02) * flowerBonus);
  pen.readyAt = now + duration;
  pen.pendingQty = pen.count + (hasResearch(s, 'animal_husbandry') ? 1 : 0);
  return { ok: true, feedUsed: cost };
}
export function collectPen(s: SaveData, id: AnimalId, now: number): { ok: boolean; reason?: string; amount?: number } {
  const pen = penOf(s, id), def = defOf(id);
  if (!pen || !pen.readyAt) return { ok: false, reason: 'Toplanacak ürün yok.' };
  if (now < pen.readyAt) return { ok: false, reason: 'Ürün henüz hazır değil.' };
  const amount = pen.pendingQty;
  if (!addItem(s, def.product, amount)) return { ok: false, reason: 'Ambar dolu. Yer aç veya ambarı geliştir.' };
  pen.readyAt = 0; pen.pendingQty = 0;
  eventProgress(s, 'animalProducts', amount, now);
  questEvent(s, 'animalProduct', amount, now);
  return { ok: true, amount };
}
export function availableAnimalProducts(s: SaveData): AnimalProductId[] {
  return ANIMALS.filter(a => !!s.ext?.livestock.pens[a.id]).map(a => a.product);
}
