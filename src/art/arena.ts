// ARENA SAHASI SANATI (eğik dikey kamera: yaw 0°, elev 52°) — ajan B2 bu dosyayı doldurur.
// Alan: 12×22 kare. Dünya koordinatı: x 0..12 (soldan sağa), y 0..22 (üstten alta).
//   Üst (y küçük) = rakip, alt (y büyük) = oyuncu. Nehir y 10..12 (orta), köprüler x=[3,9], genişlik 2 (x 2..4 ve 8..10).
//   Yan kuleler (3|9, 5.5) rakip, (3|9, 16.5) oyuncu; kaleler (6,2) rakip, (6,20) oyuncu (3×3).
// Dışa açık imzalar SABİTTİR.
// ŞU AN: yer tutucu (düz zemin + nehir + köprüler).
import type { ThemeId } from '../../shared/types';
import type { IsoCamera } from '../iso/camera';
import { box, cylinder, groundRect, shadow } from '../iso/draw';
import { THEMES } from './palette';
import { ARENA } from '../../shared/rules/data';

/** Tüm sabit arka planı (zemin, şeritler, köprüler, kenar süsleri) ve hareketli nehri çizer. Kuleler dahil DEĞİL. */
export class ArenaBackdrop {
  constructor(readonly theme: ThemeId, readonly cam: IsoCamera, readonly widthPx: number, readonly heightPx: number, readonly dpr: number) {}
  /** Her karede çağrılır. (0,0)-(widthPx,heightPx) CSS pikseli koordinatlarında çizer; ctx dpr ölçeğiyle hazırdır. */
  draw(ctx: CanvasRenderingContext2D, t: number): void {
    const p = THEMES[this.theme], cam = this.cam;
    ctx.fillStyle = p.sky; ctx.fillRect(0, 0, this.widthPx, this.heightPx);
    for (let j = 0; j < ARENA.h; j++) for (let i = 0; i < ARENA.w; i++) {
      const river = j >= ARENA.river.y0 && j < ARENA.river.y1;
      groundRect(ctx, cam, i, j, 1, 1, river ? (Math.sin(t * 2 + i) > 0 ? p.water : p.waterDeep) : ((i + j) % 2 ? p.grassA : p.grassB));
    }
    for (const bx of ARENA.bridges.x) groundRect(ctx, cam, bx - 1, ARENA.river.y0, ARENA.bridges.w, ARENA.river.y1 - ARENA.river.y0, p.wood, '#34222B', 2);
  }
  /** Boyut değiştiğinde bellek temizliği için (önbellek varsa). */
  dispose(): void { /* yer tutucu */ }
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

/**
 * Arena kulesi/kalesi. kind='side': 2×2 taban, orta boy kule. kind='castle': 3×3 taban, büyük kale + kapı.
 * team 0 = mavi bayraklar, 1 = kırmızı. (x,y) kulenin ZEMİN MERKEZİ (dünya koordinatı).
 */
export function drawArenaTower(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: 'side' | 'castle', team: 0 | 1, x: number, y: number, o: TowerDrawOpts): void {
  const p = THEMES[o.theme ?? 'meadow'];
  const s = kind === 'castle' ? 3 : 2;
  shadow(ctx, cam, x, y, s * 0.6, s * 0.6);
  if (o.destroyed) { box(ctx, cam, x - s / 2, y - s / 2, s, s, 0.3, p.stoneDark); return; }
  box(ctx, cam, x - s / 2 + 0.1, y - s / 2 + 0.1, s - 0.2, s - 0.2, kind === 'castle' ? 2.4 : 2.0, p.stone);
  cylinder(ctx, cam, x, y, s * 0.28, kind === 'castle' ? 3.4 : 2.8, team === 0 ? '#4F9FE0' : '#E0584C', { z: kind === 'castle' ? 2.4 : 2.0 });
}
