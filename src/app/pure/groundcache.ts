// Zemin katmanı önbelleğinin SAF mantığı: kaydırma önbellekteki bitmap'i kaydırarak çizer, yeniden çizim yalnızca gerektiğinde olur.
// (DOM yok; `npm test` ile sınanır.)

export interface LayerState { scale: number; ox: number; oy: number; w: number; h: number; margin: number; sig: string }
export interface CamLike { scale: number; ox: number; oy: number }

/** Önbellekteki bitmap, şu anki kamerayla ekranı tamamen örtüyor mu? Örtmüyorsa (ya da imza/ölçek değiştiyse) yeniden çizilir. */
export function layerCovers(c: LayerState | null, cam: CamLike, w: number, h: number, sig: string): boolean {
  if (!c || c.sig !== sig || c.w !== w || c.h !== h) return false;
  if (Math.abs(c.scale - cam.scale) > 1e-6) return false;
  const dx = cam.ox - c.ox, dy = cam.oy - c.oy;
  return Math.abs(dx) <= c.margin * 0.85 && Math.abs(dy) <= c.margin * 0.85;
}

/** Bitmap'in ekrandaki sol-üst köşesi (bitmap, `-margin` ofsetiyle çizildi). */
export function layerOrigin(c: LayerState, cam: CamLike): { x: number; y: number } {
  return { x: -c.margin + (cam.ox - c.ox), y: -c.margin + (cam.oy - c.oy) };
}

/** Kenar payı: ekran boyutuna göre, çok büyük bitmap oluşturmamak için üst sınırlı. */
export const layerMargin = (w: number, h: number): number => Math.round(Math.min(220, Math.max(96, Math.min(w, h) * 0.32)));

/**
 * Yakınlaştırma sırasında yeniden çizmeden önce önbelleği ölçekle gerdirmek için kesin eşleme: eski bitmap noktası → yeni ekran noktası.
 * Sabit nokta (fx, fy) ekranda yerinde kalır. Dönen `k` yeni/eski ölçek oranıdır.
 */
export function stretchRect(c: LayerState, newScale: number, newOx: number, newOy: number): { x: number; y: number; w: number; h: number; k: number } {
  const k = newScale / c.scale;
  // Dünya noktası P: ekran = o + P*scale (izometrik doğrusal). Eski ekran konumu S0 = O0 + P*s0 → S1 = O1 + (s1/s0)(S0 - O0).
  const x0 = -c.margin, y0 = -c.margin;
  return { x: newOx + k * (x0 - c.ox), y: newOy + k * (y0 - c.oy), w: (c.w + 2 * c.margin) * k, h: (c.h + 2 * c.margin) * k, k };
}
