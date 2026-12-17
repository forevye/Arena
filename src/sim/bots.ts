// Botlar: arena destesi/ordusu, baskın rakipleri, bot hisarı yerleşimi ve arena yapay zekâsı. Hepsi tohumlu.
import { ARENA as A, BOTS, BUILDING_MAP, DECK_SIZE, MAX_CARD_LEVEL, MAX_TROOPS, RAID, REGIONS, isSpell, isTroop, spellDef, troopDef } from '../../shared/rules/data';
import { cardsUnlockedIn, regionIndex, spellValue } from '../../shared/rules/cards';
import { barnLevel, canPlace, countKind, findFreeSpot, limitFor, maxLevelFor } from '../../shared/rules/farm';
import { hashStr, mulberry32, pick, rngInt, rngRange, shuffle, type Rng } from '../../shared/rng';
import type { BotFarmSave, BotProfile, BuildingInst, BuildingKind, SaveData, TroopDef } from '../../shared/types';
import { DT, dist, living, type Point } from './units';
import type { ArenaTower, ArenaUnit, HandCard, PlayCheck, SideSetup, Team } from './types';

export function botProfile(botId: string): BotProfile {
  const p = BOTS.find(b => b.id === botId);
  if (!p) throw new Error('Bilinmeyen bot: ' + botId);
  return p;
}
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const dps = (t: TroopDef): number => t.dmg / t.atkInterval;
const splashes = (t: TroopDef): boolean => t.ability.id === 'stomp' || t.ability.id === 'splashSlow';

/** Stilin sevdiği birlik (deste seçimi ve sahaya sürme). */
const LIKES: Record<BotProfile['style'], (t: TroopDef) => number> = {
  acemi: t => -t.cost,
  savunmaci: t => t.hp / 250 + (t.ability.id === 'healAura' ? 4 : 0) + (t.attackType === 'ranged' ? 2 : 0),
  hucumcu: t => t.speed * 2 + dps(t) / 40 - t.cost / 2,
  dengeli: t => t.hp / 600 + dps(t) / 60,
  usta: t => (t.hp / 200 + dps(t) / 15) / t.cost + (splashes(t) ? 1 : 0),
};

export function botSide(botId: string, region: number, playerLevels: Record<string, number> | undefined, rng: Rng): SideSetup {
  const bot = botProfile(botId);
  const reg = clamp(Math.floor(region) || 1, 1, REGIONS.length);
  const pool = cardsUnlockedIn(reg);
  const jitter = bot.style === 'acemi' ? 4 : 1.5;
  const troops = pool.filter(isTroop).map(t => ({ t, s: LIKES[bot.style](t) + rng() * jitter })).sort((a, b) => b.s - a.s).map(x => x.t);
  const spells = shuffle(rng, pool.filter(isSpell));
  const spellCount = Math.min(spells.length, Math.max(bot.spellUse >= 0.5 ? 2 : 1, DECK_SIZE - troops.length));
  const deckTroops = troops.slice(0, DECK_SIZE - spellCount);
  const deck = [...deckTroops, ...spells.slice(0, DECK_SIZE - deckTroops.length)].map(c => c.id);
  // Rezerv: her birlikten en az 1, kalanı ucuzdan pahalıya; toplam 10.
  const reserve: Record<string, number> = {};
  const order = deckTroops.slice().sort((a, b) => a.cost - b.cost);
  for (let i = 0; i < MAX_TROOPS; i++) { const { id } = order[i % order.length]; reserve[id] = (reserve[id] ?? 0) + 1; }
  let level = clamp(A.regionBaseLevel[reg] + bot.levelOffset, 1, MAX_CARD_LEVEL);
  const mine = Object.values(playerLevels ?? {});
  if (mine.length) level = Math.min(level, Math.round(mine.reduce((a, b) => a + b, 0) / mine.length));   // GDD: seviyeler olabildiğince yakın
  return { name: bot.name, botId, deck: shuffle(rng, deck), levels: Object.fromEntries(deck.map(id => [id, level])), reserve };
}

/** Üç bot rakip (kolay/denk/zor). Kaydı değiştirmez. */
export function generateOpponents(save: SaveData, now: number, rng: Rng): BotFarmSave[] {
  const region = regionIndex(save.res.trophies);
  const pool = BOTS.filter(b => b.minRegion <= region);
  const base = clamp(Math.round((barnLevel(save.farm.buildings) + region) / 2), 1, 5);
  return [-1, 0, 1].map((d, i) => {
    const bot = pick(rng, pool), seed = (rng() * 0xffffffff) >>> 0;
    return {
      id: `f${now.toString(36)}-${i}${(seed % 1296).toString(36)}`, botId: bot.id, name: bot.name, avatar: bot.avatar, seed,
      power: clamp(base + d, 1, 5), trophies: Math.max(0, save.res.trophies + d * 60 + rngInt(rng, -25, 25)),
    };
  });
}

