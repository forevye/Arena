// YAŞAYAN ARAZİ BENZETİMİ — DOM'suz, tohumlu ve zamansız (yalnızca dt). Birlikler, işçiler, kargalar, ateş böcekleri.
// Kural dosyaları değil, yalnızca görünüm: kayda hiçbir şey yazmaz.
import { mulberry32, type Rng } from '../../../shared/rng';
import { farmBounds, footprint } from '../../../shared/rules/farm';
import { FIELD_ZONE } from '../../../shared/rules/field-zone';
import type { BuildingInst } from '../../../shared/types';
import type { IsoCamera, Pt } from '../../iso/camera';
import {
  buildWalkGrid, cellBlocked, cellCenter, cellOf, findPath, nearestFreeCell, reachableCells, standCellsAround, walkSignature, type WalkGrid,
} from '../../app/pure/farmview';
import { CROW_LINES, LIFE, TROOP_LINES, WORKER_LINES, type LifeQuality } from './tuning';

export type CreatureKind = 'troop' | 'worker' | 'crow';
export type Mode = 'idle' | 'walk' | 'drill' | 'hammer' | 'perch' | 'fly';
export interface Creature {
  uid: number; kind: CreatureKind;
  /** Birlik kart kimliği (yalnızca troop). */
  art: string;
  x: number; y: number; z: number; facing: 1 | -1;
  mode: Mode; path: Pt[]; timer: number;
  /** Saldırı provası / çekiç ilerlemesi 0..1. */
  swing: number; swingsLeft: number; hitDone: boolean;
  /** Dokunma tepkisinden kalan süre (sn). */
  react: number;
  /** İşçi: bağlı olduğu inşaat ve duracağı kare. */
  site: string | null; stand: Pt | null;
  /** Karga uçuşu. */
  from: { x: number; y: number; z: number } | null; to: { x: number; y: number; z: number } | null; flyT: number; flyDur: number;
  phase: number;
}
export interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number }
export interface Firefly { bx: number; by: number; r: number; phase: number; speed: number }
export interface UpdateOpts { reduced: boolean; quality: LifeQuality }
export interface SiteInfo { id: string; f: { x: number; y: number; w: number; d: number } }

/** Rezerv sözlüğünü kararlı sırada (kimliğe göre) en çok `max` birimlik düz listeye açar. */
export function armyList(reserve: Readonly<Record<string, number>>, max: number = LIFE.maxTroops): string[] {
  const out: string[] = [];
  for (const id of Object.keys(reserve).sort()) {
    const n = Math.floor(reserve[id]);
    for (let i = 0; i < n && out.length < max; i++) out.push(id);
  }
  return out;
}

/** Ekranda sağa bakış: yaw 45° kamerada ekran x ≈ (dx − dy). */
export const facingOf = (dx: number, dy: number, prev: 1 | -1): 1 | -1 => (Math.abs(dx - dy) < 0.05 ? prev : dx - dy > 0 ? 1 : -1);
export const fireflyPos = (f: Firefly, t: number): { x: number; y: number; z: number } => ({
  x: f.bx + Math.cos(f.phase + t * f.speed) * f.r,
  y: f.by + Math.sin(f.phase * 1.3 + t * f.speed * 1.2) * f.r,
  z: LIFE.firefly.height + Math.sin(f.phase + t * f.speed * 2) * 0.25,
});

/** Boyama sırası anahtarı (yapılarla aynı eksende: `depthKey`). Uçan kargalar her şeyin üstünde çizilir. */
export const creatureDepth = (cam: IsoCamera, c: Creature): number => cam.depth(c.x, c.y) + (c.kind === 'crow' && c.mode === 'fly' ? 1000 : 0);

export interface LifeInit { seed: number; scaleOf?: (art: string) => number; /** Birliğin kart seviyesi (görsel evrim); verilmezse 1. */ levelOf?: (art: string) => number }

