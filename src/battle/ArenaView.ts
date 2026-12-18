// Krallık Arenası savaş ekranı: 12×22 saha, kuleler, birlikler, 4 kartlık el, enerji, indirme ve büyü hedefleme.
// Oyun kuralları tamamen `ArenaSim` içindedir; bu dosya yalnızca çizer ve oyuncu girdisini iletir.
import { fitCanvas, h, loop, replace } from '../ui/dom';
import { botTag, icon } from '../ui/widgets';
import { cardEl } from '../ui/card';
import { fmtClock } from '../ui/format';
import { haptic, sfx } from '../app/audio';
import { resolveQuality } from '../app/perf';
import type { Handle } from '../app/shell';
import { animalScale, drawAnimalSprite, drawSpellFx, getCardArtUrl, type AnimalAnim } from '../art';
import { ArenaBackdrop, drawArenaTower, fitArenaCamera } from '../art/arena';
import { makeArenaCamera, type IsoCamera } from '../iso/camera';
import { groundCircle, groundRect } from '../iso/draw';
import { ARENA, CARD_MAP } from '../../shared/rules/data';
import type { BattleResult } from '../../shared/types';
import type { ArenaEvent, ArenaSetup, ArenaSim, ArenaTower, ArenaUnit, Projectile } from '../sim/types';
import { drawHpBar, drawLabel, drawProjectile, drawStatus, Fx, SPELL_COLOR, TEAM } from './fx';
import { Banner, battleConfirm, isDebug, Notice, type BattleViewOpts } from './hud';

const ANIM: Record<ArenaUnit['state'], AnimalAnim> = { spawning: 'idle', idle: 'idle', walk: 'walk', attack: 'attack', dead: 'die' };
/** Dokunarak sürüklerken hedef parmağın bu kadar üstünde durur (parmak görüşü kapatmasın). */
const TOUCH_LIFT = 38;

interface Drag { pointer: number; index: number; sx: number; sy: number; moved: boolean; reselect: boolean; touch: boolean }
type Spot = { x: number; y: number };
interface CameraPointer { x: number; y: number }
type ArenaDrawEntry = { y: number; kind: 'tower'; value: ArenaTower } | { y: number; kind: 'unit'; value: ArenaUnit };

const setText = (el: Element, v: string): void => { if (el.textContent !== v) el.textContent = v; };

export class ArenaView {
  readonly el: HTMLElement;
  private readonly canvas = h('canvas', { class: 'bv-canvas', 'aria-label': 'Arena sahası' });
  private readonly ctx: CanvasRenderingContext2D;
  private readonly cam: IsoCamera = makeArenaCamera();
  private readonly fx: Fx;
  private readonly notice = new Notice();
  private readonly banner = new Banner();
  private readonly clockEl = h('div', { class: 'bv-clock', 'aria-label': 'Kalan süre' });
  private readonly mineEl = h('b', null, '0');
  private readonly foeEl = h('b', null, '0');
  private readonly stripEl = h('div', { class: 'bv-strip' });
  private readonly hintEl = h('div', { class: 'bv-hint' });
  private readonly infoEl = h('div', { class: 'bv-info' });
  private readonly orbEl = h('div', { class: 'bv-orb', 'aria-label': 'Enerji' });
  private readonly energyEl: HTMLElement;
  private readonly segs: HTMLElement[] = [];
  private readonly slots: HTMLButtonElement[] = [];
  private readonly drawOrder: ArenaDrawEntry[] = [];
  private readonly nextEl = h('div', { class: 'bv-nextcard' });
  private readonly totalReserve: number;

  private backdrop: ArenaBackdrop | null = null;
  private size = { w: 1, h: 1, dpr: 1 };
  private observer: ResizeObserver | null = null;
  private stopLoop: (() => void) | null = null;
  private dialog: Handle | null = null;
  private selected: number | null = null;
  private aim: Spot | null = null;
  private drag: Drag | null = null;
  private fieldPointer: number | null = null;
  private ended = false;
  private endTimer = 0;
  private t = 0;
  private countShown = 0;
  private countTime = 0;
  private baseScale = 1;
  private renderTier: 'low' | 'medium' | 'high' = 'medium';
  private readonly cameraPointers = new Map<number, CameraPointer>();
  private cameraGesture: { pointer: number; lx: number; ly: number } | null = null;
  private cameraPinch: { dist: number; scale: number } | null = null;
  private lastPhase = '';
  private cardKeys: string[] = [];
  private nextKey = '';

