// YAŞAYAN DÜNYA AĞAÇLARI — tek parça "sprite" olarak çizilir ve önbelleğe alınır (kare başına yüzlerce yol işlemi yok).
// Tek ışık yönü sol-üsttür. Taç, üst üste binen yaprak öbeklerinden oluşur (koyu taban → orta → açık parlama), hepsinin dışında tek kalın mürekkep silüeti.
// Gövde köklü ve dallıdır; mantar gibi ince sap + basık şapka YOK. Her tür kendi silüetine sahiptir:
//   yuvarlak (tree, meyve ağaçları) · geniş meşe · uzun/ince (kavak) · sarkık söğüt · kat kat çam.
// Gotik dünyanın dekoru buraya girmez (scenery.ts yalnızca `style === 'living'` iken çağırır).
import type { IsoCamera } from '../../iso/camera';
import { shadow } from '../../iso/draw';
import { mulberry32 } from '../../../shared/rng';
import type { FarmSeason } from '../../../shared/contract/v3';
import { darken, lighten, mix } from '../palette';
import type { SceneryKind } from './types';

export const TREE_KINDS: ReadonlySet<SceneryKind> = new Set<SceneryKind>([
  'bush', 'tree', 'pine', 'cherry_tree', 'apple_tree', 'peach_tree', 'pear_tree', 'orange_tree', 'plum_tree', 'oak_tree', 'willow_tree',
]);

const INK = '#2B1D26';
type Shape = 'round' | 'oak' | 'tall' | 'willow' | 'conifer' | 'bush';
type Tone = readonly [dark: string, mid: string, light: string];

interface Look {
  shape: Shape;
  /** Mevsime göre taç tonları (sıradaki ton öbek sırasına göre dağılır). */
  tones: Tone[];
  fruit?: string; fruitSeason?: FarmSeason;
  blossom?: string; blossomSeason?: FarmSeason;
  bark: Tone;
}

const BARK: Tone = ['#4F3524', '#7A5236', '#A57346'];
const BARK_PALE: Tone = ['#5B4636', '#86684A', '#B39468'];
const GREENS: Record<FarmSeason, Tone[]> = {
  spring: [['#3E8A48', '#64B450', '#A3D866'], ['#378243', '#58AA4C', '#94CF62'], ['#44904A', '#70BD55', '#B4E070']],
  summer: [['#2C7840', '#4D9E48', '#88C95A'], ['#276E3C', '#449440', '#7DC155'], ['#2F8142', '#54A64B', '#93D05C']],
  autumn: [['#B4502B', '#E07B2E', '#F7B544'], ['#9A3B2B', '#CC5530', '#EE8A3C'], ['#B8872B', '#E1AF3A', '#F6D56B']],
  winter: [['#3B6E4A', '#5B9568', '#93C29A'], ['#356447', '#538C62', '#8BBA95'], ['#3E7550', '#609B6D', '#9BC8A2']],
};
const PINES: Record<FarmSeason, Tone[]> = {
  spring: [['#2A6B45', '#3F8C58', '#6DB874']], summer: [['#245F3E', '#37804F', '#62AB6B']],
  autumn: [['#2A6141', '#3E8355', '#68AC70']], winter: [['#275C42', '#3B7C56', '#66A674']],
};
const PINK: Tone[] = [['#D9739B', '#F3A0BE', '#FFD3E2'], ['#CF6A93', '#EE96B6', '#FFC8DB'], ['#E27FA5', '#F8B0C9', '#FFDDE9']];

