// BÜYÜ / SANDIK / AMBLEM / ETKİ SANATI — ajan C2 bu dosyayı gerçek çizimlerle doldurur.
// Dışa açık imzalar SABİTTİR.
// ŞU AN: yer tutucular.
import type { ChestType, SpellFx } from '../../shared/types';
import { CARD_MAP } from '../../shared/rules/data';
import { INK, darken, lighten } from './palette';

const cache = new Map<string, string>();
function bake(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): string {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!, w, h);
  const u = cv.toDataURL('image/png');
  cache.set(key, u);
  return u;
}

/** Büyü kartı illüstrasyonu (şeffaf PNG data URL, kare ~256px). id: heal|lightning|haste|shield|poison|freeze */
export function getSpellArtUrl(id: string): string {
  return bake('spell:' + id, 256, 256, (ctx, w, h) => {
    const c = CARD_MAP[id]?.color ?? '#999';
    ctx.fillStyle = c; ctx.strokeStyle = INK; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lighten(c, 0.5); ctx.beginPath(); ctx.arc(w * 0.4, h * 0.4, w * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = darken(c, 0.3); ctx.font = '800 90px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(id.charAt(0).toUpperCase(), w / 2, h * 0.62);
  });
}

/** Sandık görseli (şeffaf PNG, 256x256). open=true: kapak açık, içinden ışık/altın taşar. */
export function getChestUrl(type: ChestType, open = false): string {
  return bake(`chest:${type}:${open ? 1 : 0}`, 256, 256, (ctx, w, h) => {
    const col: Record<ChestType, string> = { wood: '#A8703B', silver: '#B9C4CF', gold: '#F3C34E', magic: '#9B67D1', legend: '#E0489A' };
    ctx.fillStyle = col[type]; ctx.strokeStyle = INK; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.rect(w * 0.15, h * 0.4, w * 0.7, h * 0.45); ctx.fill(); ctx.stroke();
    ctx.fillStyle = darken(col[type], 0.15);
    ctx.beginPath(); ctx.rect(w * 0.15, open ? h * 0.12 : h * 0.28, w * 0.7, h * 0.14); ctx.fill(); ctx.stroke();
  });
}

/** Klan/profil ambleminin görseli (şeffaf PNG 128x128). index: 0..11 */
export function getEmblemUrl(index: number): string {
  return bake('emblem:' + index, 128, 128, (ctx, w, h) => {
    const hue = (index * 47) % 360;
    ctx.fillStyle = `hsl(${hue},60%,55%)`; ctx.strokeStyle = INK; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.15); ctx.lineTo(w * 0.8, h * 0.15); ctx.lineTo(w * 0.8, h * 0.6); ctx.lineTo(w * 0.5, h * 0.9); ctx.lineTo(w * 0.2, h * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
}
export const EMBLEM_COUNT = 12;

/**
 * Savaş alanında büyü etkisi (yer düzleminde elips). (cx,cy) ekran merkezi, rx/ry elips yarıçapları (piksel),
 * t = büyünün başlangıcından geçen saniye, life = 0..1 toplam ömrün ilerlemesi.
 * Hem Arena hem Baskın görünümü bunu kullanır.
 */
export function drawSpellFx(ctx: CanvasRenderingContext2D, fx: SpellFx, cx: number, cy: number, rx: number, ry: number, t: number, life: number): void {
  const colors: Record<SpellFx, string> = { heal: '#58B95A', lightning: '#C9A6FF', haste: '#65BDE0', shield: '#F3C34E', poison: '#7BA83A', freeze: '#9FDCF0' };
  ctx.save();
  ctx.globalAlpha = Math.max(0, 0.55 * (1 - life * 0.6));
  ctx.fillStyle = colors[fx];
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
