// Savunma sınıfları: tek hedef (kule), uzun menzil (okçu), alan (havan), destek (sunak); duvarlar; savaş raporu; örnek saldırı/savunma senaryoları.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../shared/rng';
import { newSave } from '../shared/save';
import { BUILDING_MAP, DEFENSE_KINDS, DEFENSE_RULES, troopDef } from '../shared/rules/data';
import { barnLevel, build, canBuild, findFreeSpot, limitFor, levelDef, maxLevelFor } from '../shared/rules/farm';
import { botFarm, botSide, createRaidSim, type RaidSetup, type RaidSim } from '../src/sim';
import { moveSpeed } from '../src/sim/units';
import { defenseSetup, pickBot } from '../src/battle/setup';
import type { BuildingInst, BuildingKind } from '../shared/types';

type Pt = [number, number];
/** Test için sim içindeki gerçek birim nesnelerinin değiştirilebilir görünümü. */
interface Raw { x: number; y: number; hp: number; maxHp: number; stunT: number; slowT: number; slowPct: number; team: number }
const raw = (u: unknown): Raw => u as Raw;
const mk = (id: string, kind: BuildingKind, x: number, y: number, level = 1): BuildingInst => ({ id, kind, x, y, level, rot: 0 });

function setup(buildings: BuildingInst[], extra: Partial<RaidSetup> = {}, reserve: Record<string, number> = {}): RaidSetup {
  return {
    seed: 7, theme: 'meadow', mode: 'raid', opponent: { name: 'B', botId: 'usta', level: 1, trophies: 0, power: 1 }, buildings,
    attacker: { reserve, levels: {}, spells: [], levelBase: 1 }, lootable: 1000, ...extra,
  };
}
/** Birlikleri verilen yerlere indirir ve (isteğe bağlı) olduğu yerde dondurur (sersemletir), böylece konumlar sabit kalır. */
function arena(buildings: BuildingInst[], units: [string, number, number][], opts: { freeze?: boolean; extra?: Partial<RaidSetup> } = {}): RaidSim {
  const reserve: Record<string, number> = {};
  for (const [c] of units) reserve[c] = (reserve[c] ?? 0) + 1;
  const sim = createRaidSim(setup(buildings, opts.extra, reserve));
  for (const [c, x, y] of units) assert.equal(sim.deploy(c, x, y).ok, true, `${c} ${x},${y}`);
  if (opts.freeze !== false) for (const u of sim.units) if (raw(u).team === 0) raw(u).stunT = 999;
  return sim;
}
const attackers = (sim: RaidSim) => sim.units.filter(u => raw(u).team === 0);
const run = (sim: RaidSim, ticks: number) => { for (let i = 0; i < ticks; i++) sim.step(1 / 30); };
const report = (sim: RaidSim, id: string) => { sim.endNow(); return sim.result()!.defenses!.find(d => d.id === id)!; };

test('savunma verisi: 4 sınıf var, her seviye alanı anlamlı ve seviye arttıkça güçlenir', () => {
  assert.deepEqual([...DEFENSE_KINDS].sort(), ['archer', 'mortar', 'shrine', 'tower']);
  assert.deepEqual(new Set(DEFENSE_KINDS.map(k => DEFENSE_RULES[k]!.cls)), new Set(['single', 'ranged', 'area', 'support']));
  for (const kind of DEFENSE_KINDS) {
    const def = BUILDING_MAP[kind], rule = DEFENSE_RULES[kind]!;
    assert.ok(def.maxLevel >= 3, kind);
    let prev = levelDef(kind, 1);
    for (let l = 1; l <= def.maxLevel; l++) {
      const d = levelDef(kind, l);
      assert.ok((d.dmg ?? 0) > 0 && (d.atkInterval ?? 0) > 0 && (d.range ?? 0) > 0 && d.hp > 0, `${kind} L${l} temel alanlar`);
      if (rule.cls === 'area') assert.ok((d.splash ?? 0) > 0 && (d.minRange ?? 0) >= 0 && (d.minRange ?? 0) < (d.range ?? 0), `${kind} alan`);
      if (rule.cls === 'support') assert.ok((d.slow ?? 0) > 0 && (d.slow ?? 0) < 1 && (d.slowSec ?? 0) > 0 && (d.heal ?? 0) > 0, `${kind} destek`);
      for (const k of ['hp', 'dmg', 'range'] as const) assert.ok((d[k] ?? 0) >= (prev[k] ?? 0), `${kind} ${k} düşmemeli`);
      assert.ok(d.cost >= prev.cost && d.time >= prev.time, `${kind} maliyet/süre düşmemeli`);
      prev = d;
    }
  }
});