function lookOf(kind: SceneryKind, v: number, season: FarmSeason): Look {
  const vv = v % 3, greens = GREENS[season];
  switch (kind) {
    case 'pine': return { shape: 'conifer', tones: PINES[season], bark: BARK };
    case 'bush': return { shape: 'bush', tones: greens, blossom: vv === 1 ? '#FFE36A' : vv === 2 ? '#F48EB8' : undefined, blossomSeason: season, bark: BARK };
    case 'oak_tree': return { shape: 'oak', tones: season === 'autumn' ? greens : season === 'winter' ? greens : [['#2A6F3C', '#468E47', '#7DBB55'], ['#25663A', '#3F853F', '#74B24F'], ['#2D7541', '#4B9549', '#86C45A']], bark: BARK };
    case 'willow_tree': return { shape: 'willow', tones: season === 'autumn' ? greens : [['#5E9B4E', '#8CC464', '#C2E589'], ['#559248', '#80BB5D', '#B6DD80'], ['#68A656', '#98CD6C', '#CEEB93']], bark: BARK_PALE };
    case 'cherry_tree': return { shape: 'round', tones: season === 'spring' ? PINK : greens, blossom: '#FFE3EE', blossomSeason: 'spring', fruit: '#D82F55', fruitSeason: 'summer', bark: ['#5A3A33', '#855549', '#B07566'] };
    case 'apple_tree': return { shape: 'round', tones: greens, blossom: '#FFFFFF', blossomSeason: 'spring', fruit: '#E23B3B', fruitSeason: 'autumn', bark: BARK };
    case 'peach_tree': return { shape: 'round', tones: season === 'spring' ? [['#E58AA6', '#F8B6C6', '#FFDDE4'], ['#DD8099', '#F4AABB', '#FFD3DC'], ['#EA96AE', '#FBC2CF', '#FFE6EA']] : greens, blossom: '#FFE6EC', blossomSeason: 'spring', fruit: '#FFA27A', fruitSeason: 'summer', bark: BARK };
    case 'pear_tree': return { shape: 'tall', tones: greens, blossom: '#FFFFFF', blossomSeason: 'spring', fruit: '#B8CD4E', fruitSeason: 'autumn', bark: BARK };
    case 'plum_tree': return { shape: 'round', tones: greens, blossom: '#F7EAFB', blossomSeason: 'spring', fruit: '#7A4FA0', fruitSeason: 'autumn', bark: BARK };
    case 'orange_tree': return { shape: 'round', tones: greens, blossom: '#FFFFFF', blossomSeason: 'spring', fruit: '#F5921F', fruitSeason: 'summer', bark: BARK };
    default: return { shape: vv === 1 ? 'oak' : vv === 2 ? 'tall' : 'round', tones: greens, bark: vv === 2 ? BARK_PALE : BARK };
  }
}

/** Tür başına küçük ölçü farkı (kök yüksekliği, taç merkezi, taç yarıçapı) — birim: 1 ızgara karesi. */
const GEOM: Record<Shape, { trunkH: number; trunkW: number; cy: number; rx: number; ry: number; clumps: number; r0: number }> = {
  round: { trunkH: 0.78, trunkW: 0.2, cy: 1.55, rx: 0.92, ry: 0.78, clumps: 8, r0: 0.43 },
  oak: { trunkH: 0.66, trunkW: 0.27, cy: 1.38, rx: 1.12, ry: 0.72, clumps: 9, r0: 0.47 },
  tall: { trunkH: 0.82, trunkW: 0.17, cy: 1.78, rx: 0.64, ry: 1.0, clumps: 8, r0: 0.38 },
  willow: { trunkH: 0.82, trunkW: 0.22, cy: 1.5, rx: 1.0, ry: 0.68, clumps: 8, r0: 0.44 },
  conifer: { trunkH: 0.36, trunkW: 0.16, cy: 1.2, rx: 0.8, ry: 1.2, clumps: 4, r0: 0 },
  bush: { trunkH: 0, trunkW: 0, cy: 0.34, rx: 0.5, ry: 0.28, clumps: 3, r0: 0.28 },
};

const W_UNITS = 4.0, H_UNITS = 4.4, AX_UNITS = 2.0, AY_UNITS = 4.05;
const STEP = 8, MAX_CACHE = 72;
/** Ağaçlar yapılara oranla küçük kalmasın (yalnızca ekrandaki boyut; sprite çözünürlüğü değişmez). */
const TREE_SCALE = 0.7;
interface Sprite { cv: HTMLCanvasElement; px: number }
const cache = new Map<string, Sprite>();

function clump(c: CanvasRenderingContext2D, x: number, y: number, r: number, tone: Tone, u: number, lw: number): void {
  // 1) koyu taban  2) sol-üste kaymış orta ton  3) küçük açık parlama; hepsi öbeğin kendi dairesine kırpılır
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = tone[0]; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = tone[1]; c.beginPath(); c.arc(x - r * 0.12, y - r * 0.16, r * 0.9, 0, Math.PI * 2); c.fill();
  c.fillStyle = tone[2]; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.38, r * 0.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = mix(tone[2], '#FFFFFF', 0.35); c.beginPath(); c.arc(x - r * 0.42, y - r * 0.5, r * 0.2, 0, Math.PI * 2); c.fill();
  c.restore();
  // alt kenarda yaprak öbeği çizgisi: öbekleri birbirinden ayırır
  c.beginPath(); c.arc(x, y, r * 0.96, Math.PI * 0.12, Math.PI * 0.88);
  c.strokeStyle = darken(tone[0], 0.35); c.lineWidth = Math.max(1, lw * 0.55); c.lineCap = 'round'; c.stroke();
  void u;
}

