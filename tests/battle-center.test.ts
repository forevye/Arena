// Savaş Merkezi (src/screens/battle) — saf görünüm modeli ve çift ödül koruması testleri.
// Çalıştırma: `npx tsx tests/battle-center.test.ts` (tests/run.ts'e `import './battle-center.test';` eklenince `npm test` ile de çalışır).
import test from 'node:test';
import assert from 'node:assert/strict';
import type { BattleResult, BotFarmSave, Rewards } from '../shared/types';
import { newSave } from '../shared/save';
import { mulberry32 } from '../shared/rng';
import { B, REGIONS } from '../shared/rules/data';
import { addChest, applyBattleResult, claimDaily, claimFreeChest, claimQuest, openChest } from '../shared/rules/progress';
import {
  ARMY_CAP, Lock, SeenSet, achievementViews, arenaReadiness, botLimit, chestInfo, chestSlotViews, claimableQuestCount, dailyView,
  findOpponentFor, freeChestView, opponentViews, questViews, raidReadiness, regionProgress, resultView, rewardParts, secondsToDayEnd, winRate,
} from '../src/screens/battle/pure';
import { achievementName, botName, questName, regionName, regionTag, roman } from '../src/screens/battle/lore';

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const fresh = () => newSave(NOW, 7);

const opp = (over: Partial<BotFarmSave> = {}): BotFarmSave => ({ id: 'f1', botId: 'acemi', name: 'Acemi Çiftçi', avatar: 'veilarcher', seed: 5, power: 3, trophies: 120, ...over });
const result = (over: Partial<BattleResult> = {}): BattleResult => ({
  mode: 'arena', outcome: 'win', stars: 0, destruction: 0, durationSec: 150, reason: 'Kale düştü.',
  opponent: { name: 'Acemi Çiftçi', avatar: 'veilarcher', isBot: true, botId: 'acemi', level: 2, trophies: 40 },
  stats: { cardsPlayed: 12, animalsDeployed: 7, animalsLost: 3, spellsCast: 2, damage: 4321.6, towersDestroyed: 2, towersLost: 1, energySpent: 0 },
  yourTowers: 1, theirTowers: 2, ...over,
});
const rewards = (over: Partial<Rewards> = {}): Rewards => ({ gold: 64, gems: 0, essence: 0, xp: 30, trophies: 14, cards: [], ...over });

/* ── Ad katmanı ── */
test('lore: eski çiftlik adları temalı adla değişir, temalı veri aynen geçer', () => {
  assert.equal(regionName({ id: 1, name: 'Yeşil Çayırlar' }), 'Küllü Vadi');
  assert.equal(regionName({ id: 5, name: 'Büyük Hayvan Krallığı' }), 'Obsidyen Krallık');
  assert.equal(regionName({ id: 2, name: 'Kızıl Dağlar' }), 'Kızıl Dağlar');            // veri temalıysa veri kazanır
  assert.equal(regionTag({ id: 3, name: 'Vahşi Orman', desc: 'Zebra, tilki ve ayı.' }), 'Dallar fısıldar, gölgeler pusu kurar.');
  assert.equal(regionTag({ id: 3, name: 'Karanlık Orman', desc: 'Özgün açıklama.' }), 'Özgün açıklama.');
  assert.equal(botName('acemi', 'Acemi Çiftçi'), 'Çırak Nöbetçi');
  assert.equal(botName('usta', ''), 'Hisar Ustası');
  assert.equal(botName('usta', 'Gece Nöbetçisi'), 'Gece Nöbetçisi');
  assert.equal(botName('yok', ''), 'Bilinmeyen Rakip');
  assert.equal(achievementName({ id: 'win50', name: 'Efsane Çiftçi' }), 'Efsane Savaş Ağası');
  assert.equal(achievementName({ id: 'win1', name: 'İlk Zafer' }), 'İlk Zafer');
  assert.equal(questName({ id: 'gold500', name: 'Hasat Zamanı' }), 'Hazine Avı');
  assert.equal(roman(3), 'III');
});
test('lore: veri bölge adlarının hiçbiri kullanıcıya çiftlik terimi olarak ulaşmaz', () => {
  const bad = /çiftlik|çiftçi|hayvan|tarla|çayır|keçi|domuz|tavuk/i;
  for (const r of REGIONS) { assert.ok(!bad.test(regionName(r)), regionName(r)); assert.ok(!bad.test(regionTag(r)), regionTag(r)); }
  for (const a of B.achievements) assert.ok(!bad.test(achievementName(a)), achievementName(a));
  for (const q of B.quests) assert.ok(!bad.test(questName(q)), questName(q));
});

