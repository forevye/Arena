// Kahramanlar: açma, seviye, seçim ve SAVAŞ parametreleri. Etkileri savaş simülasyonunda gerçektir (src/sim/raid.ts):
//  - pasif: indirilen birliklere can / hasar bonusu, büyü gücü bonusu
//  - etkin yetenek: mevcut büyü motorunu (shield/haste/lightning) bekleme süresiyle yeniden kullanır
// Yeni bir karakter kataloğu veya savaş motoru yoktur; kahraman bir komutan olarak ordunun üstünde durur.
import type { SaveData, SpellDef } from '../types';
import { HERO_MAP, HERO_MAX_LEVEL, HERO_UPGRADE, HEROES, heroLevelCap, type HeroDef } from './defs';
import { ensureLive } from './state';

export type HeroTier = 1 | 2 | 3 | 4;
/** Görünüm seviyeye göre evrilir: 1-2 Çırak, 3-5 Savaşçı, 6-9 Kıdemli, 10 Efsane. */
export const heroTier = (level: number): HeroTier => (level >= HERO_MAX_LEVEL ? 4 : level >= 6 ? 3 : level >= 3 ? 2 : 1);
export const HERO_TIER_NAMES: Readonly<Record<HeroTier, string>> = { 1: 'Çırak', 2: 'Savaşçı', 3: 'Kıdemli', 4: 'Efsane' };

export interface HeroBattle {
  id: string; name: string; level: number;
  hpMult: number; dmgMult: number; spellMult: number;
  /** Simülasyonun büyü motoruna verilen etkin yetenek (value dahil). */
  spell: SpellDef; value: number; cooldown: number;
}

const clampLevel = (n: number): number => Math.max(1, Math.min(HERO_MAX_LEVEL, Math.floor(Number.isFinite(n) ? n : 1)));

/** Savaş parametreleri; bilinmeyen kahraman → null. Saf ve deterministiktir. */
export function heroBattle(id: string, level: number): HeroBattle | null {
  const def = Object.hasOwn(HERO_MAP, id) ? HERO_MAP[id] : undefined;
  if (!def) return null;
  const lv = clampLevel(level), a = def.active, p = def.passive;
  const raw = a.value * (1 + a.valuePerLevel * (lv - 1));
  const value = a.fx === 'haste' ? Math.round(raw * 100) / 100 : Math.round(raw);
  const spell: SpellDef = { fx: a.fx, radius: a.radius, duration: a.duration, value, text: a.desc };
  if (a.buildingMult !== undefined) spell.buildingMult = a.buildingMult;
  return { id: def.id, name: def.name, level: lv, hpMult: 1 + p.hpPerLevel * lv, dmgMult: 1 + p.dmgPerLevel * lv, spellMult: 1 + p.spellPerLevel * lv, spell, value, cooldown: a.cooldown };
}

/** Pasif/etkin yeteneğin seviyeye göre okunur özeti (arayüz için). */
export function heroTexts(def: HeroDef, level: number): { passive: string; active: string } {
  const b = heroBattle(def.id, level)!;
  const pct = (m: number): string => { const p = Math.round((m - 1) * 1000) / 10; return `+%${Number.isInteger(p) ? p : String(p).replace('.', ',')}`; };
  const parts: string[] = [];
  if (def.passive.hpPerLevel) parts.push(`birlik canı ${pct(b.hpMult)}`);
  if (def.passive.dmgPerLevel) parts.push(`birlik hasarı ${pct(b.dmgMult)}`);
  if (def.passive.spellPerLevel) parts.push(`büyü gücü ${pct(b.spellMult)}`);
  const unit = def.active.fx === 'haste' ? `%${Math.round(b.value * 100)} hız` : def.active.fx === 'shield' ? `${b.value} kalkan` : `${b.value} hasar`;
  return { passive: `${def.passive.name}: ${parts.join(', ')}`, active: `${def.active.name}: ${unit}, ${def.active.cooldown} sn bekleme` };
}

