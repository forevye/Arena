// Canlı işlemler (Geliştirici 3): zaman, kayıt, görevler, başarımlar, geçmiş, etkinlikler, yol haritası.
// Çalıştır: tsx --test tests/liveops.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave, normalizeSave } from '../shared/save';
import { mulberry32 } from '../shared/rng';
import { B } from '../shared/rules/data';
import { build, canPlace, collect, farmBounds, startUpgrade } from '../shared/rules/farm';
import { applyBattleResult, claimQuest, dayKey, ensureQuests, questEvent } from '../shared/rules/progress';
import { addItem, ensureExt, type ItemId } from '../shared/contract/v3';
import { harvest, plant } from '../shared/garden';
import { fulfillOrder, refreshTrade } from '../shared/trade';
import { claimLand, worldPlotAt } from '../shared/world';
import { claimEvent, eventProgress, eventView } from '../shared/progression';
import { ACH_LINES, EVENTS, EXTRA_DAILY, WEEKLY_COUNT, WEEKLY_POOL, EVENT_CLAIM_GRACE_MS } from '../shared/liveops/defs';
import { DAY_MS, leftText, nextDayStart, nextWeekStart, trustedNow, utcDayKey, utcWeekKey, weeklyWindow, windowOpen } from '../shared/liveops/time';
import { ensureLive, cleanLive, defaultLive } from '../shared/liveops/state';
import { liveClock, liveFeed, pickWeekly, syncLive, weeklyDef } from '../shared/liveops/feed';
import { claimWeeklyQuest, dailyQuestViews, weeklyQuestViews } from '../shared/liveops/quests';
import { achievementLines, claimAchievement, claimableAchievements } from '../shared/liveops/achievements';
import { historySummary, recordBattle } from '../shared/liveops/history';
import { claimEventReward, eventViews } from '../shared/liveops/events';
import { markAnnounced, newUnlocks, nextGoal, roadmap, roadmapItems } from '../shared/liveops/roadmap';
import { createSettlement } from '../src/battle/settle';
import type { BattleResult, SaveData } from '../shared/types';

const WED = Date.UTC(2026, 11, 16, 12);          // Çarşamba 12:00 UTC
const MON = Date.UTC(2026, 11, 14);              // Pazartesi 00:00 UTC (haftanın başı)
const FRI = Date.UTC(2026, 11, 18);              // Cuma 00:00 UTC (Fetih Hafta Sonu başlangıcı)
const NEXT_MON = Date.UTC(2026, 11, 21);

function fresh(level = 10, seed = 4242): SaveData {
  const s = newSave(WED, seed);
  s.profile.level = level;
  s.res.gold = 200_000; s.res.essence = 5_000; s.res.gems = 100;
  return s;
}
const live = (s: SaveData) => ensureLive(s);
function adjacentEmpty(s: SaveData): string {
  const coords = new Set<string>(['0,0']);
  for (const id of ensureExt(s).world.ownedLand) {
    const m = /^w(-?\d+)_(-?\d+)$/.exec(id);
    if (m) coords.add(`${Number(m[1])},${Number(m[2])}`);
  }
  for (const key of coords) {
    const [x, y] = key.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (worldPlotAt(s, x + dx, y + dy, WED).kind === 'empty') return `w${x + dx}_${y + dy}`;
  }
  throw new Error('boş komşu arazi yok');
}
const result = (over: Partial<BattleResult> = {}): BattleResult => ({
  mode: 'arena', outcome: 'win', stars: 0, destruction: 0, durationSec: 150, reason: 'Kule yıkıldı',
  opponent: { name: 'Kara Bot', avatar: 'dreadguard', isBot: true, botId: 'dengeli', level: 3, trophies: 120 },
  stats: { cardsPlayed: 10, animalsDeployed: 8, animalsLost: 2, spellsCast: 1, damage: 1000, towersDestroyed: 2, towersLost: 1, energySpent: 30 },
  yourTowers: 1, theirTowers: 2, ...over,
});

/* ───────────── Zaman ───────────── */

test('zaman: gün/hafta anahtarları UTC, hafta Pazartesi 00:00 UTC\'de başlar', () => {
  assert.equal(utcDayKey(Date.UTC(2026, 11, 15, 23, 59, 59, 999)), '2026-12-15');
  assert.equal(utcDayKey(Date.UTC(2026, 11, 16)), '2026-12-16');
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 23, 30)), '2026-12-15', 'dayKey artık UTC (saat dilimine bağlı değil)');
  assert.equal(utcWeekKey(Date.UTC(2026, 11, 20, 23, 59, 59)), '2026-12-14');   // Pazar
  assert.equal(utcWeekKey(NEXT_MON), '2026-12-21');                              // Pazartesi
  assert.equal(nextDayStart(WED), Date.UTC(2026, 11, 17));
  assert.equal(nextWeekStart(WED), NEXT_MON);
  assert.equal(utcDayKey(NaN), '1970-01-01', 'bozuk zaman çökmez');
  assert.equal(utcDayKey(Infinity), '1970-01-01');
  assert.equal(leftText(90 * 60_000), '1sa 30dk');
  assert.equal(leftText(2 * DAY_MS + 3 * 3_600_000), '2g 3sa');
});

