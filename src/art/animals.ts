// KARAKTER SANATI — Arena'nın 10 özgün Dark Fantasy birliği (Kara Muhafız, Peçe Okçusu, Mühür Büyücüsü, Bataklık Goblini,
// Yeminli Şövalye, Kemik Çağıran, Veba Simyacısı, Gölge Suikastçısı, Obsidyen Golem, Cehennem Celladı).
// Dışa açık imzalar eski sürümle AYNIDIR: drawAnimalSprite / animalScale / getCardArtUrl / getPortraitUrl / initAnimalArt.
// Motor: src/art/animals/ (rig = parça tabanlı iskelet + önbellekli sprite, motion = prosedürel animasyon, kit = fırçalar).
import { newPose, drawSprite, paintDirect, prebake, lodForScale, type Slot, type UnitDef } from './animals/rig';
import { samplePose } from './animals/motion';
import { resolveUnit, TROOP_ART_IDS } from './animals/registry';

export type { AnimalAnim } from './animals/rig';
import type { AnimalAnim } from './animals/rig';
export { TROOP_ART_IDS, isKnownTroopArt, type TroopArtId } from './animals/registry';

export interface SpriteOpts {
  /** Ayakların ortası (piksel) */
  x: number; y: number;
  /** Sprite'ın tam yüksekliği (piksel). Birliğe özgü ölçek (animalScale) buna DAHİL DEĞİLDİR; çağıran çarpar. */
  h: number;
  /** 1 = sağa bakar, -1 = sola */
  facing?: 1 | -1;
  anim?: AnimalAnim;
  /** Animasyon zamanı (saniye) */
  t?: number;
  /** Saldırı ilerlemesi 0..1 (anim='attack' iken) — 0.5 civarı darbe anıdır */
  atk?: number;
  /** 0 = oyuncu (mavi halka/bant), 1 = rakip (kırmızı) */
  team?: 0 | 1;
  /** Vuruş parlaması 0..1 */
  flash?: number;
  alpha?: number;
  /** Ölüm ilerlemesi 0..1 (anim='die') */
  die?: number;
}

/** Birliğin göreli boyutu (goblin küçük, golem iri). Sahne çizim yüksekliği = temel yükseklik × animalScale(id). */
export function animalScale(id: string): number { return resolveUnit(id).scale; }

const pose = newPose();
/** Canvas 2D savaş sprite'ı. Parçalar önbelleğe alınmış bitmap'lerdir; kare başına ≈10 drawImage. */
export function drawAnimalSprite(ctx: CanvasRenderingContext2D, id: string, o: SpriteOpts): void {
  if (!(o.h > 0)) return;
  const u = resolveUnit(id), anim = o.anim ?? 'idle', t = o.t ?? 0, atk = o.atk ?? 0, flash = o.flash ?? 0;
  samplePose(u, anim, t, atk, o.die ?? 0, flash, pose);
  drawSprite(ctx, u, pose, { x: o.x, y: o.y, h: o.h, facing: o.facing === -1 ? -1 : 1, team: o.team, flash, alpha: o.alpha ?? 1, t, atk, anim });
}

function drawCard(ctx: CanvasRenderingContext2D, u: UnitDef, s: number): void {
  const p = samplePose(u, 'idle', 0, 0, 0, 0, newPose());
  u.cardPose?.(p); p.ev = u.cardExpr; p.gl = 1;
  const [x0, y0, x1, y1] = u.bounds, k = Math.min(s * 0.9 / (y1 - y0), s * 0.9 / (x1 - x0));
  paintDirect(ctx, u, p, { x: s / 2 - (x0 + x1) / 2 * k, y: s * 0.965 - y1 * k, h: 100 * k, facing: 1, flash: 0, alpha: 1, t: 0, atk: 0, anim: 'idle' });
}
function drawPortrait(ctx: CanvasRenderingContext2D, u: UnitDef, s: number): void {
  const p = samplePose(u, 'idle', 0, 0, 0, 0, newPose());
  u.cardPose?.(p); p.ev = u.cardExpr; p.gl = 1; p.sh = 0;
  const [cx, cy, hw] = u.portrait, k = s / 2 / hw;
  const skip = (['foreF', 'foreB', 'legF', 'legB', 'front'] as Slot[]).filter(sl => !u.portraitKeep?.includes(sl));
  paintDirect(ctx, u, p, { x: s / 2 - cx * k, y: s / 2 - cy * k, h: 100 * k, facing: 1, flash: 0, alpha: 1, t: 0, atk: 0, anim: 'idle', skip });
}

const urlCache = new Map<string, string>();
function bakeUrl(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): string {
  const hit = urlCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const url = cv.toDataURL('image/png');
  urlCache.set(key, url);
  return url;
}
/** Kart illüstrasyonu (şeffaf PNG data URL, 256×256). Birlik kareyi ~%90 doldurur, 3/4 öne dönük kahramanca poz. */
export function getCardArtUrl(id: string): string {
  const u = resolveUnit(id);
  return bakeUrl('card:' + u.id, 256, (ctx, s) => drawCard(ctx, u, s));
}
/** Yuvarlak avatar için baş/omuz portresi (şeffaf PNG data URL, 128×128). */
export function getPortraitUrl(id: string): string {
  const u = resolveUnit(id);
  return bakeUrl('portrait:' + u.id, 128, (ctx, s) => drawPortrait(ctx, u, s));
}
/** Önceden hazırlama: kart + portre + sprite parçaları küçük dilimlerle üretilir (ana iş parçacığını bloklamaz). */
export function initAnimalArt(onProgress?: (p: number) => void): void {
  if (typeof document === 'undefined') { onProgress?.(1); return; }
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, lod = lodForScale(0.8 * dpr);
  const jobs: Array<() => void> = [];
  for (const id of TROOP_ART_IDS) { jobs.push(() => { getCardArtUrl(id); }); jobs.push(() => { getPortraitUrl(id); }); jobs.push(() => prebake(resolveUnit(id), lod)); }
  let i = 0;
  const step = (): void => {
    const t0 = performance.now();
    while (i < jobs.length && performance.now() - t0 < 8) jobs[i++]();
    onProgress?.(i / jobs.length);
    if (i < jobs.length) setTimeout(step, 0);
  };
  step();
}
