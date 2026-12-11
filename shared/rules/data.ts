// Denge verisine tipli erişim. Tüm sayısal değerler game_balance.json içindedir (sabit yazılmaz).
import balance from '../balance/game_balance.json';
import type {
  AnimalDef, BotProfile, BuildingDef, BuildingKind, CardDef, ChestDef, RegionDef, Rarity, SpellCardDef,
} from '../types';

export const B = balance;
export const MAX_ANIMALS: number = balance.maxAnimalsPerBattle;
export const DECK_SIZE: number = balance.arenaDeckSize;
export const MAX_CARD_LEVEL: number = balance.maxCardLevel;

export const CARDS = balance.cards as unknown as CardDef[];
export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(CARDS.map(c => [c.id, c]));
export const isAnimal = (c: CardDef): c is AnimalDef => c.kind === 'animal';
export const isSpell = (c: CardDef): c is SpellCardDef => c.kind === 'spell';
export const ANIMALS = CARDS.filter(isAnimal);
export const SPELLS = CARDS.filter(isSpell);

export function card(id: string): CardDef {
  const c = CARD_MAP[id];
  if (!c) throw new Error('Bilinmeyen kart: ' + id);
  return c;
}
export const animalDef = (id: string): AnimalDef => {
  const c = card(id);
  if (c.kind !== 'animal') throw new Error('Hayvan değil: ' + id);
  return c;
};
export const spellDef = (id: string): SpellCardDef => {
  const c = card(id);
  if (c.kind !== 'spell') throw new Error('Büyü değil: ' + id);
  return c;
};

export const BUILDINGS = balance.buildings as unknown as BuildingDef[];
export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b])) as Record<BuildingKind, BuildingDef>;
export const REGIONS = balance.regions as unknown as RegionDef[];
export const CHESTS = balance.chests as unknown as ChestDef[];
export const CHEST_MAP: Record<string, ChestDef> = Object.fromEntries(CHESTS.map(c => [c.id, c]));
export const BOTS = balance.bots as unknown as BotProfile[];
export const RARITY_ORDER: Rarity[] = ['normal', 'ender', 'destansi', 'efsanevi', 'ozel'];
export const RARITIES = balance.rarities as Record<Rarity, { name: string; color: string; dark: string }>;

export const ARENA = balance.arena;
export const RAID = balance.raid;