test('zaman: pencere başlangıç dahil, bitiş hariç; hafta anahtarı pencere başına tekil', () => {
  const w = weeklyWindow(Date.UTC(2026, 11, 19, 5), 4, 3);       // Cumartesi → Cuma 00:00 – Pazartesi 00:00
  assert.deepEqual([w.key, w.start, w.end], ['2026-12-18', FRI, NEXT_MON]);
  assert.equal(windowOpen(w, FRI - 1), false);
  assert.equal(windowOpen(w, FRI), true);
  assert.equal(windowOpen(w, NEXT_MON - 1), true);
  assert.equal(windowOpen(w, NEXT_MON), false);
});

test('güvenilir saat: sunucu yokken geri alınamaz; sunucu saati esastır ve izi düzeltir', () => {
  const clock = { seen: 0 };
  assert.equal(trustedNow(clock, 5_000), 5_000);
  assert.equal(trustedNow(clock, 4_000), 5_000, 'saat geri sarıldı: eski değer korunur');
  assert.equal(trustedNow(clock, 9_000), 9_000);
  assert.equal(trustedNow(clock, 1, 7_000), 7_000, 'sunucu saati iz değerini aşağı çeker (cihaz ileri alınmıştı)');
  assert.equal(clock.seen, 7_000);
  assert.equal(trustedNow(clock, NaN), 7_000);
});

/* ───────────── Kayıt ───────────── */

test('kayıt: yeni oyunda live var; JSON gidiş-dönüşte aynen korunur', () => {
  const s = fresh();
  questEvent(s, 'battle', 2, WED);
  live(s).history.push({ id: 'b1', t: WED, mode: 'arena', outcome: 'win', stars: 0, destruction: 0, towers: 2, lostTowers: 1, opponent: 'X', oppLevel: 2, oppTrophies: 10, trophies: 8, gold: 64, xp: 30, durationSec: 100 });
  const back = normalizeSave(JSON.parse(JSON.stringify(s)), WED);
  assert.deepEqual(back.live, s.live);
});

test('kayıt: live alanı olmayan eski kayıt güvenli varsayılanla açılır, diğer alanlar bozulmaz', () => {
  const s = fresh();
  s.res.gold = 777;
  const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  delete raw.live;
  const back = normalizeSave(raw, WED);
  assert.equal(back.res.gold, 777);
  assert.deepEqual(back.live, defaultLive());
});

test('kayıt: bozuk/şişirilmiş live temizlenir (ödül ve ilerleme uyduramaz)', () => {
  const evil = JSON.parse(`{
    "clock": {"seen": 1e18}, "weekly": {"week": "çöp", "list": [{"id": "w_win6", "progress": 99, "claimed": true}]},
    "counters": {"harvest": 1e15, "hack": 9, "order": -5, "__proto__": 7},
    "ach": {"castle": 99, "bogus": 1}, "events": {"weekend_conquest": {"period": "2026-12-18", "progress": {"wins": 99, "zzz": 5}, "claimed": "evet"}, "yok": {}},
    "history": [1, null, {"id": "x y", "mode": "arena", "outcome": "win"}, {"id": "ok1", "mode": "raid", "outcome": "lose", "stars": 99, "trophies": -5000, "opponent": "A\\u0000B"}],
    "heroes": {"owned": {"ash_warden": {"lv": 99}, "uydurma": {"lv": 1}}, "selected": "veil_marshal"},
    "seen": {"__proto__": true, "u:ok": true, "bad key!": true}
  }`);
  const out = cleanLive(evil, WED);
  assert.ok(out.clock.seen <= WED + 2 * DAY_MS, 'gelecekteki saat izi sınırlandı');
  assert.equal(out.weekly.week, '', 'geçersiz hafta'); assert.deepEqual(out.weekly.list, []);
  assert.deepEqual(out.counters, { harvest: 1_000_000_000 });
  assert.deepEqual(out.ach, { castle: 3 });
  assert.equal(out.events.weekend_conquest.progress.wins, 3, 'hedef üstüne çıkamaz');
  assert.equal(out.events.weekend_conquest.claimed, false, 'yalnızca gerçek true kabul edilir');
  assert.equal(out.history.length, 1); assert.equal(out.history[0].stars, 3); assert.equal(out.history[0].trophies, -999); assert.equal(out.history[0].opponent, 'AB');
  assert.deepEqual(out.heroes.owned, { ash_warden: { lv: 10 } });
  assert.equal(out.heroes.selected, null, 'sahip olunmayan kahraman seçili olamaz');
  assert.deepEqual(out.seen, { 'u:ok': true });
  assert.equal(({} as Record<string, unknown>).polluted, undefined, 'prototip kirlenmedi');
});