  constructor(private readonly sim: ArenaSim, private readonly setup: ArenaSetup, private readonly o: BattleViewOpts) {
    this.ctx = this.canvas.getContext('2d')!;
    this.renderTier = resolveQuality(o.quality);
    this.fx = new Fx(setup.seed, this.renderTier === 'low', o.reducedMotion);
    this.totalReserve = Object.values(setup.player.reserve).reduce((a, n) => a + n, 0);

    for (let i = 0; i < ARENA.energyMax; i++) this.segs.push(h('i', { class: 'bv-seg' }));
    this.energyEl = h('div', { class: 'bv-energy' }, this.orbEl, h('div', { class: 'bv-segs' }, ...this.segs));
    for (let i = 0; i < ARENA.handSize; i++) {
      const slot = h('button', { class: 'bv-slot', type: 'button' });
      this.bindSlot(slot, i);
      this.slots.push(slot);
    }
    const quit = h('button', { class: 'bv-btn bv-quit', type: 'button', 'aria-label': 'Teslim ol', title: 'Teslim ol', onclick: () => this.askSurrender() }, icon('flag'));

    this.el = h('div', { class: 'bv bv-arena' + (o.reducedMotion ? ' bv-reduced' : '') },
      h('header', { class: 'bv-top' }, quit,
        h('div', { class: 'bv-foe' }, h('b', { class: 'ellipsis' }, setup.enemy.name), botTag()),
        h('div', { class: 'bv-score', 'aria-label': 'Yıkılan kuleler (sen – rakip)' },
          h('span', { class: 'mine' }, icon('crown'), this.mineEl), h('span', { class: 'foe' }, this.foeEl, icon('crown'))),
        this.clockEl),
      o.mock ? h('div', { class: 'bv-mock' }, 'TEST SİMÜLASYONU · ödül yok') : null,
      h('div', { class: 'bv-stage' }, this.canvas, this.stripEl, this.hintEl, this.infoEl, this.notice.el, this.banner.el),
      h('footer', { class: 'bv-bottom' },
        h('div', { class: 'bv-handrow' },
          h('div', { class: 'bv-next' }, h('span', null, 'SIRADA'), this.nextEl),
          h('div', { class: 'bv-hand' }, ...this.slots)),
        this.energyEl));
    this.bindField();
    this.el.addEventListener('contextmenu', e => e.preventDefault()); // uzun basışta menü açılmasın
  }

  /** `el` belgeye eklendikten sonra çağrılır. */
  start(): void {
    this.resize();
    if (typeof ResizeObserver !== 'undefined') { this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(this.canvas); }
    this.stopLoop = loop(dt => this.frame(dt));
    if (isDebug()) (window as unknown as Record<string, unknown>).__ccBattle = {
      kind: 'arena', sim: this.sim, cam: this.cam, skip: (sec: number) => { for (let i = 0; i < sec * 10; i++) this.sim.step(0.1); },
    };
  }

  destroy(): void {
    this.stopLoop?.(); this.stopLoop = null;
    clearTimeout(this.endTimer);
    this.observer?.disconnect(); this.observer = null;
    this.backdrop?.dispose();
    this.notice.destroy(); this.banner.destroy();
    this.dialog?.close(); this.dialog = null;
  }

  private resize(): void {
    this.renderTier = resolveQuality(this.o.quality);
    this.fx.setLow(this.renderTier === 'low');
    const dprCap = this.renderTier === 'low' ? 1 : this.renderTier === 'medium' ? 1.45 : 2;
    this.size = fitCanvas(this.canvas, dprCap);
    const { w, h: height, dpr } = this.size;
    // 4.75 birimlik kral kulesi ve can çubukları dahil tüm saha sığar.
    fitArenaCamera(this.cam, w, height);
    this.baseScale = this.cam.scale;
    this.cameraPointers.clear(); this.cameraGesture = null; this.cameraPinch = null;
    this.backdrop?.dispose();
    this.backdrop = new ArenaBackdrop(this.setup.theme, this.cam, w, height, dpr);
  }

  /** Otomatik kalite bekçisi artık savaş ekranlarının canvas ve efekt bütçesini de yönetir. */
  private syncQuality(): void {
    const tier = resolveQuality(this.o.quality);
    if (tier === this.renderTier) return;
    this.resize();
  }