/** Rakip kartından tohumlu, `canPlace` ve `limitFor` uyumlu bot hisarı. */
export function botFarm(farm: BotFarmSave): { buildings: BuildingInst[]; lootable: number } {
  const rng = mulberry32((farm.seed ^ hashStr(farm.botId)) >>> 0);
  const power = clamp(Math.round(farm.power) || 1, 1, 5);
  const barn = Math.min(BUILDING_MAP.barn.maxLevel, power);
  const out: BuildingInst[] = [];
  const put = (kind: BuildingKind, at: Point | null): void => {
    if (!at || countKind(out, kind) >= limitFor(kind, barn) || !canPlace(out, kind, at.x, at.y).ok) return;
    const level = kind === 'barn' ? barn : clamp(power - rngInt(rng, 0, 1), 1, Math.max(1, maxLevelFor(kind, barn)));
    out.push({ id: 'e' + out.length, kind, x: at.x, y: at.y, level, rot: 0 });
  };
  const place = (kind: BuildingKind, n: number, near: () => Point): void => {
    for (let i = 0; i < n; i++) put(kind, findFreeSpot(out, kind, 0, near()));
  };
  const bx = 6 + rngInt(rng, -1, 1), by = 6 + rngInt(rng, -1, 1);
  put('barn', { x: bx, y: by });
  // Kale çevresinde savunma duvarı: güç arttıkça halka tamamlanır.
  const ring: Point[] = [];
  for (let i = 0; i < 4; i++) ring.push({ x: bx - 1 + i, y: by - 1 });
  for (let i = 0; i < 4; i++) ring.push({ x: bx + 3, y: by - 1 + i });
  for (let i = 0; i < 4; i++) ring.push({ x: bx + 3 - i, y: by + 3 });
  for (let i = 0; i < 4; i++) ring.push({ x: bx - 1, y: by + 3 - i });
  const start = rngInt(rng, 0, ring.length - 1);
  for (let i = 0; i < [6, 10, 16, 16, 16][power - 1]; i++) put('fence', ring[(start + i) % ring.length]);
  const corners = shuffle(rng, [[-3, -3], [4, -3], [4, 4], [-3, 4]]);
  let corner = 0;
  place('tower', [1, 2, 2, 3, 4][power - 1], () => { const [dx, dy] = corners[corner++ % 4]; return { x: bx + dx, y: by + dy }; });
  const anywhere = (): Point => ({ x: rngInt(rng, 2, 12), y: rngInt(rng, 2, 12) });
  place('goldfield', 1 + (power >> 1), anywhere);
  place('storage', power >= 3 ? 2 : 1, anywhere);
  for (const kind of ['lab', 'shelter', 'camp', 'board', 'clanhouse'] as const) place(kind, 1, anywhere);
  // Savunma çeşitliliği (okçu / havan / sunak): en SONA eklenir, böylece önceki yerleşim ve rng akışı değişmez; sayıyı `limitFor` sınırlar.
  place('archer', [0, 1, 1, 2, 3][power - 1], anywhere);
  place('mortar', [0, 0, 1, 1, 2][power - 1], anywhere);
  place('shrine', [0, 0, 0, 1, 1][power - 1], anywhere);
  return { buildings: out, lootable: Math.round(RAID.lootBase * power ** RAID.lootPow) };
}

/* ───────────── Arena yapay zekâsı ───────────── */

export interface BotView {
  readonly units: readonly ArenaUnit[];
  readonly towers: readonly ArenaTower[];
  hand(team: Team): readonly HandCard[];
  energy(team: Team): number;
  canPlay(team: Team, i: number, x: number, y: number): PlayCheck;
  play(team: Team, i: number, x: number, y: number): PlayCheck;
}

/** Her sabit adımda çağrılır; düşünme aralığı dolunca en fazla bir kart oynar. Oyuncuyla aynı kurallara tabidir. */
export function arenaBot(botId: string, team: Team, rng: Rng): (v: BotView) => void {
  const p = botProfile(botId);
  let wait = rngRange(rng, p.think[0], p.think[1]);
  return v => {
    wait -= DT;
    if (wait > 0) return;
    wait = rngRange(rng, p.think[0], p.think[1]);
    decide(p, team, rng, v);
  };
}

function spellTarget(card: string, foes: ArenaUnit[], mine: ArenaUnit[]): ArenaUnit | null {
  const { fx, radius } = spellDef(card).spell;
  const cluster = (list: ArenaUnit[]) => list.map(u => ({ u, n: list.filter(o => dist(o, u) <= radius).length })).sort((a, b) => b.n - a.n)[0];
  if (fx === 'heal') return cluster(mine.filter(u => u.hp < u.maxHp * 0.6))?.u ?? null;
  const c = cluster(fx === 'haste' || fx === 'shield' ? mine : foes);
  if (!c) return null;
  if (c.n >= 2) return c.u;
  return fx === 'lightning' && c.u.maxHp >= 400 && c.u.hp <= spellValue(spellDef(card), 1) ? c.u : null;
}