test('kayıt: ek günlük görev kimlikleri yükleme sırasında silinmez', () => {
  const s = fresh();
  s.quests = { day: dayKey(WED), list: [{ id: 'harvest6', progress: 4, claimed: false }, { id: 'play3', progress: 9, claimed: false }, { id: 'yok', progress: 1, claimed: false }] };
  const back = normalizeSave(JSON.parse(JSON.stringify(s)), WED);
  assert.deepEqual(back.quests.list.map(q => [q.id, q.progress]), [['harvest6', 4], ['play3', 3]], 'ilerleme hedefe kırpılır, bilinmeyen görev düşer');
});

/* ───────────── Günlük görevler ───────────── */

test('günlük: ek görevler havuzda; seviye şartlı görev erken seçilmez', () => {
  const seen1 = new Set<string>(), seen2 = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const a = newSave(WED, seed); a.quests = { day: '', list: [] }; a.profile.level = 1; ensureQuests(a, WED, mulberry32(seed)); a.quests.list.forEach(q => seen1.add(q.id));
    const b = newSave(WED, seed); b.quests = { day: '', list: [] }; b.profile.level = 2; ensureQuests(b, WED, mulberry32(seed)); b.quests.list.forEach(q => seen2.add(q.id));
    assert.equal(a.quests.list.length, B.dailyQuestCount);
  }
  for (const d of EXTRA_DAILY.filter(d => !d.minLevel)) assert.ok(seen1.has(d.id), d.id);
  assert.ok(!seen1.has('order1'), 'seviye 1 oyuncuya sipariş görevi verilmez');
  assert.ok(seen2.has('order1'), 'seviye 2 ile açılır');
});

test('günlük: eskiden hiç ilerlemeyen "Mimar" görevi artık yapı geliştirmeyle ilerler; duvar sayılmaz', () => {
  const s = fresh();
  s.quests = { day: dayKey(WED), list: [{ id: 'build1', progress: 0, claimed: false }] };
  let spot: [number, number] | null = null;
  for (let y = 0; y < 40 && !spot; y++) for (let x = 0; x < 40 && !spot; x++) if (canPlace(s.farm.buildings, 'fence', x, y, 0, undefined, farmBounds(s.farm.areaLevel)).ok) spot = [x, y];
  assert.equal(build(s, 'fence', spot![0], spot![1], 0, WED).ok, true);
  assert.equal(s.quests.list[0].progress, 0, 'ucuz duvar görevi şişirmez');
  assert.equal(live(s).counters.buildUpgrade ?? 0, 0);
  const barn = s.farm.buildings.find(b => b.kind === 'barn')!;
  assert.equal(startUpgrade(s, barn.id, WED).ok, true);
  assert.equal(s.quests.list[0].progress, 1);
  assert.equal(live(s).counters.buildUpgrade, 1);
  assert.equal(claimQuest(s, 'build1', WED).ok, true);
  assert.equal(claimQuest(s, 'build1', WED).ok, false, 'ödül bir kez');
});

test('günlük: günlük sıfırlama UTC gün sınırında (23:59:59 → 00:00:00)', () => {
  const s = fresh();
  const before = Date.UTC(2026, 11, 16, 23, 59, 59), after = Date.UTC(2026, 11, 17);
  s.quests = { day: '', list: [] };
  assert.equal(ensureQuests(s, before, mulberry32(1)), true);
  assert.equal(ensureQuests(s, before + 500, mulberry32(2)), false);
  assert.equal(ensureQuests(s, after, mulberry32(3)), true, 'yeni UTC günü: görevler yenilendi');
  assert.equal(s.quests.day, '2026-12-17');
});

/* ───────────── Haftalık görevler ───────────── */

test('haftalık: aynı hafta aynı hesap aynı 3 görev; farklı aileler; kilitli görev seçilmez', () => {
  const s = fresh(10);
  const a = pickWeekly(s, '2026-12-14'), b = pickWeekly(s, '2026-12-14');
  assert.deepEqual(a, b);
  assert.equal(a.length, WEEKLY_COUNT);
  assert.equal(new Set(a.map(q => weeklyDef(q.id)!.family)).size, WEEKLY_COUNT, 'mümkünse farklı aileler');
  const low = newSave(WED, 9); low.profile.level = 1;
  for (let w = 0; w < 40; w++) for (const q of pickWeekly(low, utcWeekKey(MON + w * 7 * DAY_MS))) assert.ok((weeklyDef(q.id)!.minLevel ?? 1) <= 1, q.id);
  const weeks = new Set<string>();
  for (let w = 0; w < 30; w++) weeks.add(pickWeekly(s, utcWeekKey(MON + w * 7 * DAY_MS)).map(q => q.id).join());
  assert.ok(weeks.size > 5, 'haftadan haftaya liste değişir');
});

