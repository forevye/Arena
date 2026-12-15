import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../shared/save';
import { BOTS, BUILDINGS, CARD_MAP } from '../shared/rules/data';
import { mulberry32 } from '../shared/rng';
import { botFarm, botSide, createArenaSim, createRaidSim, generateOpponents } from '../src/sim';
import { SIM_IS_MOCK, createArenaSim as connectedArenaSim, createRaidSim as connectedRaidSim } from '../src/battle/sim-source';
import { arenaProblem, arenaSetup, defenseSetup, pickBot, raidProblem, raidSetup } from '../src/battle/setup';
import { createSettlement } from '../src/battle/settle';
import { registerBattle } from '../src/app/battle-launch';
import { shell } from '../src/app/shell';
import { GOTHIC_BUILDING_NAMES, sceneryLabel } from '../src/art/world';
import type { BattleResult } from '../shared/types';

const testResult = (): BattleResult => ({
  mode: 'arena', outcome: 'win', stars: 0, destruction: 0, durationSec: 180, reason: 'test',
  opponent: { name: 'Test Bot', avatar: 'dreadguard', isBot: true, botId: 'dengeli', level: 1, trophies: 0 },
  stats: { cardsPlayed: 1, animalsDeployed: 1, animalsLost: 0, spellsCast: 0, damage: 25, towersDestroyed: 1, towersLost: 0, energySpent: 3 },
  yourTowers: 0, theirTowers: 1,
});

test('Claude 11 savaş bağlantısı geçici taklit değil, ana simülasyon API’sini kullanır', () => {
  assert.equal(SIM_IS_MOCK, false);
  assert.equal(connectedArenaSim, createArenaSim);
  assert.equal(connectedRaidSim, createRaidSim);
});

test('Claude 11 kayıt kurulumu geçerli Main kaydıyla gerçek arena ve baskın simülasyonlarını başlatır', () => {
  const save = newSave(1_000, 77);
  assert.equal(arenaProblem(save), null);
  assert.equal(raidProblem(save), null);
  const bot = pickBot(save.res.trophies, mulberry32(5));
  const arena = arenaSetup(save, bot, mulberry32(6), botSide);
  const arenaSim = connectedArenaSim(arena);
  assert.equal(arenaSim.phase, 'countdown');
  for (let i = 0; i < 40; i++) arenaSim.step(0.1);
  assert.ok(['fight', 'countdown'].includes(arenaSim.phase));

  const foe = generateOpponents(save, 2_000, mulberry32(8))[0];
  const raid = raidSetup(save, foe, botFarm, botSide);
  const raidSim = connectedRaidSim(raid);
  assert.equal(raidSim.phase, 'deploy');
  assert.ok(raidSim.buildings.length > 0);
  assert.ok(raid.garrison && Object.values(raid.garrison.reserve).reduce((a, b) => a + b, 0) <= 10);
  assert.ok(raidSim.units.some(u => u.team === 1), 'hedef ülkenin garnizon birlikleri gerçek savaş birimi olarak doğmalı');
  assert.ok(raidSim.reserveLeft && Object.values(raidSim.reserveLeft).reduce((a, b) => a + b, 0) <= 10);

  const defense = defenseSetup(save, bot, mulberry32(9), botSide);
  const defenseSim = createRaidSim(defense);
  assert.equal(defense.mode, 'defense');
  assert.equal(defenseSim.phase, 'deploy');
});

test('Savaş sonucu aynı oturumda yalnızca bir kez kayda işlenir', () => {
  const save = newSave(1_000, 99);
  const settle = createSettlement();
  const first = settle(save, testResult(), mulberry32(10), 2_000);
  const afterFirst = JSON.stringify(save);
  const second = settle(save, testResult(), mulberry32(11), 3_000);
  assert.equal(second, first);
  assert.equal(JSON.stringify(save), afterFirst);
  assert.equal(save.stats.battles, 1);
  assert.equal(save.stats.wins, 1);
});

test('Battle opener kayıtları uygulama başlangıcında oluşturulur', () => {
  registerBattle();
  assert.equal(shell.hasOpener('startArena'), true);
  assert.equal(shell.hasOpener('startRaid'), true);
  assert.equal(shell.hasOpener('startDefense'), true);
});

test('Claude 02 Gotik bina adları kanonik, eski dekor anahtarları Gotik ad alır', () => {
  assert.equal(Object.keys(GOTHIC_BUILDING_NAMES).length, BUILDINGS.length);
  assert.equal(GOTHIC_BUILDING_NAMES.barn, 'Lanetli Kale');
  assert.equal(GOTHIC_BUILDING_NAMES.shelter, 'Birlik Kışlası');
  assert.equal(GOTHIC_BUILDING_NAMES.clanhouse, 'Karanlık Klan Salonu');
  assert.equal(sceneryLabel('haystack'), 'Kemik Yığını');
  assert.equal(sceneryLabel('snowman'), 'Kapüşonlu Heykel');
  assert.ok(CARD_MAP.dreadguard);
});