/* ── Bölge / kupa ── */
test('regionProgress: bölge sınırları, ilerleme oranı ve son bölge', () => {
  const p0 = regionProgress(0);
  assert.equal(p0.region.id, 1); assert.equal(p0.next?.id, 2); assert.equal(p0.frac, 0); assert.equal(p0.remaining, 300);
  const p1 = regionProgress(150);
  assert.equal(p1.frac, 0.5); assert.equal(p1.remaining, 150);
  const p2 = regionProgress(300);
  assert.equal(p2.region.id, 2); assert.equal(p2.frac, 0);
  const last = regionProgress(99999);
  assert.equal(last.region.id, REGIONS.length); assert.equal(last.next, null); assert.equal(last.frac, 1); assert.equal(last.remaining, 0); assert.equal(last.nextName, null);
  assert.equal(regionProgress(-50).region.id, 1);
});
test('botLimit ve winRate günlük sınırı/oranı doğru gösterir', () => {
  const s = fresh();
  assert.deepEqual(botLimit(s, NOW), { wins: 0, limit: B.arena.botDailyFullRewardWins, over: false });
  s.botWins = { day: '2026-12-12', n: B.arena.botDailyFullRewardWins };
  assert.equal(botLimit(s, NOW).over, true);
  s.botWins = { day: '2026-12-11', n: 99 };                                              // dünün sayısı bugüne taşınmaz
  assert.equal(botLimit(s, NOW).wins, 0);
  s.stats.battles = 8; s.stats.wins = 3;
  assert.equal(winRate(s), 38);
  assert.equal(winRate(fresh()), 0);
});

/* ── Savaşa hazırlık ── */
test('arenaReadiness: başlangıç kaydı hazır; eksik deste / ordu doğru yere yönlendirilir', () => {
  const s = fresh();
  const ok = arenaReadiness(s);
  assert.equal(ok.ok, true); assert.equal(ok.fix, null); assert.equal(ok.deckCount, ok.deckSize); assert.equal(ok.armyCount, 10); assert.equal(ok.armyCap, ARMY_CAP);
  const noDeck = fresh(); noDeck.deck = noDeck.deck.slice(0, 5);
  const r1 = arenaReadiness(noDeck);
  assert.equal(r1.ok, false); assert.equal(r1.fix, 'deck'); assert.ok(r1.errors.length > 0);
  const noArmy = fresh(); noArmy.army.reserve = {};
  const r2 = arenaReadiness(noArmy);
  assert.equal(r2.ok, false); assert.equal(r2.fix, 'army');
  const tooMany = fresh(); tooMany.army.reserve = { ...tooMany.army.reserve, goat: 20 };
  assert.equal(arenaReadiness(tooMany).fix, 'army');
});
test('raidReadiness: boş ordu ile baskın başlatılamaz', () => {
  assert.equal(raidReadiness(fresh()).ok, true);
  const s = fresh(); s.army.reserve = {};
  const r = raidReadiness(s);
  assert.equal(r.ok, false); assert.equal(r.fix, 'army'); assert.match(r.errors[0], /birlik/);
});