interface Blob { x: number; y: number; r: number; t: number }

function canopyBlobs(shape: Shape, rnd: () => number, tones: number): Blob[] {
  const g = GEOM[shape], out: Blob[] = [];
  // iki katman: alt sıra (geniş) + orta sıra + tepe
  const rows = shape === 'tall' ? [[0.0, 0.95, 2], [0.0, 0.45, 3], [0.0, 0.0, 2], [0.0, -0.5, 2]] : [[0.0, 0.5, 4], [0.0, 0.0, 3], [0.0, -0.52, 2]];
  let k = 0;
  for (const [, ry, cnt] of rows) {
    for (let i = 0; i < cnt; i++) {
      const u = cnt === 1 ? 0 : (i / (cnt - 1)) * 2 - 1;
      const widthAt = Math.sqrt(Math.max(0.15, 1 - ry * ry * 0.7));
      const x = u * g.rx * 0.78 * widthAt + (rnd() - 0.5) * 0.12;
      const y = g.cy - ry * g.ry * 0.82 + (rnd() - 0.5) * 0.1;
      const r = g.r0 * (0.92 + rnd() * 0.3) * (ry < -0.3 ? 0.9 : 1);
      out.push({ x, y, r, t: k++ % tones });
    }
  }
  // gövde hizasında iç dolgu (boşluk kalmasın)
  out.push({ x: 0, y: g.cy + g.ry * 0.05, r: g.r0 * 1.25, t: (k++) % tones });
  return out;
}

function drawTrunk(c: CanvasRenderingContext2D, u: number, g: typeof GEOM[Shape], bark: Tone, lw: number, rnd: () => number): void {
  const w = g.trunkW * u, h = g.trunkH * u, flare = w * 0.75;
  const lean = (rnd() - 0.5) * 0.08 * u;
  const path = (): void => {
    c.beginPath();
    c.moveTo(-w - flare, 0);
    c.quadraticCurveTo(-w * 0.9, -h * 0.12, -w * 0.62 + lean, -h * 0.5);
    c.lineTo(-w * 0.52 + lean, -h * 1.15);
    c.lineTo(w * 0.52 + lean, -h * 1.15);
    c.lineTo(w * 0.62 + lean, -h * 0.5);
    c.quadraticCurveTo(w * 0.9, -h * 0.12, w + flare, 0);
    c.quadraticCurveTo(0, h * 0.1, -w - flare, 0);
    c.closePath();
  };
  c.save(); path(); c.clip();
  c.fillStyle = bark[1]; c.fillRect(-w * 3, -h * 1.3, w * 6, h * 1.5);
  c.fillStyle = bark[2]; c.fillRect(-w * 3, -h * 1.3, w * 2.05, h * 1.5);            // sol ışık
  c.fillStyle = bark[0]; c.fillRect(w * 0.18 + lean, -h * 1.3, w * 3, h * 1.5);       // sağ gölge
  c.strokeStyle = bark[0]; c.lineWidth = Math.max(1, lw * 0.5); c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const x = (-0.35 + i * 0.35) * w; c.beginPath(); c.moveTo(x, -h * 0.1); c.lineTo(x + lean * 0.3, -h * (0.55 + i * 0.15)); c.stroke(); }
  c.restore();
  path(); c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
}

function branches(c: CanvasRenderingContext2D, u: number, g: typeof GEOM[Shape], bark: Tone, lw: number, bare: boolean): void {
  const top = -g.trunkH * u * 1.02, cy = -g.cy * u;
  const segs: [number, number, number, number][] = [[0, top, -g.rx * 0.5 * u, cy + g.ry * 0.1 * u], [0, top, g.rx * 0.52 * u, cy + g.ry * 0.12 * u], [0, top, -g.rx * 0.12 * u, cy - g.ry * 0.5 * u], [0, top, g.rx * 0.2 * u, cy - g.ry * 0.62 * u]];
  if (bare) { segs.push([-g.rx * 0.28 * u, top - 0.3 * u, -g.rx * 0.75 * u, cy - g.ry * 0.1 * u], [g.rx * 0.3 * u, top - 0.28 * u, g.rx * 0.78 * u, cy - g.ry * 0.12 * u]); }
  c.lineCap = 'round';
  for (const [x0, y0, x1, y1] of segs) {
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + (x1 < x0 ? -0.1 : 0.1) * u, (y0 + y1) / 2, x1, y1);
    c.strokeStyle = INK; c.lineWidth = Math.max(2.5, lw * (bare ? 3.1 : 3.4)); c.stroke();
    c.strokeStyle = bark[1]; c.lineWidth = Math.max(1.4, lw * (bare ? 1.5 : 1.8)); c.stroke();
  }
}

