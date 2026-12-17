// Görsel evrim tanımlarının ortak tipleri. YALNIZCA görsel veri içerir: oyun ekonomisi, istatistik veya savaş kuralı buraya girmez.
import type { BB, C } from '../kit';
import type { Live, Slot } from '../rig';

/** Parçanın boyanan alanını seviyeye göre genişletir: [en düşük seviye, ek alan]. Tüm uygun girdilerin birleşimi alınır. */
export type LevelBB = ReadonlyArray<readonly [number, BB]>;
/** Bir parça için evrim katmanı: `lv` (2–8) ve baş ifadesi / ön el varyantı `v` ile çağrılır. Tasarım uzayı taban çizimle aynıdır. */
export type EvoPaint = (c: C, lv: number, v: number) => void;
/** Seviye başına açılan yeni görsel parçaların adları (UI: "Yeni miğfer", "Rünlü kalkan"…). */
export type UnlockTable = Readonly<Record<2 | 3 | 4 | 5 | 6 | 7 | 8, readonly string[]>>;

export interface UnitEvo {
  /** Taban parçanın ARKASINA boyanır (örn. silah ışıması, arka pelerin katmanı). */
  under?: Partial<Record<Slot, EvoPaint>>;
  /** Taban parçanın ÜZERİNE boyanır (zırh plakası, rozet, rün…). */
  over?: Partial<Record<Slot, EvoPaint>>;
  /** Yeni katmanların taşabileceği alan (bake kırpılmasın diye). */
  grow?: Partial<Record<Slot, LevelBB>>;
  /** Kart kadrajı: dinlenme silueti sınırının seviyeye göre genişlemesi. */
  bounds?: LevelBB;
  /** Portre kırpması [merkez x, y, yarı-genişlik]; en yüksek uygun seviyenin girdisi geçerlidir. */
  portrait?: ReadonlyArray<readonly [number, readonly [number, number, number]]>;
  /** Kare başına çizilen küçük ışık/parçacık katmanı (seviye 6+). Düşük kalitede sadeleşir (bkz. fx.ts). */
  live?: (L: Live, lv: number) => void;
  unlocks: UnlockTable;
}