test('haftalık: Pazartesi 00:00 UTC\'de yenilenir, ilerleme ve alındı durumu sıfırlanır; hafta içinde değişmez', () => {
  const s = fresh();
  syncLive(s, MON + 1000);
  const first = JSON.stringify(live(s).weekly.list.map(q => q.id));
  live(s).weekly.list[0].progress = 1;
  syncLive(s, NEXT_MON - 1);
  assert.equal(live(s).weekly.week, '2026-12-14', 'Pazar 23:59:59: hâlâ aynı hafta');
  assert.equal(live(s).weekly.list[0].progress, 1);
  assert.equal(syncLive(s, NEXT_MON), true, 'Pazartesi 00:00:00: yeni hafta');
  assert.equal(live(s).weekly.week, '2026-12-21');
  assert.ok(live(s).weekly.list.every(q => q.progress === 0 && !q.claimed));
  assert.equal(JSON.stringify(live(s).weekly.list.map(q => q.id)) === first, false, 'yeni hafta yeni liste (bu tohumda)');
});

test('haftalık: ilerleme gerçek oyun olaylarından gelir; tamamlanmadan alınamaz, bir kez alınır', () => {
  const s = fresh();
  syncLive(s, WED);
  live(s).weekly.list = [{ id: 'w_battle12', progress: 0, claimed: false }, { id: 'w_harvest30', progress: 0, claimed: false }, { id: 'w_win6', progress: 0, claimed: false }];
  assert.equal(claimWeeklyQuest(s, 'w_battle12', WED).ok, false);
  const rng = mulberry32(5);
  for (let i = 0; i < 12; i++) applyBattleResult(s, result({ outcome: i < 6 ? 'win' : 'lose' }), rng, WED + i * 60_000);
  const v = weeklyQuestViews(s, WED + 20 * 60_000);
  assert.deepEqual(v.map(q => [q.id, q.progress, q.done]), [['w_battle12', 12, true], ['w_harvest30', 0, false], ['w_win6', 6, true]]);
  const gold = s.res.gold;
  assert.equal(claimWeeklyQuest(s, 'w_battle12', WED + 21 * 60_000).ok, true);
  assert.equal(s.res.gold, gold + 500);
  assert.equal(claimWeeklyQuest(s, 'w_battle12', WED + 22 * 60_000).ok, false, 'ikinci alma yok');
  assert.equal(s.res.gold, gold + 500);
  assert.equal(claimWeeklyQuest(s, 'w_harvest30', WED).ok, false, 'tamamlanmamış');
  assert.equal(claimWeeklyQuest(s, 'olmayan', WED).ok, false);
});

test('haftalık: sandık yuvası doluysa ödül hiç verilmez, yuva açılınca tamamı verilir (kısmi ödül yok)', () => {
  const s = fresh();
  syncLive(s, WED);
  live(s).weekly.list = [{ id: 'w_win6', progress: 6, claimed: false }];
  s.chests = s.chests.map((_, i) => ({ uid: `c${i}`, type: 'wood' as const, readyAt: WED + 1e9 }));
  const gems = s.res.gems;
  const blocked = claimWeeklyQuest(s, 'w_win6', WED);
  assert.equal(blocked.ok, false); assert.match(blocked.reason!, /Sandık/);
  assert.equal(s.res.gems, gems, 'engellenen alımda mücevher verilmez');
  assert.equal(live(s).weekly.list[0].claimed, false);
  s.chests[0] = null;
  assert.equal(claimWeeklyQuest(s, 'w_win6', WED).ok, true);
  assert.equal(s.res.gems, gems + 5);
  assert.equal(s.chests.find(c => c)?.type, 'silver');
});

test('haftalık: ödül altını "altın topla" görevini şişirmez (geri besleme yok)', () => {
  const s = fresh();
  syncLive(s, WED);
  live(s).weekly.list = [{ id: 'w_battle12', progress: 12, claimed: false }, { id: 'w_gold2500', progress: 0, claimed: false }];
  assert.equal(claimWeeklyQuest(s, 'w_battle12', WED).ok, true);
  assert.equal(live(s).weekly.list[1].progress, 0);
});

/* ───────────── Besleme noktaları (gerçek oyun eylemleri) ───────────── */

