// HESAP 04 — Pazar ekranının SAF görünüm modeli. Kayıt okur, ASLA değiştirmez; DOM bilmez (testlenebilir).
// Kurallar shared/trade içindedir; burada yalnızca "ekranda ne görünecek" hesaplanır.
import type { SaveData } from '../../../shared/types';
import {
  ITEM_IDS, ITEM_NAMES, defaultExt,
  type Caravan, type FactoryInfo, type ItemId, type Job, type Order, type StallSlot, type TradeState,
} from '../../../shared/contract/v3';
import { factories as ruleFactories, priceRange as rulePriceRange } from '../../../shared/trade';
import { gardenOf } from '../garden/model';

export interface TradeDeps {
  factories: () => readonly FactoryInfo[];
  priceRange: (item: ItemId) => { min: number; max: number };
}
export const TRADE_DEPS: TradeDeps = { factories: ruleFactories, priceRange: rulePriceRange };

/** Kaydı değiştirmeden ticaret durumunu verir (ext yoksa varsayılan görünür). */
export const tradeOf = (s: SaveData): TradeState => s.ext?.trade ?? defaultExt().trade;
const have = (s: SaveData, id: ItemId): number => gardenOf(s).inventory[id] ?? 0;

export interface NeedLine { item: ItemId; name: string; need: number; have: number; ok: boolean }
export function needLines(s: SaveData, need: Partial<Record<ItemId, number>>): NeedLine[] {
  const out: NeedLine[] = [];
  for (const id of ITEM_IDS) {
    const n = need[id];
    if (!n || n <= 0) continue;
    const h = have(s, id);
    out.push({ item: id, name: ITEM_NAMES[id], need: n, have: h, ok: h >= n });
  }
  return out;
}
const allOk = (lines: readonly NeedLine[]): boolean => lines.length > 0 && lines.every(l => l.ok);

/* ── üretim ── */
export interface JobView { job: Job; ready: boolean; remainingMs: number }
export interface FactoryView {
  info: FactoryInfo; locked: boolean; lines: NeedLine[]; canStart: boolean; jobs: JobView[];
}
export function factoryViews(s: SaveData, now: number, deps: TradeDeps = TRADE_DEPS): FactoryView[] {
  const jobs = tradeOf(s).jobs;
  return deps.factories().map(info => {
    const lines = needLines(s, info.input);
    const locked = s.profile.level < info.unlockLevel;
    return {
      info, locked, lines, canStart: !locked && allOk(lines),
      jobs: jobs.filter(j => j.factory === info.id).map(job => ({ job, ready: job.readyAt <= now, remainingMs: Math.max(0, job.readyAt - now) })),
    };
  });
}

/* ── sipariş panosu ── */
export interface OrderView { order: Order; lines: NeedLine[]; canFulfill: boolean }
export const orderView = (s: SaveData, order: Order): OrderView => { const lines = needLines(s, order.need); return { order, lines, canFulfill: allOk(lines) }; };
export const orderViews = (s: SaveData): OrderView[] => tradeOf(s).orders.map(o => orderView(s, o));

/* ── tezgâh ── */
export type StallState = 'empty' | 'listed' | 'sold';
export interface StallView { index: number; state: StallState; slot: StallSlot | null; total: number; remainingMs: number | null }
/**
 * `soldAt` iki biçimde okunabilir: gelecekteki satış anı ya da gerçekleşmiş satış anı.
 * İkisi de desteklenir: soldAt > 0 ve geçmişteyse SATILDI; gelecekteyse kalan süre vardır; 0 ise satışta.
 */
export function stallViews(s: SaveData, now: number): StallView[] {
  return tradeOf(s).stall.map((slot, index): StallView => {
    if (!slot) return { index, state: 'empty', slot: null, total: 0, remainingMs: null };
    const sold = slot.soldAt > 0 && slot.soldAt <= now;
    return { index, state: sold ? 'sold' : 'listed', slot, total: slot.qty * slot.price, remainingMs: !sold && slot.soldAt > now ? slot.soldAt - now : null };
  });
}
export interface Sellable { id: ItemId; name: string; n: number }
export const sellableItems = (s: SaveData): Sellable[] => ITEM_IDS.filter(id => have(s, id) > 0).map(id => ({ id, name: ITEM_NAMES[id], n: have(s, id) }));
export const clampInt = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));
export function clampPrice(item: ItemId, price: number, deps: TradeDeps = TRADE_DEPS): number {
  const r = deps.priceRange(item);
  return clampInt(price, r.min, Math.max(r.min, r.max));
}
export const listingTotal = (qty: number, price: number): number => Math.max(0, Math.round(qty)) * Math.max(0, Math.round(price));

/* ── kervan ── */
export interface CaravanView { caravan: Caravan; lines: NeedLine[]; canFulfill: boolean; remainingMs: number; expired: boolean }
export function caravanView(s: SaveData, now: number): CaravanView | null {
  const c = tradeOf(s).caravan;
  if (!c) return null;
  const lines = needLines(s, c.order.need);
  const expired = c.endsAt <= now;
  return { caravan: c, lines, canFulfill: !expired && allOk(lines), remainingMs: Math.max(0, c.endsAt - now), expired };
}

/**
 * Ticaret kaydında zamanla değişebilecek bir sonraki an (ms) — `refreshTrade` yalnızca o an gelince çağrılır, böylece
 * ekran her saniye kaydı boşuna yazmaz. Bilinen bir an yoksa null.
 */
export function nextTradeEvent(t: TradeState, now: number): number | null {
  let next = Infinity;
  const see = (at: number): void => { if (at > now && at < next) next = at; };
  for (const j of t.jobs) see(j.readyAt);
  for (const sl of t.stall) if (sl) see(sl.soldAt);
  if (t.caravan) see(t.caravan.endsAt);
  return next === Infinity ? null : next;
}
/** Kayıtta zaten gelmiş ama işlenmemiş bir şey olabilir mi (süresi dolan kervan, boş pano, boş kervan)? */
export const tradeNeedsRefresh = (t: TradeState, now: number): boolean =>
  t.orders.length === 0 || t.caravan === null || t.caravan.endsAt <= now;
