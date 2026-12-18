// Hisar Baskını savaş ekranı: 16×16 harita, savunmalar, dış halkadan birlik indirme, 3 büyü yuvası,
// süre, yıkım yüzdesi, yıldızlar ve ganimet. Kurallar `RaidSim` içindedir; burada yalnızca çizim ve girdi var.
import { heroBattle } from '../../shared/liveops/heroes';
import { heroPortraitUrl } from '../art/hero';
import { heroTarget } from './hero-target';
import { fitCanvas, h, loop } from '../ui/dom';
import { botTag, icon } from '../ui/widgets';
import { cardEl } from '../ui/card';
import { fmtClock, fmtNum } from '../ui/format';
import { haptic, sfx } from '../app/audio';
import { resolveQuality } from '../app/perf';
import type { Handle } from '../app/shell';
import { applyView, panBy, zoomAt, type View } from '../app/pure/farmview';
import { animalScale, drawAnimalSprite, drawSpellFx, getCardArtUrl, type AnimalAnim } from '../art';
import { buildingHeight, drawBuilding, drawFarmGround, drawScenery, drawWorldBackdrop, makeFarmDecor, type SceneryItem } from '../art/world';
import { makeFarmCamera, type IsoCamera } from '../iso/camera';
import { box, groundCircle, groundRect } from '../iso/draw';
import { BUILDING_MAP, CARD_MAP, RAID } from '../../shared/rules/data';
import { farmBounds } from '../../shared/rules/farm';
import { hashStr, mulberry32 } from '../../shared/rng';
import type { BattleResult } from '../../shared/types';
import type { PlayCheck, RaidBuilding, RaidEvent, RaidSetup, RaidSim, RaidUnit } from '../sim/types';
import { drawHpBar, drawLabel, drawProjectile, drawStatus, Fx, SPELL_COLOR, TEAM } from './fx';
import { Banner, battleConfirm, isDebug, Notice, type BattleViewOpts } from './hud';

export interface RaidViewOpts extends BattleViewOpts {
  /** Yıkım yüzdesine karşılık ödenecek ganimet (paylaşılan kural); yoksa `sim.loot` gösterilir. */
  lootPreview?: (destruction: number) => number;
  /** Rakip bekleme süresinde: ganimet cezalı. */
  repeat?: boolean;
  /** Savunma testinde oyuncu üssünün alan seviyesi (zemin sınırları). */
  areaLevel?: number;
}

const ANIM: Record<RaidUnit['state'], AnimalAnim> = { spawning: 'idle', idle: 'idle', walk: 'walk', attack: 'attack', dead: 'die' };
const TOUCH_LIFT = 38;
const HOLD_MS = 320, REPEAT_MS = 230;

type Spot = { x: number; y: number };
interface RubbleStone { x: number; y: number; s: number; h: number; c: string }
type RaidDrawEntry = { k: number; kind: 'decor'; value: SceneryItem } | { k: number; kind: 'building'; value: RaidBuilding } | { k: number; kind: 'unit'; value: RaidUnit };
type Pick = { kind: 'troop' | 'spell'; id: string };
interface CardDrag { pointer: number; pick: Pick; prev: Pick | null; sx: number; sy: number; moved: boolean; reselect: boolean; touch: boolean }
interface Gesture { pointer: number; sx: number; sy: number; lx: number; ly: number; moved: boolean; held: boolean }

const setText = (el: Element, v: string): void => { if (el.textContent !== v) el.textContent = v; };

export class RaidView {
  readonly el: HTMLElement;
  private readonly canvas = h('canvas', { class: 'bv-canvas', 'aria-label': 'Hisar haritası' });
  private readonly ctx: CanvasRenderingContext2D;
  private readonly cam: IsoCamera = makeFarmCamera();
  private readonly bg = document.createElement('canvas');
  private readonly ground = document.createElement('canvas');
  private bgKey = '';
  private groundKey = '';
  private readonly fx: Fx;
  private readonly notice = new Notice();
  private readonly banner = new Banner();
  private readonly clockEl = h('div', { class: 'bv-clock', 'aria-label': 'Kalan süre' });
  private readonly destrFill = h('i', { class: 'bv-destr-fill' });
  private readonly destrText = h('b', null, '%0');
  private readonly starEls = [0, 1, 2].map(() => h('span', { class: 'bv-star' }, icon('star')));
  private readonly lootText = h('b', null, '0');
  private readonly pickEl = h('div', { class: 'bv-pickname' });
  private readonly troopSlots = new Map<string, HTMLButtonElement>();
  private readonly spellSlots = new Map<string, HTMLButtonElement>();
  private readonly decor: SceneryItem[];
  private readonly bounds: { min: number; max: number };
  private readonly defense: boolean;
  /** Saldıran birliklerin takımı: baskında 0 (biz), savunma testinde 1 (bot). */
  private readonly side: 0 | 1;