export interface Result { ok: boolean; reason?: string }

export function heroLevel(s: SaveData, id: string): number { return ensureLive(s).heroes.owned[id]?.lv ?? 0; }
export const ownedHeroes = (s: SaveData): string[] => HEROES.filter(h => heroLevel(s, h.id) > 0).map(h => h.id);

export function canUnlockHero(s: SaveData, id: string): Result {
  const def = Object.hasOwn(HERO_MAP, id) ? HERO_MAP[id] : undefined;
  if (!def) return { ok: false, reason: 'Kahraman bulunamadı.' };
  if (heroLevel(s, id) > 0) return { ok: false, reason: 'Bu kahraman zaten seninle.' };
  if (s.profile.level < def.unlock.level) return { ok: false, reason: `${def.unlock.level}. seviyede açılır.` };
  if (s.res.gold < def.unlock.gold) return { ok: false, reason: 'Yeterli altının yok.' };
  if (s.res.essence < def.unlock.essence) return { ok: false, reason: 'Yeterli özün yok.' };
  return { ok: true };
}
export function unlockHero(s: SaveData, id: string): Result {
  const c = canUnlockHero(s, id);
  if (!c.ok) return c;
  const def = HERO_MAP[id];
  s.res.gold -= def.unlock.gold; s.res.essence -= def.unlock.essence;
  const live = ensureLive(s);
  live.heroes.owned[id] = { lv: 1 };
  if (!live.heroes.selected) live.heroes.selected = id;     // ilk kahraman otomatik seçilir
  return { ok: true };
}

export interface HeroUpgrade extends Result { cost?: { gold: number; essence: number }; toLevel?: number; capped?: boolean }
export function upgradeInfo(s: SaveData, id: string): HeroUpgrade {
  const lv = heroLevel(s, id);
  if (lv < 1) return { ok: false, reason: 'Önce kahramanı aç.' };
  if (lv >= HERO_MAX_LEVEL) return { ok: false, reason: 'En yüksek seviyede.', capped: true };
  const cap = heroLevelCap(s.profile.level);
  const cost = HERO_UPGRADE[lv - 1];
  if (lv >= cap) return { ok: false, reason: `Oyuncu seviyen ${3 * lv + 1} olunca kahraman ${lv + 1}. seviyeye çıkabilir.`, cost, toLevel: lv + 1, capped: true };
  if (s.res.gold < cost.gold) return { ok: false, reason: 'Yeterli altının yok.', cost, toLevel: lv + 1 };
  if (s.res.essence < cost.essence) return { ok: false, reason: 'Yeterli özün yok.', cost, toLevel: lv + 1 };
  return { ok: true, cost, toLevel: lv + 1 };
}
export function upgradeHero(s: SaveData, id: string): Result {
  const info = upgradeInfo(s, id);
  if (!info.ok || !info.cost) return { ok: false, reason: info.reason };
  s.res.gold -= info.cost.gold; s.res.essence -= info.cost.essence;
  ensureLive(s).heroes.owned[id].lv += 1;
  return { ok: true };
}

/** Savaşa götürülecek kahramanı seç (null = kahramansız). */
export function selectHero(s: SaveData, id: string | null): Result {
  const live = ensureLive(s);
  if (id === null) { live.heroes.selected = null; return { ok: true }; }
  if (heroLevel(s, id) < 1) return { ok: false, reason: 'Bu kahraman henüz açılmadı.' };
  live.heroes.selected = id;
  return { ok: true };
}
/** Savaş kurulumuna girecek { id, level }; seçili kahraman yoksa null. */
export function selectedHero(s: SaveData): { id: string; level: number } | null {
  const live = ensureLive(s);
  const id = live.heroes.selected;
  const lv = id ? live.heroes.owned[id]?.lv ?? 0 : 0;
  return id && lv > 0 ? { id, level: lv } : null;
}