/** Stil ayarları. tolerance: kulelere bırakılan tehdit canı; start/support: hücum başlatma ve destekleme enerjisi. */
const TACTICS: Record<Exclude<BotProfile['style'], 'acemi'>, { tolerance: number; start: number; support: number }> = {
  savunmaci: { tolerance: 250, start: 9.5, support: 7 },
  hucumcu: { tolerance: 900, start: 6, support: 3 },
  dengeli: { tolerance: 500, start: 8, support: 5 },
  usta: { tolerance: 450, start: 9, support: 4 },
};

function decide(p: BotProfile, team: Team, rng: Rng, v: BotView): void {
  const depth = (y: number): number => (team === 0 ? y : A.h - y); // kendi tabanına yaklaştıkça büyür
  const front = A.river.y1 + 0.2, back = A.h - 4;
  const foes = v.units.filter(u => u.team !== team && living(u)), mine = v.units.filter(u => u.team === team && living(u));
  const threats = foes.filter(u => depth(u.y) > A.h / 2).sort((a, b) => depth(b.y) - depth(a.y));
  const hand = v.hand(team), energy = v.energy(team);

  if (rng() < p.spellUse) {
    for (let i = 0; i < hand.length; i++) {
      const c = hand[i];
      if (c.kind !== 'spell' || c.cost > energy) continue;
      const t = spellTarget(c.card, foes, mine);
      if (t && v.canPlay(team, i, t.x, t.y).ok) { v.play(team, i, t.x, t.y); return; }
    }
  }
  const troops = hand.flatMap((c, i) => (c.kind === 'troop' && c.left > 0 && c.cost <= energy ? [{ i, d: troopDef(c.card) }] : []));
  if (!troops.length) return;
  const bridge = (x: number): number => A.bridges.x.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  const send = (score: (d: TroopDef) => number, lane: number, at: number): void => {
    const { i } = troops.map(c => ({ i: c.i, s: score(c.d) })).sort((a, b) => b.s - a.s)[0];
    const x = clamp(lane + rngRange(rng, -0.8, 0.8), 0.5, A.w - 0.5), d = clamp(at, front, back), y = team === 0 ? d : A.h - d;
    if (v.canPlay(team, i, x, y).ok) v.play(team, i, x, y);
  };
  if (p.style === 'acemi') {   // plansız: rastgele birlik, rastgele yer
    const near = threats[0] && rng() < 0.5 ? threats[0] : undefined;   // tehdidi yarı yarıya fark eder
    if (energy >= 5 || near) send(() => rng(), near ? bridge(near.x) : pick(rng, A.bridges.x), near ? depth(near.y) + 1.5 : rngRange(rng, front, back));
    return;
  }
  const tactic = TACTICS[p.style], threat = threats[0];
  // Savunma: kulelerin tek başına halledemeyeceği ve karşısında dost olmayan tehdit
  if (threat && threats.reduce((s, u) => s + u.hp, 0) > tactic.tolerance && !mine.some(m => dist(m, threat) <= 4)) {
    const counter = (d: TroopDef): number => {
      if (p.style !== 'usta') return d.hp / 500 + dps(d) / 40 + rng();
      if (threat.maxHp >= 900) return dps(d) / 15 + (d.ability.id === 'backstab' ? 2 : 0);
      if (threats.length >= 2) return (splashes(d) ? 6 : 0) + d.hp / 400;
      return dps(d) / 25 + d.hp / 400;
    };
    send(counter, bridge(threat.x), depth(threat.y) + 1.5);
    return;
  }
  // Hücum: süren saldırıyı arkadan destekle; yoksa enerji birikince dayanıklı birlikle başlat.
  const leader = mine.slice().sort((a, b) => depth(a.y) - depth(b.y))[0];
  if (leader) {
    if (energy >= tactic.support) send(d => (d.attackType === 'ranged' ? 3 : 0) + LIKES[p.style](d) + rng(), bridge(leader.x), depth(leader.y) + 1.5);
    return;
  }
  if (energy < tactic.start) return;
  const weak = v.towers.filter(t => t.team !== team && t.kind === 'side').sort((a, b) => a.hp - b.hp)[0];
  const lane = p.style === 'usta' && weak ? bridge(weak.x) : pick(rng, A.bridges.x);
  send(d => d.hp + LIKES[p.style](d) * 50 + rng() * 200, lane, p.style === 'hucumcu' ? front : back);
}
