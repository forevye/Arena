import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../shared/rng';
import { newSave, normalizeSave, migrateLegacy } from '../shared/save';
import { addChest, openChest, rollChest, claimDaily, dailyStatus, ensureQuests, questEvent, claimQuest, applyBattleResult, chestSkipGems, dayKey, claimFreeChest, raidLoot, addXp, xpForNext } from '../shared/rules/progress';
import { build, collect, startUpgrade, tickBuildings, speedUp, upgradeInfo, walletCap, stored } from '../shared/rules/farm';
import { checkArmy, checkDeck, checkDeckArmy } from '../shared/rules/army';
import { B } from '../shared/rules/data';
import type { BattleResult, SaveData } from '../shared/types';

const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const H = 3600 * 1000;

const result = (over: Partial<BattleResult> = {}): BattleResult => ({
  mode: 'arena', outcome: 'win', stars: 0, destruction: 0, durationSec: 120, reason: 'castle',
  opponent: { name: 'Acemi Çiftçi', avatar: 'veilarcher', isBot: true, botId: 'acemi', level: 1, trophies: 0 },
  stats: { cardsPlayed: 8, animalsDeployed: 6, animalsLost: 2, spellsCast: 2, damage: 3000, towersDestroyed: 2, towersLost: 0, energySpent: 30 },
  yourTowers: 0, theirTowers: 3, ...over,
});

test('Sandık içeriği aynı tohumla aynıdır ve kartlar bölgeye göre açılır', () => {
  const s = newSave(T0);
  const a = rollChest(s, 'gold', mulberry32(7));
  const b = rollChest(s, 'gold', mulberry32(7));
  assert.deepEqual(a, b);
  for (const c of a.cards) assert.ok(['dreadguard','sigil_mage','oathknight','veilarcher','bonecaller','plaguealchemist','heal','lightning','haste'].includes(c.id), c.id + ' bölge 1’de olmamalı');
});

test('Sandık açma: hazır değilse mücevherle, yeterli mücevher yoksa olmaz', () => {
  const s = newSave(T0);
  s.chests = [null, null, null, null];
  const slot = addChest(s, 'gold', T0)!;
  assert.ok(slot.readyAt > T0);
  assert.equal(openChest(s, 0, mulberry32(1), T0).ok, false);
  s.res.gems = 0;
  assert.equal(openChest(s, 0, mulberry32(1), T0, true).ok, false);
  s.res.gems = 100;
  const gems = chestSkipGems(slot, T0);
  assert.ok(gems >= 1);
  const r = openChest(s, 0, mulberry32(1), T0, true);
  assert.equal(r.ok, true); assert.equal(s.chests[0], null);
  assert.ok(s.res.gems >= 100 - gems);
});

test('Sandık yuvaları dolunca yeni sandık eklenemez', () => {
  const s = newSave(T0);
  s.chests = s.chests.map((_, i) => ({ uid: 'x' + i, type: 'wood' as const, readyAt: T0 }));
  assert.equal(addChest(s, 'wood', T0), null);
  s.freeChestAt = 0;
  assert.equal(claimFreeChest(s, T0).ok, false);
});

test('Günlük ödül: günde bir, seri devam eder', () => {
  const s = newSave(T0);
  s.chests = [null, null, null, null];
  assert.equal(dailyStatus(s, T0).canClaim, true);
  assert.equal(claimDaily(s, T0).ok, true);
  assert.equal(claimDaily(s, T0 + H).ok, false);
  assert.equal(claimDaily(s, T0 + 24 * H).ok, true);
  assert.equal(s.daily.streak, 2);
  assert.equal(claimDaily(s, T0 + 24 * H + H).ok, false);
  assert.equal(claimDaily(s, T0 + 72 * H).ok, true);
  assert.equal(s.daily.streak, 1, 'seri kopunca başa döner');
});

