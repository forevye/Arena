// Parça tabanlı 2B iskelet: her karakter ~10 parçadan oluşur (baş, gövde, kollar, bacaklar, pelerin…).
// Parçalar bir kez yüksek ayrıntıyla (degrade, gölge, vurgu) ofscreen tuvallere boyanır; savaşta kare başına
// yalnızca ~10 drawImage + birkaç küçük yol çizilir (30 birlik × 60 fps bütçesi). Kart/portre ise aynı boyayıcıları
// doğrudan hedef tuvale çizer (önbelleksiz, tam çözünürlük).
import { INK, alpha, type BB, type C, type Pt } from './kit';

export type AnimalAnim = 'idle' | 'walk' | 'attack' | 'hit' | 'die' | 'cheer';
export type Slot = 'back' | 'armB' | 'foreB' | 'legB' | 'body' | 'legF' | 'head' | 'armF' | 'foreF' | 'front';
const IDX: Record<Slot, number> = { back: 0, armB: 1, foreB: 2, legB: 3, body: 4, legF: 5, head: 6, armF: 7, foreF: 8, front: 9 };
const TAU = Math.PI * 2;

export interface PartDef {
  /** dönme ekseni (dinlenme koordinatı) */ pv: Pt;
  /** boyanan alanın sınırı (dinlenme koordinatı; ışıma/kontur payı dahil) */ bb: BB;
  /** v: varyant (baş için ifade 0..3, foreF için 0/1) */ paint: (c: C, v: number) => void;
  vars?: number;
}
export type AtkKind = 'slash' | 'overhead' | 'thrust' | 'smash' | 'shoot' | 'throw' | 'cast' | 'stab' | 'club';
export interface Style {
  /** saniyedeki yürüyüş döngüsü */ gait: number;
  /** bacak salınımı (rad) */ stride: number;
  bob: number; lean: number;
  /** kol sallanması (rad) */ swing: number;
  /** 0 hafif … 1 ağır */ weight: number;
  atk: AtkKind;
  idle?: number; crouch?: number;
  /** dinlenmede ön kolun mutlak yönü (derece; yay tutan okçu gibi) [üst kol, ön kol] */ restF?: readonly [number, number];
  /** saldırı anahtar yönleri (derece): hazırlık / darbe [üst kol, ön kol] */ kw?: readonly [number, number]; ks?: readonly [number, number];
}
export interface Live {
  c: C; p: Pose; t: number; atk: number; anim: AnimalAnim; team: 0 | 1 | undefined; card: boolean;
  at(slot: Slot): void; base(): void;
  pt(slot: Slot, x: number, y: number): Pt;
  glow(x: number, y: number, r: number, col: string, a: number): void;
}
export interface UnitDef {
  id: string; name: string;
  /** Görsel evrim kademesi (1–8). Yoksa 1 = taban çizim. Önbellek anahtarına girer (bkz. evolution.ts). */
  lv?: number;
  order: readonly Slot[];
  parts: Partial<Record<Slot, PartDef>>;
  style: Style;
  /** dinlenme silueti sınırı (kart kadrajı için) */ bounds: BB;
  /** portre kırpması: merkez x, y ve yarı-genişlik */ portrait: readonly [number, number, number];
  /** takım bandı (armF çerçevesinde x,y,w,h) */ band?: BB;
  live?: (L: Live) => void;
  /** göreli boy (animalScale) */ scale: number;
  /** gölge yarı genişliği */ shadow: number;
  /** karttaki ifade */ cardExpr: 0 | 1 | 2 | 3;
  /** portrede (baş+omuz) çizilmeye devam edecek ek parçalar */ portraitKeep?: readonly Slot[];
  /** kart pozu */ cardPose?: (p: Pose) => void;
  /** birime özgü poz ince ayarı (örn. yay çekme) */ fx?: (p: Pose, anim: AnimalAnim, t: number, a: number) => void;
}

