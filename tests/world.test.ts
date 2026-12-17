// Dünya haritası ve bot kuralları testleri (HESAP 05). Çalıştırma:  npx tsx --test tests/world.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import type { SaveData } from '../shared/types';
import { BOT_REBUILD_MS, PROTECTED_DAILY_ATTACKS, PROTECTION_MS, defaultExt, type WorldPlot } from '../shared/contract/v3';
import { BOTS, CARD_MAP, REGIONS } from '../shared/rules/data';
import { newSave } from '../shared/save';
import { BLOCK_SIZE, attacksLeftToday, canAttack, canClaimLand, claimLand, landExpansionCost, protectionLeftMs, recordAttack, ringOf, worldPlotAt, worldPlots, worldPlotsAround } from '../shared/world';
import { botFarm } from '../src/sim/bots';

const HOUR = 3600 * 1000;
// Yerel saat: `dayKey` yerel günü kullanır; testler bulundukları saat diliminden bağımsız olsun diye yerel tarih kurulur.
// Gün sınırı artık UTC (shared/liveops/time.ts): test zamanları da UTC ile kurulur, böylece her saat diliminde aynı sonuç
const at = (d: number, h = 12): number => Date.UTC(2026, 11, d, h, 0, 0);
const T0 = at(9);
// Dünya tohumu kayıttaki ext.world.seed'dir (Hesap 01 newSave'e ext ekleyene kadar testte elle kurulur).
const fresh = (seed = 777, createdAt = T0): SaveData => { const s = newSave(createdAt, seed); s.ext = defaultExt(seed); return s; };
const bots = (s: SaveData, now = T0): WorldPlot[] => worldPlots(s, now).filter(p => p.kind === 'bot');

/* ───────────── Harita ───────────── */

test('aynı tohum = aynı harita; farklı tohum farklı yerleşim', () => {
  const a = worldPlots(fresh(5), T0), b = worldPlots(fresh(5), T0 + 5 * HOUR);
  assert.deepEqual(a, b);
  const layout = (s: SaveData): string => JSON.stringify(worldPlots(s, T0).map(p => [p.id, p.kind, p.name]));
  assert.notEqual(layout(fresh(5)), layout(fresh(6)));
  assert.notEqual(layout(fresh(5)), layout(fresh(7)));
});

test('ext yoksa tohum createdAt olur, okuma kaydı değiştirmez; recordAttack ext oluşturur', () => {
  const s = fresh(31, T0);
  delete (s as { ext?: unknown }).ext;
  const before = JSON.stringify(s);
  const noExt = worldPlots(s, T0);
  assert.equal(JSON.stringify(s), before, 'okuma kaydı değiştirmemeli');
  const t = JSON.parse(before) as SaveData;   // ensureExt'in varsayılanı: defaultExt(createdAt >>> 0)
  t.ext = defaultExt(T0 >>> 0);
  assert.deepEqual(noExt, worldPlots(t, T0));
  const id = noExt.find(p => p.kind === 'bot')!.id;
  assert.equal(canAttack(s, id, T0).ok, true);
  assert.equal(JSON.stringify(s), before, 'canAttack kaydı değiştirmemeli');
  recordAttack(s, id, T0);
  assert.equal(s.ext!.world.seed, T0 >>> 0);
  assert.equal(s.ext!.world.attacksToday, 1);
});

test('yapı: 10×10 parsel, her 2×2 mahalle tam, oyuncu merkezde, 10 bot', () => {
  const plots = worldPlots(fresh(), T0);
  assert.equal(plots.length, 100);
  assert.equal(new Set(plots.map(p => p.id)).size, 100);
  const me = plots.filter(p => p.kind === 'me');
  assert.equal(me.length, 1);
  assert.deepEqual([me[0].gx, me[0].gy], [0, 0]);
  assert.equal(ringOf(0, 0), 0);
  const blocks = new Map<string, number>();
  for (const p of plots) { const k = `${Math.floor(p.gx / BLOCK_SIZE)},${Math.floor(p.gy / BLOCK_SIZE)}`; blocks.set(k, (blocks.get(k) ?? 0) + 1); }
  assert.equal(blocks.size, 25);
  assert.ok([...blocks.values()].every(n => n === BLOCK_SIZE * BLOCK_SIZE));
  assert.equal(plots.filter(p => p.kind === 'bot').length, 10);
  assert.ok(plots.some(p => p.kind === 'empty'));
});



