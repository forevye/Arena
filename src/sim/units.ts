// Arena ve baskın simülasyonlarının ortak birlik, yetenek, mermi ve büyü mantığı.
// DOM/Canvas yok, Math.random yok; sayılar game_balance.json'dan okunur.
import { ARENA, spellDef, troopDef } from '../../shared/rules/data';
import { spellValue, troopStats } from '../../shared/rules/cards';
import type { SpellDef, SpellFx } from '../../shared/types';
import type { ArenaUnit, Projectile, Team, ZoneEffect } from './types';

export const DT = 1 / 30;
const PULSE = 0.5; // zehir vuruş aralığı (sn)

export type Unit = ArenaUnit & {
  cd: number; hits: number; walked: number; targetKey: string;
  stunT: number; slowT: number; slowPct: number; hasteT: number; hastePct: number; shieldT: number; frozenT: number;
  /** Kahraman pasifi: indirilen birliğin vuruş hasarı çarpanı (yoksa 1). */
  dmgMult?: number;
};
export type Shot = Projectile & { hit: () => void };
export type Zone = ZoneEffect & { value: number; slow: number; buildingMult: number; tick: number };
export interface Point { x: number; y: number }
interface Hp { hp: number; maxHp: number }

/** Birlik ve büyü mantığının bir simülasyondan ihtiyaç duyduğu her şey. S: kule ya da bina. */
export interface World<S extends Hp> {
  units: Unit[]; shots: Shot[]; zones: Zone[];
  nextId(): number;
  /** `team`'e düşman, ayakta olan yapılar */
  foeStructs(team: Team): S[];
  /** (x,y) noktasından yapının kenarına uzaklık (içindeyse 0) */
  gap(s: S, x: number, y: number): number;
  /** Yapının (x,y)'ye en yakın noktası: mermi hedefi ve alan etkisinin merkezi */
  aim(s: S, x: number, y: number): Point;
  hurtUnit(u: Unit, dmg: number): void;
  hurtStruct(s: S, dmg: number): void;
  freezeStruct(s: S, sec: number): void;
}

export const isUnit = (t: object): t is Unit => 'card' in t;
export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export const living = (u: { state: string }): boolean => u.state !== 'dead';

export function makeUnit(id: number, team: Team, card: string, level: number, x: number, y: number): Unit {
  const d = troopDef(card), { hp } = troopStats(d, level);
  return {
    id, team, card, level, x, y, hp, maxHp: hp, radius: d.radius, facing: 1, state: 'spawning', animT: 0, atk: 0,
    hitFlash: 0, spawnT: 0, deadT: 0, shield: 0, slowed: false, hasted: false, poisoned: false, frozen: false, stunned: false,
    enraged: false, cd: 0, hits: 0, walked: 0, targetKey: '', stunT: 0, slowT: 0, slowPct: 0, hasteT: 0, hastePct: 0,
    shieldT: 0, frozenT: 0,
  };
}

/** Kalkan önce tüketilir. Dönüş: candan düşen miktar. */
export function damageUnit(u: Unit, dmg: number): number {
  const absorbed = Math.min(u.shield, dmg);
  u.shield -= absorbed;
  const dealt = Math.min(u.hp, dmg - absorbed);
  u.hp -= dealt; u.hitFlash = 0.15;
  if (u.hp <= 0.001) { u.hp = 0; u.state = 'dead'; u.atk = 0; }
  return dealt;
}

export const moveSpeed = (u: Unit): number =>
  troopDef(u.card).speed * (u.hasted ? 1 + u.hastePct : 1) * (u.slowed ? 1 - u.slowPct : 1);

const TIMERS = ['stunT', 'slowT', 'hasteT', 'shieldT', 'frozenT'] as const;

