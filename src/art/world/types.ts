// Dünya sanatı ortak tipleri. Dışa açık olanlar `src/art/world.ts` üzerinden yeniden dışa aktarılır (imzalar SABİTTİR).
import type { ThemeId } from '../../../shared/types';
import type { FarmSeason, WorldStyle } from '../../../shared/contract/v3';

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
  /** 0..1 can oranı (hasar: çatlak/duman/yangın); yalnızca Baskın'da verilir */
  hp01?: number;
  /** Vuruş parlaması 0..1 */
  hit?: number;
  /** Seçili (parlayan çerçeve) */
  selected?: boolean;
  theme?: ThemeId;
  style?: WorldStyle;
  season?: FarmSeason;
  /** Duvar (fence) için komşular: hangi yönlerde duvar var (dünya ekseninde +x,-x,+y,-y) */
  fence?: { px: boolean; nx: boolean; py: boolean; ny: boolean };
  /** Üretim binası için dolu oranı 0..1 (Altın Madeni: cevher/altın doluluğu, Rün Laboratuvarı: kaynayan kazan) */
  fill?: number;
}

/** Dekor türü kimlikleri kayıt/denge dosyasında (dekor ödülleri) geçtiği için SABİTTİR; görünümleri Gotik'tir. */
export type SceneryKind =
  | 'tree' | 'pine' | 'bush' | 'rock' | 'flowers' | 'haystack' | 'pond' | 'mushroom' | 'snowman' | 'sign' | 'lamp' | 'crate' | 'stump' | 'banner'
  | 'cherry_tree' | 'apple_tree' | 'peach_tree' | 'pear_tree' | 'orange_tree' | 'plum_tree' | 'oak_tree' | 'willow_tree'
  | 'flower_bed' | 'lavender_bed' | 'river' | 'waterfall' | 'wood_bridge' | 'stone_bridge' | 'watermill' | 'lily_pond' | 'duck_pond' | 'fountain' | 'fishing_pier'
  | 'stone_path' | 'dirt_path' | 'gravel_path' | 'wood_walkway'
  | 'spring_arch' | 'summer_lantern' | 'autumn_bale' | 'winter_lights';
export interface SceneryItem { id?: string; kind: SceneryKind; x: number; y: number; s?: number; v?: number; rot?: 0 | 1; links?: { n: boolean; e: boolean; s: boolean; w: boolean } }