export class Life {
  private rng: Rng;
  private nextUid = 1;
  private scaleOf: (art: string) => number;
  /** Üstteki birlik çizimlerinin görsel evrim kademesi (kart seviyesi). */
  levelOf: (art: string) => number;
  grid: WalkGrid = buildWalkGrid([]);
  private worldSig = '';
  private buildings: readonly BuildingInst[] = [];
  private heightOf: (b: BuildingInst) => number = () => 1;
  private anchor: Pt = { x: 8, y: 8 };        // birliklerin takıldığı yer (kamp > kışla > hisar)
  private home: Pt = { x: 8, y: 8 };          // işçilerin beklediği yer (hisarın önü)
  creatures: Creature[] = [];
  sparks: Spark[] = [];
  fireflies: Firefly[] = [];
  private workerWanted = 0;
  private sites: SiteInfo[] = [];
  private siteSig = '';
  private assignDirty = true;
  private armySig = '';
  quality: LifeQuality | null = null;

  constructor(init: LifeInit) { this.rng = mulberry32(init.seed >>> 0); this.scaleOf = init.scaleOf ?? (() => 1); this.levelOf = init.levelOf ?? (() => 1); }

  /* ───── girdiler (her kare çağrılabilir; değişmediyse ucuz) ───── */

  setWorld(buildings: readonly BuildingInst[], areaLevel: number, heightOf: (b: BuildingInst) => number): void {
    const bounds = farmBounds(areaLevel);
    this.buildings = buildings; this.heightOf = heightOf;
    const sig = walkSignature(buildings, bounds);
    if (sig === this.worldSig) return;
    this.worldSig = sig;
    this.grid = buildWalkGrid(buildings, bounds, [FIELD_ZONE]);   // açık tarla alanına asker/işçi girmez
    this.pickAnchors();
    for (const c of this.creatures) {
      if (c.kind === 'crow') { if (c.mode === 'perch' && !this.perchValid(c)) this.flyAway(c); continue; }
      if (cellBlocked(this.grid, Math.floor(c.x), Math.floor(c.y))) {      // üstüne yapı kuruldu: en yakın boş kareye çık
        const n = nearestFreeCell(this.grid, c.x, c.y);
        if (n) { const p = cellCenter(n); c.x = p.x; c.y = p.y; }
        c.path = []; if (c.mode === 'walk' || c.mode === 'drill') { c.mode = 'idle'; c.timer = 0.3; }
      } else if (c.path.some(p => cellBlocked(this.grid, Math.floor(p.x), Math.floor(p.y)))) {
        c.path = []; if (c.mode === 'walk') { c.mode = 'idle'; c.timer = 0.2; }
      }
    }
    this.assignDirty = true;
  }

  setArmy(reserve: Readonly<Record<string, number>>): void {
    const want = armyList(reserve), sig = want.join(',');
    if (sig === this.armySig) return;
    this.armySig = sig;
    const remaining = new Map<string, number>();
    for (const id of want) remaining.set(id, (remaining.get(id) ?? 0) + 1);
    const kept: Creature[] = [];
    for (const c of this.creatures) {
      if (c.kind !== 'troop') { kept.push(c); continue; }
      const left = remaining.get(c.art) ?? 0;
      if (left > 0) { remaining.set(c.art, left - 1); kept.push(c); }
    }
    this.creatures = kept;
    for (const id of want) {
      const left = remaining.get(id) ?? 0;
      if (left <= 0) continue;
      remaining.set(id, left - 1);
      this.creatures.push(this.spawnTroop(id));
    }
  }

  setWorkers(n: number): void {
    n = Math.max(0, Math.min(6, Math.floor(n)));
    if (n === this.workerWanted && this.creatures.some(c => c.kind === 'worker') === (n > 0)) return;
    this.workerWanted = n;
    const have = this.creatures.filter(c => c.kind === 'worker');
    for (let i = have.length; i < n; i++) this.creatures.push(this.spawnWorker());
    if (have.length > n) {
      const drop = new Set(have.slice(n));
      this.creatures = this.creatures.filter(c => !drop.has(c));
    }
    this.assignDirty = true;
  }

  /** Şu an inşa/geliştirme altındaki yapılar. */
  setSites(buildings: readonly BuildingInst[]): void {
    const sites: SiteInfo[] = buildings.filter(b => !!b.upgrading).map(b => ({ id: b.id, f: footprint(b) })).sort((a, b) => (a.id < b.id ? -1 : 1));
    const sig = sites.map(s => `${s.id}@${s.f.x},${s.f.y},${s.f.w},${s.f.d}`).join(';');
    if (sig === this.siteSig) return;
    this.siteSig = sig; this.sites = sites; this.assignDirty = true;
  }

