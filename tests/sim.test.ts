import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botFarm, botSide, createArenaSim, createRaidSim, generateOpponents, type ArenaEvent, type ArenaSetup, type ArenaSim, type RaidSetup, type RaidSim, type SideSetup } from '../src/sim';
import { BOTS, CARD_MAP, TROOPS, isTroop } from '../shared/rules/data';
import { cardsUnlockedIn } from '../shared/rules/cards';
import { canPlace, limitFor } from '../shared/rules/farm';
import { newSave } from '../shared/save';
import { mulberry32 } from '../shared/rng';
import type { BuildingInst } from '../shared/types';

test('10 birlik değeri sözleşme tablosuyla aynı', () => {
  // id, hp, dmg, aralık, menzil, hız, yarıçap, maliyet, nadirlik, bölge, hedef, baskın hedefi, tür, yetenek
  const rows = `dreadguard 600 75 1 0.9 0.95 0.38 3 normal 1 nearest nearest melee thirdStrike
veilarcher 260 55 0.9 4.2 1 0.3 2 normal 1 nearest nearest ranged ranged
sigil_mage 520 110 1.2 3.5 0.9 0.36 4 normal 1 building defense ranged stomp
miregoblin 540 80 0.9 0.9 1.5 0.36 3 ender 3 nearest resource melee stunFirst
oathknight 1500 90 1.6 0.9 0.6 0.5 5 normal 1 nearest nearest melee stomp
bonecaller 480 40 1.3 1 0.9 0.36 3 normal 1 nearest nearest melee healAura
plaguealchemist 420 45 1.1 2.4 0.85 0.32 3 ender 1 nearest nearest ranged splashSlow
shadeassassin 380 95 0.8 0.9 1.45 0.3 3 destansi 3 weakest resource melee backstab
obsidiangolem 1900 150 1.5 1.2 0.62 0.55 6 destansi 3 nearest nearest melee rage
hellbrute 700 130 1.3 1.1 1.7 0.42 4 ender 2 nearest nearest melee charge`.split('\n');
  assert.equal(TROOPS.length, 10);
  for (const row of rows) {
    const d = TROOPS.find(t => row.startsWith(t.id + ' '))!;
    assert.equal([d.id, d.hp, d.dmg, d.atkInterval, d.range, d.speed, d.radius, d.cost, d.rarity, d.unlockRegion, d.target, d.raidTarget, d.attackType, d.ability.id].join(' '), row);
    assert.equal(d.attackType === 'ranged', d.projSpeed === 9);
  }
});

test('bot destesi: her bot ve bölgede 8 açık kart, 10 birlik', () => {
  for (const bot of BOTS) for (let region = 1; region <= 5; region++) for (let seed = 0; seed < 5; seed++) {
    const side = botSide(bot.id, region, undefined, mulberry32(seed));
    const open = new Set(cardsUnlockedIn(region).map(c => c.id));
    assert.equal(new Set(side.deck).size, 8);
    assert.ok(side.deck.every(id => open.has(id)));
    assert.equal(Object.values(side.reserve).reduce((a, b) => a + b, 0), 10);
    for (const id of side.deck) if (isTroop(CARD_MAP[id])) assert.ok(side.reserve[id] >= 1, id);
  }
});

/* ───────────── Arena ───────────── */
const side = (): SideSetup => ({
  name: 'T', levels: {},
  deck: ['dreadguard', 'sigil_mage', 'oathknight', 'veilarcher', 'bonecaller', 'plaguealchemist', 'heal', 'lightning'],
  reserve: { dreadguard: 3, sigil_mage: 2, oathknight: 1, veilarcher: 2, bonecaller: 1, plaguealchemist: 1 },
});
const arena = (seed: number, botId = 'dengeli', extra: Partial<ArenaSetup> = {}): ArenaSetup =>
  ({ seed, theme: 'meadow', towerLevel: 1, player: side(), enemy: botSide(botId, 3, undefined, mulberry32(seed + 1)), autoPlayer: true, ...extra });
function play(sim: ArenaSim, each?: (events: ArenaEvent[]) => void): ArenaEvent[] {
  const all: ArenaEvent[] = [];
  for (let i = 0; i < 9000 && !sim.result(); i++) { sim.step(1 / 30); const e = sim.drainEvents(); all.push(...e); each?.(e); }
  assert.ok(sim.result(), 'maç bitmedi');
  return all;
}