  private size = { w: 1, h: 1, dpr: 1 };
  private view: View = { scale: 16, cx: 8, cy: 8 };
  private fitAll = 10;
  private userView = false;
  private observer: ResizeObserver | null = null;
  private stopLoop: (() => void) | null = null;
  private dialog: Handle | null = null;
  private sel: Pick | null = null;
  private heroBtn: HTMLButtonElement | null = null;
  private aim: Spot | null = null;
  private cardDrag: CardDrag | null = null;
  private gesture: Gesture | null = null;
  private readonly pointers = new Map<number, Spot>();
  private pinch: { dist: number; scale: number } | null = null;
  private holdTimer = 0;
  private repeatTimer = 0;
  private endTimer = 0;
  private ended = false;
  private t = 0;
  private smokeClock = 0;
  private shownStars = 0;
  private readonly facing = new Map<number, { rx: number; f: 1 | -1 }>();
  private readonly rubbleCache = new Map<string, RubbleStone[]>();
  private readonly sceneEntries: RaidDrawEntry[] = [];
  private readonly wallKeys = new Set<string>();
  private renderTier: 'low' | 'medium' | 'high' = 'medium';

  constructor(private readonly sim: RaidSim, private readonly setup: RaidSetup, private readonly o: RaidViewOpts) {
    this.ctx = this.canvas.getContext('2d')!;
    this.renderTier = resolveQuality(o.quality);
    this.fx = new Fx(setup.seed, this.renderTier === 'low', o.reducedMotion);
    this.defense = setup.mode === 'defense';
    this.side = this.defense ? 1 : 0;
    this.bounds = farmBounds(this.defense ? o.areaLevel ?? 0 : 0);
    // süsler yalnızca en dış kenarda: indirme halkası okunaklı kalsın
    this.decor = makeFarmDecor(setup.theme, setup.seed).filter(d => d.x < 1 || d.x > RAID.gridW - 1 || d.y < 1 || d.y > RAID.gridH - 1);

    const quit = h('button', { class: 'bv-btn bv-quit bv-finish', type: 'button', onclick: () => this.askFinish() }, 'Bitir');
    const zoom = h('button', { class: 'bv-btn bv-zoom', type: 'button', 'aria-label': 'Yakınlaştır / tüm harita', title: 'Yakınlaştır / tüm harita', onclick: () => this.toggleZoom() }, icon('search'));
    this.el = h('div', { class: 'bv bv-raid' + (o.reducedMotion ? ' bv-reduced' : '') },
      h('header', { class: 'bv-top' }, quit,
        h('div', { class: 'bv-foe' }, h('b', { class: 'ellipsis' }, setup.opponent.name), botTag()),
        this.clockEl),
      h('div', { class: 'bv-raidbar' },
        h('div', { class: 'bv-stars', 'aria-label': 'Yıldızlar' }, ...this.starEls),
        h('div', { class: 'bv-destr', 'aria-label': 'Yıkım yüzdesi' }, this.destrFill, this.destrText),
        this.defense ? null : h('div', { class: 'bv-loot', 'aria-label': 'Ganimet' }, icon('gold'), this.lootText, o.repeat ? h('small', null, 'tekrar cezası') : null)),
      this.defense ? h('div', { class: 'bv-defense' }, 'SAVUNMA TESTİ — ödül ya da kayıp yok') : null,
      o.mock ? h('div', { class: 'bv-mock' }, 'TEST SİMÜLASYONU · ödül yok') : null,
      h('div', { class: 'bv-stage' }, this.canvas, zoom, this.notice.el, this.banner.el),
      this.defense ? null : this.buildDock());
    this.bindField();
    this.el.addEventListener('contextmenu', e => e.preventDefault()); // basılı tutarak indirme menüyle kesilmesin
  }

  private buildDock(): HTMLElement {
    const troops = Object.entries(this.setup.attacker.reserve).filter(([, n]) => n > 0).map(([id]) => {
      const slot = h('button', { class: 'bv-slot bv-troop', type: 'button', 'aria-label': CARD_MAP[id]?.name ?? id },
        cardEl(id, { mini: true, hideCost: true, artLevel: this.setup.attacker.levels[id] }), h('span', { class: 'bv-left' }), h('span', { class: 'bv-done' }, 'BİTTİ'));
      this.bindCard(slot, { kind: 'troop', id });
      this.troopSlots.set(id, slot);
      return slot;
    });
    const spells = Array.from({ length: RAID.spellSlots }, (_, i) => {
      const id = this.setup.attacker.spells[i];
      if (!id) return h('div', { class: 'bv-spell empty', 'aria-label': 'Boş büyü yuvası' });
      const slot = h('button', { class: 'bv-spell', type: 'button', 'aria-label': CARD_MAP[id]?.name ?? id },
        h('img', { src: getCardArtUrl(id), alt: '', draggable: 'false' }), h('span', { class: 'bv-left' }));
      this.bindCard(slot, { kind: 'spell', id });
      this.spellSlots.set(id, slot);
      return slot;
    });
    const hero = this.setup.attacker.hero;
    if (hero && !this.defense) {                      // kahraman yeteneği: tek dokunuş, hedef otomatik (hero-target.ts)
      const b = heroBattle(hero.id, hero.level);
      this.heroBtn = h('button', { class: 'bv-spell bv-hero', type: 'button', 'aria-label': b ? `${b.name} yeteneği` : 'Kahraman yeteneği', title: b?.spell.text },
        h('img', { src: heroPortraitUrl(hero.id, hero.level), alt: '', draggable: 'false' }), h('span', { class: 'bv-left' }, 'HAZIR'));
      this.heroBtn.addEventListener('click', () => { if (!this.ended) this.castHero(); });
      spells.push(this.heroBtn);
    }
    return h('footer', { class: 'bv-bottom' },
      h('div', { class: 'bv-spellrow' }, h('div', { class: 'bv-spells' }, ...spells), this.pickEl),
      h('div', { class: 'bv-troops' }, h('div', { class: 'bv-troops-in' }, ...troops)));
  }

