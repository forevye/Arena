// ARENA SAHASI SANATI — Dark Fantasy (eğik dikey kamera: yaw 0°, elev 52°).
// Alan 12×22; üst (y küçük) = rakip, alt = oyuncu. Yarık y 10..12, köprüler x=[3,9] genişlik 2. Ölçüler: shared/balance `arena`.
// Dışa açık imzalar SABİTTİR. Yalnızca çizim; savaş mantığı yok.
import type { ThemeId } from '../../shared/types';
import type { IsoCamera } from '../iso/camera';
import { box, cone, cylinder, groundCircle, groundRect, poly, shadow } from '../iso/draw';
import { INK, alpha, mix } from './palette';
import { ARENA } from '../../shared/rules/data';
import { hashStr, mulberry32, type Rng } from '../../shared/rng';

// ThemeId'ler aynen korunur; her biri bir Dark Fantasy arenasıdır.
interface Skin { abyss: string; a: string; b: string; lane: string; rift: string; flow: string; rune: string; stone: string }
const SKINS: Record<ThemeId, Skin> = {
  meadow: { abyss: '#24170F', a: '#C68B4F', b: '#B97B43', lane: '#8B5D36', rift: '#174D5B', flow: '#70D4CF', rune: '#FFE0A0', stone: '#94785E' }, // Krallık Ahşap Arenası
  wheat: { abyss: '#190F0C', a: '#40302B', b: '#382924', lane: '#554038', rift: '#5E1806', flow: '#FFB23E', rune: '#FF8A3D', stone: '#79645D' }, // Kül Çorağı (lav)
  forest: { abyss: '#0E140F', a: '#2C382F', b: '#263128', lane: '#3F4C40', rift: '#182A0A', flow: '#A6E84A', rune: '#B7F25C', stone: '#606E62' }, // Cadı Bataklığı
  snow: { abyss: '#121A27', a: '#4A5870', b: '#424F66', lane: '#5F6F8A', rift: '#0D2542', flow: '#9FE6FF', rune: '#BDF0FF', stone: '#8491AB' }, // Buz Mezarı
  kingdom: { abyss: '#150B14', a: '#30243A', b: '#291F32', lane: '#4A3552', rift: '#430612', flow: '#E0354F', rune: '#D66BFF', stone: '#66506F' }, // Kan Tahtı
};
const TEAM = [{ main: '#3D7BE0', dark: '#2A4A8C', glow: '#8FC4FF' }, { main: '#D23B3B', dark: '#8C2430', glow: '#FF9A7A' }] as const;

type P2 = readonly [number, number];
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function line(ctx: CanvasRenderingContext2D, cam: IsoCamera, pts: readonly P2[], color: string, lw: number, z = 0): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => { const q = cam.project(x, y, z); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
}
/** Kameraya bakan dikey yüzeyde (y sabit) çokgen; noktalar [dx, z]. */
function wall(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, pts: readonly P2[], fill: string, lw = 1.5): void {
  poly(ctx, pts.map(([dx, z]) => cam.project(x + dx, y, z)), fill, INK, lw);
}
/** Kale ve kule zemin konumları. */
function spots(): { x: number; y: number; r: number }[] {
  const { h, castle, sideTower } = ARENA;
  return [castle.y, h - castle.y].map(y => ({ x: castle.x, y, r: 2.3 }))
    .concat([sideTower.y, h - sideTower.y].flatMap(y => sideTower.x.map(x => ({ x, y, r: 1.5 }))));
}
const GLYPHS: P2[][] = [[[0, -1], [0, 1], [0.7, -0.3], [0, 0.2]], [[-0.5, -1], [0.6, 0], [-0.5, 1]], [[-0.6, 1], [0, -1], [0.6, 1], [-0.4, 0.1]]];
function runeRing(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, r: number, color: string): void {
  groundCircle(ctx, cam, x, y, r, null, color, 1.5);
  groundCircle(ctx, cam, x, y, r * 0.7, null, color, 1.5);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, cx = x + Math.cos(a) * r * 0.85, cy = y + Math.sin(a) * r * 0.85;
    line(ctx, cam, GLYPHS[k % 3].map(([u, v]): P2 => [cx + u * r * 0.07, cy + v * r * 0.1]), color, 1.5);
  }
}
function banner(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, team: 0 | 1, t: number): void {
  const c = TEAM[team], s = cam.scale, d = x < ARENA.w / 2 ? 1 : -1;
  const a = cam.project(x, y, 0), b = cam.project(x, y, 2.2), v = Math.sin(t * 3 + x + y) * s * 0.07;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y - s * 0.1); ctx.strokeStyle = INK; ctx.lineWidth = s * 0.11; ctx.stroke();
  poly(ctx, [b, { x: b.x + d * s * 0.7, y: b.y + v }, { x: b.x + d * s * 0.7 + v, y: b.y + s * 0.9 },
    { x: b.x + d * s * 0.35, y: b.y + s * 0.65 }, { x: b.x + v * 0.5, y: b.y + s * 0.95 }], c.main, INK, 1.5);
  ctx.fillStyle = c.glow; ctx.beginPath(); ctx.arc(b.x + d * s * 0.35, b.y + s * 0.32 + v * 0.5, s * 0.1, 0, Math.PI * 2); ctx.fill();
}

