// Denge verisine tipli erişim. Tüm sayısal değerler game_balance.json içindedir (sabit yazılmaz).
import balance from '../balance/game_balance.json' with { type: 'json' };
import type {
  BotProfile, BuildingDef, BuildingKind, CardDef, ChestDef, DefenseRule, RegionDef, Rarity, SpellCardDef, TroopDef,
} from '../types';

export const B = balance;
export const MAX_TROOPS: number = balance.maxAnimalsPerBattle;
export const DECK_SIZE: number = balance.arenaDeckSize;
export const MAX_CARD_LEVEL: number = balance.maxCardLevel;

export const CARDS = balance.cards as unknown as CardDef[];
export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(CARDS.map(c => [c.id, c]));
export const isTroop = (c: CardDef): c is TroopDef => c.kind === 'troop';
export const isSpell = (c: CardDef): c is SpellCardDef => c.kind === 'spell';
export const TROOPS = CARDS.filter(isTroop);
export const SPELLS = CARDS.filter(isSpell);

export function card(id: string): CardDef {
  const c = Object.hasOwn(CARD_MAP, id) ? CARD_MAP[id] : undefined;
  if (!c) throw new Error('Bilinmeyen kart: ' + id);
  return c;
}
export const troopDef = (id: string): TroopDef => {
  const c = card(id);
  if (c.kind !== 'troop') throw new Error('Birlik değil: ' + id);
  return c;
};
export const spellDef = (id: string): SpellCardDef => {
  const c = card(id);
  if (c.kind !== 'spell') throw new Error('Büyü değil: ' + id);
  return c;
};

// Geçici kod adları: yalnızca mevcut ekranlar derlensin diye; entegrasyon sonunda silinecek.
/** @deprecated */ export const MAX_ANIMALS = MAX_TROOPS;
/** @deprecated */ export const ANIMALS = TROOPS;
/** @deprecated */ export const isAnimal = isTroop;
/** @deprecated */ export const animalDef = troopDef;

export const BUILDINGS = balance.buildings as unknown as BuildingDef[];
export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b])) as Record<BuildingKind, BuildingDef>;
/** Savunma yapıları (sınıf + hedefleme kuralı veriden gelir; sim bu tabloya göre davranır). */
export const DEFENSE_RULES: Readonly<Partial<Record<BuildingKind, DefenseRule>>> = Object.fromEntries(BUILDINGS.filter(b => b.defense).map(b => [b.id, b.defense!]));
export const DEFENSE_KINDS: readonly BuildingKind[] = BUILDINGS.filter(b => b.defense).map(b => b.id);
export const REGIONS = balance.regions as unknown as RegionDef[];
export const CHESTS = balance.chests as unknown as ChestDef[];
export const CHEST_MAP: Record<string, ChestDef> = Object.fromEntries(CHESTS.map(c => [c.id, c]));
export const BOTS = balance.bots as unknown as BotProfile[];
export const RARITY_ORDER: Rarity[] = ['normal', 'ender', 'destansi', 'efsanevi', 'ozel'];
export const RARITIES = balance.rarities as Record<Rarity, { name: string; color: string; dark: string }>;

export const ARENA = balance.arena;
export const RAID = balance.raid;
