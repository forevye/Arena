// Akıcılık bekçisi: kare süresini ölçer; Grafik kalitesi "Otomatik" iken cihaza göre low/medium/high seçer.
// DOM'suz ve saf: testte `reportFrame(ms, t)` ile sürülür. Yalnızca görünüm kalitesini etkiler, oyun kurallarına dokunmaz.
export type PerfTier = 'low' | 'medium' | 'high';

const ORDER: readonly PerfTier[] = ['low', 'medium', 'high'];
export const PERF = {
  /** Bundan uzun kareler (sekme değişimi, kilit ekranı) ölçüme girmez. */
  ignoreOverMs: 250,
  /** Ortalama kare süresi bunun üstündeyse (≈38 fps altı) kalite düşer. */
  slowMs: 26,
  /** Bunun altındaysa (≈52 fps üstü) kalite yükselebilir. */
  fastMs: 19,
  /** Değerlendirme aralığı; art arda kaç değerlendirme kötü/iyi olunca karar verilir. */
  checkEveryMs: 1000, downAfter: 3, upAfter: 12,
  /** Her değişiklikten sonra en az bu kadar bekle (titreşimi önler). */
  cooldownMs: 6000,
} as const;

let ema = 16.7, tier: PerfTier = 'medium', lastCheck = 0, lastChange = -Infinity, slow = 0, fast = 0;

export function resetPerf(start: PerfTier = 'medium'): void { ema = 16.7; tier = start; lastCheck = 0; lastChange = -Infinity; slow = 0; fast = 0; }
export const perfTier = (): PerfTier => tier;
export const perfFrameMs = (): number => ema;

/** Her çizim karesinde çağrılır. `ms`: önceki kareden bu yana geçen süre, `t`: saat (ms). */
export function reportFrame(ms: number, t: number): void {
  if (!(ms > 0) || ms > PERF.ignoreOverMs) return;
  ema += (ms - ema) * 0.05;
  if (t - lastCheck < PERF.checkEveryMs) return;
  lastCheck = t;
  if (ema > PERF.slowMs) { slow++; fast = 0; } else if (ema < PERF.fastMs) { fast++; slow = 0; } else { slow = 0; fast = 0; }
  if (t - lastChange < PERF.cooldownMs) return;
  const i = ORDER.indexOf(tier);
  if (slow >= PERF.downAfter && i > 0) { tier = ORDER[i - 1]; lastChange = t; slow = 0; }
  else if (fast >= PERF.upAfter && i < ORDER.length - 1) { tier = ORDER[i + 1]; lastChange = t; fast = 0; }
}

/** Ayar ('auto' dahil) → çizim kalitesi. 'auto' ölçülen cihaz hızına göre değişir. */
export const resolveQuality = (q: 'auto' | 'low' | 'medium' | 'high' | undefined): PerfTier =>
  q === 'low' || q === 'medium' || q === 'high' ? q : tier;
