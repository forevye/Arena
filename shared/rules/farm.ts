// Hisar (iç ad: farm) yerleşimi, bina inşa/geliştirme, üretim ve depo kuralları
import type { BuildingDef, BuildingInst, BuildingKind, BuildingLevelDef, SaveData } from '../types';
import { B, BUILDING_MAP, RAID } from './data';

export const def = (kind: BuildingKind): BuildingDef => BUILDING_MAP[kind];
export const levelDef = (kind: BuildingKind, level: number): BuildingLevelDef => {
  const d = BUILDING_MAP[kind];
  return d.levels[Math.min(Math.max(level, 1), d.maxLevel) - 1];
};
export const isProducer = (kind: BuildingKind): boolean => kind === 'goldfield' || kind === 'lab';

export function footprint(b: { kind: BuildingKind; x: number; y: number; rot?: 0 | 1 }): { x: number; y: number; w: number; d: number } {
  const d = BUILDING_MAP[b.kind];
  const rot = b.rot === 1;
  return { x: b.x, y: b.y, w: rot ? d.d : d.w, d: rot ? d.w : d.d };
}

export const BUILD_MIN: number = RAID.buildMin;
export const BUILD_MAX: number = RAID.buildMax;
export const GRID_W: number = RAID.gridW;
export const GRID_H: number = RAID.gridH;

export interface FarmBounds { min: number; max: number }
export const farmBounds = (areaLevel: number = 0): FarmBounds => {
  // Ana üs adası 16×16 çizilir; iki açılabilir halka bu görsel zeminin sınırları içindedir.
  // Daha geniş ülke arazisi, dünya haritasındaki satın alınabilir parsellerle devam eder.
  const level = Math.max(0, Math.min(2, Math.floor(Number.isFinite(areaLevel) ? areaLevel : 0)));
  return { min: BUILD_MIN - level, max: BUILD_MAX + level };
};

export function inBuildArea(x: number, y: number, w: number, d: number, bounds: FarmBounds = farmBounds()): boolean {
  return x >= bounds.min && y >= bounds.min && x + w <= bounds.max && y + d <= bounds.max;
}

export function canPlace(buildings: readonly BuildingInst[], kind: BuildingKind, x: number, y: number, rot: 0 | 1 = 0, ignoreId?: string, bounds: FarmBounds = farmBounds()): { ok: boolean; reason?: string } {
  const f = footprint({ kind, x, y, rot });
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { ok: false, reason: 'Geçersiz konum.' };
  if (!inBuildArea(f.x, f.y, f.w, f.d, bounds)) return { ok: false, reason: 'Yapı alanının dışında.' };
  for (const o of buildings) {
    if (o.id === ignoreId) continue;
    const g = footprint(o);
    if (f.x < g.x + g.w && f.x + f.w > g.x && f.y < g.y + g.d && f.y + f.d > g.y) return { ok: false, reason: 'Başka bir yapıyla çakışıyor.' };
  }
  return { ok: true };
}

/** `canPlace`'in kare kare (ızgara hücresi) sonuçları — yerleştirme önizlemesinde yeşil/kırmızı boyamak için. */
export function placementCells(buildings: readonly BuildingInst[], kind: BuildingKind, x: number, y: number, rot: 0 | 1 = 0, ignoreId?: string, bounds: FarmBounds = farmBounds()): { x: number; y: number; ok: boolean }[] {
  const f = footprint({ kind, x, y, rot });
  const out: { x: number; y: number; ok: boolean }[] = [];
  for (let j = 0; j < f.d; j++) for (let i = 0; i < f.w; i++) {
    const cx = f.x + i, cy = f.y + j;
    let ok = cx >= bounds.min && cy >= bounds.min && cx < bounds.max && cy < bounds.max;
    if (ok) for (const o of buildings) {
      if (o.id === ignoreId) continue;
      const g = footprint(o);
      if (cx >= g.x && cx < g.x + g.w && cy >= g.y && cy < g.y + g.d) { ok = false; break; }
    }
    out.push({ x: cx, y: cy, ok });
  }
  return out;
}