  private zoomArena(scale: number, sx: number, sy: number): void {
    const next = Math.max(this.baseScale, Math.min(this.baseScale * 1.75, scale));
    if (Math.abs(next - this.cam.scale) < 0.001) return;
    const anchor = this.cam.unproject(sx, sy, 0);
    this.cam.scale = next;
    const projected = this.cam.project(anchor.x, anchor.y, 0);
    this.cam.ox += sx - projected.x; this.cam.oy += sy - projected.y;
    this.clampArenaCamera();
  }

  private clampArenaCamera(): void {
    if (this.cam.scale <= this.baseScale * 1.001) {
      this.cam.scale = this.baseScale;
      fitArenaCamera(this.cam, this.size.w, this.size.h);
      return;
    }
    const boardW = ARENA.w * this.cam.scale, boardH = ARENA.h * this.cam.sinElev * this.cam.scale;
    this.cam.ox = Math.min(this.size.w * 0.42, Math.max(this.size.w * 0.58 - boardW, this.cam.ox));
    this.cam.oy = Math.min(this.size.h * 0.42, Math.max(this.size.h * 0.58 - boardH, this.cam.oy));
  }

  private frame(dt: number): void {
    if (document.hidden) return; // sekme gizliyken simülasyon ilerlemez
    this.t += dt;
    if (this.sim.phase === 'countdown') this.countTime += dt;
    this.sim.step(dt);
    for (const e of this.sim.drainEvents()) this.onEvent(e);
    this.fx.update(dt);
    this.syncQuality();
    this.draw();
    this.updateHud();
    const r = this.sim.result();
    if (r && !this.ended) this.finish(r);
  }

  private onEvent(e: ArenaEvent): void {
    switch (e.e) {
      case 'spawn':
        this.fx.ring(e.x, e.y, TEAM[e.team], 1.1);
        this.fx.burst('dust', e.x, e.y, 0.1, 8, '#b7a58c', 1.6, 0.14);
        if (e.team === 0) sfx('deploy');
        break;
      case 'attack': sfx(e.kind === 'melee' ? (e.heavy ? 'hitHeavy' : 'hit') : 'shoot'); break;
      case 'hit':
        this.fx.damage(e.x, e.y, e.dmg, e.team === 0 ? '#ff9082' : '#ffe08a'); // team: hasar alan taraf
        if (e.target === 'unit') this.fx.burst('spark', e.x, e.y, 0.7, 2, '#ffd9a0', 1.6, 0.05);
        else this.fx.burst('debris', e.x, e.y, 1.1, 2, '#948a9c', 2.2, 0.08);
        break;
      case 'death': this.fx.burst('smoke', e.x, e.y, 0.5, 6, '#6b5a7c', 1, 0.17); break;
      case 'towerDown': {
        const t = this.sim.towers.find(v => v.id === e.tower);
        if (t) {
          this.fx.burst('debris', t.x, t.y, 1.5, 22, '#8b8094', 4, 0.16);
          this.fx.burst('smoke', t.x, t.y, 1, 12, '#5a4a66', 1.5, 0.3);
          this.fx.ring(t.x, t.y, '#ffd27a', 3);
        }
        this.fx.quake(e.kind === 'castle' ? 11 : 7);
        this.notice.show(e.team === 1 ? 'Rakip kule yıkıldı!' : 'Kulen yıkıldı!');
        sfx('tower'); haptic([40, 40, 70]);
        break;
      }
      case 'castleWake': this.notice.show(e.team === 1 ? 'Rakip kale uyandı!' : 'Kalen uyandı!'); break;
      case 'spell':
        sfx(e.fx === 'heal' ? 'heal' : e.fx === 'lightning' ? 'zap' : 'spell');
        this.fx.ring(e.x, e.y, SPELL_COLOR[e.fx], e.radius);
        break;
      case 'doubleEnergy': this.banner.show('ÇİFT ENERJİ', { ms: 1200 }); sfx('gem'); break;
      case 'phase':
        if (e.phase === 'overtime') { this.banner.show('UZATMA!', { sub: 'İlk kuleyi yıkan kazanır', ms: 1600 }); sfx('levelup'); }
        break;
      default: break; // towerHit / denied / end: durum sim alanlarından okunuyor
    }
  }