function paintDeciduous(c: CanvasRenderingContext2D, u: number, look: Look, season: FarmSeason, v: number, lw: number): void {
  const g = GEOM[look.shape], rnd = mulberry32(0x9E3779B1 ^ (v * 7919 + look.shape.length * 131));
  drawTrunk(c, u, g, look.bark, lw, rnd);
  branches(c, u, g, look.bark, lw, season === 'winter');   // kışın yaprak dökülür (çam hariç)
  if (season === 'winter') {
    // çıplak taç: dal uçlarında kar öbekleri
    const rr = mulberry32(0x51ED + v);
    const tips: [number, number][] = [[-0.5, 0.1], [0.52, 0.12], [-0.12, -0.5], [0.2, -0.62], [-0.75, -0.1], [0.78, -0.12]];
    for (let i = 0; i < tips.length; i++) {
      const x = tips[i][0] * g.rx * u + (rr() - 0.5) * 0.06 * u, y = -g.cy * u - tips[i][1] * g.ry * u;
      c.beginPath(); c.ellipse(x, y - 0.03 * u, 0.13 * u, 0.06 * u, 0, 0, Math.PI * 2); c.fillStyle = '#F5FAFF'; c.fill(); c.strokeStyle = '#B2C7DB'; c.lineWidth = Math.max(1, lw * 0.45); c.stroke();
    }
    return;
  }
  const blobs = canopyBlobs(look.shape, rnd, look.tones.length).sort((a, b) => a.y - b.y);
  // birleşik silüet (mürekkep): her öbeği biraz büyütüp mürekkeple doldur
  c.fillStyle = INK;
  for (const b of blobs) { c.beginPath(); c.arc(b.x * u, -b.y * u, b.r * u + lw, 0, Math.PI * 2); c.fill(); }
  for (const b of blobs) clump(c, b.x * u, -b.y * u, b.r * u, look.tones[b.t % look.tones.length], u, lw);
  // yaprak noktacıkları (doku)
  const dots = mulberry32(0xA11CE + v);
  for (let i = 0; i < 16; i++) {
    const b = blobs[Math.floor(dots() * blobs.length)], a = dots() * Math.PI * 2, d = dots() * b.r * 0.7;
    const x = (b.x + Math.cos(a) * d) * u, y = -(b.y + Math.sin(a) * d) * u, hi = i % 2 === 0;
    c.fillStyle = hi ? lighten(look.tones[0][2], 0.25) : look.tones[0][0];
    c.beginPath(); c.ellipse(x, y, 0.045 * u, 0.03 * u, a, 0, Math.PI * 2); c.fill();
  }
  if (look.blossom && look.blossomSeason === season) {
    const bl = mulberry32(0xB10550 + v);
    for (let i = 0; i < 22; i++) {
      const b = blobs[Math.floor(bl() * blobs.length)], a = bl() * Math.PI * 2, d = bl() * b.r * 0.85;
      c.fillStyle = look.blossom; c.beginPath(); c.arc((b.x + Math.cos(a) * d) * u, -(b.y + Math.sin(a) * d) * u, 0.05 * u, 0, Math.PI * 2); c.fill();
    }
  }
  if (look.fruit && look.fruitSeason === season) {
    const fr = mulberry32(0xF0071 + v);
    for (let i = 0; i < 9; i++) {
      const b = blobs[Math.floor(fr() * blobs.length)], a = fr() * Math.PI * 2, d = fr() * b.r * 0.7;
      const x = (b.x + Math.cos(a) * d) * u, y = -(b.y + Math.sin(a) * d * 0.9 - 0.04) * u, r = 0.07 * u;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = look.fruit; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(1, lw * 0.55); c.stroke();
      c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
    }
  }
  if (look.shape === 'willow') {
    // sarkan dallar: tacın alt kenarından ince, kıvrımlı şeritler (iki geçiş: önce mürekkep kenarı, sonra yaprak rengi)
    const wl = mulberry32(0x717A + v), strands: { x: number; y0: number; len: number; sway: number; i: number }[] = [];
    for (let i = 0; i < 17; i++) {
      const x = (-1.02 + i * 0.128 + (wl() - 0.5) * 0.05) * u;
      strands.push({ x, y0: -(g.cy - 0.34) * u + Math.abs(x) * 0.2, len: (0.5 + wl() * 0.5) * u * (1 - Math.abs(x / u) * 0.25), sway: (wl() - 0.5) * 0.16 * u, i });
    }
    for (const pass of [0, 1]) for (const st of strands) {
      const tone = look.tones[st.i % look.tones.length];
      c.beginPath(); c.moveTo(st.x, st.y0); c.bezierCurveTo(st.x + st.sway * 0.2, st.y0 + st.len * 0.35, st.x + st.sway, st.y0 + st.len * 0.7, st.x + st.sway * 1.5, st.y0 + st.len);
      c.lineCap = 'round';
      if (pass === 0) { c.strokeStyle = INK; c.lineWidth = Math.max(2.4, lw * 2.1); } else { c.strokeStyle = st.i % 2 ? tone[1] : tone[2]; c.lineWidth = Math.max(1.2, lw * 1.0); }
      c.stroke();
    }
  }
}

