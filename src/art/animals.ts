// KARAKTER SANATI — Arena'nın 10 özgün Dark Fantasy birliği (Kara Muhafız, Peçe Okçusu, Mühür Büyücüsü, Bataklık Goblini,
// Yeminli Şövalye, Kemik Çağıran, Veba Simyacısı, Gölge Suikastçısı, Obsidyen Golem, Cehennem Celladı).
// Dışa açık imzalar eski sürümle AYNIDIR: drawAnimalSprite / animalScale / getCardArtUrl / getPortraitUrl / initAnimalArt.
// Motor: src/art/animals/ (rig = parça tabanlı iskelet + önbellekli sprite, motion = prosedürel animasyon, kit = fırçalar).
import { newPose, drawSprite, paintDirect, prebake, lodForScale, type Slot, type UnitDef } from './animals/rig';
import { samplePose } from './animals/motion';
import { resolveUnit, TROOP_ART_IDS } from './animals/registry';
import { clampVisualLevel } from './animals/evolution';

export type { AnimalAnim } from './animals/rig';
import type { AnimalAnim } from './animals/rig';
export { TROOP_ART_IDS, isKnownTroopArt, type TroopArtId } from './animals/registry';
export { clampVisualLevel, evolutionUnlocks, evolutionUnlocksBetween, evoTierName, isMajorEvoLevel, EVO_TIER_NAMES, MAX_VISUAL_LEVEL } from './animals/evolution';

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
  /** Birliğin KART seviyesi (1–8): görsel evrim kademesini seçer. Verilmezse 1 (taban çizim). Geçersiz değerler 1–8'e sıkıştırılır. */
  visualLevel?: number;
}

/** Birliğin göreli boyutu (goblin küçük, golem iri). Sahne çizim yüksekliği = temel yükseklik × animalScale(id). */
export function animalScale(id: string): number { return resolveUnit(id).scale; }

const pose = newPose();
/** Canvas 2D savaş sprite'ı. Parçalar önbelleğe alınmış bitmap'lerdir; kare başına ≈10 drawImage. */
export function drawAnimalSprite(ctx: CanvasRenderingContext2D, id: string, o: SpriteOpts): void {
  if (!(o.h > 0)) return;
  const u = resolveUnit(id, o.visualLevel), anim = o.anim ?? 'idle', t = o.t ?? 0, atk = o.atk ?? 0, flash = o.flash ?? 0;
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
/** Kart/portre data URL'leri için üst sınır (10 birlik × 8 kademe × 2 ≈ 160 olası girdi; en eskiler atılır, <img>'ler kendi kopyasını tutar). */
const URL_CACHE_MAX = 72;
function bakeUrl(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): string {
  const hit = urlCache.get(key);
  if (hit !== undefined) { urlCache.delete(key); urlCache.set(key, hit); return hit; }
  if (typeof document === 'undefined') return '';
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const url = cv.toDataURL('image/png');
  urlCache.set(key, url);
  if (urlCache.size > URL_CACHE_MAX) urlCache.delete(urlCache.keys().next().value as string);
  return url;
}
/** Kart illüstrasyonu (şeffaf PNG data URL, 256×256). Birlik kareyi ~%90 doldurur, 3/4 öne dönük kahramanca poz. `level`: kart seviyesi (görsel evrim), verilmezse 1. */
export function getCardArtUrl(id: string, level?: number): string {
  const u = resolveUnit(id, level);
  return bakeUrl('card:' + u.id + '@' + (u.lv ?? 1), 256, (ctx, s) => drawCard(ctx, u, s));
}
/** Yuvarlak avatar için baş/omuz portresi (şeffaf PNG data URL, 128×128). `level`: kart seviyesi, verilmezse 1. */
export function getPortraitUrl(id: string, level?: number): string {
  const u = resolveUnit(id, level);
  return bakeUrl('portrait:' + u.id + '@' + (u.lv ?? 1), 128, (ctx, s) => drawPortrait(ctx, u, s));
}
/**
 * Önceden hazırlama: kart + portre + sprite parçaları küçük dilimlerle üretilir (ana iş parçacığını bloklamaz).
 * `levels` (kart kimliği → kart seviyesi): yalnızca oyuncunun gerçekten sahip olduğu seviyeler hazırlanır; verilmezse hepsi seviye 1.
 * Diğer kademeler ilk çizimde tembelce üretilir (bellek bütçesi için bkz. rig.ts).
 */
export function initAnimalArt(onProgress?: (p: number) => void, levels?: Readonly<Record<string, number>>): void {
  if (typeof document === 'undefined') { onProgress?.(1); return; }
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, lod = lodForScale(0.8 * dpr);
  const jobs: Array<() => void> = [];
  for (const id of TROOP_ART_IDS) {
    const lv = clampVisualLevel(levels?.[id]);
    jobs.push(() => { getCardArtUrl(id, lv); }); jobs.push(() => { getPortraitUrl(id, lv); }); jobs.push(() => prebake(resolveUnit(id, lv), lod));
  }
  let i = 0;
  const step = (): void => {
    const t0 = performance.now();
    while (i < jobs.length && performance.now() - t0 < 8) jobs[i++]();
    onProgress?.(i / jobs.length);
    if (i < jobs.length) setTimeout(step, 0);
  };
  step();
}