function brazier(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, fire: string, t: number): void {
  shadow(ctx, cam, x, y, 0.4, 0.35);
  cylinder(ctx, cam, x, y, 0.1, 0.5, '#2B2833');
  cylinder(ctx, cam, x, y, 0.28, 0.16, '#3B3644', { z: 0.5 });
  const q = cam.project(x, y, 0.66), s = cam.scale, f = 1 + Math.sin(t * 9 + x + y) * 0.15 + Math.sin(t * 13 + x) * 0.1;
  const halo = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, s * 1.1);
  halo.addColorStop(0, alpha(fire, 0.3 * f)); halo.addColorStop(1, alpha(fire, 0));
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(q.x, q.y, s * 1.1, 0, Math.PI * 2); ctx.fill();
  poly(ctx, ([[-0.22, 0], [-0.1, -0.32], [0.01, -0.17], [0.09, -0.55], [0.22, 0]] as P2[]).map(([u, v]) => ({ x: q.x + u * s, y: q.y + v * s * f })), fire, null);
}

/** Tüm sabit arka planı (zemin, şeritler, köprüler, kenar süsleri) ve hareketli yarığı çizer. Kuleler dahil DEĞİL. */
export class ArenaBackdrop {
  private cache: HTMLCanvasElement | null = null;
  private key = '';
  private cx = 0;
  private cy = 0;
  constructor(readonly theme: ThemeId, readonly cam: IsoCamera, readonly widthPx: number, readonly heightPx: number, readonly dpr: number) {}

  /** Her karede çağrılır. (0,0)-(widthPx,heightPx) CSS pikseli koordinatlarında çizer; ctx dpr ölçeğiyle hazırdır. */
  draw(ctx: CanvasRenderingContext2D, t: number): void {
    const cam = this.cam, key = `${cam.scale},${cam.yaw},${cam.elev}`;
    ctx.fillStyle = SKINS[this.theme].abyss; ctx.fillRect(0, 0, this.widthPx, this.heightPx);
    if ((!this.cache || key !== this.key) && typeof document !== 'undefined') this.build(key);
    // Kamera kaydırılırsa (sarsıntı) önbellek yeniden çizilmez, ötelenir.
    if (this.cache) ctx.drawImage(this.cache, cam.ox - this.cx, cam.oy - this.cy, this.widthPx, this.heightPx);
    else this.paintStatic(ctx);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    this.paintRift(ctx, t);
    this.paintBridges(ctx);
    this.paintLive(ctx, t);
    ctx.restore();
  }
  /** Boyut değiştiğinde bellek temizliği. */
  dispose(): void {
    if (this.cache) { this.cache.width = this.cache.height = 0; this.cache = null; }
  }

  private build(key: string): void {
    const c = this.cache ?? document.createElement('canvas');
    c.width = Math.ceil(this.widthPx * this.dpr); c.height = Math.ceil(this.heightPx * this.dpr);
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.paintStatic(g);
    this.cache = c; this.key = key; this.cx = this.cam.ox; this.cy = this.cam.oy;
  }