test('savunma kilitleri: okçu/havan/sunak Lanetli Kale seviyesiyle açılır, inşa kuralları gerçek akıştan geçer', () => {
  assert.deepEqual([1, 2, 3, 4].map(b => limitFor('archer', b)), [0, 1, 2, 3]);
  assert.deepEqual([1, 2, 3, 4].map(b => limitFor('mortar', b)), [0, 0, 1, 2]);
  assert.deepEqual([1, 2, 3, 4].map(b => limitFor('shrine', b)), [0, 0, 1, 1]);
  assert.deepEqual([1, 2, 3, 4].map(b => maxLevelFor('archer', b)), [1, 1, 2, 3]);
  const s = newSave(1, 3); s.res.gold = 100_000;
  assert.equal(barnLevel(s.farm.buildings), 1);
  assert.equal(canBuild(s, 'archer').ok, false);       // kale seviyesi yetersiz
  assert.equal(canBuild(s, 'mortar').ok, false);
  s.farm.buildings.find(b => b.kind === 'barn')!.level = 2;
  assert.equal(canBuild(s, 'archer').ok, true);
  const gold = s.res.gold, r = build(s, 'archer', 2, 2, 0, 1_000);
  assert.equal(r.ok, true);
  assert.equal(s.res.gold, gold - levelDef('archer', 1).cost);                         // maliyet bir kez düşer
  assert.equal(r.building!.upgrading!.endsAt, 1_000 + levelDef('archer', 1).time * 1000);   // inşa süresi
  assert.equal(canBuild(s, 'archer').ok, false, 'kale 2: en fazla 1 okçu');
  assert.equal(canBuild(s, 'mortar').ok, false, 'kale 2: havan yok');
});

test('tek hedef (kule): menzildeki EN YAKIN saldırgana ateş eder; sıra/id değil mesafe belirler', () => {
  const tower = [mk('t', 'tower', 8, 8, 5)];
  for (const [a, b] of [[[14.5, 8.5], [1.5, 8.5]], [[1.5, 8.5], [14.5, 8.5]]] as [Pt, Pt][]) {
    const sim = arena(tower, [['oathknight', ...a], ['oathknight', ...b]]);
    run(sim, 1);
    assert.equal(sim.projectiles.length, 1);
    const near = attackers(sim).reduce((m, u) => (Math.hypot(u.x - 8.5, u.y - 8.5) < Math.hypot(m.x - 8.5, m.y - 8.5) ? u : m));
    assert.deepEqual([sim.projectiles[0].x2, sim.projectiles[0].y2], [near.x, near.y]);
    assert.equal(sim.projectiles[0].kind, 'cannon');
  }
});

test('uzun menzil (okçu): menzildeki CANI EN AZ saldırganı seçer; can eşitse en yakını; ok atar', () => {
  const archer = [mk('a', 'archer', 8, 8)];
  const sim = arena(archer, [['oathknight', 14.5, 8.5], ['veilarcher', 1.5, 8.5]]);   // şövalye daha yakın ama canı çok
  run(sim, 1);
  const weak = attackers(sim).find(u => u.card === 'veilarcher')!;
  assert.deepEqual([sim.projectiles[0].x2, sim.projectiles[0].y2], [weak.x, weak.y]);
  assert.equal(sim.projectiles[0].kind, 'arrow');
  const tie = arena(archer, [['veilarcher', 14.5, 8.5], ['veilarcher', 1.5, 8.5]]);
  run(tie, 1);
  const closer = attackers(tie).reduce((m, u) => (Math.hypot(u.x - 8.5, u.y - 8.5) < Math.hypot(m.x - 8.5, m.y - 8.5) ? u : m));
  assert.deepEqual([tie.projectiles[0].x2, tie.projectiles[0].y2], [closer.x, closer.y]);
  // okçu, kuleden hızlı ateş eder (atkInterval 0.5 sn): 2 sn'de en az 3 atış
  const rapid = arena(archer, [['oathknight', 14.5, 8.5]]);
  run(rapid, 60);
  assert.ok(report(rapid, 'a').shots >= 3);
});