/** Verilen noktaya (varsayılan: yapı alanının ortası) en yakın boş konumu bulur (yeni inşa için). */
export function findFreeSpot(buildings: readonly BuildingInst[], kind: BuildingKind, rot: 0 | 1 = 0, near?: { x: number; y: number }, bounds: FarmBounds = farmBounds()): { x: number; y: number } | null {
  const cx = near ? near.x : (bounds.min + bounds.max) / 2, cy = near ? near.y : (bounds.min + bounds.max) / 2;
  let best: { x: number; y: number; d: number } | null = null;
  for (let y = bounds.min; y < bounds.max; y++) for (let x = bounds.min; x < bounds.max; x++) {
    if (!canPlace(buildings, kind, x, y, rot, undefined, bounds).ok) continue;
    const d = Math.abs(x - cx) + Math.abs(y - cy);
    if (!best || d < best.d) best = { x, y, d };
  }
  return best ? { x: best.x, y: best.y } : null;
}

export const barnLevel = (buildings: readonly BuildingInst[]): number =>
  Math.max(1, ...buildings.filter(b => b.kind === 'barn').map(b => b.level));
export const countKind = (buildings: readonly BuildingInst[], kind: BuildingKind): number => buildings.filter(b => b.kind === kind).length;

export function limitFor(kind: BuildingKind, barnLvl: number): number {
  const lim = BUILDING_MAP.barn.limits?.[kind];
  if (!lim) return 0;
  return lim[Math.min(barnLvl, lim.length) - 1] ?? 0;
}
export function maxLevelFor(kind: BuildingKind, barnLvl: number): number {
  const d = BUILDING_MAP[kind];
  const m = BUILDING_MAP.barn.maxLevelByBarn?.[kind];
  if (!m) return d.maxLevel;
  return Math.min(d.maxLevel, m[Math.min(barnLvl, m.length) - 1] ?? d.maxLevel);
}

export const activeBuilds = (save: Pick<SaveData, 'farm'>): number => save.farm.buildings.filter(b => b.upgrading).length;
export const totalBuilders = (_save?: Pick<SaveData, 'farm'>): number => B.farm.builders;
export const freeBuilders = (save: Pick<SaveData, 'farm'>): number => Math.max(0, totalBuilders(save) - activeBuilds(save));

export const walletCap = (save: Pick<SaveData, 'farm'>): number =>
  B.walletBaseCap + save.farm.buildings.filter(b => b.kind === 'storage' && b.level >= 1).reduce((s, b) => s + (levelDef('storage', b.level).capacity ?? 0), 0);
export const protectedGold = (buildings: readonly BuildingInst[], gold: number): number => {
  const p = buildings.filter(b => b.kind === 'storage' && b.level >= 1).reduce((s, b) => { const l = levelDef('storage', b.level); return s + (l.capacity ?? 0) * (l.protectPct ?? 0) / 100; }, 0);
  return Math.min(gold, Math.round(p));
};

export function syncProduction(b: BuildingInst, now: number): void {
  if (!isProducer(b.kind) || b.level < 1) return;
  const l = levelDef(b.kind, b.level);
  const at = b.prodAt ?? now;
  const hours = Math.max(0, now - at) / 3600000;
  b.stock = Math.min(l.capacity ?? 0, (b.stock ?? 0) + hours * (l.perHour ?? 0));
  b.prodAt = now;
}
export function stored(b: BuildingInst, now: number): number {
  if (!isProducer(b.kind) || b.level < 1) return 0;
  const l = levelDef(b.kind, b.level);
  const hours = Math.max(0, now - (b.prodAt ?? now)) / 3600000;
  return Math.min(l.capacity ?? 0, (b.stock ?? 0) + hours * (l.perHour ?? 0));
}

export interface Result { ok: boolean; reason?: string }

let uid = 0;
export function newBuildingId(save: SaveData): string { return 'b' + (save.farm.nextId++) + '_' + (uid++ % 7); }

