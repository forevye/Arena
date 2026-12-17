// Kayıttan savaş kurulumu üreten saf işlevler (DOM yok). Simülasyon işlevleri dışarıdan verilir.
import type { ArenaSetup, RaidSetup, SideSetup } from '../sim/types';
import type { BotFarmSave, BotProfile, BuildingInst, SaveData } from '../../shared/types';
import { ARENA, BOTS, CARD_MAP, MAX_TROOPS, RAID } from '../../shared/rules/data';
import { levelOf, owns, regionIndex, regionOf } from '../../shared/rules/cards';
import { attackReserve, checkArmy, checkDeck, checkDeckArmy } from '../../shared/rules/army';
import { farmBounds, footprint, inBuildArea } from '../../shared/rules/farm';
import { garrisonForce, raidForce } from '../../shared/rules/training';
import { hasResearch } from '../../shared/progression';
import { selectedHero } from '../../shared/liveops/heroes';
import { hashStr, mulberry32, type Rng } from '../../shared/rng';

export type BotSideFn = (botId: string, region: number, playerLevels: Record<string, number> | undefined, rng: Rng) => SideSetup;
export type BotFarmFn = (farm: BotFarmSave) => { buildings: BuildingInst[]; lootable: number };

/** Savaşa engel olan durum ve hangi pencerede düzeltileceği. */
export interface Problem { message: string; fix: 'deck' | 'army' }

const nameOf = (id: string): string => CARD_MAP[id]?.name ?? id;

function armyCheck(s: SaveData): Problem | null {
  const army = checkArmy(s.army.reserve, id => owns(s, id));
  if (army.total > MAX_TROOPS) return { message: `Orduda en fazla ${MAX_TROOPS} birlik olabilir.`, fix: 'army' };
  if (!army.ok) return { message: army.errors[0], fix: 'army' };
  return null;
}

export function arenaProblem(s: SaveData): Problem | null {
  const deck = checkDeck(s.deck, id => owns(s, id), true);
  if (!deck.ok) return { message: deck.errors[0], fix: 'deck' };
  const army = armyCheck(s);
  if (army) return army;
  const pair = checkDeckArmy(s.deck, s.army.reserve);
  if (pair.ok) return null;
  if (pair.missing.length) return { message: `${nameOf(pair.missing[0])} destede var ama orduda yok.`, fix: 'army' };
  if (pair.extra.length) return { message: `${nameOf(pair.extra[0])} orduda var ama destede yok.`, fix: 'army' };
  return { message: 'Destede en az bir birlik kartı olmalı.', fix: 'deck' };
}

/** Baskın yalnızca orduyu kullanır (deste gerekmez). */
export function raidProblem(s: SaveData): Problem | null {
  if (!Object.values(attackReserve(s)).some(n => n > 0)) return { message: 'Bütün birliklerin garnizonda. Baskın için en az 1 birliği savunmadan çıkar.', fix: 'army' };
  const army = armyCheck(s);
  if (army) return army;
  if (!Object.values(raidForce(s)).some(n => n > 0)) return { message: 'Eğitilmiş birliğin yok. Savaş Kampı’ndan birlik eğit (ordu hazır değil).', fix: 'army' };
  return null;
}

/** İstenen bot yoksa bölgeye uygun botlardan biri seçilir. */
export function pickBot(trophies: number, rng: Rng, botId?: string): BotProfile {
  const wanted = botId ? BOTS.find(b => b.id === botId) : undefined;
  if (wanted) return wanted;
  const region = regionIndex(trophies);
  const fit = BOTS.filter(b => b.minRegion <= region);
  const pool = fit.length ? fit : BOTS;
  return pool[Math.floor(rng() * pool.length)];
}

const newSeed = (rng: Rng): number => Math.floor(rng() * 4294967296) >>> 0;
const levelsFor = (s: SaveData, ids: readonly string[]): Record<string, number> =>
  Object.fromEntries(ids.map(id => [id, Math.max(1, levelOf(s, id))]));