  /** `el` belgeye eklendikten sonra çağrılır. */
  start(): void {
    this.resize();
    if (typeof ResizeObserver !== 'undefined') { this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(this.canvas); }
    this.banner.show(this.defense ? 'SAVUNMA TESTİ' : 'BASKIN!', { sub: this.defense ? 'Hisarını izle' : 'Dış halkadan saldır', ms: 1300 });
    this.stopLoop = loop(dt => this.frame(dt));
    if (isDebug()) (window as unknown as Record<string, unknown>).__ccBattle = {
      kind: 'raid', sim: this.sim, cam: this.cam, skip: (sec: number) => { for (let i = 0; i < sec * 10; i++) this.sim.step(0.1); },
    };
  }

  destroy(): void {
    this.stopLoop?.(); this.stopLoop = null;
    this.stopHold();
    this.rubbleCache.clear(); this.facing.clear(); this.pointers.clear();
    clearTimeout(this.endTimer);
    this.observer?.disconnect(); this.observer = null;
    this.notice.destroy(); this.banner.destroy();
    this.dialog?.close(); this.dialog = null;
  }

  /* ── kamera ── */

  private resize(): void {
    this.renderTier = resolveQuality(this.o.quality);
    this.fx.setLow(this.renderTier === 'low');
    const dprCap = this.renderTier === 'low' ? 1 : this.renderTier === 'medium' ? 1.45 : 2;
    this.size = fitCanvas(this.canvas, dprCap);
    const { w, h: height } = this.size;
    // Tam 16×16 alanı + kule/duvar payı. Eski sabit oran kısa ekranlarda alanı kırpıyordu.
    const span = (RAID.gridW + RAID.gridH) / Math.SQRT2;
    const widthUnits = span + 1.8;
    const heightUnits = span * this.cam.sinElev + 4.8;
    this.fitAll = Math.max(0.1, Math.min(w / widthUnits, height / heightUnits) * 0.965);
    this.view = this.userView ? this.clamp(this.view) : this.homeView();
    this.applyCam();
    this.bgKey = ''; this.groundKey = '';
  }

  /** Açılış görünümü: tüm oyun alanı ve savunma yapıları güvenli kenar payıyla görünür. */
  private homeView(): View {
    const c = RAID.gridW / 2 - 0.6;
    return { scale: this.fitAll, cx: c, cy: c };
  }

  private clamp(v: View): View {
    const raw = Number.isFinite(v.scale) ? v.scale : this.fitAll;
    const scale = Math.min(this.fitAll * 3.2, Math.max(this.fitAll, raw));
    const lo = 2, hi = RAID.gridW - 2;
    const cx = Number.isFinite(v.cx) ? Math.min(hi, Math.max(lo, v.cx)) : RAID.gridW / 2 - 0.6;
    const cy = Number.isFinite(v.cy) ? Math.min(hi, Math.max(lo, v.cy)) : RAID.gridH / 2 - 0.6;
    return { scale, cx, cy };
  }

  private applyCam(): void { applyView(this.cam, this.view, this.size.w, this.size.h); }

  private toggleZoom(): void {
    const home = this.homeView();
    if (this.view.scale <= this.fitAll * 1.03) { this.view = { ...home, scale: Math.max(home.scale, this.fitAll * 1.6) }; this.userView = true; }
    else { this.view = { scale: this.fitAll, cx: RAID.gridW / 2 - 0.6, cy: RAID.gridH / 2 - 0.6 }; this.userView = true; }
    this.applyCam();
  }

  private zoomTo(scale: number, sx: number, sy: number): void {
    const s = Math.min(this.fitAll * 3.2, Math.max(this.fitAll, scale));
    this.view = this.clamp(zoomAt(this.view, this.cam, s, sx, sy, this.size.w, this.size.h));
    this.userView = true; this.applyCam();
  }

  /* ── döngü ── */

  private frame(dt: number): void {
    if (document.hidden) return; // sekme gizliyken simülasyon ilerlemez
    this.t += dt;
    this.sim.step(dt);
    for (const e of this.sim.drainEvents()) this.onEvent(e);
    this.ambient(dt);
    this.fx.update(dt);
    this.syncQuality();
    this.draw();
    this.updateHud();
    const r = this.sim.result();
    if (r && !this.ended) this.finish(r);
  }

  /** Otomatik kalite bekçisi savaş tuvalini ve parçacık bütçesini gerçek zamanlı ayarlar. */
  private syncQuality(): void {
    const tier = resolveQuality(this.o.quality);
    if (tier === this.renderTier) return;
    this.resize();
  }