test('besleme: toplama, hasat, sipariş ve arazi satın alma görev + sayaç + başarımı besler', () => {
  const s = fresh();
  syncLive(s, WED);
  live(s).weekly.list = [
    { id: 'w_harvest30', progress: 0, claimed: false }, { id: 'w_order5', progress: 0, claimed: false }, { id: 'w_land2', progress: 0, claimed: false },
  ];
  s.quests = { day: dayKey(WED), list: [{ id: 'collect3', progress: 0, claimed: false }, { id: 'harvest6', progress: 0, claimed: false }, { id: 'order1', progress: 0, claimed: false }] };

  // toplama
  const mine = s.farm.buildings.find(b => b.kind === 'goldfield')!;
  const wallet = s.res.gold; s.res.gold = 100;              // depo kapasitesi altında kal
  mine.stock = 60; mine.prodAt = WED;
  assert.equal(collect(s, mine.id, WED).ok, true);
  assert.equal(s.quests.list[0].progress, 1);
  assert.equal(live(s).counters.collect, 1);
  s.res.gold = wallet;

  // hasat
  plant(s, 0, 'ash_wheat', WED);
  assert.equal(harvest(s, 0, WED + 60_000).ok, true);
  assert.equal(s.quests.list[1].progress, 1);
  assert.equal(live(s).weekly.list[0].progress, 1);
  assert.equal(live(s).counters.harvest, 1);

  // sipariş
  refreshTrade(s, WED);
  const order = ensureExt(s).trade.orders[0];
  for (const [id, n] of Object.entries(order.need) as [ItemId, number][]) assert.equal(addItem(s, id, n), true);
  assert.equal(fulfillOrder(s, order.id, WED + 1000).ok, true);
  assert.equal(s.quests.list[2].progress, 1);
  assert.equal(live(s).weekly.list[1].progress, 1);
  assert.equal(live(s).counters.order, 1);

  // arazi
  assert.equal(claimLand(s, adjacentEmpty(s)).ok, true);
  assert.equal(live(s).weekly.list[2].progress, 1);
  assert.equal(live(s).counters.landClaim, 1);
});

test('besleme: başarısız eylem (erken hasat) ilerleme vermez', () => {
  const s = fresh();
  plant(s, 0, 'ash_wheat', WED);
  assert.equal(harvest(s, 0, WED + 1000).ok, false);
  assert.equal(live(s).counters.harvest ?? 0, 0);
});

test('besleme: savaş sonucu yeni olayları (arena zaferi, kule, baskın zaferi, yıldız) besler', () => {
  const s = fresh();
  const rng = mulberry32(1);
  applyBattleResult(s, result(), rng, WED);
  applyBattleResult(s, result({ mode: 'raid', stars: 2, destruction: 70, loot: 100, outcome: 'win', stats: { ...result().stats, towersDestroyed: 3, towersLost: 0 } }), rng, WED + 60_000);
  const c = live(s).counters;
  assert.deepEqual([c.battle, c.win, c.arenaWin, c.raidWin, c.stars, c.towers], [2, 2, 1, 1, 2, 5]);
});

/* ───────────── Başarımlar ───────────── */

test('başarım: tanım değişmezleri (artan hedef, sınırlı ödül, benzersiz kimlik, eski başarımlarla çakışmaz)', () => {
  const ids = new Set<string>();
  for (const l of ACH_LINES) {
    assert.ok(!ids.has(l.id)); ids.add(l.id);
    assert.ok(!B.achievements.some(a => a.id === l.id), 'eski başarım kimliğiyle çakışma');
    l.tiers.forEach((t, i) => {
      if (i > 0) assert.ok(t.goal > l.tiers[i - 1].goal, `${l.id}: hedefler artmalı`);
      assert.ok((t.reward.gems ?? 0) <= 60, `${l.id}: kademe başına en çok 60 mücevher`);
      assert.ok(Object.values(t.reward).some(v => (v as number) > 0), 'boş ödül');
    });
  }
  const total = ACH_LINES.reduce((n, l) => n + l.tiers.reduce((m, t) => m + (t.reward.gems ?? 0), 0), 0);
  assert.ok(total <= 900, `toplam başarım mücevheri makul kalmalı (${total})`);
});

test('başarım: kademeler sırayla ve yalnızca bir kez alınır; her çağrı bir kademe verir', () => {
  const s = fresh();
  const barn = s.farm.buildings.find(b => b.kind === 'barn')!;
  assert.equal(claimAchievement(s, 'castle', WED).ok, false, 'Sv.1: kademe yok');
  barn.level = 4;
  const gems = s.res.gems, gold = s.res.gold;
  assert.equal(claimableAchievements(s) >= 3, true);
  assert.equal(claimAchievement(s, 'castle', WED).ok, true);          // Sv.2 → 10 mücevher
  assert.equal(s.res.gems, gems + 10);
  assert.equal(claimAchievement(s, 'castle', WED).ok, true);          // Sv.3 → 20 mücevher + 300 altın
  assert.equal(claimAchievement(s, 'castle', WED).ok, true);          // Sv.4 → 40 mücevher + 800 altın
  assert.equal([s.res.gems - gems, s.res.gold - gold].join(), '70,1100');
  const done = claimAchievement(s, 'castle', WED);
  assert.equal(done.ok, false); assert.match(done.reason!, /kademeleri alındı/);
  assert.equal(s.res.gems - gems, 70, 'dördüncü çağrı hiçbir şey vermez');
  assert.equal(live(s).ach.castle, 3);
  const line = achievementLines(s).find(l => l.id === 'castle')!;
  assert.equal(line.complete, true); assert.equal(line.next, null);
  assert.equal(claimAchievement(s, 'olmayan', WED).ok, false);
  assert.equal(claimAchievement(s, '__proto__', WED).ok, false);
});