test('sonsuz dünya koordinatları aynı tohumda sabit, kamera bölgesi kadar üretilir', () => {
  const s = fresh(991);
  const a = worldPlotAt(s, 120_000, -85_000, T0);
  const b = worldPlotAt(s, 120_000, -85_000, T0);
  assert.deepEqual(a, b);
  const nearby = worldPlotsAround(s, T0, 120_000, -85_000, 4);
  assert.equal(nearby.length, 81);
  assert.ok(nearby.some(p => p.id === a.id));
});

test('bitişik boş dünya arazisi altınla satın alınır ve kayıtlı kalır', () => {
  const s = fresh(992);
  s.res.gold = 100_000;
  const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const target = adjacent.map(([x, y]) => worldPlotAt(s, x, y, T0)).find(p => p.kind === 'empty');
  assert.ok(target, 'başlangıç parselinin en az bir yanı boş olmalı');
  const before = s.res.gold;
  const check = canClaimLand(s, target!.id);
  assert.equal(check.ok, true);
  const bought = claimLand(s, target!.id);
  assert.equal(bought.ok, true);
  assert.equal(s.res.gold, before - check.cost!);
  assert.equal(worldPlotAt(s, target!.gx, target!.gy, T0).kind, 'land');
  assert.equal(landExpansionCost(s), 460);
});

test('oyuncu parseli profilden gelir', () => {
  const s = fresh(); s.profile.name = 'Kral'; s.profile.level = 4; s.res.trophies = 123;
  const me = worldPlots(s, T0).find(p => p.kind === 'me')!;
  assert.deepEqual([me.name, me.level, me.trophies], ['Kral', 4, 123]);
});

test('botlar: 10 farklı isim ve zorluk, id ≤ 24, geçerli botId/avatar, BotFarmSave ile uyumlu', () => {
  for (const seed of [1, 777, 4242424242]) {
    const list = bots(fresh(seed));
    assert.equal(new Set(list.map(p => p.name)).size, 10);
    assert.equal(new Set(list.map(p => `${p.level}:${p.trophies}`)).size, 10, 'her botun zorluğu farklı');
    assert.equal(new Set(list.map(p => p.farm!.id)).size, 10);
    for (const p of list) {
      const f = p.farm!;
      assert.ok(p.id.length <= 24 && f.id.length <= 24, 'id uzun');
      assert.equal(f.id, p.id);
      assert.ok(BOTS.some(b => b.id === f.botId), 'bilinmeyen botId ' + f.botId);
      assert.ok(CARD_MAP[f.avatar]?.kind === 'troop', 'avatar kanonik birlik değil ' + f.avatar);
      assert.equal(f.name, p.name);
      assert.ok(p.name.length > 0 && p.name.length <= 24);
      assert.ok(Number.isInteger(f.power) && f.power >= 1 && f.power <= 5);
      assert.ok(Number.isInteger(f.seed) && f.seed >= 0 && Number.isInteger(f.trophies) && f.trophies >= 0);
      assert.equal(f.power, p.level);
      assert.equal(f.trophies, p.trophies);
      const prof = BOTS.find(b => b.id === f.botId)!;
      assert.ok(f.trophies >= REGIONS[prof.minRegion - 1].minTrophies, `${p.name}: kupa bölge alt sınırının altında`);
      const farm = botFarm(f);   // mevcut baskın akışı: hata vermeden hisar üretmeli
      assert.ok(farm.buildings.some(b => b.kind === 'barn') && farm.lootable > 0);
    }
  }
});