test('alan (havan): kalabalığı seçer, alan hasarı verir; ölü bölge (minRange) içindekine ateş etmez', () => {
  const mortar = [mk('m', 'mortar', 7, 7)];   // merkez (8,8), menzil 9, ölü bölge 2.5, sıçrama 1.5
  const spec = levelDef('mortar', 1);
  // A ve B yan yana (kalabalık), C tek ve daha yakın: havan kalabalığa (B) atar
  const sim = arena(mortar, [['oathknight', 1.5, 3.5], ['oathknight', 1.5, 4.5], ['oathknight', 14.5, 8.5]]);
  const [a, b, c] = attackers(sim);
  const hp0 = [a, b, c].map(u => u.hp);
  run(sim, 1);
  assert.deepEqual([sim.projectiles[0].x2, sim.projectiles[0].y2], [b.x, b.y]);
  assert.equal(sim.projectiles[0].kind, 'cannon');
  run(sim, 59);   // mermi iner (uçuş ≈ 1.2 sn), sonraki atış 2.6 sn sonra
  assert.equal(a.hp, hp0[0] - spec.dmg!, 'A sıçramadan hasar alır');
  assert.equal(b.hp, hp0[1] - spec.dmg!, 'B doğrudan vurulur');
  assert.equal(c.hp, hp0[2], 'tek başına duran C etkilenmez');
  assert.equal(report(sim, 'm').damage, 2 * spec.dmg!);
  // ölü bölge: havana 2.5'ten yakın birlik hedef olamaz
  const close = arena([mk('m', 'mortar', 2, 7)], [['oathknight', 1.5, 8.5]]);   // merkez (3,8), uzaklık ≈1.6
  run(close, 90);
  assert.equal(close.projectiles.length, 0);
  assert.equal(report(close, 'm').shots, 0);
  // yakın + uzak birlik: yakın olan yok sayılır, uzak olana atılır
  const both = arena([mk('m', 'mortar', 2, 7)], [['oathknight', 1.5, 8.5], ['oathknight', 1.5, 14.5]]);
  run(both, 1);
  const far = attackers(both).find(u => u.y > 14)!;
  assert.deepEqual([both.projectiles[0].x2, both.projectiles[0].y2], [far.x, far.y]);
});

test('destek (sunak): menzildeki saldırganı yaralar + yavaşlatır, savunma birliğini iyileştirir; menzil dışına etkisi yok', () => {
  const shrine = [mk('s', 'shrine', 7, 7)];   // merkez (8,8), menzil 4.8
  const spec = levelDef('shrine', 1);
  const sim = arena(shrine, [['oathknight', 1.5, 8.5]], { extra: { garrison: { reserve: { dreadguard: 1 }, levels: {}, levelBase: 1 } } });
  const foe = raw(attackers(sim)[0]), ally = raw(sim.units.find(u => raw(u).team === 1)!);
  ally.stunT = 999; ally.hp = ally.maxHp / 2; ally.x = 9; ally.y = 8;       // sunağın menzilinde, yaralı
  foe.x = 10; foe.y = 8;                                                      // menzil içinde (2 kare)
  const [fh, ah] = [foe.hp, ally.hp];
  run(sim, 1);
  assert.equal(foe.hp, fh - spec.dmg!);
  assert.equal(foe.slowT > 0, true);
  assert.equal(foe.slowPct, spec.slow);
  assert.equal(ally.hp, ah + spec.heal!);
  run(sim, 1);
  assert.equal(moveSpeed(foe as unknown as Parameters<typeof moveSpeed>[0]), troopDef('oathknight').speed * (1 - spec.slow!), 'yavaşlatma hızı gerçekten düşürür');
  const rep = report(sim, 's');
  assert.deepEqual([rep.shots, rep.slowed, rep.healed], [1, 1, spec.heal]);
  // menzil dışı: hiçbir şey olmaz
  const idle = arena(shrine, [['oathknight', 1.5, 8.5]]);
  run(idle, 120);
  const r2 = report(idle, 's');
  assert.deepEqual([r2.shots, r2.damage, r2.slowed], [0, 0, 0]);
});