export interface Pose {
  rx: number; ry: number; rr: number; rsx: number; rsy: number;
  bx: number; by: number; br: number; bsy: number;
  hx: number; hy: number; hr: number;
  aF: number; fF: number; aB: number; fB: number;
  lF: number; lB: number; lFy: number; lBy: number;
  bk: number; fr: number;
  ev: number; fv: number; gl: number; dw: number; sh: number; al: number;
}
export function resetPose(p: Pose): Pose {
  p.rx = p.ry = p.rr = 0; p.rsx = p.rsy = 1;
  p.bx = p.by = p.br = 0; p.bsy = 1;
  p.hx = p.hy = p.hr = 0;
  p.aF = p.fF = p.aB = p.fB = 0;
  p.lF = p.lB = p.lFy = p.lBy = 0;
  p.bk = p.fr = 0;
  p.ev = p.fv = 0; p.gl = 0; p.dw = 0; p.sh = 1; p.al = 1;
  return p;
}
export const newPose = (): Pose => resetPose({} as Pose);

// ───────────────────────── matrisler ─────────────────────────
type M = [number, number, number, number, number, number];
const mk = (): M => [1, 0, 0, 1, 0, 0];
function mul(a: M, b: M, o: M): void {
  o[0] = a[0] * b[0] + a[2] * b[1]; o[1] = a[1] * b[0] + a[3] * b[1];
  o[2] = a[0] * b[2] + a[2] * b[3]; o[3] = a[1] * b[2] + a[3] * b[3];
  o[4] = a[0] * b[4] + a[2] * b[5] + a[4]; o[5] = a[1] * b[4] + a[3] * b[5] + a[5];
}
/** (px,py) etrafında döndür/ölçekle, sonra (dx,dy) kaydır. */
function loc(o: M, dx: number, dy: number, r: number, sx: number, sy: number, px: number, py: number): void {
  const cs = Math.cos(r), sn = Math.sin(r);
  const a = cs * sx, b = sn * sx, c = -sn * sy, d = cs * sy;
  o[0] = a; o[1] = b; o[2] = c; o[3] = d; o[4] = px + dx - (a * px + c * py); o[5] = py + dy - (b * px + d * py);
}
const mats = new WeakMap<UnitDef, M[]>();
const tmpL = mk(), tmpR = mk(), tmpW = mk();
function solve(u: UnitDef, p: Pose): M[] {
  let M = mats.get(u); if (!M) { M = Array.from({ length: 10 }, mk); mats.set(u, M); }
  const P = u.parts;
  loc(tmpR, p.rx, p.ry, p.rr, p.rsx, p.rsy, 0, 0);
  const place = (slot: Slot, parent: M, dx: number, dy: number, r: number, sx = 1, sy = 1): void => {
    const pt = P[slot]; if (!pt) return;
    loc(tmpL, dx, dy, r, sx, sy, pt.pv[0], pt.pv[1]); mul(parent, tmpL, M![IDX[slot]]);
  };
  place('body', tmpR, p.bx, p.by, p.br, 1, p.bsy);
  const body = M[IDX.body];
  place('legB', tmpR, 0, p.lBy, p.lB); place('legF', tmpR, 0, p.lFy, p.lF);
  place('head', body, p.hx, p.hy, p.hr);
  place('armB', body, 0, 0, p.aB); place('foreB', P.armB ? M[IDX.armB] : body, 0, 0, p.fB);
  place('armF', body, 0, 0, p.aF); place('foreF', P.armF ? M[IDX.armF] : body, 0, 0, p.fF);
  place('back', body, 0, 0, p.bk); place('front', body, 0, 0, p.fr);
  return M;
}