/** Zamanlayıcılar, iniş/ölüm animasyonu, bekleme süresi ve şifa halesi. Dönüş: birlik bu adımda davranabilir mi. */
export function upkeep(u: Unit, units: readonly Unit[]): boolean {
  u.hitFlash = Math.max(0, u.hitFlash - DT);
  if (u.state === 'dead') { u.deadT = Math.min(1, u.deadT + DT * 2); return false; }
  for (const k of TIMERS) u[k] = Math.max(0, u[k] - DT);
  if (!u.shieldT) u.shield = 0;
  if (!u.slowT) u.slowPct = 0;
  u.stunned = u.stunT > 0; u.frozen = u.frozenT > 0; u.slowed = u.slowT > 0; u.hasted = u.hasteT > 0;
  const a = troopDef(u.card).ability;
  u.enraged = a.id === 'rage' && u.hp <= u.maxHp * a.hpFrac;
  if (u.state === 'spawning') {
    u.spawnT = Math.min(1, u.spawnT + DT / ARENA.deployDelaySec);
    if (u.spawnT < 1) return false;
    u.state = 'idle';
  }
  if (u.stunned || u.frozen) { u.walked = 0; u.state = 'idle'; u.atk = 0; return false; }
  u.animT += DT;
  const rate = (u.hasted ? 1 + u.hastePct : 1) * (u.slowed ? 1 - u.slowPct : 1) * (a.id === 'rage' && u.enraged ? 1 + a.aspd : 1);
  u.cd = Math.max(0, u.cd - DT * rate);
  if (a.id === 'healAura') {
    for (const o of units) if (o.team === u.team && living(o) && dist(u, o) <= a.radius) o.hp = Math.min(o.maxHp, o.hp + a.hps * DT);
  }
  return true;
}

/** Hedefe bir saldırı başlatır (yakın: anında; menzilli: mermi). */
export function strike<S extends Hp>(w: World<S>, u: Unit, target: Unit | S): { ranged: boolean; heavy: boolean } {
  const d = troopDef(u.card), a = d.ability;
  let dmg = Math.round(troopStats(d, u.level).dmg * (u.dmgMult ?? 1));
  u.hits++;
  if (a.id === 'thirdStrike' && u.hits % a.every === 0) dmg *= a.mult;
  if (a.id === 'charge' && u.walked >= a.dist) dmg *= a.mult;
  if (a.id === 'backstab' && target.hp < target.maxHp * a.hpFrac) dmg *= a.mult;
  u.walked = 0;
  const stun = a.id === 'stunFirst' && u.hits === 1 ? a.stun : 0;
  const point = (): Point => isUnit(target) ? { x: target.x, y: target.y } : w.aim(target as S, u.x, u.y);
  const land = (): void => {
    const at = point();
    if (isUnit(target)) { w.hurtUnit(target, dmg); if (stun) target.stunT = Math.max(target.stunT, stun); }
    else w.hurtStruct(target as S, dmg);
    if (a.id !== 'stomp' && a.id !== 'splashSlow') return;
    for (const o of w.units) {
      if (o.team === u.team || !living(o) || dist(o, at) > a.radius + o.radius) continue;
      if (o !== target) w.hurtUnit(o, dmg * a.splashMult);
      if (a.id === 'splashSlow') { o.slowT = Math.max(o.slowT, a.slowSec); o.slowPct = Math.max(o.slowPct, a.slow); }
    }
    for (const s of w.foeStructs(u.team)) if (s !== target && w.gap(s, at.x, at.y) <= a.radius) w.hurtStruct(s, dmg * a.splashMult);
  };
  if (d.attackType === 'ranged') {
    const to = point();
    w.shots.push({
      id: w.nextId(), team: u.team, kind: d.id === 'veilarcher' ? 'arrow' : d.id === 'plaguealchemist' ? 'spit' : 'bolt',
      x1: u.x, y1: u.y, x2: to.x, y2: to.y, t: 0, dur: Math.max(DT, dist(u, to) / d.projSpeed), hit: land,
    });
  } else land();
  return { ranged: d.attackType === 'ranged', heavy: d.dmg >= 110 };
}

/** Büyüyü uygular. Anlık etkiler hemen; iyileştirme ve zehir bölge olarak `tickZones`'ta işlenir. */
export function castSpell<S extends Hp>(w: World<S>, team: Team, card: string, level: number, x: number, y: number): { fx: SpellFx; radius: number } {
  const def = spellDef(card);
  return castSpellDef(w, team, def.spell, spellValue(def, level), x, y);
}

