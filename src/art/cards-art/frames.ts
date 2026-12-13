// Nadirlik çerçeveleri (288×382 px, kart oranı 4 : 5,3; iç kısım ŞEFFAF). Kartın üstüne bindirilir:
// resim → çerçeve → bedel/seviye/ad bandı sırasıyla. Nadirlik yalnızca renkle değil, tepe tacı ve köşe süsüyle de ayırt edilir.
import type { Rarity } from '../../../shared/types';
import { RARITIES } from '../../../shared/rules/data';
import { INK, type Ctx, alpha, darken, disc, gem, glow, ink, lighten, lin, own, poly, spark, tone } from './kit';

export const FRAME_W = 288;
export const FRAME_H = 382;
const T = 18;      // çerçeve kalınlığı
const R = 38;      // dış köşe yarıçapı (CSS: kart genişliği × 0,14 − kenarlık)

/** Alt yol (beginPath çağırmaz): yuvarlak köşeli dikdörtgen. */
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const FALLBACK: Record<Rarity, string> = { normal: '#8E8A87', ender: '#3FBF8C', destansi: '#9360C8', efsanevi: '#F3C34E', ozel: '#E0489A' };
const GEM: Record<Rarity, string> = { normal: '#D6D2DE', ender: '#7CFFD8', destansi: '#C79BFF', efsanevi: '#FF6A8C', ozel: '#FFF0A0' };

/** Tepedeki tac plakası (tabela) — nadirlik arttıkça genişler ve süslenir. */
function crest(c: Ctx, rarity: Rarity, base: string): void {
  const t = tone(base), g = GEM[rarity];
  const half = { normal: 26, ender: 36, destansi: 44, efsanevi: 48, ozel: 46 }[rarity];
  const depth = { normal: 20, ender: 26, destansi: 30, efsanevi: 30, ozel: 30 }[rarity];
  c.beginPath(); c.moveTo(144 - half, 0); c.lineTo(144 + half, 0); c.lineTo(144 + half - 7, depth - 4); c.quadraticCurveTo(144, depth + 14, 144 - half + 7, depth - 4); c.closePath();
  ink(c, lin(c, 144 - half, 0, 144 + half, depth + 10, t.hi, t.mid, t.lo), 4.5);
  c.strokeStyle = alpha('#FFFFFF', 0.5); c.lineWidth = 1.8; c.beginPath(); c.moveTo(144 - half + 6, 3); c.lineTo(144 + half - 6, 3); c.stroke();
  switch (rarity) {
    case 'normal': disc(c, 144, 9, 5.5); ink(c, lin(c, 138, 3, 150, 15, '#F4F2F8', '#8A8698'), 2.6); break;
    case 'ender': gem(c, 144, 13, 11, g, 3.6); break;
    case 'destansi': gem(c, 144, 14, 13, g, 4); gem(c, 144 - 30, 9, 6, g, 2.4); gem(c, 144 + 30, 9, 6, g, 2.4); break;
    case 'efsanevi': {
      c.save(); c.translate(144, 17); c.scale(0.95, 0.95);
      poly(c, [-24, 9, -26, -10, -12, 0, 0, -15, 12, 0, 26, -10, 24, 9]); ink(c, lin(c, -26, -15, 26, 9, '#FFF6C0', '#FFD25A', '#C48A1E'), 3.6);
      for (const [x, y] of [[-26, -11], [0, -16], [26, -11]]) { disc(c, x, y, 3.6); ink(c, '#FF6A8C', 2); }
      gem(c, 0, 1, 6, '#FF6A8C', 2.4); c.restore(); break;
    }
    default: glow(c, 144, 14, 34, '#FFF0A0', 0.7); spark(c, 144, 14, 17, '#FFFBD0', 3.2); spark(c, 144 - 32, 11, 7, '#FFF0A0', 2); spark(c, 144 + 32, 11, 7, '#FFF0A0', 2);
  }
}

