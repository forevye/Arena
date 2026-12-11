// HAYVAN SANATI — ajan A bu dosyayı (ve isterse src/art/animals/ klasörünü) gerçek çizimlerle değiştirir.
// Dışa açık imzalar SABİTTİR; başka modüller yalnızca bunları kullanır.
// ŞU AN: yer tutucu (renkli yuvarlak + harf). Sahne ve arayüz bununla da çalışır.
import { INK, darken, lighten } from './palette';
import { CARD_MAP } from '../../shared/rules/data';

export type AnimalAnim = 'idle' | 'walk' | 'attack' | 'hit' | 'die' | 'cheer';

export interface SpriteOpts {
  /** Ayakların ortası (piksel) */
  x: number; y: number;
  /** Sprite'ın tam yüksekliği (piksel). Hayvana özgü ölçek (animalScale) buna DAHİL DEĞİLDİR; çağıran çarpar. */
  h: number;
  /** 1 = sağa bakar, -1 = sola */
  facing?: 1 | -1;
  anim?: AnimalAnim;
  /** Animasyon zamanı (saniye) */
  t?: number;
  /** Saldırı ilerlemesi 0..1 (anim='attack' iken) — 0.5 civarı darbe anıdır */
  atk?: number;
  /** 0 = oyuncu (mavi bayrak/bant), 1 = rakip (kırmızı) */
  team?: 0 | 1;
  /** Vuruş parlaması 0..1 */
  flash?: number;
  alpha?: number;
  /** Ölüm ilerlemesi 0..1 (anim='die') */
  die?: number;
}

/** Hayvanın göreli boyutu (tavuk küçük, ayı büyük). Sahne çizim yüksekliği = temel yükseklik × animalScale(id). */
export function animalScale(id: string): number {
  const m: Record<string, number> = { chicken: 0.8, duck: 0.82, sheep: 0.95, fox: 0.92, goat: 0.98, pig: 1, zebra: 1.05, horse: 1.18, cow: 1.2, bear: 1.3 };
  return m[id] ?? 1;
}