  setQuality(q: LifeQuality): void {
    this.quality = q;
    const cfg = LIFE.quality[q];
    const crows = this.creatures.filter(c => c.kind === 'crow');
    for (let i = crows.length; i < cfg.crows; i++) this.creatures.push(this.spawnCrow());
    if (crows.length > cfg.crows) { const drop = new Set(crows.slice(cfg.crows)); this.creatures = this.creatures.filter(c => !drop.has(c)); }
    while (this.fireflies.length < cfg.fireflies) this.fireflies.push(this.spawnFirefly());
    if (this.fireflies.length > cfg.fireflies) this.fireflies.length = cfg.fireflies;
  }

  /* ───── güncelleme ───── */

  update(dt: number, o: UpdateOpts): void {
    dt = Math.max(0, Math.min(0.1, dt));
    if (o.quality !== this.quality) this.setQuality(o.quality);
    if (this.assignDirty) this.assign();
    if (o.reduced) { this.freeze(); return; }
    for (const c of this.creatures) {
      if (c.react > 0) c.react = Math.max(0, c.react - dt);
      if (c.kind === 'troop') this.stepTroop(c, dt);
      else if (c.kind === 'worker') this.stepWorker(c, dt);
      else this.stepCrow(c, dt);
    }
    this.separate(dt);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]; s.age += dt;
      if (s.age >= LIFE.spark.life) { this.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vz -= LIFE.spark.gravity * dt; s.z = Math.max(0, s.z + s.vz * dt);
    }
  }

  /** Hareketsiz mod: yürüme/uçma yok; işçiler iş yerinde sabit durur, kıvılcım ve tepki kalmaz. */
  private freeze(): void {
    this.sparks.length = 0;
    for (const c of this.creatures) {
      c.react = 0;
      if (c.kind === 'troop') { c.mode = 'idle'; c.path = []; c.swing = 0; }
      else if (c.kind === 'crow') { if (c.mode === 'fly' && c.to) { c.x = c.to.x; c.y = c.to.y; c.z = c.to.z; } c.mode = 'perch'; c.from = c.to = null; }
      else if (c.kind === 'worker') {
        if (c.stand && c.site) { const p = cellCenter(c.stand); c.x = p.x; c.y = p.y; c.mode = 'hammer'; c.swing = 0.38; c.path = []; this.faceSite(c); }
        else { c.mode = 'idle'; c.path = []; c.swing = 0; }
      }
    }
  }

  /* ───── dokunma ───── */

  /** Canlının ekran kutusu: merkez ve yarı genişlik/yükseklik. */
  box(cam: IsoCamera, c: Creature): { x: number; y: number; hw: number; hh: number } {
    const h = this.heightUnits(c) * cam.zPx, p = cam.project(c.x, c.y, c.z);
    return { x: p.x, y: p.y - h / 2, hw: Math.max(h * 0.36, 16), hh: h / 2 + 6 };
  }
  /** (sx, sy) altındaki en öndeki canlı. */
  hit(cam: IsoCamera, sx: number, sy: number): Creature | null {
    let best: Creature | null = null, bk = -Infinity;
    for (const c of this.creatures) {
      const b = this.box(cam, c);
      if (Math.abs(sx - b.x) > b.hw || Math.abs(sy - b.y) > b.hh) continue;
      const k = cam.depth(c.x, c.y);
      if (k > bk) { bk = k; best = c; }
    }
    return best;
  }
  /** Tepki başlatır ve ekranda gösterilecek kısa sözü verir. Hareketsiz modda animasyon yok, yalnızca söz. */
  poke(c: Creature, reduced: boolean): string {
    const lines = c.kind === 'troop' ? TROOP_LINES : c.kind === 'worker' ? WORKER_LINES : CROW_LINES;
    const text = lines[Math.floor(this.rng() * lines.length)];
    if (reduced) return text;
    c.react = LIFE.react.sec;
    if (c.kind === 'crow' && c.mode === 'perch') this.flyAway(c);
    else if (c.kind === 'troop' && c.mode !== 'idle') { c.mode = 'idle'; c.path = []; c.timer = LIFE.react.sec + 0.4; }
    return text;
  }
  /** Tepki sırasında yerden yükseklik (dünya birimi). */
  jumpOf(c: Creature): number {
    if (c.react <= 0) return 0;
    const p = 1 - c.react / LIFE.react.sec;
    return Math.sin(Math.PI * Math.min(1, Math.max(0, p))) * LIFE.react.jump * (c.kind === 'crow' ? 0 : 1);
  }
  heightUnits(c: Creature): number {
    return c.kind === 'troop' ? LIFE.troop.height * this.scaleOf(c.art) : c.kind === 'worker' ? LIFE.worker.height : LIFE.crow.height;
  }

  /* ───── üretim ───── */

  private pickAnchors(): void {
    const by = (k: BuildingInst['kind']): BuildingInst | undefined => this.buildings.find(b => b.kind === k);
    const front = (b: BuildingInst | undefined, fallback: Pt): Pt => {
      if (!b) return fallback;
      const f = footprint(b), n = nearestFreeCell(this.grid, f.x + f.w + 0.4, f.y + f.d + 0.4);
      return n ? cellCenter(n) : fallback;
    };
    const mid = (this.grid.min + this.grid.max) / 2;
    this.home = front(by('barn'), { x: mid, y: mid });
    this.anchor = front(by('camp') ?? by('shelter') ?? by('barn'), this.home);
  }

  private blank(kind: CreatureKind, art: string, x: number, y: number): Creature {
    return {
      uid: this.nextUid++, kind, art, x, y, z: 0, facing: this.rng() < 0.5 ? 1 : -1, mode: 'idle', path: [], timer: 0.2 + this.rng() * 2,
      swing: 0, swingsLeft: 0, hitDone: false, react: 0, site: null, stand: null, from: null, to: null, flyT: 0, flyDur: 0, phase: this.rng() * 10,
    };
  }
  private claimCell(near: Pt, radius: number): Pt {
    const cells = reachableCells(this.grid, near).filter(c => Math.hypot(c.x + 0.5 - near.x, c.y + 0.5 - near.y) <= radius);
    const free = cells.filter(c => !this.creatures.some(o => o.kind !== 'crow' && Math.floor(o.x) === c.x && Math.floor(o.y) === c.y));
    const pool = free.length ? free : cells.length ? cells : (nearestFreeCell(this.grid, near.x, near.y) ? [nearestFreeCell(this.grid, near.x, near.y)!] : []);
    const c = pool.length ? pool[Math.floor(this.rng() * pool.length)] : { x: Math.floor(near.x), y: Math.floor(near.y) };
    return cellCenter(c);
  }
  private spawnTroop(art: string): Creature {
    const p = this.claimCell(this.anchor, LIFE.troop.wanderRadius);
    return this.blank('troop', art, p.x, p.y);
  }
  private spawnWorker(): Creature {
    const p = this.claimCell(this.home, LIFE.worker.homeRadius);
    return this.blank('worker', '', p.x, p.y);
  }
  private spawnCrow(): Creature {
    const c = this.blank('crow', '', 0, 0), p = this.pickPerch(null);
    c.x = p.x; c.y = p.y; c.z = p.z; c.mode = 'perch'; c.timer = LIFE.crow.perchMin + this.rng() * (LIFE.crow.perchMax - LIFE.crow.perchMin);
    return c;
  }
  private spawnFirefly(): Firefly {
    const span = this.grid.max - this.grid.min;
    return { bx: this.grid.min + this.rng() * span, by: this.grid.min + this.rng() * span, r: LIFE.firefly.radius * (0.6 + this.rng() * 0.8), phase: this.rng() * 6.283, speed: LIFE.firefly.speed * (0.7 + this.rng() * 0.6) };
  }

  /* ───── karga ───── */

  private perchValid(c: Creature): boolean {
    if (c.z > 0.01) return this.buildings.some(b => { const f = footprint(b); return c.x >= f.x && c.x <= f.x + f.w && c.y >= f.y && c.y <= f.y + f.d; });
    return !cellBlocked(this.grid, Math.floor(c.x), Math.floor(c.y));
  }
  private pickPerch(avoid: { x: number; y: number } | null): { x: number; y: number; z: number } {
    const roofs = this.buildings.filter(b => b.kind !== 'fence' && this.heightOf(b) >= 0.8);
    for (let tries = 0; tries < 6; tries++) {
      let p: { x: number; y: number; z: number };
      if (roofs.length && this.rng() < LIFE.crow.roofChance) {
        const b = roofs[Math.floor(this.rng() * roofs.length)], f = footprint(b);
        p = { x: f.x + f.w / 2 + (this.rng() - 0.5) * f.w * 0.5, y: f.y + f.d / 2 + (this.rng() - 0.5) * f.d * 0.5, z: this.heightOf(b) * 0.98 };
      } else {
        const cells: Pt[] = [];
        for (let y = this.grid.min; y < this.grid.max; y++) for (let x = this.grid.min; x < this.grid.max; x++) if (!cellBlocked(this.grid, x, y)) cells.push({ x, y });
        const c = cells.length ? cells[Math.floor(this.rng() * cells.length)] : { x: this.grid.min, y: this.grid.min };
        p = { x: c.x + 0.2 + this.rng() * 0.6, y: c.y + 0.2 + this.rng() * 0.6, z: 0 };
      }
      if (!avoid || Math.hypot(p.x - avoid.x, p.y - avoid.y) > 2.5) return p;
    }
    return { x: this.grid.min + 0.5, y: this.grid.min + 0.5, z: 0 };
  }
  private flyAway(c: Creature): void {
    const to = this.pickPerch(c);
    c.from = { x: c.x, y: c.y, z: c.z }; c.to = to; c.mode = 'fly'; c.flyT = 0;
    c.flyDur = Math.max(LIFE.crow.minFlySec, Math.hypot(to.x - c.x, to.y - c.y) / LIFE.crow.speed);
    c.facing = facingOf(to.x - c.x, to.y - c.y, c.facing);
  }
  private stepCrow(c: Creature, dt: number): void {
    if (c.mode === 'fly' && c.from && c.to) {
      c.flyT += dt; const u = Math.min(1, c.flyT / c.flyDur);
      c.x = c.from.x + (c.to.x - c.from.x) * u; c.y = c.from.y + (c.to.y - c.from.y) * u;
      c.z = c.from.z + (c.to.z - c.from.z) * u + Math.sin(Math.PI * u) * LIFE.crow.arc;
      if (u >= 1) { c.x = c.to.x; c.y = c.to.y; c.z = c.to.z; c.mode = 'perch'; c.from = c.to = null; c.timer = LIFE.crow.perchMin + this.rng() * (LIFE.crow.perchMax - LIFE.crow.perchMin); }
      return;
    }
    c.timer -= dt;
    const scared = c.z < 0.01 && this.creatures.some(o => o.kind !== 'crow' && Math.hypot(o.x - c.x, o.y - c.y) < LIFE.crow.scareRadius);
    if (scared || c.timer <= 0) this.flyAway(c);
  }

  /* ───── birlik ───── */

  private pickWander(c: Creature, center: Pt, radius: number): Pt | null {
    const cells = reachableCells(this.grid, { x: c.x, y: c.y }).filter(k => Math.hypot(k.x + 0.5 - center.x, k.y + 0.5 - center.y) <= radius);
    const mine = cellOf(c.x, c.y);
    const open = cells.filter(k => (k.x !== mine.x || k.y !== mine.y) && !this.creatures.some(o => o !== c && o.kind !== 'crow'
      && (Math.hypot(o.x - (k.x + 0.5), o.y - (k.y + 0.5)) < 0.8 || (o.path.length > 0 && Math.hypot(o.path[o.path.length - 1].x - (k.x + 0.5), o.path[o.path.length - 1].y - (k.y + 0.5)) < 0.8))));
    if (!open.length) return null;
    return cellCenter(open[Math.floor(this.rng() * open.length)]);
  }
  private walkTo(c: Creature, to: Pt): boolean {
    const p = findPath(this.grid, { x: c.x, y: c.y }, to);
    if (!p || !p.length) return false;
    c.path = p; c.mode = 'walk'; return true;
  }
  private advance(c: Creature, speed: number, dt: number): void {
    let move = speed * dt;
    while (move > 0 && c.path.length) {
      const t = c.path[0], dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
      c.facing = facingOf(dx, dy, c.facing);
      if (d <= move) { c.x = t.x; c.y = t.y; c.path.shift(); move -= d; }
      else { c.x += dx / d * move; c.y += dy / d * move; move = 0; }
    }
  }
  private stepTroop(c: Creature, dt: number): void {
    const T = LIFE.troop;
    if (c.react > 0) return;
    if (c.mode === 'walk') { this.advance(c, T.speed, dt); if (!c.path.length) { c.mode = 'idle'; c.timer = T.idleMin + this.rng() * (T.idleMax - T.idleMin); } return; }
    if (c.mode === 'drill') {
      if (c.timer > 0) { c.timer -= dt; return; }
      c.swing += dt / T.swingSec;
      if (c.swing >= 1) { c.swing = 0; c.swingsLeft--; c.timer = T.drillPause; if (c.swingsLeft <= 0) { c.mode = 'idle'; c.timer = T.idleMin + this.rng() * (T.idleMax - T.idleMin); } }
      return;
    }
    c.timer -= dt;
    if (c.timer > 0) return;
    const r = this.rng();
    if (r < T.walkChance) {
      const target = this.pickWander(c, this.anchor, T.wanderRadius) ?? this.pickWander(c, { x: c.x, y: c.y }, 99);
      if (target && this.walkTo(c, target)) return;
    } else if (r < T.walkChance + T.drillChance) {
      c.mode = 'drill'; c.swing = 0; c.timer = 0; c.hitDone = false;
      c.swingsLeft = T.swingsMin + Math.floor(this.rng() * (T.swingsMax - T.swingsMin + 1));
      if (this.rng() < 0.5) c.facing = (c.facing === 1 ? -1 : 1);
      return;
    }
    c.timer = T.idleMin + this.rng() * (T.idleMax - T.idleMin);
  }

  /* ───── işçi ───── */

  private faceSite(c: Creature): void {
    const s = this.sites.find(x => x.id === c.site);
    if (s) c.facing = facingOf(s.f.x + s.f.w / 2 - c.x, s.f.y + s.f.d / 2 - c.y, c.facing);
  }
  /** İş-işçi eşleştirmesi: yerleşik işçi korunur, boş işçi en yakın erişilebilir yanına gönderilir. */
  private assign(): void {
    this.assignDirty = false;
    const workers = this.creatures.filter(c => c.kind === 'worker');
    const live = new Set(this.sites.map(s => s.id));
    for (const w of workers) {
      if (w.site && !live.has(w.site)) { w.site = null; w.stand = null; w.path = []; w.mode = 'idle'; w.timer = 0.3; w.swing = 0; }
      else if (w.site && w.stand && cellBlocked(this.grid, w.stand.x, w.stand.y)) { w.stand = null; }
    }
    for (const s of this.sites) {
      let owner = workers.find(w => w.site === s.id);
      if (!owner) {
        const idle = workers.filter(w => !w.site);
        let best: { w: Creature; cell: Pt; cost: number } | null = null;
        for (const w of idle) {
          const reach = reachableCells(this.grid, { x: w.x, y: w.y });
          const ok = new Set(reach.map(r => r.x + ',' + r.y));
          for (const cell of standCellsAround(this.grid, s.f)) {
            if (!ok.has(cell.x + ',' + cell.y)) continue;
            const path = findPath(this.grid, { x: w.x, y: w.y }, cellCenter(cell));
            if (!path) continue;
            const cost = path.length + (cell.x >= s.f.x + s.f.w || cell.y >= s.f.y + s.f.d ? -0.4 : 0);   // ön yüz (ekrana yakın) tercih
            if (!best || cost < best.cost) best = { w, cell, cost };
          }
        }
        if (!best) continue;
        owner = best.w; owner.site = s.id; owner.stand = best.cell;
      } else if (!owner.stand) {
        const cells = standCellsAround(this.grid, s.f), ok = new Set(reachableCells(this.grid, { x: owner.x, y: owner.y }).map(r => r.x + ',' + r.y));
        owner.stand = cells.find(c => ok.has(c.x + ',' + c.y)) ?? null;
        if (!owner.stand) { owner.site = null; continue; }
      }
      owner.mode = 'idle'; owner.path = []; owner.timer = 0; owner.hitDone = false;
    }
  }
  private stepWorker(c: Creature, dt: number): void {
    const W = LIFE.worker;
    if (c.site && c.stand) {
      const here = cellOf(c.x, c.y), atStand = here.x === c.stand.x && here.y === c.stand.y;
      if (c.mode === 'walk') {
        this.advance(c, W.speed, dt);
        if (!c.path.length) { const p = cellCenter(c.stand); c.x = p.x; c.y = p.y; c.mode = 'hammer'; c.swing = 0; c.hitDone = false; this.faceSite(c); }
        return;
      }
      if (!atStand) {
        if (c.timer > 0) { c.timer -= dt; return; }
        if (this.walkTo(c, cellCenter(c.stand))) return;
        c.mode = 'idle'; c.timer = 0.5; return;   // yol yok: yarım saniye sonra yeniden dene
      }
      if (c.react > 0) return;
      c.mode = 'hammer'; this.faceSite(c);
      c.swing += dt / W.hammerSec;
      if (!c.hitDone && c.swing >= W.hitAt) { c.hitDone = true; this.emitSparks(c); }
      if (c.swing >= 1) { c.swing -= 1; c.hitDone = false; }
      return;
    }
    if (c.mode === 'walk') { this.advance(c, W.speed, dt); if (!c.path.length) { c.mode = 'idle'; c.timer = W.idleMin + this.rng() * (W.idleMax - W.idleMin); } return; }
    if (c.react > 0) return;
    c.timer -= dt;
    if (c.timer > 0) return;
    const target = this.pickWander(c, this.home, W.wanderRadius);
    if (target && this.rng() < 0.6 && this.walkTo(c, target)) return;
    c.timer = W.idleMin + this.rng() * (W.idleMax - W.idleMin);
  }
  private emitSparks(c: Creature): void {
    const n = LIFE.quality[this.quality ?? 'medium'].sparks;
    const dirx = c.facing * 0.7071, diry = -c.facing * 0.7071;     // ekranda sağ/sol → dünyada (+x,−y) / (−x,+y)
    for (let i = 0; i < n; i++) {
      const a = (this.rng() - 0.5) * 1.6;
      this.sparks.push({
        x: c.x + dirx * 0.45, y: c.y + diry * 0.45, z: 0.3 + this.rng() * 0.15,
        vx: (dirx * 0.6 + (this.rng() - 0.5)) * LIFE.spark.speed * 0.6, vy: (diry * 0.6 + (this.rng() - 0.5)) * LIFE.spark.speed * 0.6, vz: 1.2 + this.rng() * 0.8 + a * 0.2, age: 0,
      });
    }
  }

  /* ───── çakışma ───── */

  /** Yürüyenler birbirinin içinden akar (kilitlenme olmasın); durağan olan yürüyenin yolundan çekilir; çekiç vuran yerinden oynamaz. */
  private separate(dt: number): void {
    const g = this.creatures.filter(c => c.kind !== 'crow'), sep = LIFE.separation, k = Math.min(1, dt * 6) * 0.5;
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      const a = g[i], b = g[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= sep) continue;
      const aw = a.mode === 'walk', bw = b.mode === 'walk';
      if (aw && bw) continue;
      const nx = d > 1e-4 ? dx / d : 1, ny = d > 1e-4 ? dy / d : 0, push = (sep - d) * k * (aw || bw ? 2 : 1);
      if (!aw) this.nudge(a, -nx * push, -ny * push);
      if (!bw) this.nudge(b, nx * push, ny * push);
    }
  }
  private nudge(c: Creature, dx: number, dy: number): void {
    if (c.mode === 'hammer') return;
    const nx = c.x + dx, ny = c.y + dy;
    if (cellBlocked(this.grid, Math.floor(nx), Math.floor(ny))) return;
    if (dx !== 0 && dy !== 0 && Math.floor(nx) !== Math.floor(c.x) && Math.floor(ny) !== Math.floor(c.y)
      && (cellBlocked(this.grid, Math.floor(nx), Math.floor(c.y)) || cellBlocked(this.grid, Math.floor(c.x), Math.floor(ny)))) return;
    c.x = nx; c.y = ny;
  }

  /** Çizim sırası: arkadan öne (anahtar büyük = öne). */
  sorted(cam: IsoCamera): Creature[] {
    return this.creatures.slice().sort((a, b) => creatureDepth(cam, a) - creatureDepth(cam, b) || a.uid - b.uid);
  }
}