test('Görevler: günlük yenilenir, ilerler, ödül bir kez alınır', () => {
  const s = newSave(T0);
  s.quests = { day: '', list: [] };
  assert.equal(ensureQuests(s, T0, mulberry32(3)), true);
  assert.equal(s.quests.list.length, B.dailyQuestCount);
  assert.equal(ensureQuests(s, T0 + H, mulberry32(3)), false);
  assert.equal(dayKey(T0 + 30 * H) !== s.quests.day, true);
  const q = s.quests.list[0];
  const def = B.quests.find(d => d.id === q.id)!;
  questEvent(s, def.event as 'battle', def.goal);
  assert.equal(q.progress, def.goal);
  s.chests = [null, null, null, null];
  assert.equal(claimQuest(s, q.id, T0).ok, true);
  assert.equal(claimQuest(s, q.id, T0).ok, false);
});

test('Savaş ödülü: zafer kupa/altın/XP verir, yenilgide kupa 0’ın altına inmez', () => {
  const s = newSave(T0);
  const g0 = s.res.gold;
  const rw = applyBattleResult(s, result(), mulberry32(2), T0);
  assert.ok(rw.gold > 0 && rw.xp > 0);
  assert.equal(s.res.trophies, B.rewards.arena.win.trophies);
  assert.equal(s.res.gold, g0 + rw.gold);
  assert.equal(s.stats.wins, 1);
  const lose = applyBattleResult(s, result({ outcome: 'lose' }), mulberry32(2), T0);
  assert.equal(lose.chest, undefined);
  s.res.trophies = 3;
  applyBattleResult(s, result({ outcome: 'lose' }), mulberry32(2), T0);
  assert.equal(s.res.trophies, 0);
  assert.equal(s.res.bestTrophies, B.rewards.arena.win.trophies);
});

test('Bot ödül sınırı: günlük sınır aşılınca ödüller yarıya iner', () => {
  const s = newSave(T0);
  let last = 0;
  for (let i = 0; i < B.arena.botDailyFullRewardWins + 2; i++) last = applyBattleResult(s, result(), mulberry32(i), T0).gold;
  assert.equal(last, Math.round(Math.round(B.rewards.arena.win.gold * B.rewards.botGoldMult) / 2));
});

test('Baskın ödülü: yıldıza göre kupa, ganimet ve tekrar saldırı cezası', () => {
  const s = newSave(T0);
  const farm = { id: 'f1', power: 2 };
  const full = raidLoot(s, farm, 100, T0);
  assert.ok(full > 0);
  s.raid.cooldowns.f1 = T0 + H;
  assert.equal(raidLoot(s, farm, 100, T0), Math.round(full * B.raid.repeatPenalty));
  const rw = applyBattleResult(s, result({ mode: 'raid', stars: 2, loot: full, destruction: 70 }), mulberry32(4), T0);
  assert.equal(rw.trophies, B.raid.trophyStars[2]);
  assert.equal(rw.gold, full);
  assert.equal(s.stats.stars, 2);
  const zero = applyBattleResult(s, result({ mode: 'raid', outcome: 'lose', stars: 0, loot: 0 }), mulberry32(4), T0);
  assert.equal(zero.gold, 0);
});

test('Savunma testi ödül/kayıp üretmez', () => {
  const s = newSave(T0);
  const snap = JSON.stringify(s.res);
  applyBattleResult(s, result({ mode: 'defense' }), mulberry32(1), T0);
  assert.equal(JSON.stringify(s.res), snap);
  assert.equal(s.stats.battles, 0);
});

test('XP seviye atlatır ve mücevher verir', () => {
  const s = newSave(T0);
  const g = s.res.gems;
  const n = addXp(s, xpForNext(1) + 5);
  assert.equal(n, 1); assert.equal(s.profile.level, 2); assert.equal(s.res.gems, g + B.xp.levelUpGems);
});

test('Üretim: altın tarlası zamanla altın biriktirir, depo dolunca toplanamaz', () => {
  const s = newSave(T0);
  const f = s.farm.buildings.find(b => b.kind === 'goldfield')!;
  assert.equal(Math.floor(stored(f, T0)), 0);
  const cap = (B.buildings.find(b => b.id === 'goldfield')!.levels[0] as { capacity: number }).capacity;
  assert.equal(Math.floor(stored(f, T0 + 100 * H)), cap, 'kapasite üstü birikmez');
  const g = s.res.gold;
  const r = collect(s, f.id, T0 + 100 * H);
  assert.equal(r.ok, true); assert.equal(s.res.gold, g + cap);
  s.res.gold = walletCap(s);
  assert.equal(collect(s, f.id, T0 + 200 * H).ok, false, 'depo dolu');
});

