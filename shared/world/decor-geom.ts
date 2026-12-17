// Serbest çiftlik öğelerinin (ağaç, yol, su...) yerleşim yarıçapı ve yapı ayak iziyle çakışma testi.
// Saf ve bağımlılıksız: hem `living-world` (öğe yerleştirme) hem `rules/farm` (yapı yerleştirme) aynı tanımı kullanır.
import type { FarmAssetId } from '../contract/v3';

const TREES: readonly string[] = ['cherry_tree', 'apple_tree', 'peach_tree', 'pear_tree', 'orange_tree', 'plum_tree', 'oak_tree', 'willow_tree'];
const WATER: readonly string[] = ['river', 'waterfall', 'lily_pond', 'duck_pond'];
const SEASONAL: readonly string[] = ['spring_arch', 'summer_lantern', 'autumn_bale', 'winter_lights'];
const PATHS: readonly string[] = ['stone_path', 'dirt_path', 'gravel_path', 'wood_walkway'];

export const TREE_RADIUS = 0.78;
export function farmAssetRadius(id: FarmAssetId): number {
  if (TREES.includes(id)) return TREE_RADIUS;
  if (WATER.includes(id)) return 0.95;
  if (SEASONAL.includes(id)) return 0.55;
  if (PATHS.includes(id)) return 0.3;
  return 0.62;
}

/** Dekor merkezi (dx, dy) ve yarıçapı, ayak izi dikdörtgenine (x, y, w, d) bu kadar yaklaşırsa çakışır sayılır: yarıçap × 0.9. */
export const DECOR_CLEARANCE = 0.9;
export function decorTouchesFootprint(dx: number, dy: number, radius: number, f: { x: number; y: number; w: number; d: number }): boolean {
  const px = Math.min(f.x + f.w, Math.max(f.x, dx)), py = Math.min(f.y + f.d, Math.max(f.y, dy));
  return Math.hypot(dx - px, dy - py) < radius * DECOR_CLEARANCE;
}