  /** Ağır hasarlı yapılardan duman. */
  private ambient(dt: number): void {
    this.smokeClock -= dt;
    if (this.smokeClock > 0) return;
    this.smokeClock = 0.35;
    for (const b of this.sim.buildings) {
      if (b.destroyed || b.kind === 'fence' || b.hp >= b.maxHp / 2) continue;
      this.fx.burst('smoke', b.x + b.w / 2, b.y + b.d / 2, buildingHeight(b.kind, b.level) * 0.6, 1, '#4a3f4c', 0.3, 0.22);
    }
  }

  private onEvent(e: RaidEvent): void {
    switch (e.e) {
      case 'deploy':
        this.fx.ring(e.x, e.y, TEAM[e.team], 0.9);
        this.fx.burst('dust', e.x, e.y, 0.1, 7, '#b7a58c', 1.4, 0.13);
        sfx('deploy');
        break;
      case 'attack': sfx(e.kind === 'melee' ? (e.heavy ? 'hitHeavy' : 'hit') : 'shoot'); break;
      case 'hit': {
        const ours = e.team === this.side;
        this.fx.damage(e.x, e.y, e.dmg, ours ? '#ff9082' : '#ffe08a');
        if (e.target === 'building') this.fx.burst('debris', e.x, e.y, 1.2, 2, '#9a8f86', 2, 0.07);
        else this.fx.burst('spark', e.x, e.y, 0.7, 2, '#ffd9a0', 1.5, 0.05);
        break;
      }
      case 'death': this.fx.burst('smoke', e.x, e.y, 0.5, 6, '#6b5a7c', 1, 0.17); break;
      case 'buildingDown': {
        const b = this.sim.buildings.find(v => v.id === e.id), wall = e.kind === 'fence';
        if (b) {
          const x = b.x + b.w / 2, y = b.y + b.d / 2;
          this.fx.burst('debris', x, y, 1, wall ? 5 : 18, '#8b7a6a', 3.5, 0.13);
          this.fx.burst('smoke', x, y, 0.6, wall ? 2 : 10, '#5a4a58', 1.2, 0.3);
          if (!wall) this.fx.ring(x, y, '#ffd27a', Math.max(b.w, b.d));
        }
        if (wall) { sfx('hitHeavy'); break; }
        this.fx.quake(6);
        this.notice.show(`${BUILDING_MAP[e.kind].name} yıkıldı!`);
        sfx('tower'); haptic(30);
        break;
      }
      case 'spell':
        sfx(e.fx === 'heal' ? 'heal' : e.fx === 'lightning' ? 'zap' : 'spell');
        this.fx.ring(e.x, e.y, SPELL_COLOR[e.fx], e.radius);
        break;
      case 'star': sfx('star'); haptic([20, 30, 20]); break;
      default: break; // end: sonuç sim.result() ile okunuyor
    }
  }

  private updateHud(): void {
    const s = this.sim;
    setText(this.clockEl, fmtClock(s.clock));
    this.clockEl.classList.toggle('urgent', s.phase !== 'ended' && s.clock <= 10);
    const d = String(Math.floor(s.destruction));
    setText(this.destrText, '%' + d);
    if (this.destrFill.dataset.v !== d) { this.destrFill.dataset.v = d; this.destrFill.style.width = d + '%'; }
    const stars = s.stars;
    if (stars !== this.shownStars) {
      this.starEls.forEach((el, i) => {
        el.classList.toggle('on', i < stars);
        if (i >= this.shownStars && i < stars) el.classList.add('pop');
      });
      this.shownStars = stars;
    }
    if (this.defense) return;
    setText(this.lootText, fmtNum(this.o.lootPreview ? this.o.lootPreview(s.destruction) : s.loot));

    const reserve = s.reserveLeft;
    for (const [id, slot] of this.troopSlots) {
      const left = reserve[id] ?? 0;
      slot.classList.toggle('done', left <= 0);
      slot.classList.toggle('sel', this.sel?.id === id);
      setText(slot.querySelector('.bv-left')!, left > 0 ? '×' + left : '');
    }
    const charges = s.spellsLeft;
    for (const [id, slot] of this.spellSlots) {
      const left = charges[id] ?? 0;
      slot.classList.toggle('done', left <= 0);
      slot.classList.toggle('sel', this.sel?.id === id);
      setText(slot.querySelector('.bv-left')!, String(left));
    }
    setText(this.pickEl, this.pickText());
    const hi = this.heroBtn ? this.sim.hero : null;
    if (this.heroBtn && hi) {
      this.heroBtn.classList.toggle('done', !hi.ready);
      setText(this.heroBtn.querySelector('.bv-left')!, hi.ready ? 'HAZIR' : Math.ceil(hi.left) + ' sn');
    }
  }

  private castHero(): void {
    const t = heroTarget(this.sim);
    if (!t) { this.notice.show('Yetenek için uygun hedef yok.'); sfx('error'); return; }
    const r = this.sim.castHero?.(t.x, t.y) ?? { ok: false, reason: 'Kahraman yok.' };
    if (!r.ok) { this.notice.show(r.reason); sfx('error'); return; }
    haptic(14);
  }

