// Parsel geometrisi: dünya haritasındaki 1 parsel, hisar ızgarasında 16×16 hücrelik bir kareye karşılık gelir.
//   • (0,0) parseli ana üs adasıdır; hücre koordinatı [0,16)×[0,16).
//   • (gx,gy) parseli [16·gx, 16·gx+16) × [16·gy, 16·gy+16) hücrelerini kaplar. Koordinatlar negatif olabilir.
// Bu dosya saftır (DOM yok, JSON/denge verisi yok): kural katmanı, kayıt temizleyicisi ve arayüz aynı tanımı kullanır.

/** Bir parselin kenar uzunluğu (hücre). Ana üs adası da tam bir parseldir (RAID.gridW = 16). */
export const PLOT_CELLS = 16;
/** |gx|, |gy| için üst sınır: `canClaimLand` ile aynı güvenli aralık (1 milyon parsel = 16 milyon hücre). */
export const WORLD_LIMIT = 1_000_000;

export const plotId = (gx: number, gy: number): string => `w${gx}_${gy}`;

const PLOT_RE = /^w(-?\d+)_(-?\d+)$/;
/** Geçerli parsel kimliğini koordinata çevirir; biçim ya da aralık hatalıysa null. */
export function parsePlotId(id: string): { gx: number; gy: number } | null {
  const m = PLOT_RE.exec(id);
  if (!m) return null;
  const gx = Number(m[1]), gy = Number(m[2]);
  if (!Number.isSafeInteger(gx) || !Number.isSafeInteger(gy) || Math.abs(gx) > WORLD_LIMIT || Math.abs(gy) > WORLD_LIMIT) return null;
  return { gx, gy };
}

/** Hücre (cx, cy) hangi parselde? Negatif koordinatlar da doğru bölünür (Math.floor). */
export const plotOfCell = (cx: number, cy: number): { gx: number; gy: number } =>
  ({ gx: Math.floor(cx / PLOT_CELLS) + 0, gy: Math.floor(cy / PLOT_CELLS) + 0 });   // +0: -0 → 0

/** Parselin sol-üst köşe hücresi. */
export const plotOrigin = (gx: number, gy: number): { x: number; y: number } => ({ x: gx * PLOT_CELLS, y: gy * PLOT_CELLS });

/** Dört yönlü komşular (köşegen komşu YOKTUR): satın alma bitişikliği yalnızca bunlarla sayılır. */
export const plotNeighbors = (gx: number, gy: number): [number, number][] => [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]];

export type LandSet = ReadonlySet<string>;
/** Satın alınmış parsel kimliklerinden hızlı arama kümesi (ana parsel dahil değildir). */
export const landSetOf = (ids: readonly string[] | undefined | null): LandSet => new Set(ids ?? []);

/** (cx, cy) hücresi ana parsel dışında, satın alınmış bir parselin içinde mi? */
export function isLandCell(land: LandSet | undefined, cx: number, cy: number): boolean {
  if (!land || land.size === 0) return false;
  const { gx, gy } = plotOfCell(cx, cy);
  if (gx === 0 && gy === 0) return false;
  return land.has(plotId(gx, gy));
}

/** (gx, gy) parseli, ana parsele ya da satın alınmış bir parsele DÖRT yönden bitişik mi? (köşe teması sayılmaz) */
export function touchesLand(land: LandSet | undefined, gx: number, gy: number): boolean {
  return plotNeighbors(gx, gy).some(([x, y]) => (x === 0 && y === 0) || (land?.has(plotId(x, y)) ?? false));
}

const landCache = new WeakMap<readonly string[], { len: number; set: LandSet }>();
/**
 * `ownedLand` listesinden arama kümesi; liste yalnızca sona eklenerek büyüdüğü için (uzunluk, kimlik) çifti anahtardır.
 * Boş/yok → undefined (arazi yok). Yapı yerleştirme gibi sık çağrılan yollar her seferinde 10 bin elemanlı küme kurmaz.
 */
export function cachedLandSet(ids: readonly string[] | undefined | null): LandSet | undefined {
  if (!ids || ids.length === 0) return undefined;
  const hit = landCache.get(ids);
  if (hit && hit.len === ids.length) return hit.set;
  const set = new Set(ids);
  landCache.set(ids, { len: ids.length, set });
  return set;
}