test('arena: belirlenimci, iki taraf da 10 birliği aşmaz, nehir yalnızca köprüden geçilir', () => {
  for (const bot of BOTS) for (const seed of [1, 2, 3]) {
    const a = createArenaSim(arena(seed, bot.id)), b = createArenaSim(arena(seed, bot.id));
    const events = play(a, () => {
      for (const u of a.units) if (u.y > 10.01 && u.y < 11.99) assert.ok([3, 9].some(x => Math.abs(u.x - x) <= 1.01), `nehirde: ${u.card} ${u.x},${u.y}`);
    });
    assert.deepEqual(play(b), events);
    assert.deepEqual(a.result(), b.result());
    for (const team of [0, 1]) assert.ok(events.filter(e => e.e === 'spawn' && e.team === team).length <= 10);
  }
});

test('arena: geçersiz hamle durumu değiştirmez; el döngüsü ve rezerv doğru', () => {
  const sim = createArenaSim(arena(3, 'acemi', { autoPlayer: false, towerLevel: 8 }));
  assert.equal(sim.play(0, 3, 16).ok, false); // geri sayım
  assert.equal(sim.clock, 3);
  for (let i = 0; i < 100; i++) sim.step(0.1);
  const before = [sim.energy, sim.hand.map(h => h.card).join(), sim.deployed];
  for (const [i, x, y] of [[9, 3, 16], [0, -1, 16], [0, NaN, 16], [0, 3, 99]]) assert.equal(sim.play(i, x, y).ok, false);
  const troop = sim.hand.findIndex(h => h.kind === 'troop');
  assert.equal(sim.play(troop, 3, 4).ok, false); // rakip sahası
  assert.deepEqual([sim.energy, sim.hand.map(h => h.card).join(), sim.deployed], before);

  const many = sim.hand.findIndex(h => h.kind === 'troop' && h.left >= 2);   // adedi bitince kart atlanır
  const first = sim.hand[many].card, total = () => Object.values(sim.reserveLeft).reduce((a, b) => a + b, 0);
  assert.equal(sim.play(many, 3, 16).ok, true);
  assert.equal(total(), 9);
  assert.ok(!sim.hand.some(h => h.card === first));
  // 4 kart sonra ilk oynanan ele döner; büyü rezervden düşmez
  let played = 0;
  for (let i = 0; i < 4000 && played < 4; i++) {
    sim.step(0.1);
    const k = sim.hand.findIndex(h => h.cost <= sim.energy && (h.kind === 'spell' || h.left > 0));
    if (k < 0) continue;
    const kind = sim.hand[k].kind, left = total();
    if (sim.play(k, 3, 16).ok) { played++; assert.equal(total(), left - (kind === 'troop' ? 1 : 0)); }
  }
  assert.ok(sim.hand.some(h => h.card === first));
  play(sim);
  assert.equal(total(), 10 - sim.deployed, 'ölen birlik rezerve dönmez');
});

test('arena: adedi biten birlik kartı eli tıkamaz', () => {
  const player = side();
  player.reserve = { dreadguard: 2, oathknight: 1 };   // destedeki diğer birliklerin adedi yok
  const sim = createArenaSim(arena(11, 'acemi', { player, autoPlayer: false, towerLevel: 8 }));
  for (let i = 0; i < 1500 && !sim.result(); i++) {
    sim.step(0.1);
    const usable = sim.hand.filter(h => h.kind === 'spell' || h.left > 0);
    assert.ok(usable.length >= 2, 'iki büyü her zaman erişilebilir olmalı');
    const troop = sim.hand.findIndex(h => h.kind === 'troop' && h.left > 0);   // önce birlik, yoksa büyü çevir
    const k = troop >= 0 ? troop : sim.hand.findIndex(h => h.kind === 'spell');
    if (sim.hand[k].cost <= sim.energy) sim.play(k, 3, 16);
  }
  assert.equal(sim.deployed, 3, 'rezervin tamamı sahaya çıkabilmeli');
});

test('arena: enerji tavanı 10, son 60 sn çift enerji, teslim olunur', () => {
  const sim = createArenaSim(arena(5, 'acemi', { autoPlayer: false, towerLevel: 8 }));
  while (sim.time < 125 && !sim.result()) { sim.step(0.1); assert.ok(sim.energy <= 10); assert.equal(sim.doubleEnergy, sim.time >= 120 - 1e-6); sim.drainEvents(); }
  sim.surrender();
  assert.equal(sim.result()!.outcome, 'lose');
  assert.equal(sim.phase, 'ended');
});

