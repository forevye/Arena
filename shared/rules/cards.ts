// Kart seviyeleri, istatistik ölçekleme ve geliştirme kuralları
import type { CardDef, SaveData, SpellCardDef, TroopDef } from '../types';
import { B, CARD_MAP, CARDS, MAX_CARD_LEVEL, REGIONS, isTroop } from './data';

export const levelMult = (kind: 'unit' | 'spell' | 'tower', level: number): number =>
  1 + B.levelScaling[kind] * (Math.max(1, level) - 1);

export function troopStats(def: TroopDef, level: number): { hp: number; dmg: number } {
  const m = levelMult('unit', level);
  return { hp: Math.round(def.hp * m), dmg: Math.round(def.dmg * m) };
}
/** @deprecated `troopStats` kullanın. */
export const animalStats = troopStats;
/** Büyü etkisinin ana değeri (hasar / iyileşme / kalkan). Hız büyüsü yüzdelik olduğu için ölçeklenmez. */
export function spellValue(def: SpellCardDef, level: number): number {
  if (def.spell.fx === 'haste') return def.spell.value;
  return Math.round(def.spell.value * levelMult('spell', level));
}

export const levelOf = (save: Pick<SaveData, 'cards'>, id: string): number => save.cards[id]?.lv ?? 0;
export const owns = (save: Pick<SaveData, 'cards'>, id: string): boolean => levelOf(save, id) >= 1;
export const ownedCards = (save: Pick<SaveData, 'cards'>): CardDef[] => CARDS.filter(c => owns(save, c.id));

/** Seviye `level`'dan `level+1`'e geçmek için gereken kopya (maksimumdaysa null). */
export function copiesNeeded(def: CardDef, level: number): number | null {
  if (level >= MAX_CARD_LEVEL) return null;
  const base = B.upgrade.copies[level - 1];
  const mult = B.upgrade.rarityCopyMult[def.rarity];
  return Math.max(1, Math.ceil(base * mult));
}
export const goldCost = (level: number): number => B.upgrade.gold[level - 1] ?? 0;
export const essenceCost = (level: number): number => B.upgrade.essence[level - 1] ?? 0;

export interface UpgradeCheck {
  ok: boolean; reason?: string; need: number; have: number; gold: number; essence: number; toLevel: number; maxed: boolean;
}
export function upgradeCheck(save: SaveData, id: string): UpgradeCheck {
  const def = CARD_MAP[id];
  const st = save.cards[id];
  const empty = { need: 0, have: 0, gold: 0, essence: 0, toLevel: 0, maxed: false };
  if (!def || !st || st.lv < 1) return { ok: false, reason: 'Bu karta sahip değilsin.', ...empty };
  const need = copiesNeeded(def, st.lv);
  if (need == null) return { ok: false, reason: 'Kart en yüksek seviyede.', ...empty, have: st.n, toLevel: st.lv, maxed: true };
  const gold = isTroop(def) ? goldCost(st.lv) : 0;
  const essence = isTroop(def) ? 0 : essenceCost(st.lv);
  const base = { need, have: st.n, gold, essence, toLevel: st.lv + 1, maxed: false };
  if (st.n < need) return { ok: false, reason: `Yeterli kopya yok (${st.n}/${need}).`, ...base };
  if (save.res.gold < gold) return { ok: false, reason: 'Yeterli altının yok.', ...base };
  if (save.res.essence < essence) return { ok: false, reason: 'Yeterli büyü özün yok.', ...base };
  return { ok: true, ...base };
}

export function upgradeCard(save: SaveData, id: string): UpgradeCheck {
  const chk = upgradeCheck(save, id);
  if (!chk.ok) return chk;
  const st = save.cards[id];
  st.n -= chk.need; st.lv += 1;
  save.res.gold -= chk.gold; save.res.essence -= chk.essence;
  return chk;
}

/** Kopya ekler. İlk kopya kartı keşfeder (seviye 1), kalanlar yükseltme için birikir. */
export function grantCard(save: SaveData, id: string, copies: number): { discovered: boolean } {
  if (!CARD_MAP[id] || copies <= 0) return { discovered: false };
  const st = save.cards[id];
  if (!st) { save.cards[id] = { lv: 1, n: copies - 1 }; return { discovered: true }; }
  st.n += copies;
  return { discovered: false };
}

export const regionIndex = (trophies: number): number => {
  let r = 1;
  for (const reg of REGIONS) if (trophies >= reg.minTrophies) r = reg.id;
  return r;
};
export const regionOf = (trophies: number) => REGIONS[regionIndex(trophies) - 1];
export const nextRegion = (trophies: number) => REGIONS.find(r => r.minTrophies > trophies) ?? null;
export const cardsUnlockedIn = (region: number): CardDef[] => CARDS.filter(c => c.unlockRegion <= region);