// ───────────────────────── parça önbelleği (bake) ─────────────────────────
interface Baked { cv: HTMLCanvasElement; x: number; y: number; w: number; h: number; use: number; bytes: number }
const bakes = new Map<string, Baked>();
let bakeBytes = 0, useClock = 0;
/** Parça bitmap'lerinin toplam piksel bütçesi (bayt). 10 birlik × 8 evrim kademesi aynı anda RAM'de kalmasın diye aşılınca en eski kullanılanlar atılır. */
const BAKE_BUDGET = 72 * 1024 * 1024;
/** Son bu kadar parça çizimi içinde kullanılanlar (≈ içinde bulunulan kare) asla atılmaz. */
const BAKE_KEEP = 900;
function evictBakes(): void {
  const old = [...bakes.entries()].filter(([, b]) => b.use < useClock - BAKE_KEEP).sort((a, b) => a[1].use - b[1].use);
  for (const [k, b] of old) { if (bakeBytes <= BAKE_BUDGET * 0.8) break; bakes.delete(k); bakeBytes -= b.bytes; }
}
/** Tasarım birimi başına piksel kademeleri (LOD). */
const LODK = [0.8, 1.2, 1.8, 2.6, 3.6];
const pickLod = (d: number): number => { for (let i = 0; i < LODK.length; i++) if (LODK[i] >= d * 0.88) return i; return LODK.length - 1; };
const PAD = 8;
function bakePart(u: UnitDef, slot: Slot, v: number, lod: number): Baked {
  const key = u.id + '@' + (u.lv ?? 1) + '|' + slot + '|' + v + '|' + lod;
  const hit = bakes.get(key); if (hit) { hit.use = ++useClock; return hit; }
  const part = u.parts[slot]!, k = LODK[lod];
  const x = part.bb[0] - PAD, y = part.bb[1] - PAD, w = part.bb[2] - part.bb[0] + PAD * 2, h = part.bb[3] - part.bb[1] + PAD * 2;
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w * k)); cv.height = Math.max(1, Math.ceil(h * k));
  const c = cv.getContext('2d')!;
  c.setTransform(cv.width / w, 0, 0, cv.height / h, -x * (cv.width / w), -y * (cv.height / h));
  part.paint(c, v);
  const bytes = cv.width * cv.height * 4, b = { cv, x, y, w, h, use: ++useClock, bytes };
  bakes.set(key, b); bakeBytes += bytes;
  if (bakeBytes > BAKE_BUDGET) evictBakes();
  return b;
}
/** Bir birimin tüm parçalarını (tüm varyantlarıyla) belirli LOD'da önceden hazırlar. */
export function prebake(u: UnitDef, lod: number): void {
  for (const slot of u.order) {
    const part = u.parts[slot]; if (!part) continue;
    for (let v = 0; v < (part.vars ?? 1); v++) bakePart(u, slot, v, lod);
  }
}
export const lodForScale = (devicePxPerUnit: number): number => pickLod(devicePxPerUnit);

// ───────────────────────── ışıma dokusu ─────────────────────────
const glowTex = new Map<string, HTMLCanvasElement>();
function glowImg(col: string): HTMLCanvasElement {
  let t = glowTex.get(col); if (t) return t;
  t = document.createElement('canvas'); t.width = t.height = 64;
  const c = t.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, alpha(col, 1)); g.addColorStop(0.35, alpha(col, 0.5)); g.addColorStop(1, alpha(col, 0));
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); glowTex.set(col, t); return t;
}

// ───────────────────────── çizim ─────────────────────────
export const TEAM_COL = ['#3F8FE6', '#E5483E'] as const;
export interface DrawArgs { x: number; y: number; h: number; facing: 1 | -1; team?: 0 | 1; flash: number; alpha: number; t: number; atk: number; anim: AnimalAnim; skip?: readonly Slot[] }

