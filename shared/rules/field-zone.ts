// AÇIK TARLA ALANI — hisar haritasında yalnızca tarlalara ayrılmış sabit 5×5'lik açık arazi (Hay Day düzeni).
// Yapı, dekor ve yürüyen canlılar bu alana giremez; tarla parselleri burada, haritanın üstünde ekilir ve biçilir.
// Saf veri/işlev dosyasıdır: hiçbir şey import etmez (döngüsel bağımlılık çıkmasın), kayda yazmaz.
export interface Rect { x: number; y: number; w: number; d: number }

/** Alan, yapı alanının (2..14) güneydoğu köşesindedir; başlangıç yapılarının hiçbiri buraya düşmez. */
export const FIELD_ZONE: Readonly<Rect> = { x: 9, y: 9, w: 5, d: 5 };
export const FIELD_SLOTS = FIELD_ZONE.w * FIELD_ZONE.d;   // 25 parsel

/** Parsel sırası (alan içi [sütun, satır]). İlk 6 parsel ortada derli toplu 3×2 blok kurar, sonra dışa doğru genişler. */
const ORDER: readonly (readonly [number, number])[] = [
  [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2],
  [1, 3], [2, 3], [3, 3],
  [0, 1], [0, 2], [0, 3], [4, 1], [4, 2], [4, 3],
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0],
  [0, 4], [1, 4], [2, 4], [3, 4], [4, 4],
];

/** `i`. tarlanın sol-üst kare koordinatı (dünya). Alan dışı dizinde null. */
export function fieldCell(i: number): { x: number; y: number } | null {
  const c = Number.isInteger(i) ? ORDER[i] : undefined;
  return c ? { x: FIELD_ZONE.x + c[0], y: FIELD_ZONE.y + c[1] } : null;
}

/** Dünya noktasının (wx, wy) düştüğü tarla dizini; parsel dışındaysa null. */
export function fieldIndexAt(wx: number, wy: number): number | null {
  const cx = Math.floor(wx) - FIELD_ZONE.x, cy = Math.floor(wy) - FIELD_ZONE.y;
  if (cx < 0 || cy < 0 || cx >= FIELD_ZONE.w || cy >= FIELD_ZONE.d) return null;
  const i = ORDER.findIndex(c => c[0] === cx && c[1] === cy);
  return i < 0 ? null : i;
}

/** [x, x+w) × [y, y+d) dikdörtgeni (isteğe bağlı kenar payıyla) tarla alanına değiyor mu? */
export function overlapsFieldZone(x: number, y: number, w = 1, d = 1, margin = 0): boolean {
  const z = FIELD_ZONE;
  return x < z.x + z.w + margin && x + w > z.x - margin && y < z.y + z.d + margin && y + d > z.y - margin;
}

export const FIELD_BLOCKED_REASON = 'Burası tarla alanı; yapı veya dekor kurulamaz.';