test('başarım: değerler kayıttan türetilir ve şişirilemez (duvarlar sayılmaz); sayaçlı hatlar olaydan beslenir', () => {
  const s = fresh();
  const line = (id: string) => achievementLines(s).find(l => l.id === id)!;
  const base = line('builder').value;
  for (let i = 0; i < 30; i++) s.farm.buildings.push({ id: `f${i}`, kind: 'fence', x: i, y: 0, level: 3 });
  assert.equal(line('builder').value, base, 'duvar seviyeleri toplama girmez');
  s.cards.dreadguard.lv = 4;
  assert.ok(line('upgrader').value >= 3);
  assert.equal(line('farmer').value, 0);
  liveFeed(s, 'harvest', 25, WED);
  assert.equal(line('farmer').value, 25); assert.equal(line('farmer').ready, 1);
  liveFeed(s, 'order', 5, WED);
  assert.equal(line('trader').ready, 1);
  assert.equal(claimAchievement(s, 'trader', WED).ok, true);
  assert.equal(claimAchievement(s, 'trader', WED).ok, false, 'sonraki kademe henüz hazır değil');
});

/* ───────────── Savaş geçmişi ───────────── */

test('geçmiş: her savaş tek kez kaydedilir; kayıt gerçek sonuç ve ödülle tutarlı', () => {
  const s = fresh();
  const settle = createSettlement();
  const done = settle(s, result(), mulberry32(3), WED);
  assert.equal(live(s).history.length, 1);
  assert.equal(settle(s, result({ outcome: 'lose' }), mulberry32(4), WED + 1000), done, 'ikinci kapanış aynı sonucu döndürür');
  assert.equal(live(s).history.length, 1, 'çift kayıt yok');
  const h = live(s).history[0];
  assert.deepEqual([h.mode, h.outcome, h.towers, h.lostTowers, h.opponent, h.oppLevel, h.durationSec], ['arena', 'win', 2, 1, 'Kara Bot', 3, 150]);
  assert.equal(h.trophies, done.rewards.trophies); assert.equal(h.gold, done.rewards.gold); assert.equal(h.xp, done.rewards.xp);
  assert.equal(s.res.trophies, h.trophies, 'kupa değişimi kayıtla aynı');
});

test('geçmiş: en fazla 30 kayıt, en yeni başta, kimlikler benzersiz; savunma testi ayrı etiketli ve özetten hariç', () => {
  const s = fresh();
  for (let i = 0; i < 40; i++) createSettlement()(s, result({ outcome: i % 3 === 0 ? 'lose' : 'win' }), mulberry32(i), WED + i * 1000);
  const h = live(s).history;
  assert.equal(h.length, 30);
  assert.equal(new Set(h.map(r => r.id)).size, 30);
  assert.ok(h[0].t > h[29].t, 'en yeni başta');
  const sum = historySummary(s);
  assert.equal(sum.total, 30); assert.equal(sum.wins + sum.losses + sum.draws, 30);
  createSettlement()(s, result({ mode: 'defense' }), mulberry32(1), WED + 99_000);
  assert.equal(live(s).history[0].mode, 'defense');
  assert.equal(live(s).history[0].gold, 0, 'savunma testi ödül vermez');
  assert.equal(live(s).history.length, 30);
  assert.equal(historySummary(s).total, 29, 'savunma testi özete girmez (30 kayıtlık listede 1 yer tutar)');
});

test('geçmiş: aynı milisaniyede bile benzersiz kimlik; baskında kahraman kaydı ve kahraman kullanımı', () => {
  const s = fresh();
  const a = recordBattle(s, result(), { gold: 1, gems: 0, essence: 0, xp: 1, trophies: 1, cards: [] }, WED);
  const b = recordBattle(s, result(), { gold: 1, gems: 0, essence: 0, xp: 1, trophies: 1, cards: [] }, WED);
  assert.notEqual(a.id, b.id);
  const raid = result({ mode: 'raid', stars: 1, destruction: 55, loot: 50 });
  createSettlement({ id: 'f1', power: 2 }, { hero: 'ash_warden' })(s, raid, mulberry32(1), WED + 5000);
  assert.equal(live(s).history[0].hero, 'ash_warden');
  assert.equal(live(s).counters.heroUse, 1);
  createSettlement(undefined, { hero: 'ash_warden' })(s, result(), mulberry32(2), WED + 9000);
  assert.equal(live(s).history[0].hero, undefined, 'arenada kahraman yok');
  assert.equal(live(s).counters.heroUse, 1);
});

/* ───────────── Etkinlikler ───────────── */

const wc = EVENTS[0];
function playWeekend(s: SaveData, at: number): void {
  liveFeed(s, 'arenaWin', 3, at); liveFeed(s, 'stars', 6, at); liveFeed(s, 'towers', 5, at);
}