function fallbackBody(ctx: CanvasRenderingContext2D, id: string, o: SpriteOpts): void {
  const base = CARD_MAP[id]?.color ?? '#aaa';
  const s = o.h;
  const bob = o.anim === 'walk' ? Math.abs(Math.sin((o.t ?? 0) * 9)) * s * 0.035 : 0;
  const attack = o.anim === 'attack' ? Math.sin((o.atk ?? 0.5) * Math.PI) * s * 0.045 : 0;
  ctx.save();
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.translate(o.x, o.y - bob);
  ctx.scale(o.facing === -1 ? -1 : 1, 1);
  ctx.fillStyle = 'rgba(0,0,0,.24)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.015, s * 0.37, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();

  const outline = INK;
  const line = Math.max(2, s * 0.045);
  const paint = (fill: string, draw: () => void, width = line): void => {
    ctx.beginPath(); draw(); ctx.fillStyle = fill; ctx.strokeStyle = outline; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fill(); ctx.stroke();
  };
  const dark = darken(base, 0.2);
  const light = lighten(base, 0.35);

  // Kısa bacaklar ve iri, belirgin omuz hattı.
  paint(dark, () => { ctx.roundRect(-s * .25, -s * .22, s * .13, s * .25, s * .05); });
  paint(dark, () => { ctx.roundRect(s * .08, -s * .22, s * .13, s * .25, s * .05); });
  paint(base, () => { ctx.ellipse(-s * .035, -s * .34, s * .34, s * .25, -.04, 0, Math.PI * 2); });
  paint(light, () => { ctx.ellipse(-s * .22, -s * .39, s * .18, s * .25, -.12, 0, Math.PI * 2); });
  paint(base, () => { ctx.moveTo(-s * .05, -s * .55); ctx.quadraticCurveTo(s * .12, -s * .57, s * .23, -s * .43); ctx.lineTo(s * .15, -s * .2); ctx.quadraticCurveTo(-s * .04, -s * .15, -s * .2, -s * .28); ctx.closePath(); });

  // Kuyruk silueti türe göre değişir.
  ctx.save(); ctx.strokeStyle = dark; ctx.lineWidth = s * .055; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * .31, -s * .38);
  if (id === 'pig') { ctx.bezierCurveTo(-s * .48, -s * .42, -s * .42, -s * .58, -s * .34, -s * .52); }
  else if (id === 'sheep') { ctx.bezierCurveTo(-s * .46, -s * .32, -s * .46, -s * .2, -s * .35, -s * .25); }
  else { ctx.quadraticCurveTo(-s * .47, -s * .36, -s * .44, -s * .47); }
  ctx.stroke(); ctx.restore();

  // Boyun ve kafa: üç çeyrek görünüm, büyük omuz ve okunaklı yüz.
  paint(dark, () => { ctx.moveTo(-s * .02, -s * .5); ctx.quadraticCurveTo(s * .04, -s * .73, s * .25, -s * .66); ctx.lineTo(s * .25, -s * .37); ctx.quadraticCurveTo(s * .08, -s * .32, -s * .02, -s * .5); });
  paint(light, () => { ctx.ellipse(s * .18 + attack, -s * .69, s * .235, s * .22, .04, 0, Math.PI * 2); });

  // Kulaklar, boynuzlar, yele ve tür işaretleri.
  if (id === 'goat' || id === 'cow') {
    paint(light, () => { ctx.moveTo(s * .08, -s * .83); ctx.quadraticCurveTo(-s * .02, -s * 1.05, s * .09, -s * .98); ctx.quadraticCurveTo(s * .16, -s * .91, s * .16, -s * .82); });
    paint(light, () => { ctx.moveTo(s * .3, -s * .82); ctx.quadraticCurveTo(s * .43, -s * 1.02, s * .4, -s * .87); ctx.quadraticCurveTo(s * .38, -s * .8, s * .34, -s * .77); });
    ctx.strokeStyle = '#ead9af'; ctx.lineWidth = s * .055; ctx.beginPath();
    ctx.moveTo(s * .12, -s * .83); ctx.quadraticCurveTo(s * .04, -s * 1.08, s * .18, -s * 1.12);
    if (id === 'cow') ctx.moveTo(s * .31, -s * .83), ctx.quadraticCurveTo(s * .42, -s * 1.1, s * .48, -s * 1.02);
    ctx.stroke();
  } else if (id === 'pig') {
    paint(light, () => { ctx.moveTo(s * .04, -s * .81); ctx.lineTo(s * .02, -s * 1.02); ctx.quadraticCurveTo(s * .17, -s * .96, s * .2, -s * .82); ctx.closePath(); });
    paint(light, () => { ctx.moveTo(s * .25, -s * .84); ctx.lineTo(s * .34, -s * 1.0); ctx.quadraticCurveTo(s * .43, -s * .9, s * .39, -s * .78); ctx.closePath(); });
  } else if (id === 'chicken' || id === 'duck') {
    paint('#d94e3e', () => { ctx.moveTo(s * .08, -s * .85); ctx.quadraticCurveTo(s * .05, -s * 1.07, s * .15, -s * .98); ctx.quadraticCurveTo(s * .24, -s * 1.08, s * .27, -s * .84); ctx.closePath(); });
    paint('#e9a834', () => { ctx.moveTo(s * .35, -s * .67); ctx.lineTo(s * .53, -s * .62); ctx.lineTo(s * .35, -s * .55); ctx.closePath(); }, line * .7);
  } else if (id === 'zebra' || id === 'horse') {
    paint(dark, () => { ctx.moveTo(-s * .01, -s * .86); ctx.quadraticCurveTo(s * .04, -s * 1.04, s * .16, -s * .98); ctx.lineTo(s * .29, -s * .83); ctx.closePath(); });
    if (id === 'zebra') {
      ctx.save(); ctx.strokeStyle = '#443d39'; ctx.lineWidth = s * .045;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-s * .24 + i * s * .09, -s * .52); ctx.lineTo(-s * .15 + i * s * .09, -s * .18); ctx.stroke(); }
      ctx.restore();
    }
  } else if (id === 'fox') {
    paint(darken(base, .08), () => { ctx.moveTo(s * .02, -s * .82); ctx.lineTo(s * .04, -s * 1.08); ctx.lineTo(s * .22, -s * .83); ctx.closePath(); });
    paint(darken(base, .08), () => { ctx.moveTo(s * .25, -s * .83); ctx.lineTo(s * .4, -s * 1.06); ctx.lineTo(s * .41, -s * .78); ctx.closePath(); });
  } else if (id === 'bear') {
    paint(light, () => { ctx.arc(s * .04, -s * .84, s * .09, 0, Math.PI * 2); });
    paint(light, () => { ctx.arc(s * .31, -s * .84, s * .09, 0, Math.PI * 2); });
  } else if (id === 'sheep') {
    for (let i = 0; i < 5; i++) paint('#fff4dd', () => { ctx.arc(-s * .2 + i * s * .095, -s * .58 - (i % 2) * s * .04, s * .09, 0, Math.PI * 2); }, line * .75);
  }

  // Burun / ağız bölgesi ve göz.
  const muzzle = id === 'pig' ? '#eea6a6' : id === 'cow' || id === 'goat' || id === 'sheep' ? '#e5c9b8' : id === 'chicken' || id === 'duck' ? '#e9a834' : id === 'bear' ? '#8c6650' : '#f1d4b8';
  paint(muzzle, () => { ctx.ellipse(s * .35 + attack, -s * .59, id === 'pig' ? s * .12 : s * .1, s * .085, .03, 0, Math.PI * 2); }, line * .8);
  ctx.fillStyle = outline;
  if (id === 'pig') {
    ctx.beginPath(); ctx.ellipse(s * .32 + attack, -s * .59, s * .018, s * .033, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s * .39 + attack, -s * .59, s * .018, s * .033, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(s * .4 + attack, -s * .61, s * .022, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff'; ctx.strokeStyle = outline; ctx.lineWidth = s * .025;
  ctx.beginPath(); ctx.ellipse(s * .22, -s * .745, s * .055, s * .07, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = outline; ctx.beginPath(); ctx.arc(s * .24, -s * .745, s * .027, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = s * .025; ctx.beginPath(); ctx.moveTo(s * .29, -s * .48); ctx.quadraticCurveTo(s * .35, -s * .45, s * .39, -s * .49); ctx.stroke();

  // Göğüsteki takım bandı, kart karakterlerinin minik savaş sahnesinde ayırt edilmesini sağlar.
  if (o.team != null) {
    ctx.save(); ctx.translate(-s * .08, -s * .28); ctx.rotate(-.18);
    ctx.fillStyle = o.team === 0 ? '#398bd1' : '#d84c43'; ctx.strokeStyle = outline; ctx.lineWidth = s * .025;
    ctx.fillRect(-s * .13, -s * .045, s * .29, s * .085); ctx.strokeRect(-s * .13, -s * .045, s * .29, s * .085);
    ctx.restore();
  }
  if (o.flash) { ctx.globalAlpha = Math.min(0.7, 0.7 * o.flash); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(s * .05, -s * .5, s * .31, s * .35, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

export function drawAnimalSprite(ctx: CanvasRenderingContext2D, id: string, o: SpriteOpts): void {
  fallbackBody(ctx, id, o);
}

const urlCache = new Map<string, string>();
function bakeUrl(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): string {
  const hit = urlCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  draw(ctx, size);
  const u = cv.toDataURL('image/png');
  urlCache.set(key, u);
  return u;
}

/** Kart illüstrasyonu (şeffaf PNG data URL, kare, ~256px). Hayvan tüm karenin ~%90'ını doldurur. */
export function getCardArtUrl(id: string): string {
  return bakeUrl('card:' + id, 256, (ctx, s) => drawAnimalSprite(ctx, id, { x: s / 2, y: s * 0.96, h: s * 0.9, anim: 'idle', t: 0 }));
}
/** Yuvarlak avatar için baş/üst gövde portresi (kare PNG, ~128px, şeffaf arka plan). */
export function getPortraitUrl(id: string): string {
  return bakeUrl('portrait:' + id, 128, (ctx, s) => drawAnimalSprite(ctx, id, { x: s / 2, y: s * 0.98, h: s * 0.98, anim: 'idle', t: 0 }));
}
/** Önceden hazırlama (isteğe bağlı). Açılışta çağrılır; bittiğinde `done` çağrılır. İlerleme için `onProgress(0..1)`. */
export function initAnimalArt(onProgress?: (p: number) => void): void {
  onProgress?.(1);
}