  private pickText(): string {
    if (this.ended) return '';
    if (this.sel) return `${CARD_MAP[this.sel.id]?.name}: ${this.sel.kind === 'troop' ? 'halkaya dokun · basılı tut: art arda' : 'hedefe dokun'}`;
    if (Object.values(this.sim.reserveLeft).every(n => n <= 0)) return 'Tüm birlikler sahada.';
    return 'Bir birlik seç, parlak halkaya dokun.';
  }

  /* ── çizim ── */

  private activePick(): Pick | null { return this.cardDrag?.moved ? this.cardDrag.pick : this.sel; }

  private drawLayers(shake: Spot): void {
    const { ctx } = this, { w, h: height, dpr } = this.size;
    const paint = (cv: HTMLCanvasElement, fn: (c: CanvasRenderingContext2D) => void): void => {
      cv.width = Math.round(w * dpr); cv.height = Math.round(height * dpr);
      const c = cv.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      fn(c);
    };
    const bgKey = `${w}x${height}@${dpr}`;
    if (bgKey !== this.bgKey) { this.bgKey = bgKey; paint(this.bg, c => drawWorldBackdrop(c, w, height, this.setup.theme)); }
    const key = `${bgKey}:${this.view.scale.toFixed(3)}:${this.cam.ox.toFixed(1)}:${this.cam.oy.toFixed(1)}`;
    if (key !== this.groundKey) {
      this.groundKey = key;
      paint(this.ground, c => drawFarmGround(c, this.cam, this.setup.theme, RAID.gridW, RAID.gridH, 0, this.bounds));
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.bg, 0, 0, w, height);
    ctx.translate(shake.x, shake.y);
    ctx.drawImage(this.ground, 0, 0, w, height);
  }

  private draw(): void {
    const { ctx, cam, sim } = this;
    this.drawLayers(this.fx.offset());
    this.drawRing();
    for (const z of sim.zones) {
      const q = cam.project(z.x, z.y), r = z.radius * cam.scale;
      drawSpellFx(ctx, z.fx, q.x, q.y, r, r * cam.sinElev, z.age, z.life > 0 ? Math.min(1, z.age / z.life) : 1);
    }
    for (const u of sim.units) {
      if (u.state !== 'dead') groundCircle(ctx, cam, u.x, u.y, u.radius * 1.15, u.team === 0 ? 'rgba(84,184,242,.3)' : 'rgba(239,90,76,.3)', TEAM[u.team], 1.5);
    }
    this.drawScene();
    for (const p of sim.projectiles) {
      const from = sim.buildings.find(b => Math.abs(b.x + b.w / 2 - p.x1) < 0.01 && Math.abs(b.y + b.d / 2 - p.y1) < 0.01);
      drawProjectile(ctx, cam, p, from ? buildingHeight(from.kind, from.level) * 0.85 : 0.9);
    }
    this.drawBars();
    this.fx.draw(ctx, cam);
    this.drawGhost();
  }

  /** İndirme halkası: geçerli şerit parlak, yapı alanı kırmızı kesik çizgi. */
  private drawRing(): void {
    if (this.defense || this.ended || this.activePick()?.kind !== 'troop') return;
    const { ctx, cam } = this, r = RAID.deployRing, W = RAID.gridW, H = RAID.gridH;
    const fill = `rgba(110,255,170,${(0.19 + Math.sin(this.t * 4) * 0.05).toFixed(3)})`;
    for (const [x, y, w, d] of [[0, 0, W, r], [0, H - r, W, r], [0, r, r, H - 2 * r], [W - r, r, r, H - 2 * r]]) groundRect(ctx, cam, x, y, w, d, fill);
    groundRect(ctx, cam, 0, 0, W, H, null, 'rgba(190,255,215,.85)', 1.5);
    ctx.setLineDash([6, 5]);
    groundRect(ctx, cam, r, r, W - 2 * r, H - 2 * r, null, 'rgba(255,96,76,.95)', 2);
    ctx.setLineDash([]);
  }

  private drawScene(): void {
    const { ctx, cam, sim } = this;
    const buildings = sim.buildings, items = this.sceneEntries, walls = this.wallKeys;
    items.length = 0; walls.clear();
    for (const b of buildings) if (b.kind === 'fence' && !b.destroyed) walls.add(`${b.x},${b.y}`);
    for (const d of this.decor) items.push({ k: cam.depth(d.x, d.y), kind: 'decor', value: d });
    // Enkaz yerde düz durur: arka köşesine göre sıralanır ki birlikler üstünden geçsin.
    for (const b of buildings) items.push({ k: b.destroyed ? cam.depth(b.x, b.y) : cam.depth(b.x + b.w / 2, b.y + b.d / 2), kind: 'building', value: b });
    for (const u of sim.units) items.push({ k: this.unitKey(u, buildings), kind: 'unit', value: u });
    items.sort((a, b) => a.k - b.k);
    for (const item of items) {
      if (item.kind === 'decor') drawScenery(ctx, cam, item.value, this.setup.theme, this.t);
      else if (item.kind === 'building') this.drawBuildingAt(item.value, walls);
      else this.drawUnit(item.value);
    }
  }