test('dışa doğru zorlaşır: halka halka güç ve kupa azalmaz', () => {
  for (const seed of [1, 2, 3, 99]) {
    const list = bots(fresh(seed));
    const byRing = [0, 1, 2].map(r => list.filter(p => ringOf(p.gx, p.gy) === r));
    assert.deepEqual(byRing.map(r => r.length), [2, 4, 4]);
    for (let r = 0; r < 2; r++) {
      assert.ok(Math.max(...byRing[r].map(p => p.level)) <= Math.min(...byRing[r + 1].map(p => p.level)), `güç, halka ${r}→${r + 1}`);
      assert.ok(Math.max(...byRing[r].map(p => p.trophies)) < Math.min(...byRing[r + 1].map(p => p.trophies)), `kupa, halka ${r}→${r + 1}`);
    }
  }
});

test('worldPlots kaydı değiştirmez', () => {
  const s = fresh(); recordAttack(s, bots(s)[0].id, T0);
  const before = JSON.stringify(s);
  worldPlots(s, T0 + HOUR);
  assert.equal(JSON.stringify(s), before);
});

test('önbellekli düzen dışarı sızmaz: dönen parseller değiştirilse harita bozulmaz', () => {
  const a = worldPlots(fresh(8), T0);
  a[5].name = 'BOZULDU'; (a.find(p => p.farm)!.farm as { power: number }).power = 99;
  const b = worldPlots(fresh(8), T0);
  assert.notEqual(b[5].name, 'BOZULDU');
  assert.ok(b.every(p => !p.farm || p.farm.power <= 5));
});

/* ───────────── Koruma ───────────── */

test('koruma: kayıttan 3 gün; bitince 0; saat geri giderse en çok 3 gün', () => {
  const s = fresh();
  assert.equal(protectionLeftMs(s, T0), PROTECTION_MS);
  assert.equal(protectionLeftMs(s, T0 + HOUR), PROTECTION_MS - HOUR);
  assert.equal(protectionLeftMs(s, T0 + PROTECTION_MS - 1), 1);
  assert.equal(protectionLeftMs(s, T0 + PROTECTION_MS), 0);
  assert.equal(protectionLeftMs(s, T0 + 10 * PROTECTION_MS), 0);
  assert.equal(protectionLeftMs(s, T0 - 5 * HOUR), PROTECTION_MS);
});

/* ───────────── Saldırı kuralları ───────────── */

test('korumadayken saldırılabilir; günde en fazla 3, 4. reddedilir', () => {
  const s = fresh(), list = bots(s);
  for (let i = 0; i < PROTECTED_DAILY_ATTACKS; i++) {
    assert.equal(attacksLeftToday(s, T0), PROTECTED_DAILY_ATTACKS - i);
    assert.deepEqual(canAttack(s, list[i].id, T0 + i * HOUR), { ok: true });
    recordAttack(s, list[i].id, T0 + i * HOUR);
  }
  const r = canAttack(s, list[3].id, T0 + 4 * HOUR);
  assert.equal(r.ok, false);
  assert.match(r.reason!, /günde en fazla 3/);
  assert.equal(attacksLeftToday(s, T0 + 4 * HOUR), 0);
});

test('günlük sayaç ertesi gün sıfırlanır (kontrolde ve kayıtta)', () => {
  const s = fresh(), list = bots(s);
  for (let i = 0; i < 3; i++) recordAttack(s, list[i].id, at(9, 13));
  assert.equal(canAttack(s, list[3].id, at(9, 23)).ok, false);
  const next = at(10, 9);   // ertesi gün, hâlâ korumada
  assert.equal(s.ext!.world.attacksToday, 3);
  assert.equal(attacksLeftToday(s, next), 3);
  assert.equal(canAttack(s, list[3].id, next).ok, true);
  assert.equal(s.ext!.world.attacksToday, 3, 'canAttack kaydı değiştirmemeli');
  recordAttack(s, list[3].id, next);
  assert.equal(s.ext!.world.attacksToday, 1);
  assert.equal(s.ext!.world.day.length > 0, true);
});