function paintConifer(c: CanvasRenderingContext2D, u: number, look: Look, season: FarmSeason, v: number, lw: number): void {
  const g = GEOM.conifer, rnd = mulberry32(0xC0A1F + v * 97);
  drawTrunk(c, u, g, look.bark, lw, rnd);
  const tone = look.tones[0];
  const tiers = 4;
  const tierPath = (cx: number, base: number, w: number, h: number): void => {
    c.beginPath();
    c.moveTo(cx, base - h);
    c.lineTo(cx + w, base - h * 0.04);
    // dalgalı alt kenar (kat kat iğne öbekleri)
    const bumps = 4;
    for (let i = 0; i < bumps; i++) {
      const x0 = cx + w - (i / bumps) * 2 * w, x1 = cx + w - ((i + 1) / bumps) * 2 * w;
      c.quadraticCurveTo((x0 + x1) / 2, base + h * 0.16, x1, base - h * 0.04);
    }
    c.closePath();
  };
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const w = (0.86 - f * 0.46) * u * (look.shape === 'conifer' ? 1 : 1), h = (0.86 - f * 0.12) * u;
    const base = -(g.trunkH * 0.62 + i * 0.5) * u;
    c.save();
    tierPath(0, base, w, h); c.fillStyle = INK; c.lineWidth = lw * 2; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fill();
    c.save(); tierPath(0, base, w, h); c.clip();
    c.fillStyle = tone[1]; c.fillRect(-w - 4, base - h - 4, w * 2 + 8, h + 10 + h * 0.2);
    c.fillStyle = tone[0]; c.beginPath(); c.moveTo(w * 0.12, base - h); c.lineTo(w + 6, base - h); c.lineTo(w + 6, base + h * 0.3); c.lineTo(-w * 0.1, base + h * 0.3); c.closePath(); c.fill();   // sağ gölge
    c.fillStyle = tone[2]; c.beginPath(); c.moveTo(0, base - h); c.lineTo(-w - 6, base + h * 0.3); c.lineTo(-w * 0.3, base + h * 0.3); c.closePath(); c.fill();                                    // sol ışık
    c.strokeStyle = darken(tone[0], 0.3); c.lineWidth = Math.max(1, lw * 0.55); c.lineCap = 'round';
    for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(w * (-0.4 + k * 0.4), base - h * 0.15); c.lineTo(w * (-0.3 + k * 0.4), base + h * 0.05); c.stroke(); }
    if (season === 'winter') {
      c.fillStyle = '#F6FBFF'; c.beginPath(); c.moveTo(0, base - h); c.lineTo(w * 0.62, base - h * 0.42); c.quadraticCurveTo(w * 0.2, base - h * 0.5, 0, base - h * 0.3); c.quadraticCurveTo(-w * 0.2, base - h * 0.5, -w * 0.62, base - h * 0.42); c.closePath(); c.fill();
    }
    c.restore();
    tierPath(0, base, w, h); c.strokeStyle = INK; c.lineWidth = lw; c.stroke();
    c.restore();
  }
}