export function canBuild(save: SaveData, kind: BuildingKind): Result {
  const barn = barnLevel(save.farm.buildings);
  const lim = limitFor(kind, barn);
  if (lim <= 0) return { ok: false, reason: `${BUILDING_MAP.barn.name} seviyen bu yapı için yetersiz.` };
  if (countKind(save.farm.buildings, kind) >= lim) return { ok: false, reason: `Bu yapıdan en fazla ${lim} adet kurabilirsin.` };
  const l = levelDef(kind, 1);
  if (save.res.gold < l.cost) return { ok: false, reason: 'Yeterli altının yok.' };
  if (l.time > 0 && freeBuilders(save) <= 0) return { ok: false, reason: 'Tüm çıraklar meşgul.' };
  return { ok: true };
}

export function build(save: SaveData, kind: BuildingKind, x: number, y: number, rot: 0 | 1, now: number): Result & { building?: BuildingInst } {
  const c = canBuild(save, kind);
  if (!c.ok) return c;
  const p = canPlace(save.farm.buildings, kind, x, y, rot, undefined, farmBounds(save.farm.areaLevel));
  if (!p.ok) return p;
  const l = levelDef(kind, 1);
  save.res.gold -= l.cost;
  const b: BuildingInst = { id: newBuildingId(save), kind, x, y, level: l.time > 0 ? 0 : 1, rot };
  if (l.time > 0) b.upgrading = { toLevel: 1, startedAt: now, endsAt: now + l.time * 1000 };
  if (isProducer(kind)) { b.prodAt = now; b.stock = 0; }
  save.farm.buildings.push(b);
  return { ok: true, building: b };
}

export interface UpgradeInfo extends Result { toLevel: number; cost: number; time: number; maxed: boolean }
export function upgradeInfo(save: SaveData, id: string): UpgradeInfo {
  const b = save.farm.buildings.find(o => o.id === id);
  const none = { toLevel: 0, cost: 0, time: 0, maxed: false };
  if (!b) return { ok: false, reason: 'Yapı bulunamadı.', ...none };
  if (b.upgrading) return { ok: false, reason: 'Zaten geliştiriliyor.', ...none };
  const barn = barnLevel(save.farm.buildings);
  const maxL = b.kind === 'barn' ? BUILDING_MAP.barn.maxLevel : maxLevelFor(b.kind, barn);
  if (b.level >= BUILDING_MAP[b.kind].maxLevel) return { ok: false, reason: 'En yüksek seviyede.', ...none, maxed: true };
  if (b.level >= maxL) return { ok: false, reason: `Önce ${BUILDING_MAP.barn.name} seviyesini yükselt (seviye ${barn + 1}).`, ...none, toLevel: b.level + 1 };
  const l = levelDef(b.kind, b.level + 1);
  const base = { toLevel: b.level + 1, cost: l.cost, time: l.time, maxed: false };
  if (save.res.gold < l.cost) return { ok: false, reason: 'Yeterli altının yok.', ...base };
  if (l.time > 0 && freeBuilders(save) <= 0) return { ok: false, reason: 'Tüm çıraklar meşgul.', ...base };
  return { ok: true, ...base };
}

export function startUpgrade(save: SaveData, id: string, now: number): UpgradeInfo {
  const info = upgradeInfo(save, id);
  if (!info.ok) return info;
  const b = save.farm.buildings.find(o => o.id === id)!;
  save.res.gold -= info.cost;
  syncProduction(b, now);
  if (info.time <= 0) { b.level = info.toLevel; if (isProducer(b.kind)) { b.prodAt = now; } }
  else b.upgrading = { toLevel: info.toLevel, startedAt: now, endsAt: now + info.time * 1000 };
  return info;
}