test('Geliştirme: süre, çırak sınırı, hızlandırma', () => {
  const s = newSave(T0);
  s.res.gold = 100000; s.res.gems = 500;
  const field = s.farm.buildings.find(b => b.kind === 'goldfield')!;
  const barn = s.farm.buildings.find(b => b.kind === 'barn')!;
  assert.equal(upgradeInfo(s, field.id).ok, true);
  const info = startUpgrade(s, field.id, T0);
  assert.equal(info.ok, true); assert.ok(field.upgrading);
  assert.equal(startUpgrade(s, field.id, T0).ok, false, 'zaten geliştiriliyor');
  assert.equal(startUpgrade(s, barn.id, T0).ok, true, 'ikinci çırak');
  const tower = s.farm.buildings.find(b => b.kind === 'tower')!;
  assert.equal(upgradeInfo(s, tower.id).ok, false, 'çıraklar meşgul');
  assert.deepEqual(tickBuildings(s, T0 + 1000), []);
  const done = tickBuildings(s, T0 + 10 * 60 * 1000);
  assert.ok(done.includes(field.id)); assert.equal(field.level, 2);
  const sp = speedUp(s, barn.id, T0 + 10 * 60 * 1000);
  if (barn.upgrading) assert.equal(sp.ok, true);
  assert.equal(barn.level, 2);
});

test('Büyük Ahır seviyesi yapı limitlerini ve azami seviyeyi belirler', () => {
  const s = newSave(T0);
  s.res.gold = 1e6;
  assert.equal(build(s, 'lab', 4, 12, 0, T0).ok, false, 'ahır 1: laboratuvar yok');
  assert.equal(build(s, 'tower', 12, 12, 0, T0).ok, false, 'ahır 1: en çok 1 kule (başlangıçta var)');
  s.farm.buildings.find(b => b.kind === 'barn')!.level = 2;
  assert.equal(build(s, 'tower', 12, 12, 0, T0).ok, true, 'ahır 2: 2. kule');
  assert.equal(build(s, 'lab', 3, 12, 0, T0).ok, true, 'ahır 2: laboratuvar açılır');
});

test('Kayıt: bozuk/kötü niyetli veri temizlenir, v1 kaydı göç eder', () => {
  const garbage = normalizeSave({ v: 2, farm: newSave(T0).farm, res: { gold: 1e99, gems: -5, trophies: 'x' }, cards: { dreadguard: { lv: 99, n: -3 }, hack: { lv: 1, n: 1 } }, army: { reserve: { dreadguard: 99, hack: 4, lightning: 3 } }, deck: ['dreadguard', 'dreadguard', 'hack', 'obsidiangolem'] }, T0);
  assert.ok(garbage.res.gold <= 1e9); assert.equal(garbage.res.gems, 0);
  assert.equal(garbage.cards.dreadguard.lv, B.maxCardLevel); assert.equal(garbage.cards.dreadguard.n, 0); assert.equal(garbage.cards.hack, undefined);
  const owned = (id: string) => (garbage.cards[id]?.lv ?? 0) >= 1;
  assert.equal(checkDeck(garbage.deck, owned, true).ok, true);
  assert.equal(checkArmy(garbage.army.reserve, owned).ok, true);
  assert.equal(checkDeckArmy(garbage.deck, garbage.army.reserve).ok, true);

  const legacy = migrateLegacy({ gold: 321, army: { obsidiangolem: 3, dreadguard: 2, nope: 5 } }, T0);
  assert.ok(legacy.res.gold >= 321);
  assert.ok(legacy.cards.obsidiangolem, 'eski ordudaki hayvan koleksiyona eklenir');
  assert.equal(checkDeckArmy(legacy.deck, legacy.army.reserve).ok, true);
  assert.throws(() => normalizeSave(null, T0));
  assert.throws(() => normalizeSave('metin', T0));
});

test('Kayıt gidiş-dönüş (JSON) bozulmaz', () => {
  const s = newSave(T0);
  const again = normalizeSave(JSON.parse(JSON.stringify(s)), T0);
  const strip = (x: SaveData) => JSON.stringify({ ...x, lastSeen: 0, quests: 0 });
  assert.equal(strip(again), strip(s));
});