  private updateHud(): void {
    const s = this.sim;
    if (s.phase === 'countdown') {
      // sözleşme geri sayımda `clock` için countdownSec der; sabit kalsa da 3-2-1 görünür
      const n = Math.ceil(Math.min(s.clock, ARENA.countdownSec - this.countTime));
      if (n > 0 && n !== this.countShown) { this.countShown = n; this.banner.show(String(n), { kind: 'count' }); sfx('tick'); }
    } else if (this.lastPhase === 'countdown' && s.phase === 'fight') { this.banner.show('SAVAŞ!', { kind: 'count', ms: 800 }); sfx('upgrade'); haptic(30); }
    this.lastPhase = s.phase;

    setText(this.clockEl, fmtClock(s.phase === 'countdown' ? ARENA.durationSec : s.clock));
    this.clockEl.classList.toggle('urgent', (s.phase === 'fight' || s.phase === 'overtime') && s.clock <= 10);
    setText(this.stripEl, s.phase === 'overtime' ? 'UZATMA · ilk kule kazanır' : s.phase === 'fight' && s.doubleEnergy ? 'ÇİFT ENERJİ' : '');
    const [mine, foe] = s.crowns;
    setText(this.mineEl, String(mine)); setText(this.foeEl, String(foe));

    const energy = s.energy;
    this.segs.forEach((seg, i) => {
      const f = String(Math.round(Math.max(0, Math.min(1, energy - i)) * 20) / 20);
      if (seg.dataset.f !== f) { seg.dataset.f = f; seg.style.setProperty('--f', f); }
    });
    setText(this.orbEl, String(Math.floor(energy)));
    this.energyEl.classList.toggle('x2', s.doubleEnergy);

    const hand = s.hand;
    this.slots.forEach((slot, i) => {
      const hc = hand[i];
      if (!hc) return;
      if (this.cardKeys[i] !== hc.card) {
        this.cardKeys[i] = hc.card;
        replace(slot, cardEl(hc.card, { mini: true, artLevel: this.setup.player.levels[hc.card] }), h('i', { class: 'bv-charge' }), h('span', { class: 'bv-left' }), h('span', { class: 'bv-done' }, 'BİTTİ'));
      }
      const spell = hc.kind === 'spell';
      const done = !spell && hc.left <= 0;
      const poor = !done && energy < hc.cost;
      slot.classList.toggle('done', done);
      slot.classList.toggle('poor', poor);
      slot.classList.toggle('sel', this.selected === i);
      slot.style.setProperty('--ch', poor ? Math.round((1 - energy / hc.cost) * 100) + '%' : '0%');
      setText(slot.querySelector('.bv-left')!, spell || done ? '' : '×' + hc.left);
      const label = `${CARD_MAP[hc.card]?.name ?? hc.card}, ${hc.cost} enerji${spell ? '' : `, kalan ${hc.left}`}`;
      if (slot.getAttribute('aria-label') !== label) slot.setAttribute('aria-label', label);
    });

    const next = s.next;
    if (next !== this.nextKey) {
      this.nextKey = next;
      replace(this.nextEl, h('img', { src: getCardArtUrl(next, this.setup.player.levels[next]), alt: CARD_MAP[next]?.name ?? '', draggable: 'false' }));
    }

    const left = Object.values(s.reserveLeft).reduce((a, n) => a + n, 0);
    let field = 0;
    for (const u of s.units) if (u.team === 0 && u.state !== 'dead') field++;
    setText(this.infoEl, `Kalan birlik ${left}/${this.totalReserve}\nSahada ${field}`);
    const sel = this.selected != null ? hand[this.selected] : null;
    setText(this.hintEl, sel && !this.ended ? `${CARD_MAP[sel.card]?.name}: ${sel.kind === 'spell' ? 'hedefe dokun' : 'kendi yarına dokun'}` : '');
  }

  /* ── çizim ── */

  private spriteH(card: string, radius: number): number { return this.cam.scale * (1.15 + radius) * animalScale(card); }
  /** Şu an hedeflenen el kartı (sürükleme önceliklidir). */
  private aimIndex(): number | null { return this.drag?.moved ? this.drag.index : this.selected; }