test('inşa halindeki (seviye 0) savunma yapısı ateş etmez; hazır olan eder', () => {
  const sim = arena([mk('t', 'tower', 8, 8, 0), mk('a', 'archer', 8, 6, 1)], [['oathknight', 14.5, 8.5]]);
  run(sim, 30);
  sim.endNow();
  const rep = sim.result()!.defenses!;
  assert.equal(rep.find(d => d.id === 't')!.shots, 0, 'inşa halindeki kule ateş edemez');
  assert.ok(rep.find(d => d.id === 'a')!.shots > 0);
});

test('savaş raporu: her savunma yapısı için tutarlı döküm; ölen birlikler `losses` olarak kaydedilir', () => {
  const buildings = [mk('barn', 'barn', 6, 6), mk('t', 'tower', 3, 3, 3), mk('a', 'archer', 11, 3, 2), mk('m', 'mortar', 3, 10, 2), mk('s', 'shrine', 10, 10, 2)];
  const sim = createRaidSim(setup(buildings, {}, { veilarcher: 3, dreadguard: 2 }));
  for (const [c, x, y] of [['veilarcher', 1, 1], ['veilarcher', 1, 2], ['veilarcher', 2, 1], ['dreadguard', 14.5, 14.5], ['dreadguard', 14.5, 13.5]] as [string, number, number][]) sim.deploy(c, x, y);
  for (let i = 0; i < 6000 && !sim.result(); i++) sim.step(1 / 30);
  sim.endNow();
  const r = sim.result()!, defs = r.defenses!;
  assert.deepEqual(defs.map(d => d.id).sort(), ['a', 'm', 's', 't']);
  const lost = Object.values(r.losses!).reduce((a, b) => a + b, 0);
  assert.equal(lost, r.stats.animalsLost);
  assert.equal(defs.reduce((a, d) => a + d.kills, 0), lost, 'garnizon yok: tüm kayıpları savunma yapıları verdirdi');
  const deadHp = Object.entries(r.losses!).reduce((a, [id, n]) => a + n * troopDef(id).hp, 0);
  assert.ok(defs.reduce((a, d) => a + d.damage, 0) >= Math.min(deadHp, 1), 'hasar kaydı boş değil');
  for (const d of defs) assert.ok(d.shots >= 0 && d.damage >= 0 && d.kills >= 0 && Number.isInteger(d.shots), d.id);
  assert.ok(defs.some(d => d.shots > 0));
});

test('belirlenimcilik: aynı tohum aynı olaylar ve aynı savunma raporu', () => {
  const play = () => {
    const sim = createRaidSim(setup(botFarm({ id: 'f', botId: 'usta', name: 'B', avatar: 'dreadguard', seed: 5, power: 4, trophies: 0 }).buildings, {}, { oathknight: 3, veilarcher: 3, dreadguard: 4 }));
    const ring: Pt[] = [[1, 8], [15, 8], [8, 1], [8, 15], [1, 5], [15, 11], [5, 1], [11, 15], [1, 12], [15, 4]];
    let k = 0;
    for (const [id, n] of Object.entries(sim.reserveLeft)) for (let i = 0; i < n; i++) sim.deploy(id, ...ring[k++]);
    const ev: unknown[] = [];
    for (let i = 0; i < 6000 && !sim.result(); i++) { sim.step(1 / 30); ev.push(...sim.drainEvents()); }
    return { ev, r: sim.result()! };
  };
  const a = play(), b = play();
  assert.deepEqual(a.ev, b.ev);
  assert.deepEqual(a.r, b.r);
});