/* ── Sandıklar ── */
test('chestSlotViews / freeChestView: boş, kilitli, hazır durumları ve mücevher bedeli', () => {
  const s = fresh();
  let v = chestSlotViews(s, NOW);
  assert.equal(v.length, B.chestSlots);
  assert.deepEqual(v.map(x => x.state), ['ready', 'ready', 'empty', 'empty']);
  assert.equal(v[0].gemCost, 0);
  const slot = addChest(s, 'silver', NOW)!;
  v = chestSlotViews(s, NOW);
  assert.equal(v[2].state, 'locked'); assert.equal(v[2].type, 'silver'); assert.equal(v[2].remainingSec, 180); assert.equal(v[2].gemCost, 3);
  assert.equal(chestSlotViews(s, slot.readyAt)[2].state, 'ready');
  const f = freeChestView(s, NOW);
  assert.equal(f.ready, false); assert.equal(f.remainingSec, 15 * 60); assert.equal(f.slotFree, true);
  assert.equal(freeChestView(s, NOW + 15 * 60 * 1000).ready, true);
});
test('chestInfo: olasılıklar merkezi tanımdan gelir ve oyuncuya gösterilebilir', () => {
  const g = chestInfo('gold')!;
  assert.equal(g.rolls, 6); assert.deepEqual(g.odds.map(o => o.rarity), ['normal', 'ender', 'destansi']);
  assert.equal(g.odds.reduce((a, o) => a + o.pct, 0), 100);
  assert.equal(chestInfo('legend')!.guaranteed, 'destansi');
  assert.equal(chestInfo('yok' as never), null);
});

