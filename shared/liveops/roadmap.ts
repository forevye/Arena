// İlerleme yol haritası: oyuncu seviyesi, bölgeler, yapı kilitleri, araştırma, ekin, makine, kahraman.
// Hiçbir kural burada TEKRAR yazılmaz: açılma koşulları mevcut tanımlardan (balans JSON'ları, araştırma listesi,
// limitFor, cropInfo, factories) okunur; bu modül yalnızca "ne zaman, neyle açılır" bilgisini derler.
import type { BuildingKind, SaveData } from '../types';
import { B, BUILDINGS, BUILDING_MAP, CARDS, REGIONS } from '../rules/data';
import { regionIndex } from '../rules/cards';
import { barnLevel } from '../rules/farm';
import { xpForNext } from '../rules/progress';
import { RESEARCH } from '../progression';
import { CROP_IDS, ITEM_NAMES } from '../contract/v3';
import { cropInfo } from '../garden';
import { factories } from '../trade';
import { HEROES } from './defs';
import { ensureLive } from './state';

export type UnlockKind = 'region' | 'building' | 'research' | 'crop' | 'factory' | 'hero';
export interface UnlockItem {
  id: string; kind: UnlockKind; name: string; desc: string;
  /** İnsan okunur koşul: "Seviye 5", "300 kupa", "Lanetli Kale 2. seviye". */
  need: string; unlocked: boolean;
  /** Koşula yaklaşma: have/goal aynı birimdedir. */
  have: number; goal: number;
}
export interface Roadmap {
  level: number; maxLevel: number; xp: number; xpNext: number;
  trophies: number; bestTrophies: number; barn: number;
  region: { id: number; name: string; next: { name: string; minTrophies: number } | null };
  items: UnlockItem[];
  /** Henüz açılmamış, tamamlanmaya en yakın hedef (yoksa null). */
  next: UnlockItem | null;
}

const item = (kind: UnlockKind, id: string, name: string, desc: string, need: string, have: number, goal: number): UnlockItem =>
  ({ id: `${kind}:${id}`, kind, name, desc, need, have, goal, unlocked: have >= goal });

export function roadmapItems(s: SaveData): UnlockItem[] {
  const level = s.profile.level, best = s.res.bestTrophies, barn = barnLevel(s.farm.buildings);
  const out: UnlockItem[] = [];

  for (const r of REGIONS) {
    if (r.id === 1) continue;
    const cards = CARDS.filter(c => c.unlockRegion === r.id).map(c => c.name);
    out.push(item('region', String(r.id), r.name, cards.length ? `${r.desc} Yeni kartlar: ${cards.join(', ')}.` : r.desc, `${r.minTrophies} kupa`, best, r.minTrophies));
  }

  // Yapı kilitleri: Lanetli Kale (barn) tablosundaki limit 0 olan yapılar, limit açıldığı kale seviyesinde açılır.
  const limits = BUILDING_MAP.barn.limits ?? {};
  for (const b of BUILDINGS) {
    const table = limits[b.id as BuildingKind];
    if (!table || table[0] > 0) continue;
    const at = table.findIndex(n => n > 0) + 1;
    if (at < 2) continue;
    out.push(item('building', b.id, b.name, b.desc, `${BUILDING_MAP.barn.name} ${at}. seviye`, barn, at));
  }

  for (const r of RESEARCH) out.push(item('research', r.id, r.name, r.description, `Seviye ${r.level}`, level, r.level));
  for (const id of CROP_IDS) {
    const lv = cropInfo(id).unlockLevel;
    if (lv > 1) out.push(item('crop', id, ITEM_NAMES[id], 'Tarlada yeni ekin.', `Seviye ${lv}`, level, lv));
  }
  for (const f of factories()) out.push(item('factory', f.id, f.name, 'Yeni makine: ham maddeyi değerli ürüne çevirir.', `Seviye ${f.unlockLevel}`, level, f.unlockLevel));
  for (const h of HEROES) out.push(item('hero', h.id, h.name, h.desc, `Seviye ${h.unlock.level}`, level, h.unlock.level));
  return out;
}

/** Hedefe yakınlık: kalan oran en küçük olan; eşitlikte mutlak kalan en az olan. */
export function nextGoal(items: readonly UnlockItem[]): UnlockItem | null {
  let best: UnlockItem | null = null, bestLeft = Infinity, bestAbs = Infinity;
  for (const it of items) {
    if (it.unlocked) continue;
    const left = 1 - it.have / Math.max(1, it.goal), abs = it.goal - it.have;
    if (left < bestLeft - 1e-9 || (Math.abs(left - bestLeft) <= 1e-9 && abs < bestAbs)) { best = it; bestLeft = left; bestAbs = abs; }
  }
  return best;
}

export function roadmap(s: SaveData): Roadmap {
  const items = roadmapItems(s);
  const region = REGIONS.find(r => r.id === regionIndex(s.res.bestTrophies)) ?? REGIONS[0];
  const nextRegion = REGIONS.find(r => r.id === region.id + 1);
  return {
    level: s.profile.level, maxLevel: B.maxPlayerLevel, xp: s.profile.xp, xpNext: s.profile.level >= B.maxPlayerLevel ? 0 : xpForNext(s.profile.level),
    trophies: s.res.trophies, bestTrophies: s.res.bestTrophies, barn: barnLevel(s.farm.buildings),
    region: { id: region.id, name: region.name, next: nextRegion ? { name: nextRegion.name, minTrophies: nextRegion.minTrophies } : null },
    items, next: nextGoal(items),
  };
}

/* ───────────── Tek seferlik "yeni açıldı" bildirimi ───────────── */

const seenKey = (id: string): string => `u:${id}`.slice(0, 40);

/**
 * Yeni açılan ve henüz duyurulmamış içerik. İlk çağrıda (eski kayıt veya yeni oyun) o an açık olanlar
 * SESSİZCE "görüldü" sayılır: güncelleme sonrası oyuncuya geçmişte açtığı her şey için bildirim yağmaz.
 */
export function newUnlocks(s: SaveData): UnlockItem[] {
  const live = ensureLive(s), items = roadmapItems(s);
  if (!live.seen['u:base']) {
    for (const it of items) if (it.unlocked) live.seen[seenKey(it.id)] = true;
    live.seen['u:base'] = true;
    return [];
  }
  return items.filter(it => it.unlocked && !live.seen[seenKey(it.id)]);
}
export function markAnnounced(s: SaveData, items: readonly UnlockItem[]): void {
  const live = ensureLive(s);
  for (const it of items) live.seen[seenKey(it.id)] = true;
}
