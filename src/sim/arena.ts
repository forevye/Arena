// Saf, tohumlu, deterministik arena simülasyonu (12×22). Sözleşme: ./types.ts (ArenaSim).
import { ARENA as A, BOTS, CARD_MAP, DECK_SIZE, MAX_TROOPS, isTroop, spellDef, troopDef } from '../../shared/rules/data';
import { levelMult } from '../../shared/rules/cards';
import { ReserveTracker, armyTotal } from '../../shared/rules/army';
import { hashStr, mulberry32, shuffle } from '../../shared/rng';
import type { BattleResult } from '../../shared/types';
import { arenaBot, type BotView } from './bots';
import {
  DT, castSpell, damageUnit, dist, isUnit, living, makeUnit, moveSpeed, separate, strike, tickShots, tickZones, upkeep,
  type Point, type Shot, type Unit, type World, type Zone,
} from './units';
import type { ArenaEvent, ArenaPhase, ArenaSetup, ArenaSim, ArenaTower, HandCard, PlayCheck, SideSetup, Team } from './types';

type Tower = ArenaTower & { cd: number; frozenT: number };
/** Birliklerin düşman birliklerine yöneldiği mesafe; dışındakiler için kulelere yürünür. */
const SIGHT = 5.5;
const towerRadius = (t: ArenaTower): number => (t.kind === 'side' ? A.sideTower.w : A.castle.w) / 2;

function validate(s: SideSetup): void {
  if (s.deck.length !== DECK_SIZE || new Set(s.deck).size !== DECK_SIZE) throw new Error(`Deste ${DECK_SIZE} benzersiz kart olmalı.`);
  for (const id of s.deck) if (!Object.hasOwn(CARD_MAP, id)) throw new Error('Bilinmeyen kart: ' + id);
  for (const [id, n] of Object.entries(s.reserve)) {
    if (!Object.hasOwn(CARD_MAP, id) || !isTroop(CARD_MAP[id]) || !Number.isInteger(n) || n < 0) throw new Error('Geçersiz rezerv: ' + id);
  }
  if (armyTotal(s.reserve) > MAX_TROOPS) throw new Error(`Rezerv en fazla ${MAX_TROOPS} birlik olabilir.`);
  if (s.botId !== undefined && !BOTS.some(b => b.id === s.botId)) throw new Error('Bilinmeyen bot: ' + s.botId);
}