test('duvarlar gerçek engeldir: halka kuşatılmış kale, açık kaleden daha geç düşer', () => {
  const barn = mk('barn', 'barn', 6, 6);
  const walls: BuildingInst[] = [];
  for (let i = 4; i <= 9; i++) for (let j = 4; j <= 9; j++) if (i === 4 || i === 9 || j === 4 || j === 9) walls.push(mk(`w${i}_${j}`, 'fence', i, j));
  const time = (buildings: BuildingInst[]) => {
    const sim = createRaidSim(setup(buildings, {}, { dreadguard: 1 }));
    sim.deploy('dreadguard', 1, 8);
    for (let i = 0; i < 6000 && !sim.result(); i++) sim.step(1 / 30);
    return sim.result()!.durationSec;
  };
  assert.ok(time([barn, ...walls]) > time([barn]), 'duvar kuşatması yürüyüşü uzatmalı');
});

test('ÖRNEK SALDIRI SENARYOSU: oyuncu botun hisarına saldırır; savunmalar karşılık verir, kayıp ve ödül tutarlı', () => {
  const farm = botFarm({ id: 'f', botId: 'usta', name: 'B', avatar: 'dreadguard', seed: 11, power: 4, trophies: 0 });
  const kinds = new Set(farm.buildings.map(b => b.kind));
  for (const k of ['tower', 'archer', 'mortar', 'shrine'] as const) assert.ok(kinds.has(k), `güç 4 bot hisarında ${k} var`);
  const sim = createRaidSim(setup(farm.buildings, { lootable: farm.lootable }, { oathknight: 4, obsidiangolem: 2, veilarcher: 4 }));
  const ring: Pt[] = [[1, 8], [15, 8], [8, 1], [8, 15], [1, 5], [15, 11], [5, 1], [11, 15], [1, 12], [15, 4]];
  let k = 0;
  for (const [id, n] of Object.entries(sim.reserveLeft)) for (let i = 0; i < n; i++) assert.equal(sim.deploy(id, ...ring[k++]).ok, true);
  for (let i = 0; i < 6000 && !sim.result(); i++) sim.step(1 / 30);
  const r = sim.result()!;
  assert.equal(r.mode, 'raid');
  assert.equal(r.loot, Math.round(farm.lootable * 0.5 * r.destruction / 100), 'ganimet yıkımla orantılı');
  assert.ok(r.defenses!.length >= 4 && r.defenses!.some(d => d.shots > 0), 'savunmalar ateş etti');
  assert.equal(Object.values(r.losses!).reduce((a, b) => a + b, 0), r.stats.animalsLost);
  for (const id of Object.keys(r.losses!)) assert.ok(id in { oathknight: 1, obsidiangolem: 1, veilarcher: 1 });
});

test('ÖRNEK SAVUNMA SENARYOSU: bot oyuncunun hisarına saldırır; oyuncu ödül kazanmaz, savunmalar rapora yazılır', () => {
  const s = newSave(1, 3);
  s.farm.buildings.find(b => b.kind === 'barn')!.level = 3;
  s.res.gold = 100_000;
  for (const kind of ['archer', 'mortar', 'shrine'] as BuildingKind[]) {
    const at = findFreeSpot(s.farm.buildings, kind, 0, { x: 8, y: 8 })!;
    const r = build(s, kind, at.x, at.y, 0, 1000); assert.equal(r.ok, true, kind);
    r.building!.level = 1; delete r.building!.upgrading;   // inşa bitmiş say
  }
  const setupD = defenseSetup(s, pickBot(s.res.trophies, mulberry32(3), 'usta'), mulberry32(4), botSide);
  const sim = createRaidSim(setupD);
  for (let i = 0; i < 6000 && !sim.result(); i++) sim.step(1 / 30);
  const r = sim.result()!;
  assert.equal(r.mode, 'defense');
  assert.equal(r.loot, 0);
  assert.equal(r.losses, undefined, 'savunma testinde oyuncu ordusu eksilmez');
  assert.ok(r.defenses!.some(d => d.kind === 'archer') && r.defenses!.some(d => d.kind === 'mortar') && r.defenses!.some(d => d.kind === 'shrine'));
  assert.ok(r.defenses!.some(d => d.shots > 0), 'savunmalar saldıranlara karşılık verdi');
  assert.equal(JSON.stringify(s.farm.buildings).includes('"hp"'), false, 'sim oyuncunun gerçek yapılarını değiştirmez');
});
