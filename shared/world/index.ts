// Dünya haritası, arazi genişletme, koruma ve saldırı kuralları.
import type { SaveData } from '../types';
import { BOT_REBUILD_MS, MAX_FIELDS, ensureExt, type LandDevelopment, type Res, type WorldPlot } from '../contract/v3';
import { dayKey } from '../rules/progress';
import { generatedPlot, layoutFor, plotId, toWorldPlot } from './map';

export { WORLD_MIN, WORLD_MAX, BLOCK_SIZE, blockOf, ringOf, plotId } from './map';
const seedOf = (s: SaveData): number => (s.ext?.world.seed ?? s.createdAt) >>> 0;
const lastAttack = (s: SaveData, id: string): number | undefined => s.ext?.world.lastAttackAt[id];
const attacksToday = (s: SaveData, now: number): number => (s.ext && s.ext.world.day === dayKey(now) ? s.ext.world.attacksToday : 0);
const owned = (s: SaveData): string[] => s.ext?.world.ownedLand ?? [];

function leftText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(min / 60), m = min % 60;
  return h > 0 ? `${h} sa ${m} dk` : `${m} dk`;
}

/** Herhangi bir koordinattaki parsel. Eski ilk mahalle düzeni aynen korunur. */
export function worldPlotAt(s: SaveData, gx: number, gy: number, now: number): WorldPlot {
  const id = plotId(gx, gy);
  if (gx === 0 && gy === 0) return { id, gx, gy, kind: 'me', name: s.profile.name, level: s.profile.level, trophies: s.res.trophies };
  if (owned(s).includes(id)) return { id, gx, gy, kind: 'land', name: 'Senin toprağın', level: 0, trophies: 0, development: s.ext?.world.landUse?.[id] };
  const base = layoutFor(seedOf(s)).byId.get(id) ?? generatedPlot(seedOf(s), gx, gy);
  const w = toWorldPlot(base);
  if (base.kind === 'bot') {
    const until = (lastAttack(s, base.id) ?? -Infinity) + BOT_REBUILD_MS;
    if (until > now) w.rebuildUntil = until;
  }
  return w;
}

/** Haritanın yalnızca kamera çevresindeki bölümü üretilir; tüm dünya tek seferde belleğe alınmaz. */
export function worldPlotsAround(s: SaveData, now: number, centerGX: number, centerGY: number, radius = 9): WorldPlot[] {
  const r = Math.max(3, Math.min(30, Math.floor(radius)));
  const cx = Math.floor(centerGX), cy = Math.floor(centerGY), out: WorldPlot[] = [];
  for (let gy = cy - r; gy <= cy + r; gy++) for (let gx = cx - r; gx <= cx + r; gx++) out.push(worldPlotAt(s, gx, gy, now));
  return out;
}

/** İlk alanı ve eski API'yi koruyan 100 parsellerlik başlangıç görünümü. */
export function worldPlots(s: SaveData, now: number): WorldPlot[] {
  const plots = layoutFor(seedOf(s)).plots.map(p => worldPlotAt(s, p.gx, p.gy, now));
  return plots;
}

export const LAND_EXPANSION_BASE_COST = 400;
export const MAX_OWNED_LAND = 10_000;
export function landExpansionCost(s: Pick<SaveData, 'ext' | 'createdAt'>): number {
  const count = s.ext?.world.ownedLand.length ?? 0;
  return Math.min(1_000_000, Math.round(LAND_EXPANSION_BASE_COST * Math.pow(1.15, count) / 10) * 10);
}

/** Yalnızca kendi arazisine dört yönden bitişik boş parsel satın alınabilir. */
export function canClaimLand(s: SaveData, id: string): Res & { cost?: number } {
  const match = /^w(-?\d+)_(-?\d+)$/.exec(id);
  if (!match) return { ok: false, reason: 'Geçersiz arazi.' };
  const gx = Number(match[1]), gy = Number(match[2]);
  if (!Number.isSafeInteger(gx) || !Number.isSafeInteger(gy) || Math.abs(gx) > 1_000_000 || Math.abs(gy) > 1_000_000) return { ok: false, reason: 'Arazi koordinatı geçersiz.' };
  if (owned(s).length >= MAX_OWNED_LAND) return { ok: false, reason: 'Ülkenin kayıtlı arazi sınırına ulaştın.' };
  const plot = worldPlotAt(s, gx, gy, 0);
  if (plot.kind === 'me' || plot.kind === 'land') return { ok: false, reason: 'Bu arazi zaten sana ait.' };
  if (plot.kind !== 'empty') return { ok: false, reason: 'Bir başka ülkenin arazisini satın alamazsın.' };
  const have = new Set(owned(s));
  const adjacent = [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]].some(([x, y]) => (x === 0 && y === 0) || have.has(plotId(x, y)));
  if (!adjacent) return { ok: false, reason: 'Yeni arazi kendi toprağına bitişik olmalı.' };
  const cost = landExpansionCost(s);
  if (s.res.gold < cost) return { ok: false, reason: `${cost} altın gerekiyor.`, cost };
  return { ok: true, cost };
}

export function claimLand(s: SaveData, id: string): Res & { cost?: number } {
  const check = canClaimLand(s, id);
  if (!check.ok) return check;
  const world = ensureExt(s).world;
  if (!world.ownedLand.includes(id)) world.ownedLand.push(id);
  s.res.gold -= check.cost ?? landExpansionCost(s);
  return { ok: true, cost: check.cost };
}