export function createArenaSim(setup: ArenaSetup): ArenaSim {
  const rng = mulberry32(setup.seed);
  interface Side { hand: string[]; queue: string[]; energy: number; tracker: ReserveTracker; levels: Record<string, number> }
  const live = (s: Side, id: string): boolean => !isTroop(CARD_MAP[id]) || s.tracker.canSpawn(id);
  /** Sıradaki kartı çeker. Adedi biten birlik kartı elde yer tıkamasın diye atlanıp sona gider. */
  const draw = (s: Side): string => {
    const skip = Math.max(0, s.queue.findIndex(id => live(s, id)));
    s.queue.push(...s.queue.splice(0, skip));
    return s.queue.shift()!;
  };
  const sides = [setup.player, setup.enemy].map((setupSide): Side => {
    validate(setupSide);
    const s: Side = { hand: [], queue: shuffle(rng, setupSide.deck), energy: A.energyStart, tracker: new ReserveTracker(setupSide.reserve), levels: setupSide.levels };
    while (s.hand.length < A.handSize) s.hand.push(draw(s));
    return s;
  });
  const units: Unit[] = [], towers: Tower[] = [], shots: Shot[] = [], zones: Zone[] = [];
  let events: ArenaEvent[] = [], seq = 1, phase: ArenaPhase = 'countdown';
  let count: number = A.countdownSec, left: number = A.durationSec, time = 0, acc = 0, doubled = false;
  let result: BattleResult | null = null;
  const crowns: [number, number] = [0, 0];
  const stats = { cardsPlayed: 0, animalsDeployed: 0, animalsLost: 0, spellsCast: 0, damage: 0, towersDestroyed: 0, towersLost: 0, energySpent: 0 };
  const towerMult = levelMult('tower', setup.towerLevel);
  for (const team of [0, 1] as Team[]) {
    const add = (kind: 'side' | 'castle', lane: 0 | 1, x: number, y: number, base: number) => {
      const hp = Math.round(base * towerMult);
      towers.push({ id: seq++, team, kind, lane, x, y: team ? y : A.h - y, hp, maxHp: hp, alive: true, awake: kind === 'side', hitFlash: 0, atk: 0, cd: 0, frozenT: 0 });
    };
    A.sideTower.x.forEach((x, i) => add('side', i as 0 | 1, x, A.sideTower.y, A.sideTower.hp));
    add('castle', 0, A.castle.x, A.castle.y, A.castle.hp);
  }

  function finish(outcome: 'win' | 'lose' | 'draw', reason: string): void {
    if (result) return;
    phase = 'ended';
    const deck = setup.enemy.deck;
    result = {
      mode: 'arena', outcome, reason, destruction: 0, durationSec: Math.round(time),
      stars: outcome === 'win' ? 3 : outcome === 'draw' ? 1 : 0,
      opponent: {
        name: setup.enemy.name, botId: setup.enemy.botId ?? '', isBot: true, trophies: 0,
        avatar: BOTS.find(b => b.id === setup.enemy.botId)?.avatar ?? deck.find(id => isTroop(CARD_MAP[id])) ?? deck[0],
        level: Math.round(deck.reduce((sum, id) => sum + (setup.enemy.levels[id] ?? 1), 0) / deck.length),
      },
      stats: { ...stats, damage: Math.round(stats.damage) },
      yourTowers: crowns[1], theirTowers: crowns[0],   // yıkılan kule: seninkiler / rakibinkiler
    };
    events.push({ e: 'end', outcome });
  }
  const wake = (t: Tower): void => { if (t.kind === 'castle' && !t.awake) { t.awake = true; events.push({ e: 'castleWake', tower: t.id, team: t.team }); } };

  function hurtUnit(u: Unit, dmg: number): void {
    if (!living(u) || result) return;
    const dealt = damageUnit(u, dmg);
    if (u.team === 1) stats.damage += dealt;
    events.push({ e: 'hit', x: u.x, y: u.y, dmg: Math.round(dmg), target: 'unit', team: u.team });
    if (living(u)) return;
    if (u.team === 0) stats.animalsLost++;
    events.push({ e: 'death', unit: u.id, card: u.card, team: u.team, x: u.x, y: u.y });
  }
  function hurtTower(t: Tower, dmg: number): void {
    if (!t.alive || result) return;
    const dealt = Math.min(t.hp, dmg);
    t.hp -= dealt; t.hitFlash = 0.15;
    if (t.team === 1) stats.damage += dealt;
    events.push({ e: 'hit', x: t.x, y: t.y, dmg: Math.round(dmg), target: 'tower', team: t.team }, { e: 'towerHit', tower: t.id, dmg: Math.round(dmg) });
    wake(t);
    if (t.hp > 0.001) return;
    t.hp = 0; t.alive = false; t.atk = 0;
    const by: Team = t.team === 1 ? 0 : 1;
    crowns[by]++;
    if (by === 0) stats.towersDestroyed++; else stats.towersLost++;
    events.push({ e: 'towerDown', tower: t.id, team: t.team, kind: t.kind });
    for (const c of towers) if (c.team === t.team && c.alive) wake(c);
    const outcome = by === 0 ? 'win' : 'lose';
    if (t.kind === 'castle') finish(outcome, by === 0 ? 'Rakip kale düştü' : 'Kalen düştü');
    else if (phase === 'overtime') finish(outcome, 'Uzatmada ilk kule');
  }

  const world: World<Tower> = {
    units, shots, zones, nextId: () => seq++,
    foeStructs: team => towers.filter(t => t.team !== team && t.alive),
    gap: (t, x, y) => Math.max(0, Math.hypot(t.x - x, t.y - y) - towerRadius(t)),
    aim: t => ({ x: t.x, y: t.y }),
    hurtUnit, hurtStruct: hurtTower,
    freezeStruct: (t, sec) => { t.frozenT = Math.max(t.frozenT, sec); },
  };

  function pickTarget(u: Unit): Unit | Tower | null {
    const d = troopDef(u.card), gap = (o: Unit | Tower) => dist(u, o) - (isUnit(o) ? o.radius : towerRadius(o));
    const nearest = <T extends Unit | Tower>(list: T[]): T | null => list.reduce<T | null>((a, b) => (a && gap(a) <= gap(b) ? a : b), null);
    const structs = world.foeStructs(u.team);
    if (d.target === 'building') return nearest(structs);
    const seen = units.filter(o => o.team !== u.team && living(o) && dist(u, o) <= SIGHT);
    if (d.target === 'weakest' && seen.length) return seen.reduce((a, b) => (b.hp < a.hp ? b : a));
    return nearest<Unit | Tower>([...seen, ...structs]);
  }
  /** Nehir yalnızca köprüden geçilir: önce köprü ağzı, sonra karşı kıyı. */
  function waypoint(u: Unit, t: Point): Point {
    const { y0, y1 } = A.river, side = (y: number) => (y <= y0 ? -1 : y >= y1 ? 1 : 0);
    if (side(u.y) !== 0 && side(u.y) === side(t.y)) return t;
    // Köprünün üstündeyken köprü değiştirilmez (aksi halde nehirden kestirme olur).
    const cost = (x: number) => Math.abs(x - u.x) + (side(u.y) ? Math.abs(x - t.x) : 0);
    const bx = A.bridges.x.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    const down = t.y > u.y;
    if (Math.abs(u.x - bx) <= A.bridges.w / 2 - 0.2) return { x: bx, y: down ? y1 + 0.2 : y0 - 0.2 };
    return { x: bx, y: down ? y0 : y1 };
  }
  function act(u: Unit): void {
    const d = troopDef(u.card), target = pickTarget(u);
    u.atk = 0;
    if (!target) { u.state = 'idle'; return; }
    const key = (isUnit(target) ? 'u' : 't') + target.id;
    if (u.targetKey !== key) { u.targetKey = key; if (d.ability.id === 'stunFirst') u.hits = 0; }
    u.facing = target.x >= u.x ? 1 : -1;
    if (dist(u, target) <= d.range + u.radius + (isUnit(target) ? target.radius : towerRadius(target))) {
      u.state = 'attack';
      if (!u.cd) {
        u.cd = d.atkInterval;
        const { ranged, heavy } = strike(world, u, target);
        events.push({ e: 'attack', from: u.id, team: u.team, kind: ranged ? 'ranged' : 'melee', x: u.x, y: u.y, heavy });
      }
      u.atk = 1 - u.cd / d.atkInterval;
      return;
    }
    u.state = 'walk';
    const p = waypoint(u, target), len = Math.hypot(p.x - u.x, p.y - u.y);
    if (len < 1e-6) return;
    const step = Math.min(len, moveSpeed(u) * DT);
    u.x += (p.x - u.x) / len * step; u.y += (p.y - u.y) / len * step; u.walked += step;
  }
  const walkable = (x: number, y: number): boolean => x >= 0.2 && x <= A.w - 0.2 && y >= 0.2 && y <= A.h - 0.2
    && (y <= A.river.y0 || y >= A.river.y1 || A.bridges.x.some(b => Math.abs(x - b) <= A.bridges.w / 2));

  const cost = (id: string): number => (isTroop(CARD_MAP[id]) ? troopDef(id).cost : spellDef(id).cost);
  const handOf = (team: Team): HandCard[] => sides[team].hand.map(id => isTroop(CARD_MAP[id])
    ? { card: id, cost: cost(id), kind: 'troop', left: sides[team].tracker.left(id) }
    : { card: id, cost: cost(id), kind: 'spell', left: -1 });

  function check(team: Team, i: number, x: number, y: number): PlayCheck {
    const no = (reason: string): PlayCheck => ({ ok: false, reason });
    if (phase === 'countdown') return no('Savaş henüz başlamadı.');
    if (phase === 'ended') return no('Savaş bitti.');
    const s = sides[team], id = s.hand[i];
    if (!Number.isInteger(i) || !id) return no('Geçersiz kart.');
    if (!(x >= 0 && x <= A.w && y >= 0 && y <= A.h)) return no('Alanın dışı.');
    if (isTroop(CARD_MAP[id])) {
      if (!s.tracker.canSpawn(id)) return no('Bu birliğin kalmadı.');
      if (team === 0 ? y < A.river.y1 : y > A.river.y0) return no('Birliği yalnızca kendi sahana indirebilirsin.');
    }
    return s.energy + 1e-9 < cost(id) ? no('Yeterli enerjin yok.') : { ok: true };
  }
  function play(team: Team, i: number, x: number, y: number): PlayCheck {
    const res = check(team, i, x, y);
    if (!res.ok) { if (team === 0) events.push({ e: 'denied', reason: res.reason }); return res; }
    const s = sides[team], id = s.hand[i], level = s.levels[id] ?? 1;
    s.energy = Math.max(0, s.energy - cost(id));
    if (team === 0) { stats.cardsPlayed++; stats.energySpent += cost(id); }
    if (isTroop(CARD_MAP[id])) {
      s.tracker.spawn(id);
      if (team === 0) stats.animalsDeployed++;
      const u = makeUnit(seq++, team, id, level, x, y);
      units.push(u);
      events.push({ e: 'spawn', unit: u.id, card: id, team, x, y });
    } else {
      if (team === 0) stats.spellsCast++;
      events.push({ e: 'spell', card: id, team, x, y, fx: spellDef(id).spell.fx, radius: spellDef(id).spell.radius });
      castSpell(world, team, id, level, x, y);
    }
    s.queue.push(id); s.hand[i] = draw(s);
    return res;
  }

  const view: BotView = { units, towers, hand: handOf, energy: team => sides[team].energy, canPlay: check, play };
  const botSeed = (team: number) => mulberry32((setup.seed ^ hashStr('bot' + team)) >>> 0);
  const bots = [arenaBot(setup.enemy.botId ?? 'dengeli', 1, botSeed(1))];
  if (setup.autoPlayer) bots.push(arenaBot(setup.player.botId ?? 'dengeli', 0, botSeed(0)));

  function tick(): void {
    if (phase === 'countdown') {
      count -= DT;
      if (count <= 1e-9) { phase = 'fight'; events.push({ e: 'phase', phase }); }
      return;
    }
    time += DT; left -= DT;
    if (!doubled && (phase === 'overtime' || left <= A.doubleEnergyLastSec + 1e-9)) { doubled = true; events.push({ e: 'doubleEnergy' }); }
    for (const s of sides) s.energy = Math.min(A.energyMax, s.energy + DT / A.energyRegenSec * (doubled ? 2 : 1));
    for (const bot of bots) if (!result) bot(view);
    tickZones(world);
    for (const u of units) if (!result && upkeep(u, units)) act(u);
    separate(units, walkable);
    for (const t of towers) {
      t.hitFlash = Math.max(0, t.hitFlash - DT); t.frozenT = Math.max(0, t.frozenT - DT);
      const spec = t.kind === 'side' ? A.sideTower : A.castle;
      t.cd = Math.max(0, t.cd - DT);
      t.atk = t.cd ? 1 - t.cd / spec.atkInterval : 0;
      if (!t.alive || !t.awake || t.frozenT || t.cd || result) continue;
      const foe = units.filter(u => u.team !== t.team && living(u) && dist(t, u) <= spec.range).sort((a, b) => dist(t, a) - dist(t, b))[0];
      if (!foe) continue;
      t.cd = spec.atkInterval;
      events.push({ e: 'attack', from: t.id, team: t.team, kind: 'tower', x: t.x, y: t.y, heavy: t.kind === 'castle' });
      shots.push({ id: seq++, team: t.team, kind: t.kind === 'side' ? 'arrow' : 'cannon', x1: t.x, y1: t.y, x2: foe.x, y2: foe.y, t: 0,
        dur: Math.max(DT, dist(t, foe) / spec.projSpeed), hit: () => hurtUnit(foe, spec.dmg * towerMult) });
    }
    tickShots(shots);
    for (let i = units.length - 1; i >= 0; i--) if (units[i].deadT >= 1) units.splice(i, 1);
    if (result || left > 1e-9) return;
    if (crowns[0] !== crowns[1]) finish(crowns[0] > crowns[1] ? 'win' : 'lose', 'Süre doldu');
    else if (phase === 'fight') { phase = 'overtime'; left = A.overtimeSec; events.push({ e: 'phase', phase }); }
    else finish('draw', 'Uzatmada da eşitlik');
  }

  return {
    get phase() { return phase; },
    get clock() { return Math.max(0, phase === 'countdown' ? count : left); },
    get time() { return time; },
    get doubleEnergy() { return doubled; },
    get energy() { return sides[0].energy; },
    get hand() { return handOf(0); },
    get next() { return sides[0].queue.find(id => live(sides[0], id)) ?? sides[0].queue[0]; },
    units, towers, projectiles: shots, zones, crowns,
    get deployed() { return sides[0].tracker.deployed; },
    get reserveLeft() { return sides[0].tracker.snapshot(); },
    step(dt) {
      acc += Math.min(0.1, Math.max(0, dt || 0));
      while (acc >= DT - 1e-9 && !result) { acc -= DT; tick(); }
    },
    canPlay: (i, x, y) => check(0, i, x, y),
    play: (i, x, y) => play(0, i, x, y),
    drainEvents() { const out = events; events = []; return out; },
    surrender() { finish('lose', 'Teslim oldun'); },
    result: () => result,
  };
}