/** Büyü motoru: kart büyüleri ve kahraman yetenekleri aynı kuralları kullanır (`value`, çağıran tarafından ölçeklenmiş değer). */
export function castSpellDef<S extends Hp>(w: World<S>, team: Team, sp: SpellDef, value: number, x: number, y: number): { fx: SpellFx; radius: number } {
  const buildingMult = sp.buildingMult ?? 1;
  w.zones.push({ id: w.nextId(), team, fx: sp.fx, x, y, radius: sp.radius, age: 0, life: sp.duration || 0.4, value, slow: sp.slow ?? 0, buildingMult, tick: 0 });
  for (const u of w.units) {
    if (!living(u) || Math.hypot(u.x - x, u.y - y) > sp.radius + u.radius) continue;
    const foe = u.team !== team;
    if (foe && sp.fx === 'lightning') w.hurtUnit(u, value);
    if (foe && sp.fx === 'freeze') u.frozenT = Math.max(u.frozenT, sp.duration);
    if (!foe && sp.fx === 'haste') { u.hasteT = sp.duration; u.hastePct = value; }
    if (!foe && sp.fx === 'shield') { u.shield = value; u.shieldT = sp.duration; }
  }
  if (sp.fx === 'lightning' || sp.fx === 'freeze') for (const s of w.foeStructs(team)) {
    if (w.gap(s, x, y) > sp.radius) continue;
    if (sp.fx === 'lightning') w.hurtStruct(s, value * buildingMult);
    else w.freezeStruct(s, sp.duration);
  }
  return { fx: sp.fx, radius: sp.radius };
}

export function tickZones<S extends Hp>(w: World<S>): void {
  for (const u of w.units) u.poisoned = false;
  for (const z of w.zones) {
    z.age += DT;
    if (z.fx !== 'heal' && z.fx !== 'poison') continue;
    z.tick += DT;
    const pulse = z.tick >= PULSE - 1e-9;
    if (pulse) z.tick -= PULSE;
    for (const u of w.units) {
      if (!living(u) || dist(u, z) > z.radius + u.radius) continue;
      if (z.fx === 'heal' && u.team === z.team) u.hp = Math.min(u.maxHp, u.hp + z.value * DT);
      if (z.fx === 'poison' && u.team !== z.team) {
        u.poisoned = true; u.slowT = Math.max(u.slowT, 2 * DT); u.slowPct = Math.max(u.slowPct, z.slow);
        if (pulse) w.hurtUnit(u, z.value * PULSE);
      }
    }
    if (pulse && z.fx === 'poison') {
      for (const s of w.foeStructs(z.team)) if (w.gap(s, z.x, z.y) <= z.radius) w.hurtStruct(s, z.value * PULSE * z.buildingMult);
    }
  }
  for (let i = w.zones.length - 1; i >= 0; i--) if (w.zones[i].age >= w.zones[i].life - 1e-9) w.zones.splice(i, 1);
}

export function tickShots(shots: Shot[]): void {
  for (let i = 0; i < shots.length;) {
    const p = shots[i];
    p.t = Math.min(1, p.t + DT / p.dur);
    if (p.t >= 1) { shots.splice(i, 1); p.hit(); } else i++;
  }
}

/** Üst üste binen birlikleri iter; `ok` yeni konumun geçerliliğini denetler. */
export function separate(units: readonly Unit[], ok: (x: number, y: number) => boolean): void {
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
    const a = units[i], b = units[j];
    if (!living(a) || !living(b)) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.radius + b.radius;
    if (d >= min) continue;
    const nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0, push = Math.min((min - d) / 2, 1.5 * DT);
    for (const [u, s] of [[a, -1], [b, 1]] as const) {
      const x = u.x + nx * push * s, y = u.y + ny * push * s;
      if (ok(x, y)) { u.x = x; u.y = y; }
    }
  }
}
