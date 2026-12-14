// YAŞAYAN ARAZİ — tüm sayılar burada (kural dosyalarına dokunmaz; yalnızca görünüm). Birimler: ızgara karesi, saniye.
export type LifeQuality = 'low' | 'medium' | 'high';

export const LIFE = {
  maxTroops: 10,
  /** Hiçbir canlı iki karenin içine girmeden önce bu kadar uzakta durmaya çalışır. */
  separation: 0.5,
  troop: {
    speed: 1.0, idleMin: 1.4, idleMax: 4.2, wanderRadius: 4.5,
    walkChance: 0.55, drillChance: 0.3,           // kalan olasılık: yerinde bekle
    swingsMin: 2, swingsMax: 3, swingSec: 0.8, drillPause: 0.35,
    height: 1.25,                                  // dünya birimi (animalScale ile çarpılır)
  },
  worker: {
    speed: 1.35, hammerSec: 0.9, hitAt: 0.55, height: 1.0, idleMin: 2.5, idleMax: 6, wanderRadius: 2, homeRadius: 2.5,
  },
  crow: {
    speed: 3.2, perchMin: 4, perchMax: 10, scareRadius: 1.3, arc: 1.5, height: 0.42, roofChance: 0.4, minFlySec: 0.7,
  },
  firefly: { radius: 0.8, speed: 0.35, height: 0.35 },
  react: { sec: 0.6, jump: 0.5 },
  spark: { life: 0.3, speed: 1.6, gravity: 5 },
  quality: {
    low: { crows: 1, fireflies: 0, sparks: 2 },
    medium: { crows: 2, fireflies: 6, sparks: 3 },
    high: { crows: 3, fireflies: 12, sparks: 4 },
  } satisfies Record<LifeQuality, { crows: number; fireflies: number; sparks: number }>,
} as const;

/** Ayar ('auto' dahil) → sahne kalitesi. */
export const lifeQuality = (q: 'auto' | 'low' | 'medium' | 'high' | undefined): LifeQuality => (q === 'low' ? 'low' : q === 'high' ? 'high' : 'medium');

export const TROOP_LINES = ['Emrine hazırım!', 'Kılıcım keskin!', 'Zafer yakın!', 'Nöbetteyim!'] as const;
export const WORKER_LINES = ['İş başında!', 'Çekiç ağır, tahta eğri!', 'Az kaldı!', 'Bir de ben yapayım...'] as const;
export const CROW_LINES = ['Graaak!', 'Kraa!', 'Kaaar!'] as const;