  /** Birim yapının arkasındaysa ondan önce, önündeyse sonra çizilir. */
  private unitKey(u: RaidUnit, buildings: readonly RaidBuilding[]): number {
    let k = this.cam.depth(u.x, u.y);
    for (const b of buildings) {
      if (b.destroyed || Math.abs(u.x - (b.x + b.w / 2)) > b.w / 2 + 2 || Math.abs(u.y - (b.y + b.d / 2)) > b.d / 2 + 2) continue;
      const bk = this.cam.depth(b.x + b.w / 2, b.y + b.d / 2);
      const behind = (u.x <= b.x && u.y <= b.y + b.d) || (u.y <= b.y && u.x <= b.x + b.w);
      if (behind) k = Math.min(k, bk - 0.01);
      else if (u.x >= b.x + b.w || u.y >= b.y + b.d) k = Math.max(k, bk + 0.01);
    }
    return k;
  }

  private drawBuildingAt(b: RaidBuilding, walls: ReadonlySet<string>): void {
    if (b.destroyed) { this.drawRubble(b); return; }
    drawBuilding(this.ctx, this.cam, b.kind, b.x, b.y, {
      level: b.level, rot: b.rot, t: this.t, state: b.level < 1 ? 'constructing' : 'normal', hp01: b.maxHp > 0 ? b.hp / b.maxHp : 0,
      hit: b.hitFlash, theme: this.setup.theme, fill: 0.7,
      fence: b.kind === 'fence'
        ? { px: walls.has(`${b.x + 1},${b.y}`), nx: walls.has(`${b.x - 1},${b.y}`), py: walls.has(`${b.x},${b.y + 1}`), ny: walls.has(`${b.x},${b.y - 1}`) }
        : undefined,
    });
    if (b.atk > 0.55) { // savunma atışı parlaması
      const q = this.cam.project(b.x + b.w / 2, b.y + b.d / 2, buildingHeight(b.kind, b.level) * 0.85);
      this.ctx.fillStyle = `rgba(255,190,90,${((b.atk - 0.55) * 1.8).toFixed(2)})`;
      this.ctx.beginPath(); this.ctx.arc(q.x, q.y, this.cam.scale * 0.45, 0, Math.PI * 2); this.ctx.fill();
    }
  }

  /** Yıkılan yapı enkazı (dünya sanatı `ruined` durumunu henüz çizmiyor). */
  private drawRubble(b: RaidBuilding): void {
    const { ctx, cam } = this, wall = b.kind === 'fence';
    groundRect(ctx, cam, b.x + 0.08, b.y + 0.08, b.w - 0.16, b.d - 0.16, 'rgba(48,36,42,.72)', 'rgba(22,14,20,.75)', 1.5);
    let stones = this.rubbleCache.get(b.id);
    if (!stones) {
      const rnd = mulberry32(hashStr(b.id));
      stones = Array.from({ length: wall ? 3 : Math.round(b.w * b.d) + 3 }, () => {
        const size = wall ? 0.14 + rnd() * 0.12 : 0.22 + rnd() * 0.36;
        return {
          x: b.x + 0.12 + rnd() * Math.max(0.05, b.w - 0.24 - size), y: b.y + 0.12 + rnd() * Math.max(0.05, b.d - 0.24 - size), s: size,
          h: 0.08 + rnd() * 0.3, c: rnd() < 0.35 ? '#6d4a39' : rnd() < 0.5 ? '#5d5664' : '#7d7482',
        };
      }).sort((p, q) => p.x + p.y - (q.x + q.y));
      this.rubbleCache.set(b.id, stones);
    }
    for (const st of stones) box(ctx, cam, st.x, st.y, st.s, st.s * 0.8, st.h, st.c, { lw: 1 });
  }

  private spriteH(card: string, radius: number): number { return this.cam.scale * (1.05 + radius) * animalScale(card); }

  private drawUnit(u: RaidUnit): void {
    // yüz yönü ekrandaki harekete göre (izometride ekran x'i = dünya x − y)
    const rx = u.x - u.y;
    let memo = this.facing.get(u.id);
    if (!memo) { memo = { rx, f: u.facing }; this.facing.set(u.id, memo); }
    if (u.state === 'walk' && Math.abs(rx - memo.rx) > 0.004) memo.f = rx > memo.rx ? 1 : -1;
    memo.rx = rx;
    const q = this.cam.project(u.x, u.y);
    const grow = u.state === 'spawning' ? Math.max(0, Math.min(1, u.spawnT)) : 1;
    const size = this.spriteH(u.card, u.radius) * (0.6 + 0.4 * grow);
    const feet = q.y - (1 - grow) * this.cam.scale * 1.4;
    const dead = u.state === 'dead';
    drawAnimalSprite(this.ctx, u.card, {
      x: q.x, y: feet, h: size, facing: memo.f, anim: ANIM[u.state], t: u.animT, atk: u.atk, team: u.team,
      flash: u.hitFlash, alpha: dead ? Math.max(0, 1 - u.deadT) : 1, die: dead ? u.deadT : 0, visualLevel: u.level,
    });
    if (!dead) drawStatus(this.ctx, u, q.x, feet, size, this.t);
  }