  private draw(): void {
    const { ctx, cam, sim } = this;
    if (!this.backdrop) return;
    const { w, h: height, dpr } = this.size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, height);
    const shake = this.fx.offset();
    ctx.translate(shake.x, shake.y);
    this.backdrop.draw(ctx, this.o.reducedMotion ? 0 : this.t);
    this.drawPlaceZone();
    for (const z of sim.zones) {
      const q = cam.project(z.x, z.y), r = z.radius * cam.scale;
      drawSpellFx(ctx, z.fx, q.x, q.y, r, r * cam.sinElev, z.age, z.life > 0 ? Math.min(1, z.age / z.life) : 1);
    }
    for (const u of sim.units) {
      if (u.state !== 'dead') groundCircle(ctx, cam, u.x, u.y, u.radius * 1.15, u.team === 0 ? 'rgba(84,184,242,.3)' : 'rgba(239,90,76,.3)', TEAM[u.team], 1.5);
    }
    // arena kamerasında derinlik = dünya y'si
    const order = this.drawOrder;
    order.length = 0;
    for (const tower of sim.towers) order.push({ y: tower.y, kind: 'tower', value: tower });
    for (const unit of sim.units) order.push({ y: unit.y, kind: 'unit', value: unit });
    order.sort((a, b) => a.y - b.y);
    for (const item of order) {
      if (item.kind === 'tower') this.drawTower(item.value);
      else this.drawUnit(item.value);
    }
    for (const p of sim.projectiles) drawProjectile(ctx, cam, p, this.muzzle(p));
    this.drawBars();
    this.fx.draw(ctx, cam);
    this.drawGhost();
  }

  private drawPlaceZone(): void {
    const i = this.aimIndex(), hc = i != null ? this.sim.hand[i] : null;
    if (!hc || hc.kind === 'spell' || this.ended) return;
    const { y0, y1 } = ARENA.river;
    groundRect(this.ctx, this.cam, 0, y1, ARENA.w, ARENA.h - y1, 'rgba(96,255,150,.13)', 'rgba(150,255,180,.75)', 2);
    groundRect(this.ctx, this.cam, 0, 0, ARENA.w, y0, 'rgba(255,60,50,.1)');
  }

  private drawTower(t: ArenaTower): void {
    drawArenaTower(this.ctx, this.cam, t.kind, t.team, t.x, t.y, {
      hp01: t.maxHp > 0 ? t.hp / t.maxHp : 0, t: this.t, hit: t.hitFlash, destroyed: !t.alive, awake: t.awake, atk: t.atk, theme: this.setup.theme,
    });
  }

  private drawUnit(u: ArenaUnit): void {
    const q = this.cam.project(u.x, u.y);
    const grow = u.state === 'spawning' ? Math.max(0, Math.min(1, u.spawnT)) : 1;
    const size = this.spriteH(u.card, u.radius) * (0.6 + 0.4 * grow);
    const feet = q.y - (1 - grow) * this.cam.scale * 1.5;
    const dead = u.state === 'dead';
    drawAnimalSprite(this.ctx, u.card, {
      x: q.x, y: feet, h: size, facing: u.facing, anim: ANIM[u.state], t: u.animT, atk: u.atk, team: u.team,
      flash: u.hitFlash, alpha: dead ? Math.max(0, 1 - u.deadT) : 1, die: dead ? u.deadT : 0, visualLevel: u.level,
    });
    if (!dead) drawStatus(this.ctx, u, q.x, feet, size, this.t);
  }

  /** Merminin çıkış yüksekliği: kuleden atılıyorsa tepeden. */
  private muzzle(p: Projectile): number {
    const t = this.sim.towers.find(v => Math.abs(v.x - p.x1) < 0.01 && Math.abs(v.y - p.y1) < 0.01);
    return t ? (t.kind === 'castle' ? 3.4 : 2.8) : 0.9;
  }

  private drawBars(): void {
    const { ctx, cam } = this;
    ctx.save();
    ctx.font = '800 9px "Baloo 2", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of this.sim.towers) {
      if (!t.alive) continue;
      const half = (t.kind === 'castle' ? ARENA.castle.d : ARENA.sideTower.d) / 2;
      const q = cam.project(t.x, t.y + half + 0.1);
      drawHpBar(ctx, q.x, q.y - 4, cam.scale * (t.kind === 'castle' ? 2.7 : 1.9), t.hp / t.maxHp, TEAM[t.team], 10);
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(20,12,26,.85)'; ctx.strokeText(String(Math.ceil(t.hp)), q.x, q.y + 1.5);
      ctx.fillStyle = '#fff'; ctx.fillText(String(Math.ceil(t.hp)), q.x, q.y + 1.5);
    }
    ctx.restore();
    for (const u of this.sim.units) {
      if (u.state === 'dead' || u.hp >= u.maxHp) continue;
      const q = cam.project(u.x, u.y);
      drawHpBar(ctx, q.x, q.y - this.spriteH(u.card, u.radius) - 7, Math.max(18, cam.scale * 0.95), u.hp / u.maxHp, TEAM[u.team], 4);
    }
  }

  private drawGhost(): void {
    const i = this.aimIndex(), a = this.aim;
    if (i == null || !a || this.ended) return;
    const hc = this.sim.hand[i], def = hc ? CARD_MAP[hc.card] : undefined;
    if (!def) return;
    const { ctx, cam } = this;
    const check = this.sim.canPlay(i, a.x, a.y); // geçerlilik kararı yalnızca simülasyonundur
    const q = cam.project(a.x, a.y);
    let top: number;
    if (def.kind === 'spell') {
      const r = def.spell.radius;
      groundCircle(ctx, cam, a.x, a.y, r, check.ok ? 'rgba(170,125,255,.24)' : 'rgba(255,80,60,.2)', check.ok ? '#e4d5ff' : '#ff8a78', 2.5);
      top = q.y - r * cam.scale * cam.sinElev - 12;
    } else {
      const size = this.spriteH(def.id, def.radius);
      groundCircle(ctx, cam, a.x, a.y, def.radius * 1.7, check.ok ? 'rgba(96,255,150,.35)' : 'rgba(255,80,60,.35)', check.ok ? '#caffda' : '#ffa092', 2);
      drawAnimalSprite(ctx, def.id, { x: q.x, y: q.y, h: size, anim: 'idle', t: this.t, team: 0, alpha: 0.62, visualLevel: this.setup.player.levels[def.id] });
      top = q.y - size - 12;
    }
    if (!check.ok) drawLabel(ctx, q.x, top, check.reason, this.size.w);
  }

  /* ── girdi ── */

  private aimFrom(e: PointerEvent, lift: number): Spot | null {
    const r = this.canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top - lift;
    if (e.clientY > r.bottom + 14 || sx < 0 || sx > r.width || sy < 0 || sy > r.height) return null; // iptal bölgesi
    return this.cam.unproject(sx, sy, 0);
  }

  private bindSlot(slot: HTMLButtonElement, i: number): void {
    slot.addEventListener('pointerdown', e => {
      if (this.ended || e.button > 0) return; // yeni dokunuş yarım kalan sürüklemenin yerini alır
      const hc = this.sim.hand[i];
      if (!hc) return;
      if (hc.kind !== 'spell' && hc.left <= 0) { this.notice.show(`${CARD_MAP[hc.card]?.name ?? 'Bu birlik'} kalmadı.`); sfx('error'); return; }
      e.preventDefault();
      try { slot.setPointerCapture(e.pointerId); } catch { /* yakalama yoksa sürükleme yine çalışır */ }
      this.drag = { pointer: e.pointerId, index: i, sx: e.clientX, sy: e.clientY, moved: false, reselect: this.selected === i, touch: e.pointerType === 'touch' };
      this.selected = i; this.aim = null; sfx('card');
    });
    slot.addEventListener('pointermove', e => {
      const d = this.drag;
      if (!d || d.pointer !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 10) d.moved = true;
      if (d.moved) this.aim = this.aimFrom(e, d.touch ? TOUCH_LIFT : 0);
    });
    slot.addEventListener('pointerup', e => {
      const d = this.drag;
      if (!d || d.pointer !== e.pointerId) return;
      this.drag = null;
      if (!d.moved) { if (d.reselect) this.selected = null; return; }
      const a = this.aimFrom(e, d.touch ? TOUCH_LIFT : 0);
      this.aim = null;
      if (a) this.tryPlay(d.index, a);
      this.selected = null; // sürükle-bırak tek seferlik: başarısızsa da kart ele döner
    });
    slot.addEventListener('pointercancel', () => { this.drag = null; this.aim = null; });
    // klavye (Enter/Boşluk): işaretçi olmadan gelen tıklama
    slot.addEventListener('click', e => { if (e.detail === 0 && !this.ended) this.selected = this.selected === i ? null : i; });
  }

  private bindField(): void {
    const cv = this.canvas;
    cv.addEventListener('pointerdown', e => {
      if (this.ended || this.drag || e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch { /* yok */ }
      if (this.selected == null) {
        const p = { x: e.clientX - cv.getBoundingClientRect().left, y: e.clientY - cv.getBoundingClientRect().top };
        this.cameraPointers.set(e.pointerId, p);
        if (this.cameraPointers.size >= 2) {
          const [a, b] = [...this.cameraPointers.values()];
          this.cameraPinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: this.cam.scale };
          this.cameraGesture = null;
        } else this.cameraGesture = { pointer: e.pointerId, lx: p.x, ly: p.y };
        return;
      }
      this.fieldPointer = e.pointerId;
      this.aim = this.aimFrom(e, 0);
    });
    cv.addEventListener('pointermove', e => {
      if (this.cameraPointers.has(e.pointerId) && this.selected == null) {
        const r = cv.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
        this.cameraPointers.set(e.pointerId, p);
        if (this.cameraPinch && this.cameraPointers.size >= 2) {
          const [a, b] = [...this.cameraPointers.values()];
          this.zoomArena(this.cameraPinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / this.cameraPinch.dist, (a.x + b.x) / 2, (a.y + b.y) / 2);
        } else if (this.cameraGesture?.pointer === e.pointerId && this.cam.scale > this.baseScale * 1.001) {
          this.cam.ox += p.x - this.cameraGesture.lx; this.cam.oy += p.y - this.cameraGesture.ly;
          this.clampArenaCamera();
        }
        if (this.cameraGesture?.pointer === e.pointerId) { this.cameraGesture.lx = p.x; this.cameraGesture.ly = p.y; }
        return;
      }
      if (this.selected == null || this.drag) return;
      if (this.fieldPointer === e.pointerId || (this.fieldPointer == null && e.pointerType === 'mouse')) this.aim = this.aimFrom(e, 0);
    });
    const releaseCamera = (e: PointerEvent): boolean => {
      if (!this.cameraPointers.delete(e.pointerId)) return false;
      if (this.cameraPinch) {
        this.cameraPinch = null;
        const remaining = [...this.cameraPointers.entries()][0];
        this.cameraGesture = remaining ? { pointer: remaining[0], lx: remaining[1].x, ly: remaining[1].y } : null;
        return true;
      }
      if (this.cameraGesture?.pointer === e.pointerId) this.cameraGesture = null;
      return true;
    };
    cv.addEventListener('pointerup', e => {
      if (releaseCamera(e)) return;
      if (this.fieldPointer !== e.pointerId) return;
      this.fieldPointer = null;
      const a = this.aimFrom(e, 0);
      if (a && this.selected != null) this.tryPlay(this.selected, a);
      if (e.pointerType !== 'mouse') this.aim = null;
    });
    cv.addEventListener('pointercancel', e => { if (!releaseCamera(e)) { this.fieldPointer = null; this.aim = null; } });
    cv.addEventListener('pointerleave', e => { if (this.fieldPointer == null && !this.drag && e.pointerType === 'mouse') this.aim = null; });
  }

  private tryPlay(index: number, at: Spot): void {
    if (this.ended) return;
    const r = this.sim.play(index, at.x, at.y);
    if (!r.ok) { this.notice.show(r.reason); sfx('error'); return; }
    this.selected = null; this.aim = null; haptic(12);
  }

  private askSurrender(): void {
    if (this.ended) return;
    this.dialog?.close();
    this.dialog = battleConfirm({ title: 'Teslim ol?', text: 'Savaş kaybedilmiş sayılacak.', yes: 'Teslim ol', onYes: () => this.sim.surrender() });
  }

  private finish(r: BattleResult): void {
    this.ended = true;
    this.selected = null; this.aim = null; this.drag = null;
    this.dialog?.close(); this.dialog = null;
    const win = r.outcome === 'win', draw = r.outcome === 'draw';
    this.banner.show(win ? 'ZAFER!' : draw ? 'BERABERE' : 'YENİLGİ', { sub: r.reason, kind: win ? 'win' : draw ? 'info' : 'lose' });
    sfx(win ? 'win' : draw ? 'ok' : 'lose'); haptic(win ? [30, 40, 60] : 50);
    this.endTimer = window.setTimeout(() => this.o.onEnd(r), 1000);
  }
}