export const PROTECTION_MS = 3 * 24 * 3600 * 1000;
export const PROTECTED_DAILY_ATTACKS = 3;
/** Kalan koruma süresi (ms): kayıt `createdAt`'ten itibaren 3 gün. */
export function protectionLeftMs(s: SaveData, now: number): number {
  return Math.min(PROTECTION_MS, Math.max(0, s.createdAt + PROTECTION_MS - now));
}
export function attacksLeftToday(s: SaveData, now: number): number | null {
  if (protectionLeftMs(s, now) <= 0) return null;
  return Math.max(0, PROTECTED_DAILY_ATTACKS - attacksToday(s, now));
}

export function canAttack(s: SaveData, id: string, now: number): Res {
  const match = /^w(-?\d+)_(-?\d+)$/.exec(id);
  if (!match) return { ok: false, reason: 'Bu parsel haritada yok.' };
  const p = worldPlotAt(s, Number(match[1]), Number(match[2]), now);
  if (p.kind === 'me' || p.kind === 'land') return { ok: false, reason: 'Kendi toprağına saldıramazsın.' };
  if (p.kind !== 'bot') return { ok: false, reason: 'Bu parsel boş; saldırılacak kimse yok.' };
  const at = lastAttack(s, p.id);
  if (at !== undefined && at + BOT_REBUILD_MS > now) return { ok: false, reason: `${p.name} ülkesini yeniden kuruyor. ${leftText(at + BOT_REBUILD_MS - now)} sonra saldırabilirsin.` };
  const left = attacksLeftToday(s, now);
  if (left !== null && left <= 0) return { ok: false, reason: `Koruma sürerken günde en fazla ${PROTECTED_DAILY_ATTACKS} saldırı yapabilirsin. Yarın tekrar dene.` };
  return { ok: true };
}

export function recordAttack(s: SaveData, id: string, now: number): void {
  const match = /^w(-?\d+)_(-?\d+)$/.exec(id);
  if (!match || worldPlotAt(s, Number(match[1]), Number(match[2]), now).kind !== 'bot') return;
  const w = ensureExt(s).world, day = dayKey(now);
  w.attacksToday = (w.day === day ? w.attacksToday : 0) + 1;
  w.day = day;
  w.lastAttackAt[id] = now;
}

/* ── Satın alınan ülke arazisinin işlevsel geliştirilmesi ── */
export const LAND_DEVELOPMENTS: readonly { id: LandDevelopment; name: string; icon: string; cost: number; description: string }[] = [
  { id: 'field', name: 'Tarım Alanı', icon: '🌾', cost: 550, description: 'Çiftliğine 2 yeni ekilebilir tarla parseli ekler.' },
  { id: 'pasture', name: 'Mera', icon: '🐾', cost: 900, description: 'Hayvan kümesi, ahır, ağıl ve arı kovanı kurmanın önünü açar.' },
  { id: 'workshop', name: 'Atölye Bölgesi', icon: '⚙️', cost: 1250, description: 'Her atölye tüm makine ve hayvan üretim sürelerini %2 azaltır.' },
  { id: 'storage', name: 'Depo Bölgesi', icon: '📦', cost: 1000, description: 'Ambar kapasitesine kalıcı +50 ekler.' },
  { id: 'decor', name: 'Kasaba Meydanı', icon: '🏡', cost: 700, description: 'Sipariş ve kervan teslimatlarında %3 ek altın getirir.' },
] as const;
export function landDevelopmentOf(s: SaveData, id: string): LandDevelopment | null {
  return s.ext?.world.landUse?.[id] ?? null;
}
export function landDevelopmentCount(s: SaveData, use: LandDevelopment): number {
  return Object.values(s.ext?.world.landUse ?? {}).filter(v => v === use).length;
}
export function developLand(s: SaveData, id: string, use: LandDevelopment): Res & { cost?: number } {
  const match = /^w(-?\d+)_(-?\d+)$/.exec(id);
  if (!match) return { ok: false, reason: 'Geçersiz arazi.' };
  const plot = worldPlotAt(s, Number(match[1]), Number(match[2]), 0);
  if (plot.kind !== 'land') return { ok: false, reason: 'Yalnızca satın aldığın araziyi geliştirebilirsin.' };
  const ext = ensureExt(s);
  if (ext.world.landUse?.[id]) return { ok: false, reason: 'Bu arazi zaten geliştirilmiş.' };
  const def = LAND_DEVELOPMENTS.find(d => d.id === use);
  if (!def) return { ok: false, reason: 'Bilinmeyen arazi geliştirmesi.' };
  if (s.res.gold < def.cost) return { ok: false, reason: `${def.cost} altın gerekiyor.`, cost: def.cost };
  if (use === 'field' && ext.garden.fields.length + 2 > MAX_FIELDS) return { ok: false, reason: 'Tarla sınırına ulaştın. Başka bir arazi geliştirmesi seç.' };
  s.res.gold -= def.cost;
  (ext.world.landUse ??= {})[id] = use;
  if (use === 'field') { ext.garden.fields.push(null, null); }
  if (use === 'storage') ext.garden.landStorage = Math.min(2000, (ext.garden.landStorage ?? 0) + 50);
  return { ok: true, cost: def.cost };
}