  private paintStatic(ctx: CanvasRenderingContext2D): void {
    const p = SKINS[this.theme], cam = this.cam, { w, h, river, bridges } = ARENA;
    const rnd = mulberry32(hashStr(`arena:${this.theme}`));
    const top = cam.unproject(0, 0), end = cam.unproject(this.widthPx, this.heightPx);
    ctx.fillStyle = p.abyss; ctx.fillRect(0, 0, this.widthPx, this.heightPx);
    for (let j = Math.floor(top.y); j < end.y; j++) for (let i = Math.floor(top.x); i < end.x; i++)
      if (rnd() < 0.35) groundRect(ctx, cam, i + rnd() * 0.3, j + rnd() * 0.3, 0.4 + rnd() * 0.4, 0.4 + rnd() * 0.4, alpha(p.lane, 0.3));
    groundRect(ctx, cam, -0.35, -0.35, w + 0.7, h + 0.7, '#0B090F', INK, 3);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const lane = bridges.x.some(bx => i >= bx - bridges.w / 2 && i < bx + bridges.w / 2);
      const foe = j < h / 2;
      let c = mix(lane ? p.lane : (i + j) % 2 ? p.a : p.b, foe ? '#B94B46' : '#3976B8', 0.18);
      c = mix(mix(c, '#FFFFFF', foe ? 0.015 : 0.075), '#000000', rnd() * 0.11);
      groundRect(ctx, cam, i + 0.025, j + 0.025, 0.95, 0.95, c);
      groundRect(ctx, cam, i + 0.025, j + 0.025, 0.95, 0.07, 'rgba(255,255,255,.08)');
      groundRect(ctx, cam, i + 0.025, j + 0.89, 0.95, 0.085, 'rgba(0,0,0,.24)');
      // Ahşap damarları: statik katmanda bir kez çizilir, oyun karesi başına maliyet oluşturmaz.
      if (rnd() < 0.34) {
        const gx = i + 0.14 + rnd() * 0.28, gy = j + 0.22 + rnd() * 0.48, len = 0.22 + rnd() * 0.42;
        line(ctx, cam, [[gx, gy], [gx + len * 0.55, gy + 0.025], [gx + len, gy + 0.055]], 'rgba(73,39,18,.22)', 0.9);
        if (rnd() < 0.45) line(ctx, cam, [[gx + 0.08, gy + 0.11], [gx + len * 0.65, gy + 0.13]], 'rgba(255,226,174,.17)', 0.8);
      }
      if (rnd() < 0.07) {
        const x = i + 0.2 + rnd() * 0.2, y = j + 0.2 + rnd() * 0.2;
        line(ctx, cam, [[x, y], [x + 0.25, y + 0.1], [x + 0.3, y + 0.35], [x + 0.55, y + 0.45]], 'rgba(0,0,0,.35)', 1.1);
      }
    }
    for (let k = 0; k < 16; k++) groundCircle(ctx, cam, 0.8 + rnd() * (w - 1.6), 0.8 + rnd() * (h - 1.6), 0.3 + rnd() * 0.7, alpha(k % 3 ? '#000000' : p.flow, 0.07), null);
    for (const s of spots()) runeRing(ctx, cam, s.x, s.y, s.r, alpha(p.rune, 0.35));
    for (const y of [h / 2 - 5, h / 2 + 5]) runeRing(ctx, cam, w / 2, y, 1.2, alpha(p.rune, 0.25));
    for (let y = Math.floor(top.y) + 0.5; y < end.y + 2; y += 1.5) {
      if (y > river.y0 - 1.5 && y < river.y1 + 1.5) continue;
      for (const x of [-1.2 - rnd() * 1.5, w + 1.2 + rnd() * 1.5]) this.decor(ctx, x, y + rnd() * 0.5, rnd);
    }
    for (const y of [-1.1, h + 1.3]) for (const x of [0.8, 2.6, w - 2.6, w - 0.8]) this.decor(ctx, x, y, rnd);
    const W = this.widthPx, H = this.heightPx;
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.65);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  /** Saha dışı dekor: mezar taşı, kırık sütun, rün dikilitaşı. */
  private decor(ctx: CanvasRenderingContext2D, x: number, y: number, rnd: Rng): void {
    const p = SKINS[this.theme], cam = this.cam, k = rnd(), hh = 0.5 + rnd() * 0.5;
    shadow(ctx, cam, x, y, 0.55, 0.45);
    if (k < 0.4) {
      box(ctx, cam, x - 0.3, y - 0.12, 0.6, 0.24, hh, p.stone);
      cone(ctx, cam, x, y, 0.2, 0.3, p.stone, { z: hh });
    } else if (k < 0.75) cylinder(ctx, cam, x, y, 0.28, hh * 2, p.stone, { topColor: p.abyss });
    else {
      box(ctx, cam, x - 0.2, y - 0.2, 0.4, 0.4, 1.2, p.lane);
      cone(ctx, cam, x, y, 0.34, 0.7, p.stone, { z: 1.2 });
      wall(ctx, cam, x, y + 0.2, [[0, 0.95], [0.09, 0.7], [0, 0.45], [-0.09, 0.7]], p.rune, 1);
    }
  }

  private paintRift(ctx: CanvasRenderingContext2D, t: number): void {
    const p = SKINS[this.theme], cam = this.cam, { w, river } = ARENA;
    const x0 = Math.min(0, cam.unproject(0, 0).x - 1), x1 = Math.max(w, cam.unproject(this.widthPx, 0).x + 1);
    const s0 = cam.project(0, river.y0).y, s1 = cam.project(0, river.y1).y, depth = ctx.createLinearGradient(0, s0, 0, s1);
    depth.addColorStop(0, mix(p.abyss, p.rift, 0.28)); depth.addColorStop(0.5, p.rift); depth.addColorStop(1, mix(p.abyss, p.rift, 0.28));
    ctx.fillStyle = depth; ctx.fillRect(0, s0, this.widthPx, s1 - s0);
    const reach = cam.scale * 0.9; // yarık ışığı kıyılara vurur
    for (const [edge, dy] of [[s0, -reach], [s1, reach]]) {
      const g = ctx.createLinearGradient(0, edge, 0, edge + dy);
      g.addColorStop(0, alpha(p.flow, 0.22 + 0.06 * Math.sin(t * 2))); g.addColorStop(1, alpha(p.flow, 0));
      ctx.fillStyle = g; ctx.fillRect(0, Math.min(edge, edge + dy), this.widthPx, reach);
    }
    for (let k = 0; k < 3; k++) {
      const pts: P2[] = [];
      for (let x = x0; x <= x1 + 0.5; x += 0.5) pts.push([x, river.y0 + 0.55 + k * 0.45 + Math.sin(x * 1.7 + t * (1.6 - k * 0.5) + k * 2) * 0.12]);
      line(ctx, cam, pts, alpha(p.flow, 0.5 - k * 0.1), Math.max(1, cam.scale * 0.07));
    }
    for (let k = 0; k < 10; k++) {
      const u = Math.sin(Math.abs(t * 0.18 + k * 0.317) % 1 * Math.PI);
      groundCircle(ctx, cam, Math.abs(k * 2.39 + t * 0.35) % w, river.y0 + 0.4 + (k % 4) * 0.4, 0.05 + 0.08 * u, alpha(p.flow, u * 0.8), null);
    }
    // Kırık uçurum kenarları
    for (const [y, dir] of [[river.y0, 1], [river.y1, -1]] as const) {
      const pts: P2[] = [[x0, y]];
      for (let x = x0, k = 0; x <= x1; x += 0.7, k++) pts.push([x, y + dir * (k % 2 ? 0.3 : 0.06)]);
      pts.push([x1, y]);
      poly(ctx, pts.map(([px, py]) => cam.project(px, py)), '#0B090F', INK, 1.5);
    }
  }

  private paintBridges(ctx: CanvasRenderingContext2D): void {
    const p = SKINS[this.theme], cam = this.cam, { river, bridges } = ARENA;
    const y = river.y0 - 0.2, d = river.y1 - river.y0 + 0.4;
    for (const bx of bridges.x) {
      const x = bx - bridges.w / 2;
      groundRect(ctx, cam, x - 0.28, y + 0.1, bridges.w + 0.56, d, 'rgba(0,0,0,.4)');
      groundRect(ctx, cam, x, y, bridges.w, d, p.stone, INK, 2);
      for (let k = 1; k < 5; k++) line(ctx, cam, [[x, y + k * d / 5], [x + bridges.w, y + k * d / 5]], INK, 1);
      for (const px of [x - 0.06, x + bridges.w - 0.12]) {
        box(ctx, cam, px, y, 0.18, d, 0.22, mix(p.stone, '#000000', 0.3));
        for (const py of [y, y + d - 0.26]) box(ctx, cam, px - 0.04, py, 0.26, 0.26, 0.6, p.stone);
      }
    }
  }

  private paintLive(ctx: CanvasRenderingContext2D, t: number): void {
    const p = SKINS[this.theme], cam = this.cam, { w, h, castle } = ARENA;
    for (const s of spots()) groundCircle(ctx, cam, s.x, s.y, s.r, null, alpha(p.rune, 0.18 + 0.15 * Math.sin(t * 2 + s.x + s.y)), cam.scale * 0.1);
    for (const [team, y] of [[1, castle.y], [0, h - castle.y]] as const)
      for (const x of [0.4, w - 0.4]) banner(ctx, cam, x, y, team, t);
    for (const y of [ARENA.river.y0 - 0.55, ARENA.river.y1 + 0.75]) for (const x of [0.4, w - 0.4]) brazier(ctx, cam, x, y, p.flow, t);
  }
}