function paintBush(c: CanvasRenderingContext2D, u: number, look: Look, season: FarmSeason, v: number, lw: number): void {
  const rnd = mulberry32(0xB05 + v * 31);
  const blobs: Blob[] = [{ x: -0.3, y: 0.3, r: 0.28, t: 0 }, { x: 0.3, y: 0.28, r: 0.3, t: 1 }, { x: 0, y: 0.38, r: 0.34, t: 2 }, { x: -0.05, y: 0.2, r: 0.26, t: 0 }];
  for (const b of blobs) { b.x += (rnd() - 0.5) * 0.06; b.r *= 0.95 + rnd() * 0.15; }
  blobs.sort((a, b) => b.y - a.y);   // alttaki öbek önce, üsttekiler üstüne: küçük, düzgün bir tepecik
  blobs.sort((a, b) => a.y - b.y);
  c.fillStyle = INK;
  for (const b of blobs) { c.beginPath(); c.arc(b.x * u, -b.y * u, b.r * u + lw, 0, Math.PI * 2); c.fill(); }
  for (const b of blobs) clump(c, b.x * u, -b.y * u, b.r * u, look.tones[b.t % look.tones.length], u, lw);
  if (look.blossom && season !== 'winter') {
    for (let i = 0; i < 6; i++) { const b = blobs[i % blobs.length], a = rnd() * 6.28, d = rnd() * b.r * 0.7; c.fillStyle = look.blossom; c.beginPath(); c.arc((b.x + Math.cos(a) * d) * u, -(b.y + Math.sin(a) * d) * u, 0.045 * u, 0, Math.PI * 2); c.fill(); }
  }
  if (season === 'winter') { c.fillStyle = '#F5FAFF'; for (const b of blobs.slice(0, 3)) { c.beginPath(); c.ellipse(b.x * u - b.r * 0.15 * u, -(b.y + b.r * 0.78) * u, b.r * 0.62 * u, b.r * 0.26 * u, 0, 0, Math.PI * 2); c.fill(); } }
}

function build(kind: SceneryKind, v: number, season: FarmSeason, px: number): Sprite {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W_UNITS * px); cv.height = Math.ceil(H_UNITS * px);
  const c = cv.getContext('2d')!;
  c.translate(AX_UNITS * px, AY_UNITS * px);
  const look = lookOf(kind, v, season), lw = Math.max(1.5, px * 0.045);
  c.lineJoin = 'round';
  if (look.shape === 'conifer') paintConifer(c, px, look, season, v, lw);
  else if (look.shape === 'bush') paintBush(c, px, look, season, v, lw);
  else paintDeciduous(c, px, look, season, v, lw);
  return { cv, px };
}

/** Yaşayan Dünya ağacını (dekor ölçeği `s`) çizer. `t` rüzgâr salınımı içindir. Dönüş: bu çizici türü tanıyorsa true. */
export function drawLivingTree(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: SceneryKind, x: number, y: number, s: number, v: number, season: FarmSeason, t: number): boolean {
  if (!TREE_KINDS.has(kind)) return false;
  const k = cam.scale, dpr = Math.max(1, ctx.getTransform().a);
  const px = Math.max(STEP, Math.round(k * dpr / STEP) * STEP);
  const vv = kind === 'tree' || kind === 'pine' || kind === 'bush' ? v % 3 : v % 2;
  const key = `${kind}|${vv}|${season}|${px}`;
  let sp = cache.get(key);
  if (!sp) {
    sp = build(kind, vv, season, px);
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
    cache.set(key, sp);
  } else { cache.delete(key); cache.set(key, sp); }
  const ground = cam.project(x, y, 0);
  const ts = kind === 'bush' ? 1.2 : TREE_SCALE, rx = (kind === 'bush' ? 0.5 : kind === 'pine' ? 0.62 : 1.0) * ts * s * (kind === 'bush' ? 1 : 1.3);
  shadow(ctx, cam, x, y, rx, rx * 0.9, 0.3);
  const scale = (k / px) * s * ts;   // sprite pikseli → ekran (CSS) pikseli
  const sway = season === 'winter' || kind === 'pine' ? 0.006 : kind === 'willow_tree' ? 0.03 : 0.018;
  const sw = Math.sin(t * 1.15 + x * 1.7 + y * 0.9) * sway;
  ctx.save();
  ctx.translate(ground.x, ground.y);
  ctx.transform(1, 0, sw, 1, 0, 0);          // gövde sabit, tepe hafifçe salınır
  ctx.drawImage(sp.cv, -AX_UNITS * px * scale, -AY_UNITS * px * scale, sp.cv.width * scale, sp.cv.height * scale);
  ctx.restore();
  return true;
}

/** Test/araç için: önbelleği boşaltır. */
export const clearTreeCache = (): void => cache.clear();