/** Süresi dolan inşa/geliştirmeleri tamamlar; biten yapı kimliklerini döndürür. */
export function tickBuildings(save: SaveData, now: number): string[] {
  const done: string[] = [];
  for (const b of save.farm.buildings) {
    if (b.upgrading && b.upgrading.endsAt <= now) {
      const at = b.upgrading.endsAt;
      syncProduction(b, at);
      b.level = b.upgrading.toLevel; b.upgrading = null;
      if (isProducer(b.kind)) { b.prodAt = at; b.stock = b.stock ?? 0; }
      done.push(b.id);
    }
  }
  return done;
}

export const speedUpGems = (endsAt: number, now: number): number =>
  Math.max(1, Math.ceil(Math.max(0, endsAt - now) / 1000 * B.farm.gemPerSec));

export function speedUp(save: SaveData, id: string, now: number): Result & { gems: number } {
  const b = save.farm.buildings.find(o => o.id === id);
  if (!b || !b.upgrading) return { ok: false, reason: 'Hızlandırılacak bir işlem yok.', gems: 0 };
  const gems = speedUpGems(b.upgrading.endsAt, now);
  if (save.res.gems < gems) return { ok: false, reason: 'Yeterli mücevherin yok.', gems };
  save.res.gems -= gems;
  b.upgrading.endsAt = now;
  tickBuildings(save, now);
  return { ok: true, gems };
}

export function moveBuilding(save: SaveData, id: string, x: number, y: number, rot: 0 | 1): Result {
  const b = save.farm.buildings.find(o => o.id === id);
  if (!b) return { ok: false, reason: 'Yapı bulunamadı.' };
  const p = canPlace(save.farm.buildings, b.kind, x, y, rot, id, farmBounds(save.farm.areaLevel));
  if (!p.ok) return p;
  b.x = x; b.y = y; b.rot = rot;
  return { ok: true };
}

export function collect(save: SaveData, id: string, now: number): Result & { gold: number; essence: number } {
  const b = save.farm.buildings.find(o => o.id === id);
  const none = { gold: 0, essence: 0 };
  if (!b || !isProducer(b.kind) || b.level < 1) return { ok: false, reason: 'Toplanacak bir şey yok.', ...none };
  syncProduction(b, now);
  const avail = Math.floor(b.stock ?? 0);
  if (avail < 1) return { ok: false, reason: 'Henüz biriken yok.', ...none };
  if (b.kind === 'goldfield') {
    const space = walletCap(save) - save.res.gold;
    if (space <= 0) return { ok: false, reason: 'Depo dolu! Depoyu geliştir ya da altın harca.', ...none };
    const take = Math.min(avail, space);
    b.stock! -= take; save.res.gold += take; save.stats.goldEarned += take;
    return { ok: true, gold: take, essence: 0 };
  }
  b.stock! -= avail; save.res.essence += avail;
  return { ok: true, gold: 0, essence: avail };
}

/** İlk iki genişletme eski fiyatları korur; devamında maliyet kademeli artar. */
export const FARM_EXPANSION_COSTS = B.farm.expansionCosts;
export interface ExpansionInfo extends Result { currentLevel: number; nextLevel: number; cost: number; maxed: boolean }
export function farmExpansionCost(currentLevel: number): number {
  const level = Math.max(0, Math.floor(currentLevel));
  if (level < FARM_EXPANSION_COSTS.length) return FARM_EXPANSION_COSTS[level];
  return Number.POSITIVE_INFINITY;
}

export function expansionInfo(save: Pick<SaveData, 'farm' | 'res'>): ExpansionInfo {
  const currentLevel = Math.max(0, Math.min(2, Math.floor(save.farm.areaLevel ?? 0)));
  if (currentLevel >= 2) return { ok: false, reason: 'Genişletme sınırına ulaşıldı.', currentLevel, nextLevel: currentLevel, cost: 0, maxed: true };
  const cost = farmExpansionCost(currentLevel);
  if (save.res.gold < cost) return { ok: false, reason: `Genişletmek için ${cost} altın gerekiyor.`, currentLevel, nextLevel: currentLevel + 1, cost, maxed: false };
  return { ok: true, currentLevel, nextLevel: currentLevel + 1, cost, maxed: false };
}

