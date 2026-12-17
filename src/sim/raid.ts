// Saf, tohumlu, deterministik hisar baskını simülasyonu (16×16). Sözleşme: ./types.ts (RaidSim).
import { ARENA, BUILDING_MAP, CARD_MAP, DEFENSE_RULES, MAX_TROOPS, RAID, isSpell, isTroop, spellDef, troopDef } from '../../shared/rules/data';
import { ReserveTracker, armyTotal } from '../../shared/rules/army';
import { spellValue } from '../../shared/rules/cards';
import { footprint, levelDef } from '../../shared/rules/farm';
import { heroBattle } from '../../shared/liveops/heroes';
import { hashStr, mulberry32, rngRange } from '../../shared/rng';
import type { BattleResult, BuildingLevelDef, DefenseReport, DefenseRule } from '../../shared/types';
import { botProfile } from './bots';
import {
  DT, castSpellDef, damageUnit, dist, living, makeUnit, moveSpeed, separate, strike, tickShots, tickZones, upkeep,
  type Point, type Shot, type Unit, type World, type Zone,
} from './units';
import type { HeroInfo, PlayCheck, RaidBuilding, RaidEvent, RaidSetup, RaidSim, Team } from './types';

type Building = RaidBuilding & { cd: number; frozenT: number };
interface Nav { version: number; target: Building | null; path: number[] }
const W = RAID.gridW, H = RAID.gridH, CELLS = W * H, BREAK = 1000;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const cellOf = (x: number, y: number): number => clamp(Math.floor(y), 0, H - 1) * W + clamp(Math.floor(x), 0, W - 1);
const center = (c: number): Point => ({ x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 });
const aim = (b: Building, x: number, y: number): Point => ({ x: clamp(x, b.x, b.x + b.w), y: clamp(y, b.y, b.y + b.d) });
const gap = (b: Building, x: number, y: number): number => { const p = aim(b, x, y); return Math.hypot(p.x - x, p.y - y); };