test('etkinlik: yalnızca pencere içinde ilerler (Cuma 00:00 – Pazartesi 00:00 UTC)', () => {
  const s = fresh();
  liveFeed(s, 'arenaWin', 1, FRI - 1);
  assert.equal(live(s).events[wc.id], undefined, 'başlamadan önce ilerleme yok');
  liveFeed(s, 'arenaWin', 1, FRI);
  assert.equal(live(s).events[wc.id].progress.wins, 1);
  const v = eventViews(s, FRI + 5 * 3_600_000).find(e => e.id === wc.id)!;
  assert.equal(v.status, 'active'); assert.equal(v.leftMs, NEXT_MON - (FRI + 5 * 3_600_000));
  liveFeed(s, 'arenaWin', 1, NEXT_MON - 1);
  assert.equal(live(s).events[wc.id].progress.wins, 2);
  liveFeed(s, 'arenaWin', 1, NEXT_MON);
  assert.equal(live(s).events[wc.id].progress.wins, 2, 'bittikten sonra ilerleme yok');
});

test('etkinlik: hedefler tamamlanınca ödül bir kez verilir; ikinci alma ve tamamlanmamış alma reddedilir', () => {
  const s = fresh();
  liveFeed(s, 'arenaWin', 3, FRI + 1000);
  assert.equal(claimEventReward(s, wc.id, FRI + 2000).ok, false, 'eksik hedef');
  playWeekend(s, FRI + 3000);
  assert.equal(eventViews(s, FRI + 4000).find(e => e.id === wc.id)!.claimable, true);
  const before = { gold: s.res.gold, gems: s.res.gems, essence: s.res.essence };
  const r = claimEventReward(s, wc.id, FRI + 5000);
  assert.deepEqual([r.ok, r.period], [true, '2026-12-18']);
  assert.deepEqual([s.res.gold - before.gold, s.res.gems - before.gems, s.res.essence - before.essence], [900, 15, 25]);
  assert.equal(s.chests.filter(Boolean).some(c => c!.type === 'gold'), true);
  const again = claimEventReward(s, wc.id, FRI + 6000);
  assert.equal(again.ok, false); assert.match(again.reason!, /zaten/);
  assert.equal(s.res.gold - before.gold, 900);
  assert.equal(claimEventReward(s, 'yok', FRI).ok, false);
});

test('etkinlik: bitişten sonra 24 saat ödül süresi; süre dolunca ve yeni oluşumda sıfırlanır', () => {
  const s = fresh();
  playWeekend(s, FRI + 1000);
  const view = (t: number) => eventViews(s, t).find(e => e.id === wc.id)!;
  assert.equal(view(NEXT_MON + 3_600_000).status, 'grace');
  assert.equal(view(NEXT_MON + 3_600_000).claimable, true);
  const late = JSON.parse(JSON.stringify(s)) as SaveData;
  assert.equal(claimEventReward(s, wc.id, NEXT_MON + 12 * 3_600_000).ok, true, 'ödül süresi içinde alınır');
  assert.equal(claimEventReward(late, wc.id, NEXT_MON + EVENT_CLAIM_GRACE_MS).ok, false, 'süre doldu');
  assert.equal(view(NEXT_MON + 2 * DAY_MS).status, 'upcoming');
  // bir sonraki Cuma: yeni oluşum, ilerleme ve alındı durumu sıfır
  const nextFri = FRI + 7 * DAY_MS;
  liveFeed(s, 'arenaWin', 1, nextFri + 10);
  assert.deepEqual([live(s).events[wc.id].period, live(s).events[wc.id].claimed, live(s).events[wc.id].progress.wins], ['2026-12-25', false, 1]);
});

test('etkinlik: saat geri sarılınca ödül yeniden açılmaz (geri alınamaz güvenilir saat)', () => {
  const s = fresh();
  playWeekend(s, FRI + 1000);
  assert.equal(claimEventReward(s, wc.id, FRI + 2000).ok, true);
  // oyuncu cihaz saatini bir önceki haftanın Cuma'sına çeker
  const rewound = FRI - 7 * DAY_MS + 1000;
  liveFeed(s, 'arenaWin', 3, rewound);
  assert.equal(live(s).events[wc.id].period, '2026-12-18', 'dönem değişmedi');
  assert.equal(live(s).events[wc.id].claimed, true);
  assert.equal(claimEventReward(s, wc.id, rewound).ok, false);
  assert.equal(liveClock(s, rewound), FRI + 2000 > live(s).clock.seen ? FRI + 2000 : live(s).clock.seen, 'saat izi geri gitmez');
});