  private drawBars(): void {
    const { ctx, cam } = this;
    for (const b of this.sim.buildings) {
      if (b.destroyed || b.hp >= b.maxHp) continue;
      const wall = b.kind === 'fence';
      const q = cam.project(b.x + b.w / 2, b.y + b.d / 2, buildingHeight(b.kind, b.level) + 0.15);
      drawHpBar(ctx, q.x, q.y, Math.max(14, cam.scale * (wall ? 0.7 : b.w * 0.75)), b.hp / b.maxHp, TEAM[this.side === 0 ? 1 : 0], wall ? 3 : 5);
    }
    for (const u of this.sim.units) {
      if (u.state === 'dead' || u.hp >= u.maxHp) continue;
      const q = cam.project(u.x, u.y);
      drawHpBar(ctx, q.x, q.y - this.spriteH(u.card, u.radius) - 6, Math.max(16, cam.scale * 0.85), u.hp / u.maxHp, TEAM[u.team], 4);
    }
  }

  private drawGhost(): void {
    const pick = this.activePick(), a = this.aim;
    if (!pick || !a || this.ended) return;
    const def = CARD_MAP[pick.id];
    if (!def) return;
    const { ctx, cam } = this;
    const check: PlayCheck = pick.kind === 'troop' ? this.sim.canDeploy(pick.id, a.x, a.y) : this.sim.canCast(pick.id, a.x, a.y);
    const q = cam.project(a.x, a.y);
    let top: number;
    if (def.kind === 'spell') {
      const r = def.spell.radius;
      groundCircle(ctx, cam, a.x, a.y, r, check.ok ? 'rgba(170,125,255,.24)' : 'rgba(255,80,60,.2)', check.ok ? '#e4d5ff' : '#ff8a78', 2.5);
      top = q.y - r * cam.scale * cam.sinElev - 12;
    } else {
      const size = this.spriteH(def.id, def.radius);
      groundCircle(ctx, cam, a.x, a.y, 0.55, check.ok ? 'rgba(96,255,150,.4)' : 'rgba(255,80,60,.4)', check.ok ? '#caffda' : '#ffa092', 2);
      drawAnimalSprite(ctx, def.id, { x: q.x, y: q.y, h: size, anim: 'idle', t: this.t, team: this.side, alpha: 0.65, visualLevel: this.setup.attacker.levels[def.id] });
      top = q.y - size - 12;
    }
    if (!check.ok) drawLabel(ctx, q.x, top, check.reason, this.size.w);
  }

  /* ── girdi ── */