/** Sahanın tamamını kale zirvesi ve can çubuklarıyla güvenli pay içinde gösterir. */
export function fitArenaCamera(cam: IsoCamera, widthPx: number, heightPx: number, top = 0, bottom = 0): void {
  const head = 4.1, foot = 0.9, side = 0.55;
  const free = Math.max(1, heightPx - top - bottom);
  const rows = head + ARENA.h * cam.sinElev + foot;
  cam.scale = Math.max(0.1, Math.min(widthPx / (ARENA.w + side * 2), free / rows) * 0.965);
  cam.ox = (widthPx - ARENA.w * cam.scale) / 2;
  cam.oy = top + (free - rows * cam.scale) / 2 + head * cam.scale;
}

export interface TowerDrawOpts {
  /** 0..1 can oranı */
  hp01: number;
  t: number;
  /** Vuruş parlaması 0..1 */
  hit?: number;
  /** Yıkıldı: harabe (yıkık taşlar, duman) */
  destroyed?: boolean;
  /** Kale uyanık mı (kale yalnızca hasar alınca/kule düşünce ateş eder; uyuyorsa "zzz" ve kapalı kapı) */
  awake?: boolean;
  /** Saldırı animasyonu 0..1 (yay/top geri tepmesi) */
  atk?: number;
  theme?: ThemeId;
}