export function createRaidSim(setup: RaidSetup): RaidSim {
  const { attacker, mode } = setup;
  const profile = botProfile(setup.opponent.botId);
  for (const [id, n] of Object.entries(attacker.reserve)) {
    if (!Object.hasOwn(CARD_MAP, id) || !isTroop(CARD_MAP[id]) || !Number.isInteger(n) || n < 0) throw new Error('Geçersiz rezerv: ' + id);
  }
  if (armyTotal(attacker.reserve) > MAX_TROOPS) throw new Error(`Rezerv en fazla ${MAX_TROOPS} birlik olabilir.`);
  for (const id of attacker.spells) if (!Object.hasOwn(CARD_MAP, id) || !isSpell(CARD_MAP[id])) throw new Error('Bilinmeyen büyü: ' + id);

  // Kahraman yalnızca baskında (saldıran oyuncu) geçerlidir; bilinmeyen kimlik geçersiz kurulumdur.
  const hero = attacker.hero && mode === 'raid' ? heroBattle(attacker.hero.id, attacker.hero.level) : null;
  if (attacker.hero && !heroBattle(attacker.hero.id, attacker.hero.level)) throw new Error('Bilinmeyen kahraman: ' + attacker.hero.id);
  let heroLeft = 0, heroCasts = 0;

  const buildings: Building[] = setup.buildings.map(b => {
    if (!Object.hasOwn(BUILDING_MAP, b.kind)) throw new Error('Bilinmeyen yapı: ' + b.kind);
    const f = footprint(b), hp = levelDef(b.kind, b.level).hp;
    return { id: b.id, kind: b.kind, level: b.level, x: f.x, y: f.y, w: f.w, d: f.d, rot: b.rot ?? 0, hp, maxHp: hp, destroyed: false, hitFlash: 0, atk: 0, cd: 0, frozenT: 0 };
  });
  const grid: (Building | null)[] = Array<Building | null>(CELLS).fill(null);
  const occupy = (b: Building, value: Building | null): void => {
    for (let y = Math.max(0, b.y); y < Math.min(H, b.y + b.d); y++) for (let x = Math.max(0, b.x); x < Math.min(W, b.x + b.w); x++) grid[y * W + x] = value;
  };
  for (const b of buildings) occupy(b, b);

  const side: Team = mode === 'defense' ? 1 : 0, defenders: Team = side ? 0 : 1;   // saldıran / savunan
  const tracker = new ReserveTracker(attacker.reserve);
  const spellsLeft: Record<string, number> = Object.fromEntries(Array.from(new Set(attacker.spells)).slice(0, RAID.spellSlots).map(id => [id, RAID.spellCharges]));
  const levelFor = (id: string): number => attacker.levels[id] ?? attacker.levelBase;
  const units: Unit[] = [], shots: Shot[] = [], zones: Zone[] = [], navs = new Map<number, Nav>();
  let events: RaidEvent[] = [], seq = 1, version = 0, time = 0, acc = 0, stars = 0, razed = 0, towersDown = 0;
  let result: BattleResult | null = null;
  const total = buildings.reduce((s, b) => s + (b.kind === 'fence' ? 0 : b.maxHp), 0);   // duvarlar sayılmaz (K4)
  const stats = { cardsPlayed: 0, animalsDeployed: 0, animalsLost: 0, spellsCast: 0, damage: 0, towersDestroyed: 0, towersLost: 0, energySpent: 0 };
  /** Baskında ölen saldıran birlikler (kart başına): eğitilmiş orduyu eksiltir. */
  const losses: Record<string, number> = {};
  /** Savunma yapılarının savaş dökümü (savaş raporu). */
  const defStats = new Map<string, { shots: number; damage: number; kills: number; slowed: number; healed: number }>();
  for (const b of buildings) if (DEFENSE_RULES[b.kind]) defStats.set(b.id, { shots: 0, damage: 0, kills: 0, slowed: 0, healed: 0 });
  const destruction = (): number => (total ? Math.floor(100 * razed / total) : 0);
  const loot = (): number => (mode === 'defense' ? 0 : Math.round(setup.lootable * RAID.lootPct * destruction() / 100));

  function finish(reason: string): void {
    if (result) return;
    const defenses: DefenseReport[] = buildings.filter(b => defStats.has(b.id)).map(b => {
      const d = defStats.get(b.id)!;
      return { id: b.id, kind: b.kind, level: b.level, shots: d.shots, damage: Math.round(d.damage), kills: d.kills, slowed: d.slowed, healed: Math.round(d.healed), destroyed: b.destroyed };
    });
    result = {
      mode, outcome: stars ? 'win' : 'lose', stars, destruction: destruction(), loot: loot(), durationSec: Math.round(time), reason,
      ...(mode === 'raid' ? { losses: { ...losses } } : {}), ...(defenses.length ? { defenses } : {}),
      opponent: { name: setup.opponent.name, avatar: profile.avatar, isBot: true, botId: profile.id, level: setup.opponent.level, trophies: setup.opponent.trophies },
      stats: { ...stats, damage: Math.round(stats.damage), towersDestroyed: side ? 0 : towersDown, towersLost: side ? towersDown : 0 },
      yourTowers: side ? towersDown : 0, theirTowers: side ? 0 : towersDown,
    };
    events.push({ e: 'end', stars });
  }
  function hurtUnit(u: Unit, dmg: number): void {
    if (!living(u) || result) return;
    damageUnit(u, dmg);
    events.push({ e: 'hit', team: u.team, x: u.x, y: u.y, dmg: Math.round(dmg), target: 'unit' });
    if (living(u)) return;
    if (u.team === side) { stats.animalsLost++; if (mode === 'raid') losses[u.card] = (losses[u.card] ?? 0) + 1; }
    events.push({ e: 'death', unit: u.id, card: u.card, team: u.team, x: u.x, y: u.y });
  }
  function hurtBuilding(b: Building, dmg: number): void {
    if (b.destroyed || result) return;
    stats.damage += Math.min(b.hp, dmg);
    b.hp -= dmg; b.hitFlash = 0.15;
    events.push({ e: 'hit', team: defenders, x: b.x + b.w / 2, y: b.y + b.d / 2, dmg: Math.round(dmg), target: 'building' });
    if (b.hp > 0.001) return;
    b.hp = 0; b.destroyed = true; b.atk = 0;
    occupy(b, null); version++;
    events.push({ e: 'buildingDown', id: b.id, kind: b.kind });
    if (DEFENSE_RULES[b.kind]) towersDown++;   // savunma yapıları (kule, okçu, havan, sunak) "kule" sayılır
    if (b.kind !== 'fence') razed += b.maxHp;
    const pct = destruction();
    const n = (pct >= RAID.starPct ? 1 : 0) + (buildings.some(o => o.kind === 'barn' && o.destroyed) ? 1 : 0) + (pct === 100 ? 1 : 0);
    if (n > stars) { stars = n; events.push({ e: 'star', stars }); }
    if (buildings.every(o => o.destroyed || o.kind === 'fence')) finish('Tüm yapılar yıkıldı');
  }

  const world: World<Building> = {
    units, shots, zones, nextId: () => seq++,
    foeStructs: team => (team === side ? buildings.filter(b => !b.destroyed) : []),
    gap, aim, hurtUnit, hurtStruct: hurtBuilding,
    freezeStruct: (b, sec) => { b.frozenT = Math.max(b.frozenT, sec); },
  };

  // Ülke garnizonu: bot ülkenin hazır ordusu hisarın içinde bekler.
  // Konumlar deterministiktir; yapıların üstüne ve başka askerin içine doğmazlar.
  if (setup.garrison) {
    const candidates: Point[] = [];
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const p = { x: x + 0.5, y: y + 0.5 };
      if (!grid[cellOf(p.x, p.y)]) candidates.push(p);
    }
    const core = buildings.find(b => b.kind === 'barn');
    const cx = core ? core.x + core.w / 2 : W / 2, cy = core ? core.y + core.d / 2 : H / 2;
    const spawnRng = mulberry32((setup.seed ^ hashStr('garrison-spawn')) >>> 0);
    candidates.sort((a, b) => (dist(a, { x: cx, y: cy }) + spawnRng() * 0.2) - (dist(b, { x: cx, y: cy }) + spawnRng() * 0.2));
    for (const [id, amount] of Object.entries(setup.garrison.reserve)) {
      if (!Object.hasOwn(CARD_MAP, id) || !isTroop(CARD_MAP[id]) || !Number.isInteger(amount) || amount < 0) continue;
      for (let n = 0; n < amount; n++) {
        const radius = troopDef(id).radius;
        const at = candidates.find(p => units.every(u => !living(u) || dist(u, p) >= u.radius + radius + 0.12));
        if (!at) break;
        candidates.splice(candidates.indexOf(at), 1);
        const unit = makeUnit(seq++, defenders, id, setup.garrison.levels[id] ?? setup.garrison.levelBase, at.x, at.y);
        const hpMult = Math.max(1, Math.min(1.5, setup.garrison.hpMult ?? 1));
        unit.hp *= hpMult; unit.maxHp *= hpMult;
        unit.state = 'idle'; unit.spawnT = 1;
        units.push(unit);
      }
    }
  }

  /** Yakın dövüşte araya başka bir yapı (özellikle duvar) giriyorsa vurulamaz. */
  function walled(from: Point, b: Building): boolean {
    const to = aim(b, from.x, from.y), own = grid[cellOf(from.x, from.y)], n = Math.ceil(dist(from, to) * 4);
    for (let i = 1; i < n; i++) {
      const o = grid[cellOf(from.x + (to.x - from.x) * i / n, from.y + (to.y - from.y) * i / n)];
      if (o && o !== b && o !== own) return true;
    }
    return false;
  }
  function inReach(p: Point, u: Unit, b: Building): boolean {
    const d = troopDef(u.card);
    return gap(b, p.x, p.y) <= d.range + u.radius && (d.attackType === 'ranged' || !walled(p, b));
  }

  /** Hedef ve yol. Yol yoksa en ucuz yoldaki ilk engel (duvar dahil) hedeflenir; eşitlikte küçük id. */
  function plan(u: Unit): Nav {
    const d = troopDef(u.card);
    const standing = buildings.filter(b => !b.destroyed && b.kind !== 'fence');
    const liked = standing.filter(b => d.raidTarget === 'defense' ? !!DEFENSE_RULES[b.kind]
      : d.raidTarget === 'resource' && (b.kind === 'goldfield' || b.kind === 'storage' || b.kind === 'lab'));
    const goals = (liked.length ? liked : standing).sort((a, b) => (a.id < b.id ? -1 : 1));
    if (!goals.length) return { version, target: null, path: [] };
    // Dijkstra: yapı hücresinden geçmek "önce yık" demektir, bu yüzden açık yol her zaman daha ucuzdur.
    const cost = Array<number>(CELLS).fill(Infinity), prev = Array<number>(CELLS).fill(-1), done = new Uint8Array(CELLS);
    const first = Array<Building | null>(CELLS).fill(null);
    const start = cellOf(u.x, u.y);
    cost[start] = 0;
    for (;;) {
      let c = -1;
      for (let i = 0; i < CELLS; i++) if (!done[i] && cost[i] < Infinity && (c < 0 || cost[i] < cost[c])) c = i;
      if (c < 0) break;
      done[c] = 1;
      const cx = c % W, cy = Math.floor(c / W);
      for (const [dx, dy] of DIRS) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const n = y * W + x, o = grid[n];
        if (dx && dy && (o || grid[c] || grid[cy * W + x] || grid[y * W + cx])) continue;   // köşe kesme yok
        const next = cost[c] + (dx && dy ? Math.SQRT2 : 1) + (o ? BREAK + o.maxHp / 100 : 0);
        const block = first[c] ?? o;
        if (next < cost[n] - 1e-9 || (next < cost[n] + 1e-9 && !done[n] && block && first[n] && block.id < first[n]!.id)) {
          cost[n] = next; prev[n] = c; first[n] = block;
        }
      }
    }
    let best: { b: Building; cell: number } | null = null;
    for (const b of goals) for (let c = 0; c < CELLS; c++) {
      if (cost[c] === Infinity || grid[c] === b || (best && cost[c] >= cost[best.cell] - 1e-9) || !inReach(center(c), u, b)) continue;
      best = { b, cell: c };
    }
    if (!best) return { version, target: goals[0], path: [] };
    const path: number[] = [];
    for (let c = best.cell; c >= 0 && c !== start; c = prev[c]) path.unshift(c);
    const k = path.findIndex(c => grid[c]);
    return k < 0 ? { version, target: best.b, path } : { version, target: grid[path[k]], path: path.slice(0, k) };
  }

  function act(u: Unit): void {
    let nav = navs.get(u.id);
    if (!nav || nav.version !== version) navs.set(u.id, nav = plan(u));
    const b = nav.target, d = troopDef(u.card);
    u.atk = 0;
    if (!b) { u.state = 'idle'; return; }
    if (u.targetKey !== b.id) { u.targetKey = b.id; if (d.ability.id === 'stunFirst') u.hits = 0; }
    if (inReach(u, u, b)) {
      u.state = 'attack'; u.facing = b.x + b.w / 2 >= u.x ? 1 : -1;
      if (!u.cd) {
        u.cd = d.atkInterval;
        const { ranged, heavy } = strike(world, u, b);
        events.push({ e: 'attack', team: u.team, kind: ranged ? 'ranged' : 'melee', x: u.x, y: u.y, heavy });
      }
      u.atk = 1 - u.cd / d.atkInterval;
      return;
    }
    u.state = 'walk';
    let step = moveSpeed(u) * DT;
    while (step > 1e-6) {
      const here = center(cellOf(u.x, u.y));
      const p = nav.path.length ? center(nav.path[0]) : dist(u, here) > 0.05 ? here : aim(b, u.x, u.y);
      const len = dist(u, p);
      if (len < 1e-6) { if (!nav.path.length) break; nav.path.shift(); continue; }
      const s = Math.min(step, len);
      u.facing = p.x >= u.x ? 1 : -1;
      u.x += (p.x - u.x) / len * s; u.y += (p.y - u.y) / len * s;
      u.walked += s; step -= s;
      if (s < len || !nav.path.length) break;
      nav.path.shift();
    }
  }

  /** Savunmacı birlikler kendilerine yaklaşan saldıran orduyu seçip otomatik karşılık verir. */
  function actGarrison(u: Unit): void {
    const foes = units.filter(o => o.team === side && living(o));
    const target = foes.sort((a, b) => dist(u, a) - dist(u, b))[0];
    if (!target) { u.state = 'idle'; u.atk = 0; return; }
    const d = troopDef(u.card), distance = dist(u, target);
    const reach = d.range + u.radius + target.radius;
    u.atk = 0;
    if (distance <= reach + 0.03) {
      u.state = 'attack'; u.facing = target.x >= u.x ? 1 : -1;
      if (!u.cd) {
        u.cd = d.atkInterval;
        const { ranged, heavy } = strike(world, u, target);
        events.push({ e: 'attack', team: u.team, kind: ranged ? 'ranged' : 'melee', x: u.x, y: u.y, heavy });
      }
      u.atk = 1 - u.cd / d.atkInterval;
      return;
    }
    u.state = 'walk';
    const step = moveSpeed(u) * DT;
    const dx = (target.x - u.x) / Math.max(0.001, distance), dy = (target.y - u.y) / Math.max(0.001, distance);
    const angles = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, Math.PI];
    for (const angle of angles) {
      const vx = dx * Math.cos(angle) - dy * Math.sin(angle), vy = dx * Math.sin(angle) + dy * Math.cos(angle);
      const nx = u.x + vx * step, ny = u.y + vy * step;
      if (nx < 0.4 || ny < 0.4 || nx > W - 0.4 || ny > H - 0.4 || grid[cellOf(nx, ny)]) continue;
      if (units.some(o => o !== u && living(o) && dist(o, { x: nx, y: ny }) < o.radius + u.radius + 0.04)) continue;
      u.x = nx; u.y = ny; u.walked += step; u.facing = vx >= 0 ? 1 : -1; return;
    }
    u.state = 'idle';
  }

  const inside = (x: number, y: number): boolean => x >= 0 && x <= W && y >= 0 && y <= H;
  function checkDeploy(card: string, x: number, y: number): PlayCheck {
    const no = (reason: string): PlayCheck => ({ ok: false, reason });
    if (result) return no('Savaş bitti.');
    if (!tracker.canSpawn(card)) return no('Bu birliğin kalmadı.');
    if (!inside(x, y)) return no('Alanın dışı.');
    const r = RAID.deployRing;
    if (!(x < r || x >= W - r || y < r || y >= H - r)) return no('Birliği yalnızca yapı alanının dışına indirebilirsin.');
    return grid[cellOf(x, y)] ? no('Burada bir yapı var.') : { ok: true };
  }
  function checkCast(card: string, x: number, y: number): PlayCheck {
    if (result) return { ok: false, reason: 'Savaş bitti.' };
    if (!(spellsLeft[card] > 0)) return { ok: false, reason: 'Bu büyü hakkın kalmadı.' };
    return inside(x, y) ? { ok: true } : { ok: false, reason: 'Alanın dışı.' };
  }
  function doDeploy(card: string, x: number, y: number): PlayCheck {
    const res = checkDeploy(card, x, y);
    if (!res.ok) return res;
    tracker.spawn(card);
    const u = makeUnit(seq++, side, card, levelFor(card), x, y);
    if (hero) {                                                        // kahraman pasifi: indirilen her birliğe uygulanır
      u.maxHp = Math.round(u.maxHp * hero.hpMult); u.hp = u.maxHp;
      if (hero.dmgMult !== 1) u.dmgMult = hero.dmgMult;
    }
    units.push(u);
    stats.animalsDeployed++; stats.cardsPlayed++;
    events.push({ e: 'deploy', unit: u.id, card, team: u.team, x, y });
    return res;
  }
  function doCast(card: string, x: number, y: number): PlayCheck {
    const res = checkCast(card, x, y);
    if (!res.ok) return res;
    spellsLeft[card]--; stats.spellsCast++; stats.cardsPlayed++;
    const def = spellDef(card), { fx, radius } = def.spell;
    events.push({ e: 'spell', card, fx, team: side, x, y, radius });
    const bonus = hero && fx !== 'haste' ? hero.spellMult : 1;
    castSpellDef(world, side, def.spell, Math.round(spellValue(def, levelFor(card)) * bonus), x, y);
    return res;
  }

  /** Kahraman etkin yeteneği: kart değildir, hak sayısı yoktur; bekleme süresiyle yeniden kullanılır. */
  function checkHero(x: number, y: number): PlayCheck {
    if (!hero || mode !== 'raid') return { ok: false, reason: 'Savaşta kahraman yok.' };
    if (result) return { ok: false, reason: 'Savaş bitti.' };
    if (heroLeft > 1e-9) return { ok: false, reason: `${hero.name} hazır değil (${Math.ceil(heroLeft)} sn).` };
    return inside(x, y) ? { ok: true } : { ok: false, reason: 'Alanın dışı.' };
  }
  function doHero(x: number, y: number): PlayCheck {
    const res = checkHero(x, y);
    if (!res.ok || !hero) return res;
    heroLeft = hero.cooldown; heroCasts++;
    events.push({ e: 'spell', card: 'hero:' + hero.id, fx: hero.spell.fx, team: side, x, y, radius: hero.spell.radius });
    castSpellDef(world, side, hero.spell, hero.value, x, y);
    return res;
  }
  const heroInfo = (): HeroInfo | null => (hero ? {
    id: hero.id, name: hero.name, level: hero.level, fx: hero.spell.fx, radius: hero.spell.radius, cooldown: hero.cooldown,
    left: heroLeft, ready: heroLeft <= 1e-9 && !result, casts: heroCasts,
  } : null);

  // Savunma testi: saldıran bot birliklerini tek kenardan indirir, sonra büyülerini kullanır.
  const ai = mulberry32((setup.seed ^ hashStr('attack')) >>> 0);
  const edge = Math.floor(ai() * 4);
  let aiWait = 1;
  function botAttack(): void {
    if ((aiWait -= DT) > 0) return;
    aiWait = rngRange(ai, 0.8, 1.8);
    const ids = Object.keys(attacker.reserve).filter(id => tracker.left(id) > 0);
    if (ids.length) {
      const id = ids.reduce((a, b) => (troopDef(b).hp > troopDef(a).hp ? b : a));   // önce dayanıklılar
      const along = rngRange(ai, 3, 13);
      const [x, y] = [[along, 0.7], [W - 0.7, along], [along, H - 0.7], [0.7, along]][edge];
      doDeploy(id, x, y);
      return;
    }
    for (const id of Object.keys(spellsLeft)) {
      const fx = spellDef(id).spell.fx;
      const hurting = fx === 'lightning' || fx === 'poison' || fx === 'freeze';
      const unit = hurting ? undefined : units.find(u => living(u) && (fx !== 'heal' || u.hp < u.maxHp * 0.6));
      const tower = hurting ? buildings.find(b => !b.destroyed && !!DEFENSE_RULES[b.kind]) : undefined;
      const at = unit ?? (tower && { x: tower.x + tower.w / 2, y: tower.y + tower.d / 2 });
      if (at && doCast(id, at.x, at.y).ok) return;
    }
  }

  /** Savunma yapısının verdiği hasarı kayda geçirerek saldırgana uygular (savaş raporu için). */
  function hurtBy(t: Building, u: Unit, dmg: number): void {
    if (!living(u) || result) return;
    const d = defStats.get(t.id);
    const before = u.hp + u.shield;
    hurtUnit(u, dmg);
    if (!d) return;
    d.damage += Math.max(0, before - (u.hp + u.shield));
    if (!living(u)) d.kills++;
  }
  /** Alan hasarı: merkeze `splash` (+ birlik yarıçapı) mesafedeki tüm saldırganlar `dmg` alır. */
  const inBlast = (o: Unit, p: Point, splash: number): boolean => o.team === side && living(o) && dist(o, p) <= splash + o.radius;

  /**
   * Savunma sınıfları (kurallar game_balance.json `defense` + seviye alanları; hepsi deterministik, eşitlikte küçük id):
   *  - nearest (tek hedef): menzildeki en yakın saldırgana top atar.
   *  - weakest (uzun menzil): menzildeki canı en az saldırgana ok atar.
   *  - cluster (alan): minRange..range arasındaki, çevresinde en çok saldırgan bulunan hedefe havan atar; isabet anındaki
   *    konuma `splash` yarıçaplı alan hasarı verir (hareket eden hedef kaçabilir).
   *  - aura (destek): menzilde saldırgan varsa hepsini yaralar + yavaşlatır, menzildeki savunma birliklerini iyileştirir.
   */
  function fireDefense(t: Building, rule: DefenseRule): void {
    const spec: BuildingLevelDef = levelDef(t.kind, t.level), from = { x: t.x + t.w / 2, y: t.y + t.d / 2 };
    const every = spec.atkInterval ?? 1;
    t.cd = Math.max(0, t.cd - DT);
    t.atk = t.cd ? 1 - t.cd / every : 0;
    if (t.frozenT || t.cd || result) return;
    const range = spec.range ?? 0, minRange = spec.minRange ?? 0, dmg = spec.dmg ?? 0;
    const inRange = units
      .filter(u => u.team === side && living(u))
      .map(u => ({ u, d: dist(from, u) }))
      .filter(c => c.d <= range && c.d >= minRange);
    if (!inRange.length) return;
    const stat = defStats.get(t.id)!;
    const byId = (a: { u: Unit; d: number }, b: { u: Unit; d: number }): number => a.u.id - b.u.id;
    const nearest = (a: { u: Unit; d: number }, b: { u: Unit; d: number }): number => a.d - b.d || byId(a, b);
    const flight = (to: Point, speed: number): number => Math.max(DT, dist(from, to) / speed);
    const attack = (): void => { t.cd = every; stat.shots++; events.push({ e: 'attack', team: defenders, kind: 'tower', x: from.x, y: from.y, heavy: rule.cls === 'area' }); };

    if (rule.target === 'aura') {
      attack();
      for (const c of inRange) {
        hurtBy(t, c.u, dmg);
        if (!living(c.u)) continue;
        c.u.slowT = Math.max(c.u.slowT, spec.slowSec ?? 0); c.u.slowPct = Math.max(c.u.slowPct, spec.slow ?? 0);
        stat.slowed++;
      }
      for (const o of units) {
        if (o.team !== defenders || !living(o) || o.hp >= o.maxHp || dist(from, o) > range) continue;
        const add = Math.min(o.maxHp - o.hp, spec.heal ?? 0);
        o.hp += add; stat.healed += add;
      }
      zones.push({ id: seq++, team: defenders, fx: 'freeze', x: from.x, y: from.y, radius: range, age: 0, life: 0.5, value: 0, slow: 0, buildingMult: 1, tick: 0 });
      return;
    }
    if (rule.target === 'cluster') {
      const splash = spec.splash ?? 0;
      const crowd = inRange.map(c => ({ ...c, n: units.filter(o => inBlast(o, c.u, splash)).length }));
      const pick = crowd.sort((a, b) => b.n - a.n || nearest(a, b))[0];
      const at = { x: pick.u.x, y: pick.u.y };
      attack();
      shots.push({ id: seq++, team: defenders, kind: 'cannon', x1: from.x, y1: from.y, x2: at.x, y2: at.y, t: 0, dur: flight(at, ARENA.sideTower.projSpeed * 0.55),
        hit: () => {
          if (result) return;
          zones.push({ id: seq++, team: defenders, fx: 'lightning', x: at.x, y: at.y, radius: splash, age: 0, life: 0.35, value: 0, slow: 0, buildingMult: 1, tick: 0 });
          for (const o of units) if (inBlast(o, at, splash)) hurtBy(t, o, dmg);
        } });
      return;
    }
    const foe = (rule.target === 'weakest' ? inRange.sort((a, b) => a.u.hp - b.u.hp || nearest(a, b)) : inRange.sort(nearest))[0].u;
    attack();
    const weakest = rule.target === 'weakest';
    shots.push({ id: seq++, team: defenders, kind: weakest ? 'arrow' : 'cannon', x1: from.x, y1: from.y, x2: foe.x, y2: foe.y, t: 0,
      dur: flight(foe, ARENA.sideTower.projSpeed * (weakest ? 1.4 : 1)), hit: () => hurtBy(t, foe, dmg) });
  }

  function tick(): void {
    time += DT;
    if (heroLeft > 0) heroLeft = Math.max(0, heroLeft - DT);
    if (mode === 'defense') botAttack();
    tickZones(world);
    for (const u of units) if (!result && upkeep(u, units)) { if (u.team === side) act(u); else actGarrison(u); }
    separate(units, (x, y) => x >= 0 && x <= W && y >= 0 && y <= H && !grid[cellOf(x, y)]);
    for (const t of buildings) {
      t.hitFlash = Math.max(0, t.hitFlash - DT); t.frozenT = Math.max(0, t.frozenT - DT);
      const rule = DEFENSE_RULES[t.kind];
      if (rule && !t.destroyed && t.level >= 1) fireDefense(t, rule);
    }
    tickShots(shots);
    for (let i = units.length - 1; i >= 0; i--) if (units[i].deadT >= 1) { navs.delete(units[i].id); units.splice(i, 1); }
    if (result) return;
    if (time >= RAID.durationSec - 1e-9) finish('Süre doldu');
    else if (!tracker.leftTotal() && !units.some(u => u.team === side && living(u)) && !shots.length && !zones.length
      && !Object.keys(spellsLeft).some(id => spellsLeft[id] > 0 && ['lightning', 'poison'].includes(spellDef(id).spell.fx))) finish('Birliklerin tükendi');
  }

  const botOnly: PlayCheck = { ok: false, reason: 'Savunma testinde saldıran bottur.' };
  return {
    get phase() { return result ? 'ended' : 'deploy'; },
    get clock() { return Math.max(0, RAID.durationSec - time); },
    units, buildings, projectiles: shots, zones,
    get stars() { return stars; },
    get destruction() { return destruction(); },
    get loot() { return loot(); },
    get reserveLeft() { return tracker.snapshot(); },
    get spellsLeft() { return { ...spellsLeft }; },
    get deployed() { return tracker.deployed; },
    step(dt) {
      acc += Math.min(0.1, Math.max(0, dt || 0));
      while (acc >= DT - 1e-9 && !result) { acc -= DT; tick(); }
    },
    canDeploy: (c, x, y) => (mode === 'defense' ? botOnly : checkDeploy(c, x, y)),
    deploy: (c, x, y) => (mode === 'defense' ? botOnly : doDeploy(c, x, y)),
    canCast: (c, x, y) => (mode === 'defense' ? botOnly : checkCast(c, x, y)),
    cast: (c, x, y) => (mode === 'defense' ? botOnly : doCast(c, x, y)),
    get hero() { return heroInfo(); },
    canCastHero: (x, y) => checkHero(x, y),
    castHero: (x, y) => doHero(x, y),
    drainEvents() { const out = events; events = []; return out; },
    endNow() { finish('Savaşı bitirdin'); },
    result: () => result,
  };
}