test('etkinlik: seviye şartı; Bereket Festivali aynı ekranda ve eski kayıtla uyumlu', () => {
  const low = fresh(1);
  const v = eventViews(low, FRI + 1000);
  assert.equal(v.find(e => e.id === wc.id)!.status, 'locked');
  liveFeed(low, 'arenaWin', 3, FRI + 1000);
  assert.equal(live(low).events[wc.id], undefined, 'kilitliyken ilerleme yok');
  assert.equal(claimEventReward(low, wc.id, FRI + 2000).ok, false);

  const s = fresh();
  const festival = eventViews(s, WED).find(e => e.source === 'harvest')!;
  assert.deepEqual([festival.status, festival.claimed, festival.objectives.length], ['active', false, 5]);
  for (const o of eventView(s, WED).event.objectives) eventProgress(s, o.key, o.goal, WED);
  assert.equal(eventViews(s, WED).find(e => e.source === 'harvest')!.claimable, true);
  assert.equal(claimEventReward(s, festival.id, WED).ok, true);
  assert.equal(eventView(s, WED).claimed, true, 'eski sistemde de alındı');
  assert.equal(claimEvent(s, WED).ok, false);
  assert.equal(claimEventReward(s, festival.id, WED).ok, false);
});

/* ───────────── Yol haritası ───────────── */

test('yol haritası: kilitler mevcut kurallardan okunur (bölge kupası, kale seviyesi, oyuncu seviyesi)', () => {
  const s = fresh(1);
  const items = roadmapItems(s);
  const get = (id: string) => items.find(i => i.id === id)!;
  assert.deepEqual([get('region:2').need, get('region:2').goal, get('region:2').unlocked], ['300 kupa', 300, false]);
  assert.match(get('region:2').desc, /Cehennem Celladı/);
  assert.deepEqual([get('building:lab').need, get('building:lab').goal], ['Lanetli Kale 2. seviye', 2]);
  assert.deepEqual([get('building:clanhouse').goal, get('research:crop_science').goal, get('crop:bone_pumpkin').goal], [2, 3, 2]);
  s.profile.level = 5; s.res.bestTrophies = 800;
  const after = roadmapItems(s);
  assert.equal(after.find(i => i.id === 'region:3')!.unlocked, true);
  assert.equal(after.find(i => i.id === 'research:mechanization')!.unlocked, true);
  assert.equal(after.find(i => i.id === 'research:trade_network')!.unlocked, false);
});

test('yol haritası: sıradaki hedef en yakın açılmamış koşuldur', () => {
  const s = fresh(1);
  const barn = s.farm.buildings.find(b => b.kind === 'barn')!;
  barn.level = 2;
  s.profile.level = 3; s.res.bestTrophies = 290;
  const next = nextGoal(roadmapItems(s))!;
  assert.equal(next.id, 'region:2', '290/300 kupa en yakın hedef');
  s.res.bestTrophies = 0;
  assert.notEqual(nextGoal(roadmapItems(s))!.id, 'region:2');
  const full = fresh(30); full.res.bestTrophies = 5000; barn.level = 4;
  full.farm.buildings.find(b => b.kind === 'barn')!.level = 4;
  assert.equal(nextGoal(roadmapItems(full)), null, 'her şey açıkken hedef yok');
  const r = roadmap(s);
  assert.equal(r.region.id, 1); assert.deepEqual(r.region.next, { name: 'Kızıl Bozkır', minTrophies: 300 });
  assert.equal(r.xpNext > 0, true);
});

test('yol haritası: yeni açılan içerik yalnızca bir kez duyurulur; eski oyuncuya geçmiş için bildirim yağmaz', () => {
  const s = fresh(6);
  assert.deepEqual(newUnlocks(s), [], 'ilk çağrı: mevcut açıklar sessizce görüldü sayılır');
  assert.deepEqual(newUnlocks(s), []);
  s.profile.level = 7;
  const fresh1 = newUnlocks(s);
  assert.ok(fresh1.some(i => i.id === 'research:fortification'), 'seviye 7 ile Tahkimat açıldı');
  assert.ok(fresh1.some(i => i.id === 'crop:shadow_grape'));
  markAnnounced(s, fresh1);
  assert.deepEqual(newUnlocks(s), [], 'bir kez duyuruldu');
  s.res.bestTrophies = 300;
  assert.deepEqual(newUnlocks(s).map(i => i.id), ['region:2']);
  const back = normalizeSave(JSON.parse(JSON.stringify(s)), WED);
  assert.deepEqual(newUnlocks(back).map(i => i.id), ['region:2'], 'duyuru durumu kayıtla birlikte saklanır');
});

test('canlı işlemler: görev havuzu ve etkinlik tanımları tutarlı', () => {
  for (const d of WEEKLY_POOL) { assert.ok(d.goal > 0); assert.ok(d.family); }
  assert.equal(new Set(WEEKLY_POOL.map(d => d.id)).size, WEEKLY_POOL.length);
  for (const d of [...EXTRA_DAILY, ...WEEKLY_POOL]) assert.ok(!B.quests.some(q => q.id === d.id), d.id);
  for (const e of EVENTS) { assert.ok(e.days >= 1 && e.days <= 7); assert.ok(e.dayOffset >= 0 && e.dayOffset + e.days <= 7, 'pencere haftayı aşmaz'); }
  assert.equal(dailyQuestViews(fresh()).length, B.dailyQuestCount);
});