  private local(e: MouseEvent): Spot {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private world(p: Spot): Spot { return this.cam.unproject(p.x, p.y, 0); }

  private bindField(): void {
    const cv = this.canvas;
    cv.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch { /* yok */ }
      const p = this.local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size >= 2) { // iki parmak: yakınlaştır
        this.stopHold(); this.gesture = null; this.aim = null;
        const [a, b] = [...this.pointers.values()];
        this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: this.view.scale };
        return;
      }
      this.gesture = { pointer: e.pointerId, sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: false, held: false };
      if (this.sel && !this.ended) this.aim = this.world(p);
      if (this.sel?.kind === 'troop' && !this.ended) this.holdTimer = window.setTimeout(() => this.startRepeat(), HOLD_MS);
    });
    cv.addEventListener('pointermove', e => {
      const p = this.local(e);
      if (!this.pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && this.sel && !this.cardDrag) this.aim = this.world(p);
        return;
      }
      this.pointers.set(e.pointerId, p);
      if (this.pinch) {
        if (this.pointers.size >= 2) {
          const [a, b] = [...this.pointers.values()];
          this.zoomTo(this.pinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.dist, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        return;
      }
      const g = this.gesture;
      if (!g || g.pointer !== e.pointerId) return;
      if (!g.moved && Math.hypot(p.x - g.sx, p.y - g.sy) > 9) { g.moved = true; if (!g.held) this.stopHold(); }
      if (g.held) this.aim = this.world(p); // basılı sürükleme: indirme noktası parmağı izler
      else if (g.moved) { // kaydırma
        this.view = this.clamp(panBy(this.view, this.cam, p.x - g.lx, p.y - g.ly, this.size.w, this.size.h));
        this.userView = true; this.applyCam(); this.aim = null;
      }
      g.lx = p.x; g.ly = p.y;
    });
    const release = (e: PointerEvent, commit: boolean): void => {
      if (!this.pointers.delete(e.pointerId)) return;
      if (this.pinch) {
        this.pinch = null;
        const remaining = [...this.pointers.entries()][0];
        this.gesture = remaining ? { pointer: remaining[0], sx: remaining[1].x, sy: remaining[1].y, lx: remaining[1].x, ly: remaining[1].y, moved: true, held: false } : null;
        return;
      }
      const g = this.gesture;
      if (!g || g.pointer !== e.pointerId) return;
      this.gesture = null;
      this.stopHold();
      if (commit && !g.moved && !g.held) this.tapAt(this.local(e));
      if (e.pointerType !== 'mouse') this.aim = null;
    };
    cv.addEventListener('pointerup', e => release(e, true));
    cv.addEventListener('pointercancel', e => release(e, false));
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.pointers.size && !this.cardDrag) this.aim = null; });
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const p = this.local(e);
      this.zoomTo(this.view.scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12), p.x, p.y);
    }, { passive: false });
  }

  private bindCard(el: HTMLButtonElement, pick: Pick): void {
    const left = (): number => (pick.kind === 'troop' ? this.sim.reserveLeft[pick.id] : this.sim.spellsLeft[pick.id]) ?? 0;
    const aimFrom = (e: PointerEvent, lift: number): Spot | null => {
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top - lift;
      if (e.clientY > r.bottom + 14 || x < 0 || x > r.width || y < 0 || y > r.height) return null;
      return this.world({ x, y });
    };
    el.addEventListener('pointerdown', e => {
      if (this.ended || e.button > 0) return; // yeni dokunuş yarım kalan sürüklemenin yerini alır
      if (left() <= 0) { this.notice.show(pick.kind === 'troop' ? 'Bu birliğin kalmadı.' : 'Bu büyünün hakkı kalmadı.'); sfx('error'); return; }
      try { el.setPointerCapture(e.pointerId); } catch { /* yok */ }
      this.cardDrag = { pointer: e.pointerId, pick, prev: this.sel, sx: e.clientX, sy: e.clientY, moved: false, reselect: this.sel?.id === pick.id, touch: e.pointerType === 'touch' };
      this.sel = pick; this.aim = null; sfx('card');
    });
    el.addEventListener('pointermove', e => {
      const d = this.cardDrag;
      if (!d || d.pointer !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 10) d.moved = true;
      if (d.moved) this.aim = aimFrom(e, d.touch ? TOUCH_LIFT : 0);
    });
    el.addEventListener('pointerup', e => {
      const d = this.cardDrag;
      if (!d || d.pointer !== e.pointerId) return;
      this.cardDrag = null;
      if (!d.moved) { if (d.reselect) this.sel = null; return; }
      const a = aimFrom(e, d.touch ? TOUCH_LIFT : 0);
      this.aim = null;
      if (a && !this.ended) this.use(d.pick, a);
    });
    // yatay kaydırma başlarsa tarayıcı işaretçiyi iptal eder: seçim değişmesin
    el.addEventListener('pointercancel', () => { if (this.cardDrag) this.sel = this.cardDrag.prev; this.cardDrag = null; this.aim = null; });
    el.addEventListener('click', e => { if (e.detail === 0 && !this.ended) this.sel = this.sel?.id === pick.id ? null : pick; });
  }

  private tapAt(p: Spot): void {
    if (this.ended || this.defense) return;
    if (!this.sel) { this.notice.show('Önce alttan bir birlik ya da büyü seç.'); return; }
    this.use(this.sel, this.world(p));
  }

  private use(pick: Pick, at: Spot): void {
    const r = pick.kind === 'troop' ? this.sim.deploy(pick.id, at.x, at.y) : this.sim.cast(pick.id, at.x, at.y);
    if (!r.ok) { this.notice.show(r.reason); sfx('error'); return; }
    haptic(10);
    this.dropIfSpent();
  }

  /** Tükenen seçim bırakılır. */
  private dropIfSpent(): void {
    const s = this.sel;
    if (!s) return;
    const left = (s.kind === 'troop' ? this.sim.reserveLeft[s.id] : this.sim.spellsLeft[s.id]) ?? 0;
    if (left <= 0) { this.sel = null; this.aim = null; }
  }

  private startRepeat(): void {
    const g = this.gesture;
    if (!g || g.moved || this.ended) return;
    g.held = true;
    const drop = (): void => {
      if (this.ended || !this.aim || this.sel?.kind !== 'troop') { this.stopHold(); return; }
      if (this.sim.deploy(this.sel.id, this.aim.x, this.aim.y).ok) { haptic(8); this.dropIfSpent(); }
    };
    drop();
    this.repeatTimer = window.setInterval(drop, REPEAT_MS);
  }

  private stopHold(): void { clearTimeout(this.holdTimer); clearInterval(this.repeatTimer); }

  private askFinish(): void {
    if (this.ended) return;
    const text = this.defense ? 'Savunma testi şimdi bitecek.'
      : this.sim.deployed === 0 ? 'Henüz birlik indirmedin; baskın kayıp sayılır.' : 'Baskın şu anki yıkım oranıyla biter.';
    this.dialog?.close();
    this.dialog = battleConfirm({ title: this.defense ? 'Testi bitir?' : 'Baskını bitir?', text, yes: 'Bitir', onYes: () => this.sim.endNow() });
  }

  private finish(r: BattleResult): void {
    this.ended = true;
    this.stopHold();
    this.sel = null; this.aim = null; this.gesture = null; this.cardDrag = null;
    this.dialog?.close(); this.dialog = null;
    const stars = '★'.repeat(r.stars) + '☆'.repeat(Math.max(0, 3 - r.stars));
    const pct = `%${Math.floor(r.destruction)}`;
    const win = r.outcome === 'win';
    if (this.defense) this.banner.show('TEST BİTTİ', { sub: `Saldırgan ${pct} yıktı · ${stars}` });
    else this.banner.show(win ? 'ZAFER!' : 'YENİLGİ', { sub: `${stars} · ${pct} yıkım`, kind: win ? 'win' : 'lose' });
    sfx(this.defense ? 'ok' : win ? 'win' : 'lose'); haptic(win && !this.defense ? [30, 40, 60] : 40);
    this.endTimer = window.setTimeout(() => this.o.onEnd(r), 1400);
  }
}