export function expandFarm(save: SaveData): ExpansionInfo {
  const info = expansionInfo(save);
  if (!info.ok) return info;
  save.res.gold -= info.cost;
  save.farm.areaLevel = info.nextLevel;
  return info;
}

export const DECOR_GOLD: Readonly<Record<string, number>> = B.farm.decorRewards;
export const decorReward = (kind: string): number => DECOR_GOLD[kind] ?? 0;

/** Sökülen dekoru kayıt altına alır ve depo sınırını aşmadan altın ödülü verir. */
export function clearDecor(save: SaveData, id: string, kind: string): Result & { gold: number } {
  if (!id || id.length > 64 || !Object.prototype.hasOwnProperty.call(DECOR_GOLD, kind)) return { ok: false, reason: 'Bu dekor sökülemez.', gold: 0 };
  const cleared = save.farm.clearedDecor ?? (save.farm.clearedDecor = []);
  if (cleared.includes(id)) return { ok: false, reason: 'Bu dekor zaten sökülmüş.', gold: 0 };
  cleared.push(id);
  const reward = DECOR_GOLD[kind] ?? 0;
  const gained = Math.max(0, Math.min(reward, walletCap(save) - save.res.gold));
  save.res.gold += gained;
  save.stats.goldEarned += gained;
  return { ok: true, gold: gained };
}

/** Bir sürükleme çizgisindeki çitleri tek işlemde ve kısmi harcama oluşturmadan kurar. */
export function buildFencePath(save: SaveData, cells: readonly { x: number; y: number }[], now: number): Result & { buildings: BuildingInst[] } {
  const unique: { x: number; y: number }[] = [];
  const seen = new Set<string>();
  for (const cell of cells) {
    const key = `${cell.x},${cell.y}`;
    if (!seen.has(key)) { seen.add(key); unique.push(cell); }
  }
  if (!unique.length) return { ok: false, reason: 'Döşenecek çit yok.', buildings: [] };
  const base = canBuild(save, 'fence');
  if (!base.ok) return { ok: false, reason: base.reason, buildings: [] };
  const limit = limitFor('fence', barnLevel(save.farm.buildings));
  if (countKind(save.farm.buildings, 'fence') + unique.length > limit) return { ok: false, reason: `Bu alana en fazla ${limit} çit kurabilirsin.`, buildings: [] };
  const cost = levelDef('fence', 1).cost * unique.length;
  if (save.res.gold < cost) return { ok: false, reason: `Bu çizgi için ${cost} altın gerekiyor.`, buildings: [] };
  const virtual = [...save.farm.buildings];
  const bounds = farmBounds(save.farm.areaLevel);
  for (let i = 0; i < unique.length; i++) {
    const cell = unique[i];
    const check = canPlace(virtual, 'fence', cell.x, cell.y, 0, undefined, bounds);
    if (!check.ok) return { ok: false, reason: check.reason, buildings: [] };
    virtual.push({ id: `preview_${i}`, kind: 'fence', x: cell.x, y: cell.y, level: 1, rot: 0 });
  }
  const buildings: BuildingInst[] = [];
  for (const cell of unique) {
    const result = build(save, 'fence', cell.x, cell.y, 0, now);
    if (!result.ok || !result.building) return { ok: false, reason: result.reason ?? 'Çit kurulamadı.', buildings: [] };
    buildings.push(result.building);
  }
  return { ok: true, buildings };
}

/** Başlangıç hisarı (denge dosyasındaki yerleşimden). */
export function defaultFarm(now: number): { buildings: BuildingInst[]; nextId: number } {
  const buildings: BuildingInst[] = B.farm.startBuildings.map((s, i) => {
    const b: BuildingInst = { id: 'b' + i, kind: s.kind as BuildingKind, x: s.x, y: s.y, level: s.level, rot: 0 };
    if (isProducer(b.kind)) { b.prodAt = now; b.stock = 0; }
    return b;
  });
  return { buildings, nextId: buildings.length };
}