test('3. günün sınırı: koruma bitince sınır yok', () => {
  const s = fresh(777, T0), list = bots(s);
  const lastProtected = T0 + PROTECTION_MS - 1, after = T0 + PROTECTION_MS;
  // Koruma son milisaniyede: sayaç dolduysa reddedilir.
  s.ext!.world.day = '';  // temiz başla
  for (let i = 0; i < 3; i++) recordAttack(s, list[i].id, lastProtected - (i + 1) * 1000);
  assert.equal(canAttack(s, list[3].id, lastProtected).ok, false);
  // Koruma bitti: aynı gün, sayaç 3 iken bile saldırılabilir; 10 botun hepsine peş peşe.
  assert.equal(attacksLeftToday(s, after), null);
  for (const p of list.slice(3)) { assert.equal(canAttack(s, p.id, after).ok, true, p.name); recordAttack(s, p.id, after); }
  assert.ok(s.ext!.world.attacksToday >= 10);
});

test('yeniden kurulma: saldırılan bot BOT_REBUILD_MS boyunca saldırılamaz, rebuildUntil görünür', () => {
  const s = fresh(), id = bots(s)[0].id, t = T0 + HOUR;
  recordAttack(s, id, t);
  assert.equal(s.ext!.world.lastAttackAt[id], t);
  const plot = worldPlots(s, t + 1).find(p => p.id === id)!;
  assert.equal(plot.rebuildUntil, t + BOT_REBUILD_MS);
  assert.equal(worldPlots(s, t + 1).filter(p => p.rebuildUntil !== undefined).length, 1);
  const r = canAttack(s, id, t + BOT_REBUILD_MS - 1);
  assert.equal(r.ok, false);
  assert.match(r.reason!, /yeniden kuruyor/);
  // bitiş anı dahil: artık saldırılabilir, rebuildUntil kalkar
  assert.equal(canAttack(s, id, t + BOT_REBUILD_MS).ok, true);
  assert.equal(worldPlots(s, t + BOT_REBUILD_MS).find(p => p.id === id)!.rebuildUntil, undefined);
  // başka bot etkilenmez
  assert.equal(canAttack(s, bots(s)[1].id, t + 1).ok, true);
});

test('koruma bittikten sonra da yeniden kurulma geçerli', () => {
  const s = fresh(), id = bots(s)[0].id, t = T0 + PROTECTION_MS + HOUR;
  recordAttack(s, id, t);
  assert.equal(canAttack(s, id, t + HOUR).ok, false);
  assert.equal(canAttack(s, id, t + BOT_REBUILD_MS).ok, true);
});

test('başarısız kontroller ve geçersiz kayıtlar kaydı değiştirmez; Türkçe neden döner', () => {
  const s = fresh();
  const before = JSON.stringify(s);
  const me = worldPlots(s, T0).find(p => p.kind === 'me')!.id;
  const empty = worldPlots(s, T0).find(p => p.kind === 'empty')!.id;
  for (const id of [me, empty, 'yok', '']) {
    const r = canAttack(s, id, T0);
    assert.equal(r.ok, false);
    assert.ok(r.reason && r.reason.length > 5);
  }
  for (const id of [me, empty, 'yok', '']) recordAttack(s, id, T0);
  assert.equal(JSON.stringify(s), before);
  assert.match(canAttack(s, me, T0).reason!, /Kendi toprağına/);
});

test('kural dosyalarında Date.now() ve Math.random() yok', () => {
  const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'shared', 'world');
  for (const f of readdirSync(dir).filter(n => n.endsWith('.ts'))) {
    const src = readFileSync(join(dir, f), 'utf8');
    assert.ok(!/Date\.now\s*\(/.test(src) && !/Math\.random\s*\(/.test(src), f);
  }
});