/** Yan süsler: ad bandı ve bedel/seviye rozetleri köşeleri kapattığı için görünen bölgede (sol/sağ kenar) durur. */
function ornaments(c: Ctx, rarity: Rarity, base: string): void {
  const g = GEM[rarity], t = tone(base);
  for (const y of [118, 232]) for (const x of [T / 2, FRAME_W - T / 2]) {
    switch (rarity) {
      case 'normal': disc(c, x, y, 5.6); ink(c, lin(c, x - 5, y - 5, x + 5, y + 5, '#F4F2F8', '#8A8698', '#55516A'), 2.6); break;
      case 'ender': gem(c, x, y, 8, g, 3); break;
      case 'destansi': poly(c, [x, y - 15, x + 10, y, x, y + 15, x - 10, y]); ink(c, lin(c, x - 10, y - 15, x + 10, y + 15, t.hi, t.mid, t.lo), 3); gem(c, x, y, 7.5, g, 2.6); break;
      case 'efsanevi': poly(c, [x, y - 17, x + 11, y, x, y + 17, x - 11, y]); ink(c, lin(c, x - 11, y - 17, x + 11, y + 17, '#FFF6C0', '#FFD25A', '#B07A1C'), 3.2); gem(c, x, y, 7, g, 2.6); break;
      default: glow(c, x, y, 24, '#FFF0A0', 0.65); spark(c, x, y, 14, '#FFFBD0', 2.6);
    }
  }
}

export function drawRarityFrame(c: Ctx, rarity: Rarity): void {
  const r: Rarity = own(FALLBACK, rarity) ? rarity : 'normal';
  const base = RARITIES[r]?.color ?? FALLBACK[r];
  const t = tone(base), metal = r === 'normal' ? '#6C687E' : darken(base, 0.24), m = tone(metal);
  const W = FRAME_W, H = FRAME_H;
  // metal halka (dış − iç, çift-tek dolgu)
  c.beginPath(); rr(c, 0, 0, W, H, R); rr(c, T, T, W - 2 * T, H - 2 * T, R - T + 12);
  c.fillStyle = lin(c, 0, 0, W, H, lighten(metal, 0.45), m.mid, m.lo, m.dk); c.fill('evenodd');
  // kazınmış çentik dizisi
  c.save(); c.beginPath(); rr(c, T / 2, T / 2, W - T, H - T, R - T / 2); c.setLineDash([7, 9]); c.lineWidth = 2.4;
  c.strokeStyle = r === 'normal' ? alpha('#12082E', 0.5) : alpha(lighten(base, 0.75), 0.8); c.stroke(); c.restore();
  // iç kenar: koyu mürekkep + sol-üst ışık çizgisi
  c.beginPath(); rr(c, T, T, W - 2 * T, H - 2 * T, R - T + 12); c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.save(); c.beginPath(); rr(c, T + 4, T + 4, W - 2 * T - 8, H - 2 * T - 8, R - T + 4); c.clip();
  c.beginPath(); rr(c, T, T, W - 2 * T, H - 2 * T, R - T + 12);
  c.lineWidth = 18; c.strokeStyle = alpha(lighten(base, 0.15), r === 'normal' ? 0.18 : 0.4); c.stroke(); c.restore();
  // dış kenar (kart kenarlığıyla birleşir)
  c.beginPath(); rr(c, 1.5, 1.5, W - 3, H - 3, R - 1.5); c.lineWidth = 3; c.strokeStyle = alpha(INK, 0.85); c.stroke();
  c.beginPath(); rr(c, 4.5, 4.5, W - 9, H - 9, R - 4.5); c.lineWidth = 2; c.strokeStyle = alpha('#FFFFFF', r === 'normal' ? 0.28 : 0.45); c.setLineDash([]); c.stroke();
  if (r === 'ozel') { c.beginPath(); rr(c, T + 6, T + 6, W - 2 * T - 12, H - 2 * T - 12, R - T + 2); c.lineWidth = 2.4; c.strokeStyle = alpha('#FFE9A0', 0.9); c.stroke(); }
  ornaments(c, r, base);
  c.save(); c.translate(144, 0); c.scale(1.18, 1.18); c.translate(-144, 0); crest(c, r, base); c.restore();
}