test('arena: kale uyur, yan kule düşünce uyanır, kale düşünce maç biter', () => {
  let castles = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const player = side(); player.levels = Object.fromEntries(player.deck.map(id => [id, 8]));
    const sim = createArenaSim(arena(seed, 'acemi', { player }));
    const castleIds = new Map(sim.towers.filter(t => t.kind === 'castle').map(t => [t.id, t.team]));
    const awake = new Set<number>();
    const events = play(sim);
    for (const e of events) {
      if (e.e === 'castleWake') awake.add(e.team);
      if (e.e === 'attack' && e.kind === 'tower' && castleIds.has(e.from)) assert.ok(awake.has(e.team), 'uyuyan kale ateş etti');
      if (e.e === 'towerDown' && e.kind === 'side') assert.ok(events.some(o => o.e === 'castleWake' && o.team === e.team), 'yan kule düştü, kale uyanmadı');
    }
    const fallen = events.find(e => e.e === 'towerDown' && e.kind === 'castle');
    if (fallen?.e === 'towerDown') { castles++; assert.equal(sim.result()!.outcome, fallen.team === 1 ? 'win' : 'lose'); }
    const r = sim.result()!;
    assert.deepEqual([r.theirTowers, r.yourTowers], sim.crowns);
  }
  assert.ok(castles > 0);
});

/* ───────────── Baskın ───────────── */
const army = () => ({ reserve: { obsidiangolem: 2, oathknight: 2, veilarcher: 2, sigil_mage: 2, hellbrute: 2 }, levels: {}, spells: ['lightning', 'heal', 'haste'], levelBase: 3 });
const raid = (seed: number, buildings: BuildingInst[], extra: Partial<RaidSetup> = {}): RaidSetup =>
  ({ seed, theme: 'meadow', mode: 'raid', opponent: { name: 'B', botId: 'usta', level: 3, trophies: 100, power: 3 }, buildings, attacker: army(), lootable: 1000, ...extra });
const ring: [number, number][] = [[1, 8], [15, 8], [8, 1], [8, 15], [1, 5], [15, 11], [5, 1], [11, 15], [1, 12], [15, 4]];
function assault(sim: RaidSim) {
  let k = 0;
  for (const [id, n] of Object.entries(sim.reserveLeft)) for (let i = 0; i < n; i++) assert.equal(sim.deploy(id, ...ring[k++]).ok, true);
  const events = [];
  for (let i = 0; i < 6000 && !sim.result(); i++) { sim.step(1 / 30); events.push(...sim.drainEvents()); }
  events.push(...sim.drainEvents());
  assert.ok(sim.result(), 'baskın bitmedi');
  return events;
}
const farmOf = (seed: number, power: number) => botFarm({ id: 'f', botId: 'usta', name: 'B', avatar: 'dreadguard', seed, power, trophies: 0 });

test('botFarm: her güçte canPlace ve limitFor uyumlu, 1 kale ve en az 1 kule', () => {
  for (let power = 1; power <= 5; power++) for (let seed = 0; seed < 25; seed++) {
    const { buildings, lootable } = farmOf(seed, power);
    const barn = buildings.find(b => b.kind === 'barn')!;
    for (const b of buildings) {
      assert.ok(canPlace(buildings, b.kind, b.x, b.y, b.rot, b.id).ok, `${b.kind} ${b.x},${b.y}`);
      assert.ok(buildings.filter(o => o.kind === b.kind).length <= limitFor(b.kind, barn.level));
    }
    assert.equal(buildings.filter(b => b.kind === 'barn').length, 1);
    assert.ok(buildings.some(b => b.kind === 'tower'));
    assert.equal(lootable, Math.round(400 * power ** 1.4));
  }
});

test('baskın: yıkım, yıldız ve ganimet tutarlı; duvarlar yüzdeye girmez; belirlenimci', () => {
  let wins = 0;
  for (let power = 1; power <= 5; power++) {
    const { buildings } = farmOf(power * 7, power);
    const sim = createRaidSim(raid(power, buildings)), twin = createRaidSim(raid(power, buildings));
    const events = assault(sim);
    assert.deepEqual(assault(twin), events);
    const counted = sim.buildings.filter(b => b.kind !== 'fence'), total = counted.reduce((s, b) => s + b.maxHp, 0);
    const pct = Math.floor(100 * counted.filter(b => b.destroyed).reduce((s, b) => s + b.maxHp, 0) / total);
    const stars = +(pct >= 50) + +sim.buildings.some(b => b.kind === 'barn' && b.destroyed) + +(pct === 100);
    const r = sim.result()!;
    assert.deepEqual([r.destruction, r.stars, r.loot, r.outcome], [pct, stars, Math.round(1000 * 0.5 * pct / 100), stars ? 'win' : 'lose']);
    assert.equal(events.filter(e => e.e === 'end').length, 1);
    wins += +(r.outcome === 'win');
  }
  assert.ok(wins > 0);
});