function rig(ctx: C, u: UnitDef, p: Pose, a: DrawArgs, direct: boolean, lod: number): void {
  const s = a.h / 100;
  ctx.save();
  ctx.translate(a.x, a.y); ctx.scale(a.facing * s, s);
  const bm = ctx.getTransform();
  const B: M = [bm.a, bm.b, bm.c, bm.d, bm.e, bm.f];
  const M = solve(u, p);
  const W = tmpW;
  // zemin gölgesi ve takım halkası
  if (p.sh > 0.02) {
    ctx.fillStyle = 'rgba(16,6,26,' + (0.42 * Math.min(1, p.sh)).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(0, 0.5, u.shadow * p.sh, 6.2 * p.sh, 0, 0, TAU); ctx.fill();
    if (a.team != null) {
      const col = TEAM_COL[a.team];
      ctx.beginPath(); ctx.ellipse(0, 0.5, (u.shadow + 5) * p.sh, 8.4 * p.sh, 0, 0, TAU);
      ctx.fillStyle = alpha(col, 0.16); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = alpha(col, 0.85); ctx.stroke();
    }
  }
  const live: Live | null = u.live ? {
    c: ctx, p, t: a.t, atk: a.atk, anim: a.anim, team: a.team, card: direct,
    at: slot => { mul(B, M[IDX[slot]], W); ctx.setTransform(W[0], W[1], W[2], W[3], W[4], W[5]); },
    base: () => ctx.setTransform(B[0], B[1], B[2], B[3], B[4], B[5]),
    pt: (slot, x, y) => { const m = M[IDX[slot]]; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; },
    glow: (x, y, r, col, al) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, al)); ctx.drawImage(glowImg(col), x - r, y - r, r * 2, r * 2); ctx.restore(); },
  } : null;
  for (const slot of u.order) {
    const part = u.parts[slot]; if (!part || (a.skip && a.skip.includes(slot))) continue;
    mul(B, M[IDX[slot]], W);
    ctx.setTransform(W[0], W[1], W[2], W[3], W[4], W[5]);
    const v = Math.min((part.vars ?? 1) - 1, Math.max(0, slot === 'head' ? p.ev : slot === 'foreF' ? p.fv : 0));
    if (direct) part.paint(ctx, v);
    else { const b = bakePart(u, slot, v, lod); ctx.drawImage(b.cv, b.x, b.y, b.w, b.h); }
    if (slot === 'armF' && a.team != null && u.band) {
      const [bx, by, bw, bh] = u.band, col = TEAM_COL[a.team];
      ctx.beginPath(); ctx.moveTo(bx, by + 1); ctx.lineTo(bx + bw, by - 1); ctx.lineTo(bx + bw + 1, by + bh - 1); ctx.lineTo(bx + 1, by + bh + 1); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + 1.5, by + 2.2); ctx.lineTo(bx + bw - 1, by + 0.6); ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
    }
  }
  if (live && u.live) { ctx.setTransform(B[0], B[1], B[2], B[3], B[4], B[5]); u.live(live); }
  ctx.restore();
}

let scratch: HTMLCanvasElement | null = null;
/** Tek bir birimi bake edilmiş parçalarla çizer (savaş sprite'ı). flash/alpha için grup (ofscreen) yolu kullanılır. */
export function drawSprite(ctx: C, u: UnitDef, p: Pose, a: DrawArgs): void {
  const m = ctx.getTransform();
  const d = Math.hypot(m.a, m.b) || 1;
  const lod = pickLod(a.h / 100 * d);
  const al = a.alpha * p.al;
  if (a.flash < 0.03 && al > 0.995) { rig(ctx, u, p, a, false, lod); return; }
  if (al < 0.01) return;
  // grup yolu: ofscreen'e çiz → beyaz parlama/alfa uygula → ana tuvale bas
  const s = a.h / 100, W = (a.anim === 'die' ? 270 : 180) * s, H = 165 * s, cw = Math.ceil(W * d), ch = Math.ceil(H * d);
  if (!scratch) scratch = document.createElement('canvas');
  if (scratch.width < cw || scratch.height < ch) { scratch.width = Math.max(scratch.width, cw); scratch.height = Math.max(scratch.height, ch); }
  const sc = scratch.getContext('2d')!;
  sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, cw, ch);
  sc.setTransform(d, 0, 0, d, 0, 0);
  rig(sc, u, p, { ...a, x: W / 2, y: H * 0.9 }, false, lod);
  if (a.flash >= 0.03) {
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.globalCompositeOperation = 'source-atop';
    sc.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, a.flash * 0.6).toFixed(3) + ')'; sc.fillRect(0, 0, cw, ch); sc.globalCompositeOperation = 'source-over';
  }
  ctx.save(); ctx.globalAlpha *= Math.min(1, al);
  ctx.drawImage(scratch, 0, 0, cw, ch, a.x - W / 2, a.y - H * 0.9, W, H);
  ctx.restore();
}
/** Parçaları doğrudan boyar (kart/portre: önbelleksiz, tam çözünürlük). */
export function paintDirect(ctx: C, u: UnitDef, p: Pose, a: DrawArgs): void { rig(ctx, u, p, a, true, 0); }