/* ── Günlük ödül ── */
test('dailyView: bugün vurgusu, alınmış günler ve sandık yuvası engeli', () => {
  const s = fresh();
  let d = dailyView(s, NOW);
  assert.equal(d.canClaim, true); assert.equal(d.day, 0); assert.equal(d.days.length, 7);
  assert.deepEqual(d.days.map(x => x.state), ['today', 'upcoming', 'upcoming', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
  assert.equal(claimDaily(s, NOW).ok, true);
  d = dailyView(s, NOW);
  assert.equal(d.canClaim, false); assert.deepEqual(d.days.map(x => x.state).slice(0, 2), ['claimed', 'upcoming']);
  d = dailyView(s, NOW + 86400000);                                                       // ertesi gün: gün 2 bugün
  assert.equal(d.canClaim, true); assert.equal(d.day, 1); assert.deepEqual(d.days.map(x => x.state).slice(0, 3), ['claimed', 'today', 'upcoming']);
  assert.equal(d.days[1].reward[0].kind, 'chest');
  for (let i = 0; i < s.chests.length; i++) if (!s.chests[i]) addChest(s, 'wood', NOW, true);   // yuvalar dolu
  assert.equal(dailyView(s, NOW + 86400000).blockedByChestSlots, true);
});
test('secondsToDayEnd: yerel gece yarısına kalan süre gün sınırları içinde', () => {
  const v = secondsToDayEnd(NOW);
  assert.ok(v > 0 && v <= 25 * 3600, String(v));
});

/* ── Görevler / başarımlar ── */
test('questViews: ilerleme, tamamlanma ve sandık yuvası engeli', () => {
  const s = fresh();
  const q = questViews(s);
  assert.equal(q.length, B.dailyQuestCount);
  assert.ok(q.every(x => !x.done && !x.claimed && x.frac === 0));
  assert.equal(claimableQuestCount(s), 0);
  const first = s.quests.list[0]; const def = B.quests.find(d => d.id === first.id)!;
  first.progress = def.goal + 5;
  const q2 = questViews(s)[0];
  assert.equal(q2.done, true); assert.equal(q2.progress, def.goal); assert.equal(q2.frac, 1);
  assert.equal(claimableQuestCount(s), 1);
  // sandık ödüllü görevde yuvalar doluysa engel bayrağı
  const withChest = fresh();
  const target = withChest.quests.list[0];
  target.id = 'win2'; target.progress = 2;
  for (let i = 0; i < withChest.chests.length; i++) if (!withChest.chests[i]) addChest(withChest, 'wood', NOW, true);
  assert.equal(questViews(withChest)[0].blockedByChestSlots, true);
});
test('achievementViews: tamamlanan, bekleyen ve devam eden başarımlar', () => {
  const s = fresh();
  s.stats.wins = 12; s.achievements.win1 = true;
  const a = achievementViews(s);
  const win1 = a.find(x => x.id === 'win1')!, win10 = a.find(x => x.id === 'win10')!, win50 = a.find(x => x.id === 'win50')!;
  assert.equal(win1.done, true); assert.equal(win10.done, false); assert.equal(win10.pending, true); assert.equal(win50.pending, false);
  assert.equal(win50.value, 12); assert.ok(win50.frac > 0.2 && win50.frac < 0.3);
  assert.equal(rewardParts({ gold: 5, chest: 'wood' }).length, 2);
});

/* ── Rakipler ── */
test('opponentViews: ganimet tahmini raidLoot ile gelir, tekrar saldırı cezası gösterilir, en çok 4 rakip', () => {
  const s = fresh();
  s.raid.opponents = [opp(), opp({ id: 'f2', botId: 'usta', name: 'Usta Çiftçi', power: 5 }), opp({ id: 'f3' }), opp({ id: 'f4' }), opp({ id: 'f5' })];
  const v = opponentViews(s, NOW);
  assert.equal(v.length, 4);
  assert.equal(v[0].name, 'Çırak Nöbetçi'); assert.equal(v[1].name, 'Hisar Ustası');
  assert.equal(v[0].lootMax, Math.round(B.raid.lootBase * Math.pow(3, B.raid.lootPow) * B.raid.lootPct));
  assert.equal(v[0].lootHalf, Math.round(v[0].lootMax * B.raid.starPct / 100));
  assert.ok(v[1].lootMax > v[0].lootMax);
  assert.equal(v[0].penalty, false);
  s.raid.cooldowns.f1 = NOW + 600_000;
  const p = opponentViews(s, NOW)[0];
  assert.equal(p.penalty, true); assert.equal(p.penaltyLeftSec, 600); assert.equal(p.lootMax, Math.round(v[0].lootMax * B.raid.repeatPenalty));
  assert.equal(findOpponentFor(s, { name: 'Çırak Nöbetçi', botId: 'acemi' })?.id, 'f1');
  assert.equal(findOpponentFor(s, { name: 'Acemi Çiftçi', botId: 'acemi' })?.id, 'f1');
  assert.equal(findOpponentFor(s, { name: 'Başka', botId: 'yok' }), null);
});

/* ── Sonuç ekranı ── */
test('resultView: arena zaferi — taç, ödül satırları, sandık, seviye ve bölge geçişi', () => {
  const v = resultView(result(), rewards({ chest: 'silver', levelUp: 4 }), 310);          // 296 → 310: 2. bölgeye geçti
  assert.equal(v.tone, 'win'); assert.equal(v.title, 'ZAFER'); assert.equal(v.mode, 'arena');
  assert.deepEqual(v.crowns, { mine: 2, theirs: 1 }); assert.equal(v.stars, null); assert.equal(v.loot, null);
  assert.deepEqual(v.lines.map(l => l.key), ['gold', 'xp', 'trophies']);
  assert.equal(v.chest, 'silver'); assert.equal(v.levelUp, 4); assert.equal(v.chestLost, false);
  assert.deepEqual(v.regionChange, { fromName: REGIONS[0].name, toName: REGIONS[1].name, up: true });
  assert.equal(v.stats.find(s => s.key === 'damage')!.value, 4322);
  assert.equal(v.opponent.name, 'Çırak Nöbetçi'); assert.equal(v.opponent.isBot, true);
  assert.equal(v.rewardsMissing, false);
});
test('resultView: yenilgi/beraberlik, kayıp sandık ve bot sınırı notu', () => {
  const lose = resultView(result({ outcome: 'lose' }), rewards({ gold: 16, xp: 10, trophies: -8, chestLost: true, note: 'Günlük bot ödül sınırı aşıldı.' }), 294);   // 302 → 294: 2. bölgeden düştü
  assert.equal(lose.tone, 'lose'); assert.equal(lose.title, 'YENİLGİ');
  assert.equal(lose.lines.find(l => l.key === 'trophies')!.n, -8);
  assert.equal(lose.chestLost, true); assert.equal(lose.note, 'Günlük bot ödül sınırı aşıldı.');
  assert.deepEqual(lose.regionChange, { fromName: REGIONS[1].name, toName: REGIONS[0].name, up: false });
  const draw = resultView(result({ outcome: 'draw' }), rewards({ trophies: 0 }), 100);
  assert.equal(draw.title, 'BERABERLİK'); assert.ok(!draw.lines.some(l => l.key === 'trophies')); assert.equal(draw.regionChange, null);
});
test('resultView: baskın yıldız/ganimet/yıkım ve savunma denemesi tarafsız başlık', () => {
  const raid = resultView(result({ mode: 'raid', stars: 2, destruction: 64, loot: 180.4, stats: { ...result().stats } }), rewards({ gold: 180 }), 50);
  assert.equal(raid.stars, 2); assert.equal(raid.destruction, 64); assert.equal(raid.loot, 180); assert.equal(raid.crowns, null);
  assert.deepEqual(raid.stats.slice(0, 2).map(s => [s.key, s.value, s.unit]), [['destruction', 64, 'pct'], ['loot', 180, 'num']]);
  const def = resultView(result({ mode: 'defense', outcome: 'lose', destruction: 41 }), rewards({ gold: 0, xp: 0, trophies: 0, note: 'Savunma testi: ödül ya da kayıp yok.' }), 50);
  assert.equal(def.title, 'SAVUNMA DENEMESİ'); assert.equal(def.stars, null); assert.equal(def.lines.length, 0); assert.equal(def.destruction, 41);
  assert.equal(def.stats.length, 3);
});
test('resultView: ödül bilgisi yoksa bayrak kalkar ve hiçbir satır uydurulmaz', () => {
  const v = resultView(result(), undefined, 100);
  assert.equal(v.rewardsMissing, true); assert.equal(v.lines.length, 0); assert.equal(v.chest, null); assert.equal(v.regionChange, null);
});

/* ── Çift ödül koruması ── */
test('SeenSet: aynı sonuç nesnesi ikinci kez gösterilmez; farklı sonuç gösterilir', () => {
  const seen = new SeenSet(); const a = result(); const b = result();
  assert.equal(seen.first(a), true); assert.equal(seen.first(a), false); assert.equal(seen.first(b), true);
});
test('Lock: aynı anahtar tutulurken ikinci işlem başlamaz; bırakınca yeniden alınır; bırakma tekrarlanabilir', () => {
  const lock = new Lock();
  const r1 = lock.acquire('chest:a')!;
  assert.equal(lock.acquire('chest:a'), null); assert.ok(lock.acquire('chest:b'));
  r1(); r1();
  assert.ok(lock.acquire('chest:a'));
});
test('Kural sözleşmesi: ekranların çağırdığı talep/açma işlemleri ödülü bir kez verir', () => {
  const s = fresh(); const rng = mulberry32(3);
  const g0 = s.res.gold;
  assert.equal(claimDaily(s, NOW).ok, true); assert.equal(claimDaily(s, NOW).ok, false); assert.equal(s.res.gold, g0 + 100);
  const q = s.quests.list[0]; q.progress = 999;
  const gold = s.res.gold, gems = s.res.gems, chests = s.chests.filter(Boolean).length;
  assert.equal(claimQuest(s, q.id, NOW).ok, true); assert.equal(claimQuest(s, q.id, NOW).ok, false);
  const def = B.quests.find(d => d.id === q.id)!.reward as { gold?: number; gems?: number; chest?: string };
  assert.equal(s.res.gold, gold + (def.gold ?? 0)); assert.equal(s.res.gems, gems + (def.gems ?? 0)); assert.equal(s.chests.filter(Boolean).length, chests + (def.chest ? 1 : 0));
  const before = { ...s.res }; const n = s.chests.filter(Boolean).length;
  const o1 = openChest(s, 0, rng, NOW), o2 = openChest(s, 0, rng, NOW);
  assert.equal(o1.ok, true); assert.equal(o2.ok, false); assert.equal(s.chests.filter(Boolean).length, n - 1);
  assert.ok(s.res.gold >= before.gold);
  const free = fresh();
  assert.equal(claimFreeChest(free, NOW + 16 * 60 * 1000).ok, true); assert.equal(claimFreeChest(free, NOW + 16 * 60 * 1000).ok, false);
});
test('Sonuç ekranı kaydı DEĞİŞTİRMEZ: resultView saf, ödül yalnızca applyBattleResult ile ve bir kez uygulanır', () => {
  const s = fresh(); const rng = mulberry32(11);
  const snapshot = JSON.stringify(s);
  const r = result();
  const rw = applyBattleResult(s, r, rng, NOW);
  const afterApply = JSON.stringify(s);
  assert.notEqual(snapshot, afterApply);
  resultView(r, rw, s.res.trophies); resultView(r, rw, s.res.trophies);                  // görünüm hesabı kaydı etkilemez
  assert.equal(JSON.stringify(s), afterApply);
});
