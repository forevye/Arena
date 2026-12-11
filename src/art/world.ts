// ÇİFTLİK DÜNYASI SANATI (izometrik: yaw 45°, elev 30°) — ajan B1 bu dosyayı (ve isterse src/art/world/ klasörünü) doldurur.
// Dışa açık imzalar SABİTTİR. Çiftlik ekranı ve Baskın görünümü bunları kullanır.
// ŞU AN: yer tutucu (basit kutular). src/iso/draw.ts ilkelleri hazırdır.
import type { BuildingKind, ThemeId } from '../../shared/types';
import { BUILDING_MAP } from '../../shared/rules/data';
import type { IsoCamera } from '../iso/camera';
import { box, groundRect, shadow } from '../iso/draw';
import { THEMES } from './palette';

export type BuildingState = 'normal' | 'constructing' | 'ruined';

export interface BuildingDrawOpts {
  /** Mevcut seviye (1..). İnşaat sırasında hedef seviye değil, tamamlanmış seviye (0 olabilir) verilir. */
  level: number;
  rot?: 0 | 1;
  /** Animasyon zamanı (saniye) */
  t?: number;
  state?: BuildingState;
  /** state='constructing' için 0..1 ilerleme: iskele + yarım yapı */
  progress?: number;
  /** 0..1 can oranı (hasar: çatlak/duman); yalnızca Baskın'da verilir */
  hp01?: number;
  /** Vuruş parlaması 0..1 */
  hit?: number;
  /** Seçili (parlayan çerçeve) */
  selected?: boolean;
  theme?: ThemeId;
  /** Çit için komşular: hangi yönlerde çit var (dünya ekseninde +x,-x,+y,-y) */
  fence?: { px: boolean; nx: boolean; py: boolean; ny: boolean };
  /** Üretim binası için dolu oranı 0..1 (altın tarlası: buğday olgunluğu, laboratuvar: kaynayan kazan) */
  fill?: number;
}

/** Yapı dünya koordinatında (x,y) = sol-üst karesi, footprint BUILDING_MAP[kind].w × d (rot=1 ise yer değiştirir). */
export function drawBuilding(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: BuildingKind, x: number, y: number, o: BuildingDrawOpts): void {
  const d = BUILDING_MAP[kind];
  const w = o.rot === 1 ? d.d : d.w, dd = o.rot === 1 ? d.w : d.d;
  shadow(ctx, cam, x + w / 2, y + dd / 2, w * 0.6, dd * 0.6);
  const p = THEMES[o.theme ?? 'meadow'];
  box(ctx, cam, x + 0.1, y + 0.1, w - 0.2, dd - 0.2, 0.8 + o.level * 0.15, p.wood);
}

/** Yapının dünya birimi cinsinden yaklaşık yüksekliği (balon/ikon yerleştirmek için). */
export function buildingHeight(kind: BuildingKind, level: number): number {
  return (kind === 'tower' ? 3.2 : kind === 'barn' ? 2.4 : kind === 'fence' ? 0.7 : 1.6) + level * 0.05;
}

export type SceneryKind =
  | 'tree' | 'pine' | 'bush' | 'rock' | 'flowers' | 'haystack' | 'pond' | 'mushroom' | 'snowman' | 'sign' | 'lamp' | 'crate' | 'stump' | 'banner';
export interface SceneryItem { kind: SceneryKind; x: number; y: number; s?: number; v?: number }

export function drawScenery(ctx: CanvasRenderingContext2D, cam: IsoCamera, item: SceneryItem, theme: ThemeId, t: number): void {
  const p = THEMES[theme];
  void t;
  shadow(ctx, cam, item.x, item.y, 0.4, 0.4);
  box(ctx, cam, item.x - 0.25, item.y - 0.25, 0.5, 0.5, 0.8 * (item.s ?? 1), p.leaf);
}

/** Yapı alanının (2..14) dışına ve kenarlarına dağıtılan dekor. Aynı (theme, seed) her zaman aynı listeyi verir. */
export function makeFarmDecor(theme: ThemeId, seed: number): SceneryItem[] {
  void theme; void seed;
  return [];
}

/** 16×16 çiftlik zemini: çim, patikalar, kenar etekleri. Her kare çizilir (kameraya göre). */
export function drawFarmGround(ctx: CanvasRenderingContext2D, cam: IsoCamera, theme: ThemeId, gridW: number, gridH: number, t: number): void {
  void t;
  const p = THEMES[theme];
  for (let j = 0; j < gridH; j++) for (let i = 0; i < gridW; i++) groundRect(ctx, cam, i, j, 1, 1, (i + j) % 2 ? p.grassA : p.grassB);
}
