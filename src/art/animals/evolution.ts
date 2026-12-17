// BİRLİK GÖRSEL EVRİMİ — kart seviyesi (1–8) arttıkça karakterlerin dış görünüşü gelişir.
// Yalnızca GÖRSEL: oyun dengesi, kayıt ve savaş kuralları buraya girmez. Tek seviye kaynağı kartın gerçek seviyesidir
// (shared/rules/cards.ts → levelOf / sim birimindeki `level`); bu modül yalnızca onu görsel kademeye çevirir.
//
// Çalışma biçimi: seviye 1 = taban çizim (eski çağrılar aynen çalışır). Seviye ≥ 2 için taban `UnitDef` kopyalanır; her parçanın
// boyayıcısı "arka katman → taban boya → ön katman" olarak sarılır, boyanan alan (bb) gerekirse genişler. Sonuç `lv` ile işaretlenir,
// böylece bake önbelleği (rig.ts) farklı seviyeleri karıştırmaz. Kopyalar bellekte tutulur (kimlik@seviye başına bir kez).
import type { BB } from './kit';
import type { PartDef, Slot, UnitDef } from './rig';
import type { LevelBB, UnitEvo, UnlockTable } from './evo/types';
import { EVOS } from './evo';

export const MIN_VISUAL_LEVEL = 1;
export const MAX_VISUAL_LEVEL = 8;
export type { UnitEvo, UnlockTable, LevelBB, EvoPaint } from './evo/types';

/** Her türlü girdiyi 1–8 tam sayıya çevirir (NaN, Infinity, 0, negatif, kesirli, metin güvenli). */
export function clampVisualLevel(n: unknown): number {
  const x = typeof n === 'number' ? n : typeof n === 'string' ? Number(n) : NaN;
  if (!Number.isFinite(x)) return MIN_VISUAL_LEVEL;
  return Math.min(MAX_VISUAL_LEVEL, Math.max(MIN_VISUAL_LEVEL, Math.round(x)));
}

/** Görsel aşama adları (karttaki seviye ile birlikte gösterilebilir). */
export const EVO_TIER_NAMES: readonly string[] = ['Acemi', 'Güçlendirilmiş', 'Tecrübeli', 'Seçkin', 'Usta', 'Destansı', 'Efsanevi', 'Şampiyon'];
export const evoTierName = (level: unknown): string => EVO_TIER_NAMES[clampVisualLevel(level) - 1];
/** Büyük görsel eşikler: seviye 4 (seçkin evrim) ve 8 (şampiyon). */
export const isMajorEvoLevel = (level: unknown): boolean => { const l = clampVisualLevel(level); return l === 4 || l === 8; };

const union = (a: BB, b: BB): BB => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const grown = (base: BB, list: LevelBB | undefined, lv: number): BB => {
  let r = base;
  if (list) for (const [min, bb] of list) if (lv >= min) r = union(r, bb);
  return r;
};

const cache = new Map<string, UnitDef>();
/** Taban birimi `level` kademesine evriltir. Seviye 1 (ya da tanımsız evrim) → taban nesnenin kendisi. */
export function evolveUnit(base: UnitDef, level: unknown): UnitDef {
  const lv = clampVisualLevel(level);
  const evo = EVOS[base.id];
  if (lv <= 1 || !evo) return base;
  const key = base.id + '@' + lv, hit = cache.get(key);
  if (hit) return hit;
  const parts: Partial<Record<Slot, PartDef>> = {};
  for (const slot of base.order) {
    const bp = base.parts[slot]; if (!bp) continue;
    const under = evo.under?.[slot], over = evo.over?.[slot];
    parts[slot] = {
      ...bp,
      bb: grown(bp.bb, evo.grow?.[slot], lv),
      paint: under || over ? (c, v) => { under?.(c, lv, v); bp.paint(c, v); over?.(c, lv, v); } : bp.paint,
    };
  }
  let portrait = base.portrait;
  if (evo.portrait) for (const [min, p] of evo.portrait) if (lv >= min) portrait = p;
  const baseLive = base.live, evoLive = evo.live;
  const def: UnitDef = {
    ...base, lv, parts, bounds: grown(base.bounds, evo.bounds, lv), portrait,
    live: baseLive || evoLive ? L => { baseLive?.(L); if (evoLive) { L.base(); evoLive(L, lv); } } : undefined,
  };
  cache.set(key, def);
  return def;
}

/** Bu seviyede YENİ açılan görsel parçaların adları (seviye 1 ve bilinmeyen birlik → boş). Seviye atlama bildirimi için. */
export function evolutionUnlocks(id: string, level: unknown): readonly string[] {
  const lv = clampVisualLevel(level), evo = EVOS[id];
  return evo && lv >= 2 ? evo.unlocks[lv as 2 | 3 | 4 | 5 | 6 | 7 | 8] : [];
}
/** `from` (hariç) ile `to` (dahil) arasındaki tüm yeni parçalar (birden çok seviye atlanmışsa). */
export function evolutionUnlocksBetween(id: string, from: unknown, to: unknown): string[] {
  const a = clampVisualLevel(from), b = clampVisualLevel(to), out: string[] = [];
  for (let l = a + 1; l <= b; l++) out.push(...evolutionUnlocks(id, l));
  return out;
}
