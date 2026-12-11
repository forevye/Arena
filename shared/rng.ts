// Tohumlu rastgele sayı üretici — savaş simülasyonu ve ödül hesapları tekrar üretilebilir olsun diye.
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rngInt = (r: Rng, min: number, max: number): number => min + Math.floor(r() * (max - min + 1));
export const rngRange = (r: Rng, min: number, max: number): number => min + r() * (max - min);
export const pick = <T>(r: Rng, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];
export function shuffle<T>(r: Rng, arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function weighted<T>(r: Rng, items: readonly { w: number; v: T }[]): T {
  let total = 0; for (const it of items) total += it.w;
  let x = r() * total;
  for (const it of items) { x -= it.w; if (x < 0) return it.v; }
  return items[items.length - 1].v;
}
export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