test('baskın: tamamen çevrili hedefe duvar yıkılarak ulaşılır', () => {
  const buildings: BuildingInst[] = [{ id: 'barn', kind: 'barn', x: 6, y: 6, level: 1 }];
  for (let i = 5; i <= 9; i++) for (let j = 5; j <= 9; j++) if (i === 5 || i === 9 || j === 5 || j === 9) buildings.push({ id: `w${i}_${j}`, kind: 'fence', x: i, y: j, level: 1 });
  for (const card of ['dreadguard', 'obsidiangolem', 'veilarcher']) {
    const sim = createRaidSim(raid(1, buildings, { attacker: { reserve: { [card]: 1 }, levels: { [card]: 8 }, spells: [], levelBase: 1 } }));
    sim.deploy(card, 1, 8);
    const events = [];
    for (let i = 0; i < 6000 && !sim.result(); i++) { sim.step(1 / 30); events.push(...sim.drainEvents()); }
    const down = events.filter(e => e.e === 'buildingDown').map(e => (e.e === 'buildingDown' ? e.kind : ''));
    assert.equal(down.at(-1), 'barn', card);
    assert.equal(sim.result()!.destruction, 100);
    // yakın dövüş önce duvarı kırmak zorunda; menzilli birlik üstünden atar
    assert.equal(down.includes('fence'), card !== 'veilarcher', card);
  }
});

test('baskın: indirme halkası, rezerv, büyü hakkı ve süre', () => {
  const { buildings } = farmOf(3, 2);
  const sim = createRaidSim(raid(2, buildings));
  assert.equal(sim.deploy('oathknight', 8, 8).ok, false);
  assert.equal(sim.deploy('oathknight', -1, 8).ok, false);
  assert.equal(sim.deploy('dreadguard', 1, 8).ok, false); // rezervde yok
  assert.equal(sim.deploy('oathknight', 1, 8).ok, true);
  assert.equal(sim.deploy('oathknight', 1, 9).ok, true);
  assert.equal(sim.deploy('oathknight', 1, 10).ok, false);
  assert.equal(sim.cast('lightning', 8, 8).ok, true);
  assert.equal(sim.cast('lightning', 8, 8).ok, false);
  assert.equal(sim.spellsLeft.lightning, 0);
  assert.equal(sim.deployed, 2);
  for (let i = 0; i < 1801; i++) sim.step(0.1);
  assert.equal(sim.phase, 'ended');
  sim.endNow();
  assert.equal(sim.deploy('veilarcher', 1, 8).ok, false);
});

test('savunma testi: saldıran bottur, ödül yoktur', () => {
  const save = newSave(1);
  const sim = createRaidSim(raid(4, save.farm.buildings, { mode: 'defense' }));
  assert.equal(sim.deploy('oathknight', 1, 8).ok, false);
  for (let i = 0; i < 2000 && !sim.result(); i++) { sim.step(0.1); sim.drainEvents(); }
  const r = sim.result()!;
  assert.equal(r.mode, 'defense');
  assert.equal(r.loot, 0);
  assert.ok(sim.deployed > 0);
});

test('generateOpponents 3 rakip üretir ve kaydı değiştirmez', () => {
  const save = newSave(1), copy = JSON.stringify(save);
  const list = generateOpponents(save, 123456, mulberry32(9));
  assert.equal(new Set(list.map(o => o.id)).size, 3);
  for (const o of list) { assert.ok(o.id.length <= 24 && o.power >= 1 && o.power <= 5 && CARD_MAP[o.avatar]); }
  assert.equal(JSON.stringify(save), copy);
});

test('geçersiz kurulum hata verir', () => {
  const bad = (player: Partial<SideSetup>, extra: Partial<ArenaSetup> = {}) => () => createArenaSim(arena(1, 'acemi', { player: { ...side(), ...player }, ...extra }));
  assert.throws(bad({ deck: side().deck.slice(1) }));
  assert.throws(bad({ deck: [...side().deck.slice(1), 'goat'] }));
  assert.throws(bad({ reserve: { dreadguard: 11 } }));
  assert.throws(bad({ botId: 'yok' }));
  assert.throws(() => createRaidSim(raid(1, [], { opponent: { name: 'x', botId: 'yok', level: 1, trophies: 0, power: 1 } })));
  assert.throws(() => createRaidSim(raid(1, [], { attacker: { ...army(), spells: ['dreadguard'] } })));
});