const towerLevelFor = (region: number): number => ARENA.regionBaseLevel[region - 1] ?? 1;

export function arenaSetup(s: SaveData, bot: BotProfile, rng: Rng, botSide: BotSideFn): ArenaSetup {
  const region = regionIndex(s.res.trophies);
  const player: SideSetup = { name: s.profile.name, deck: [...s.deck], reserve: { ...s.army.reserve }, levels: levelsFor(s, s.deck) };
  return {
    seed: newSeed(rng), theme: regionOf(s.res.trophies).theme, player,
    enemy: botSide(bot.id, region, player.levels, rng), towerLevel: towerLevelFor(region),
  };
}

export function raidSetup(s: SaveData, foe: BotFarmSave, botFarm: BotFarmFn, botSide?: BotSideFn): RaidSetup {
  const base = botFarm(foe);
  const reserve = raidForce(s);   // yalnızca eğitilmiş (hazır) birlikler baskına gider
  const spells = s.raidSpells.filter(id => owns(s, id)).slice(0, RAID.spellSlots);
  const guard = botSide?.(foe.botId, regionIndex(foe.trophies), undefined, mulberry32((foe.seed ^ hashStr('country-garrison')) >>> 0));
  const garrison = guard ? { reserve: { ...guard.reserve }, levels: { ...guard.levels }, levelBase: Math.max(1, foe.power) } : undefined;
  const hero = selectedHero(s);          // seçili kahraman savaşa komutan olarak katılır (yoksa kahramansız)
  return {
    seed: foe.seed >>> 0, theme: regionOf(foe.trophies).theme, mode: 'raid',
    opponent: { name: foe.name, botId: foe.botId, level: foe.power, trophies: foe.trophies, power: foe.power },
    buildings: base.buildings, lootable: base.lootable,
    attacker: { reserve, levels: levelsFor(s, [...Object.keys(reserve), ...spells]), spells, levelBase: 1, ...(hero ? { hero } : {}) },
    ...(garrison ? { garrison } : {}),
  };
}

/**
 * Savaş simülasyonu 16×16'lık ana adada oynanır. Satın alınmış arazilerdeki (ana adanın dışındaki) yapılar bu
 * ızgaraya sığmadığı için savunma testine katılmaz; ekonomi ve yerleşim açısından yine oyuncuya aittir.
 */
export function homeIslandBuildings(s: SaveData): BuildingInst[] {
  const home = farmBounds(s.farm.areaLevel);
  return s.farm.buildings.filter(b => { const f = footprint(b); return inBuildArea(f.x, f.y, f.w, f.d, home); });
}

/** Kendi üssüne bot saldırısı: saldıran ordu bot destesinden gelir; ödül yoktur. */
export function defenseSetup(s: SaveData, bot: BotProfile, rng: Rng, botSide: BotSideFn): RaidSetup {
  const region = regionIndex(s.res.trophies);
  const side = botSide(bot.id, region, undefined, rng);
  const spells = side.deck.filter(id => CARD_MAP[id]?.kind === 'spell').slice(0, RAID.spellSlots);
  const level = towerLevelFor(region);
  const garrisonReserve = garrisonForce(s);   // eğitilmemiş birlik savunmaz
  const garrison = Object.keys(garrisonReserve).length ? { reserve: garrisonReserve, levels: levelsFor(s, Object.keys(garrisonReserve)), levelBase: 1, hpMult: hasResearch(s, 'fortification') ? 1.1 : 1 } : undefined;
  return {
    seed: newSeed(rng), theme: regionOf(s.res.trophies).theme, mode: 'defense',
    opponent: { name: side.name, botId: bot.id, level, trophies: s.res.trophies, power: region },
    // kopya: simülasyon oyuncunun gerçek yapılarını asla değiştiremez
    buildings: JSON.parse(JSON.stringify(homeIslandBuildings(s))) as BuildingInst[], lootable: 0,
    attacker: { reserve: { ...side.reserve }, levels: { ...side.levels }, spells, levelBase: level },
    ...(garrison ? { garrison } : {}),
  };
}
