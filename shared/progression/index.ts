// Arena Living World — araştırma ağacı ve haftalık etkinlikler.
// Bütün işlemler deterministiktir; saat çağırandan gelir, başarısız işlemler kaydı değiştirmez.
import type { SaveData } from '../types';
import { ensureExt, type ResearchId } from '../contract/v3';
import { addGold, addXp } from '../rules/progress';

export interface ResearchDef {
  id: ResearchId; name: string; description: string; icon: string;
  level: number; gold: number; essence: number; requires?: ResearchId;
}
export const RESEARCH: readonly ResearchDef[] = [
  { id: 'crop_science', name: 'Tohum Bilimi', description: 'Ekinlerin büyüme süresini %10 azaltır.', icon: '🌱', level: 3, gold: 900, essence: 12 },
  { id: 'animal_husbandry', name: 'Hayvancılık', description: 'Yem tüketimini azaltır ve her üretimde +1 ürün verir.', icon: '🐾', level: 4, gold: 1400, essence: 18 },
  { id: 'mechanization', name: 'Mekanizasyon', description: 'Tüm makine üretim sürelerini %10 azaltır.', icon: '⚙️', level: 5, gold: 1800, essence: 24 },
  { id: 'trade_network', name: 'Ticaret Ağı', description: 'Sipariş ve kervan altın ödüllerini %10 artırır.', icon: '🛒', level: 6, gold: 2400, essence: 30 },
  { id: 'fortification', name: 'Tahkimat', description: 'Savunma testindeki garnizon birlikleri %10 daha dayanıklı olur.', icon: '🛡️', level: 7, gold: 3200, essence: 40 },
  { id: 'storage', name: 'Gelişmiş Depolama', description: 'Ambar kapasitesine kalıcı +100 ekler.', icon: '📦', level: 8, gold: 4000, essence: 50 },
] as const;

export function hasResearch(s: SaveData, id: ResearchId): boolean {
  return s.ext?.progression.researched.includes(id) ?? false;
}
export function researchStatus(s: SaveData, id: ResearchId): { ok: boolean; reason?: string; def: ResearchDef; owned: boolean } {
  const def = RESEARCH.find(x => x.id === id)!;
  const owned = hasResearch(s, id);
  if (owned) return { ok: false, reason: 'Bu araştırma zaten tamamlandı.', def, owned };
  if (s.profile.level < def.level) return { ok: false, reason: `Seviye ${def.level} gerekli.`, def, owned };
  if (def.requires && !hasResearch(s, def.requires)) return { ok: false, reason: 'Önce gerekli araştırmayı tamamla.', def, owned };
  if (s.res.gold < def.gold) return { ok: false, reason: `${def.gold} altın gerekiyor.`, def, owned };
  if (s.res.essence < def.essence) return { ok: false, reason: `${def.essence} öz gerekiyor.`, def, owned };
  return { ok: true, def, owned };
}
export function unlockResearch(s: SaveData, id: ResearchId): { ok: boolean; reason?: string } {
  const st = researchStatus(s, id);
  if (!st.ok) return { ok: false, reason: st.reason };
  s.res.gold -= st.def.gold;
  s.res.essence -= st.def.essence;
  ensureExt(s).progression.researched.push(id);
  return { ok: true };
}

export interface EventObjective { key: 'harvests' | 'animalProducts' | 'goods' | 'orders' | 'wins'; name: string; goal: number; icon: string }
export const WEEKLY_EVENT = {
  id: 'harvest_festival', name: 'Bereket Festivali', description: 'Çiftliğini işlet, üretim yap ve ülkeni güçlendir.',
  objectives: [
    { key: 'harvests', name: 'Ekin hasat et', goal: 12, icon: '🌾' },
    { key: 'animalProducts', name: 'Hayvan ürünü topla', goal: 6, icon: '🥚' },
    { key: 'goods', name: 'Makine ürünü topla', goal: 5, icon: '⚙️' },
    { key: 'orders', name: 'Sipariş teslim et', goal: 3, icon: '📦' },
    { key: 'wins', name: 'Baskın kazan', goal: 2, icon: '⚔️' },
  ] as const,
  reward: { gold: 2400, essence: 35, xp: 80 },
};
const weekKey = (now: number): string => {
  const d = new Date(now), day = (d.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
};
export function ensureWeeklyEvent(s: SaveData, now: number): void {
  const p = ensureExt(s).progression;
  const week = weekKey(now);
  if (p.event.week !== week) p.event = { week, harvests: 0, animalProducts: 0, goods: 0, orders: 0, wins: 0, claimed: false };
}
export function eventProgress(s: SaveData, key: EventObjective['key'], amount = 1, now = Date.now()): void {
  ensureWeeklyEvent(s, now);
  const event = ensureExt(s).progression.event;
  const objective = WEEKLY_EVENT.objectives.find(o => o.key === key)!;
  event[key] = Math.min(objective.goal, event[key] + Math.max(0, Math.floor(amount)));
}
export function eventView(s: SaveData, now: number): { event: typeof WEEKLY_EVENT; progress: Record<EventObjective['key'], number>; complete: boolean; claimed: boolean; week: string } {
  ensureWeeklyEvent(s, now);
  const progress = ensureExt(s).progression.event;
  const all = WEEKLY_EVENT.objectives.every(o => progress[o.key] >= o.goal);
  return { event: WEEKLY_EVENT, progress: { harvests: progress.harvests, animalProducts: progress.animalProducts, goods: progress.goods, orders: progress.orders, wins: progress.wins }, complete: all, claimed: progress.claimed, week: progress.week };
}
export function claimEvent(s: SaveData, now: number): { ok: boolean; reason?: string } {
  const view = eventView(s, now);
  if (view.claimed) return { ok: false, reason: 'Bu haftanın etkinlik ödülü zaten alındı.' };
  if (!view.complete) return { ok: false, reason: 'Önce bütün etkinlik hedeflerini tamamla.' };
  addGold(s, WEEKLY_EVENT.reward.gold);
  s.res.essence += WEEKLY_EVENT.reward.essence;
  addXp(s, WEEKLY_EVENT.reward.xp);
  ensureExt(s).progression.event.claimed = true;
  return { ok: true };
}