function smoke(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, z: number, t: number): void {
  for (let k = 0; k < 3; k++) {
    const u = Math.abs(t * 0.45 + k / 3) % 1, q = cam.project(x + Math.sin(k * 2 + t) * 0.25, y, z + u * 1.5);
    ctx.fillStyle = `rgba(120,110,132,${0.55 * (1 - u)})`;
    ctx.beginPath(); ctx.arc(q.x, q.y, cam.scale * (0.15 + u * 0.25), 0, Math.PI * 2); ctx.fill();
  }
}

function ruin(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, s: number, team: 0 | 1, t: number, stone: string, dark: string): void {
  const rnd = mulberry32(hashStr(`ruin:${x},${y}`));
  groundCircle(ctx, cam, x, y, s * 0.55, 'rgba(0,0,0,.5)', null);
  box(ctx, cam, x - s * 0.38, y - s * 0.38, s * 0.35, s * 0.22, 1.1, stone);
  box(ctx, cam, x - s * 0.38, y - s * 0.16, s * 0.18, s * 0.3, 0.6, stone);
  const rocks = Array.from({ length: s * 5 }, () => ({ dx: (rnd() - 0.5) * s * 0.85, dy: (rnd() - 0.5) * s * 0.75, r: 0.2 + rnd() * 0.3 }));
  for (const r of rocks.sort((a, b) => a.dy - b.dy)) box(ctx, cam, x + r.dx - r.r / 2, y + r.dy - r.r / 2, r.r, r.r, r.r * 0.7, rnd() < 0.5 ? stone : dark);
  const flag: P2[] = [[0.02, 0.28], [0.42, 0.2], [0.48, 0.44], [0.3, 0.36], [0.14, 0.5]];
  poly(ctx, flag.map(([u, v]) => cam.project(x + u * s, y + v * s)), TEAM[team].main, INK, 1.5);
  for (let k = 0; k < 6; k++) {
    const u = Math.abs(t * 0.6 + k * 0.17) % 1, q = cam.project(x + Math.sin(k * 2.4) * s * 0.3, y + Math.cos(k * 1.7) * s * 0.2, 0.2 + u * 1.2);
    ctx.fillStyle = `rgba(255,150,60,${1 - u})`; ctx.beginPath(); ctx.arc(q.x, q.y, cam.scale * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  smoke(ctx, cam, x, y, 0.8, t);
}

/**
 * Arena kulesi/kalesi. kind='side': 2×2 taban, gotik balista kulesi. kind='castle': 3×3 taban, kale + kapı.
 * team 0 = mavi, 1 = kırmızı. (x,y) kulenin ZEMİN MERKEZİ (dünya koordinatı).
 */
export function drawArenaTower(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: 'side' | 'castle', team: 0 | 1, x: number, y: number, o: TowerDrawOpts): void {
  const p = SKINS[o.theme ?? 'meadow'], tc = TEAM[team], big = kind === 'castle';
  const s = big ? ARENA.castle.w : ARENA.sideTower.w;
  const hit = clamp01(o.hit ?? 0), flash = (c: string): string => mix(c, '#FFFFFF', hit * 0.75);
  const stone = flash(p.stone), dark = flash(mix(p.stone, '#000000', 0.35)), roof = flash(tc.dark);
  shadow(ctx, cam, x, y, s * 0.7, s * 0.65, 0.4);
  if (o.destroyed) { ruin(ctx, cam, x, y, s, team, o.t, stone, dark); return; }
  const dmg = o.hp01 < 0.66, crit = o.hp01 < 0.33;
  const dir = team === 0 ? -1 : 1, kick = clamp01(o.atk ?? 0) * 0.25;
  const front = big ? y + 1.1 : y + 0.7;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  box(ctx, cam, x - s / 2 + 0.05, y - s / 2 + 0.05, s - 0.1, s - 0.1, 0.35, dark);
  if (big) {
    const spire = (cx: number, cy: number, r: number, hr: number, sh: number, broken = false): void => {
      cylinder(ctx, cam, cx, cy, r, sh, stone, { z: 0.35 });
      if (!broken) cone(ctx, cam, cx, cy, r * 1.35, hr, roof, { z: 0.35 + sh });
    };
    box(ctx, cam, x - 0.75, y - 1.15, 1.5, 1.1, 2.6, stone, { z: 0.35 });
    if (!crit) {
      cone(ctx, cam, x, y - 0.6, 0.95, 1.4, roof, { z: 2.95 });
      const a = cam.project(x, y - 0.6, 4.25), b = cam.project(x, y - 0.6, 4.75);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = INK; ctx.lineWidth = cam.scale * 0.08; ctx.stroke();
    } else wall(ctx, cam, x, y - 0.05, [[-0.75, 2.95], [-0.55, 3.55], [-0.25, 3.05], [0.1, 3.4], [0.4, 3], [0.75, 3.3], [0.75, 2.95]], dark);
    const rose = Array.from({ length: 12 }, (_, k): P2 => [Math.cos(k * Math.PI / 6) * 0.32, 2.45 + Math.sin(k * Math.PI / 6) * 0.32]);
    wall(ctx, cam, x, y - 0.05, rose, tc.glow, 2);
    for (let k = 0; k < 3; k++) wall(ctx, cam, x, y - 0.05, [rose[k * 2], rose[k * 2 + 6]], tc.glow, 1.2);
    spire(x - 1.05, y - 0.85, 0.32, 1.0, 2.0);
    spire(x + 1.05, y - 0.85, 0.32, 1.0, 2.0, crit);
    box(ctx, cam, x - 1.2, y - 0.2, 2.4, 1.3, 1.35, stone, { z: 0.35 });
    for (let k = 0; k < 5; k++) if (!(dmg && k === 3)) box(ctx, cam, x - 1.2 + k * 0.53, front - 0.2, 0.28, 0.2, 0.25, dark, { z: 1.7 });
    const gy = y + 0.4 - dir * kick;
    box(ctx, cam, x - 0.2, gy - 0.4, 0.4, 0.8, 0.35, flash('#2B2833'), { z: 1.7 });
    groundCircle(ctx, cam, x, gy + dir * 0.42, 0.12, tc.glow, INK, 1.5, 2.05);
    const asleep = o.awake === false;
    wall(ctx, cam, x, front, [[-0.42, 0.35], [-0.42, 1], [0, 1.45], [0.42, 1], [0.42, 0.35]], asleep ? flash('#3A241C') : tc.glow, 2);
    if (asleep) for (const dx of [-0.2, 0, 0.2]) wall(ctx, cam, x + dx, front, [[-0.02, 0.35], [-0.02, 1.15], [0.02, 1.15], [0.02, 0.35]], INK, 1);
    for (const dx of [-0.68, 0.68]) wall(ctx, cam, x + dx, front, [[-0.18, 1.5], [0.18, 1.5], [0.18, 0.65], [0, 0.85], [-0.18, 0.65]], flash(tc.main));
    spire(x - 1.2, y + 0.9, 0.28, 0.9, 1.6);
    spire(x + 1.2, y + 0.9, 0.28, 0.9, 1.6);
  } else {
    const pin = (dx: number, dy: number, broken = false): void => {
      box(ctx, cam, x + dx - 0.13, y + dy - 0.13, 0.26, 0.26, broken ? 0.15 : 0.5, stone, { z: 2.3 });
      if (!broken) cone(ctx, cam, x + dx, y + dy, 0.22, 0.6, roof, { z: 2.8 });
    };
    cylinder(ctx, cam, x, y, 0.7, 1.7, stone, { z: 0.35 });
    for (const z of [0.75, 1.65]) line(ctx, cam, Array.from({ length: 9 }, (_, k): P2 => [x + Math.cos(k * Math.PI / 8) * 0.7, y + Math.sin(k * Math.PI / 8) * 0.7]), alpha(INK, 0.55), 1.2, z);
    cylinder(ctx, cam, x, y, 0.92, 0.25, dark, { z: 2.05 });
    pin(-0.6, -0.55); pin(0.6, -0.55, crit);
    const by = y - dir * kick; // balista: rakibe bakar, atışta geri teper
    box(ctx, cam, x - 0.1, by - 0.45, 0.2, 0.9, 0.2, flash('#4A3428'), { z: 2.4 });
    line(ctx, cam, [[x - 0.55, by + dir * 0.1], [x - 0.3, by + dir * 0.36], [x, by + dir * 0.45], [x + 0.3, by + dir * 0.36], [x + 0.55, by + dir * 0.1]], flash(tc.main), cam.scale * 0.11, 2.6);
    pin(-0.6, 0.55, dmg); pin(0.6, 0.55);
    wall(ctx, cam, x, front, [[-0.18, 0.8], [-0.18, 1.35], [0, 1.65], [0.18, 1.35], [0.18, 0.8]], tc.glow);
    for (const dx of [-0.68, 0.68]) { // payandalar
      box(ctx, cam, x + dx - 0.16, y + 0.35, 0.32, 0.4, 0.85, stone, { z: 0.35 });
      cone(ctx, cam, x + dx, y + 0.55, 0.22, 0.5, roof, { z: 1.2 });
    }
  }
  const crack = (dx: number, z: number): void => {
    ctx.beginPath();
    ([[0, 0], [0.14, -0.25], [-0.05, -0.45], [0.1, -0.75]] as P2[]).forEach(([u, v], i) => { const q = cam.project(x + dx + u, front, z + v); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, cam.scale * 0.07); ctx.stroke();
  };
  if (dmg) crack(big ? -0.95 : -0.45, 1.5);
  if (crit) { crack(big ? 0.85 : 0.3, 1.55); crack(big ? -0.55 : -0.1, big ? 1.65 : 2); smoke(ctx, cam, x + 0.3, y, big ? 3 : 2.5, o.t); }
  if (big && o.awake === false) {
    ctx.fillStyle = '#E8E4FF';
    for (let k = 0; k < 3; k++) {
      const q = cam.project(x + 0.5 + k * 0.35, front, 2.4 + k * 0.45 + Math.sin(o.t * 2 + k) * 0.08);
      ctx.font = `bold ${cam.scale * (0.35 + k * 0.1)}px sans-serif`; ctx.fillText('z', q.x, q.y);
    }
  }
  ctx.restore();
}
