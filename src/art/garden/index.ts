// SAHİBİ: HESAP 07. Bahçe sanatı: 5 bitki × 3 aşama (`drawCrop`) ve 14 eşya ikonu (`itemIconUrl`). İmzalar SABİTTİR. (cx, cy) = taban orta noktası.
import type { CropId, ItemId } from '../../../shared/contract/v3';
import { paintCrop } from './crops';
import { ICON_SIZE, paintItemIcon } from './items';

export function drawCrop(ctx: CanvasRenderingContext2D, crop: CropId, stage: 0 | 1 | 2, cx: number, cy: number, size: number): void {
  paintCrop(ctx, crop, stage, cx, cy, size);
}

/** Eşya ikonu için 64×64 PNG veri adresi (ilk çağrıda bir kez çizilir, sonra önbellekten gelir). DOM yoksa '' döner. */
const urlCache = new Map<ItemId, string>();
export function itemIconUrl(id: ItemId): string {
  const hit = urlCache.get(id);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';
  let url = '';
  try {
    const cv = document.createElement('canvas');
    cv.width = ICON_SIZE; cv.height = ICON_SIZE;
    const ctx = cv.getContext('2d');
    if (ctx) { paintItemIcon(ctx, id, ICON_SIZE); url = cv.toDataURL('image/png'); }
  } catch { url = ''; }
  if (url) urlCache.set(id, url);
  return url;
}
export { paintItemIcon, ICON_SIZE } from './items';
