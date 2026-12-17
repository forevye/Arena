// Canlı işlemler KAYIT DURUMU (SaveData.live). Alan isteğe bağlıdır: eski kayıtlarda yoktur ve
// güvenli varsayılanlarla oluşturulur; bu yüzden CONTENT_REV artırmak gerekmez.
// cleanLive her şeyi doğrular: bozuk, şişirilmiş veya bilinmeyen veri ödül/ilerleme üretemez.
import type { ChestType, SaveData } from '../types';
import { WEEKLY_COUNT, GAME_EVENTS, ACH_LINE_MAP, EVENT_MAP, HERO_MAP, HERO_MAX_LEVEL, LIVE_LIMITS, WEEKLY_POOL, type GameEvent } from './defs';
import { DAY_MS, MAX_TIME, type ClockState } from './time';

export interface LiveQuest { id: string; progress: number; claimed: boolean }
export interface LiveEventState { period: string; progress: Record<string, number>; claimed: boolean }

export type BattleMode = 'arena' | 'raid' | 'defense';
export type BattleOutcome = 'win' | 'lose' | 'draw';
/** Savaş geçmişi kaydı: yalnızca oyunun kendi hesapladığı sonuçlar; kişisel veri yoktur (rakip = oyun içi bot adı). */
export interface BattleRecord {
  id: string; t: number; mode: BattleMode; outcome: BattleOutcome;
  stars: number; destruction: number; towers: number; lostTowers: number;
  opponent: string; oppLevel: number; oppTrophies: number;
  trophies: number; gold: number; xp: number; chest?: ChestType; durationSec: number; hero?: string;
}

export interface LiveHero { lv: number }
export interface LiveState {
  v: 1;
  clock: ClockState;
  weekly: { week: string; list: LiveQuest[] };
  /** Ömür boyu sayaçlar (olay adı → toplam). Başarım hatları bunlardan ve kayıttan türetilir. */
  counters: Partial<Record<GameEvent, number>>;
  /** Başarım hattı → alınmış kademe sayısı (her kademe yalnızca bir kez alınır). */
  ach: Record<string, number>;
  events: Record<string, LiveEventState>;
  history: BattleRecord[];
  heroes: { owned: Record<string, LiveHero>; selected: string | null };
  /** Tek seferlik bildirim/tanıtım bayrakları (ör. "açılma duyuruldu"). */
  seen: Record<string, true>;
}

export const defaultLive = (): LiveState => ({
  v: 1, clock: { seen: 0 }, weekly: { week: '', list: [] }, counters: {}, ach: {}, events: {}, history: [],
  heroes: { owned: {}, selected: null }, seen: {},
});

/** Kayıtta yoksa oluşturur (eski kayıt uyumu). */
export const ensureLive = (s: SaveData): LiveState => (s.live ??= defaultLive());

/* ───────────── Temizleyici ───────────── */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, def: number, min: number, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def);
const text = (v: unknown, def: string, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : def);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const date = (v: unknown): string => (typeof v === 'string' && DATE_RE.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`)) ? v : '');
const SAFE_KEY = /^[A-Za-z0-9_:.-]{1,40}$/;
const UNSAFE: readonly string[] = ['__proto__', 'constructor', 'prototype'];
const CHESTS: readonly string[] = ['wood', 'silver', 'gold', 'magic', 'legend'];
const MODES: readonly string[] = ['arena', 'raid', 'defense'];
const OUTCOMES: readonly string[] = ['win', 'lose', 'draw'];

function cleanRecord(raw: unknown): BattleRecord | null {
  if (!isObj(raw)) return null;
  const id = text(raw.id, '', LIVE_LIMITS.idLen);
  if (!id || !SAFE_KEY.test(id) || !MODES.includes(String(raw.mode)) || !OUTCOMES.includes(String(raw.outcome))) return null;
  const rec: BattleRecord = {
    id, t: int(raw.t, 0, 0, MAX_TIME), mode: raw.mode as BattleMode, outcome: raw.outcome as BattleOutcome,
    stars: int(raw.stars, 0, 0, 3), destruction: int(raw.destruction, 0, 0, 100), towers: int(raw.towers, 0, 0, 99), lostTowers: int(raw.lostTowers, 0, 0, 99),
    opponent: text(raw.opponent, '', 24), oppLevel: int(raw.oppLevel, 1, 1, 99), oppTrophies: int(raw.oppTrophies, 0, 0, 1e5),
    trophies: int(raw.trophies, 0, -999, 999), gold: int(raw.gold, 0, 0, 1e7), xp: int(raw.xp, 0, 0, 1e6), durationSec: int(raw.durationSec, 0, 0, 3600),
  };
  if (typeof raw.chest === 'string' && CHESTS.includes(raw.chest)) rec.chest = raw.chest as ChestType;
  if (typeof raw.hero === 'string' && Object.hasOwn(HERO_MAP, raw.hero)) rec.hero = raw.hero;
  return rec;
}

/** `now`: gelecekteki saçma izler (ör. elle bozulmuş saat damgası) bugüne çekilsin diye. */
export function cleanLive(raw: unknown, now: number): LiveState {
  const out = defaultLive();
  if (!isObj(raw)) return out;

  if (isObj(raw.clock)) out.clock.seen = int(raw.clock.seen, 0, 0, Math.max(0, now) + 2 * DAY_MS);

  if (isObj(raw.weekly)) {
    out.weekly.week = date(raw.weekly.week);
    const seen = new Set<string>();
    if (Array.isArray(raw.weekly.list)) for (const q of raw.weekly.list) {
      if (!isObj(q) || typeof q.id !== 'string' || seen.has(q.id) || out.weekly.list.length >= WEEKLY_COUNT) continue;
      const def = WEEKLY_POOL.find(d => d.id === q.id);
      if (!def) continue;
      seen.add(def.id);
      out.weekly.list.push({ id: def.id, progress: int(q.progress, 0, 0, def.goal), claimed: q.claimed === true });
    }
    if (!out.weekly.week) out.weekly.list = [];
  }

  if (isObj(raw.counters)) for (const e of GAME_EVENTS) {
    const v = raw.counters[e];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.counters[e] = int(v, 0, 0, LIVE_LIMITS.counter);
  }

  if (isObj(raw.ach)) for (const [id, line] of Object.entries(ACH_LINE_MAP)) {
    const v = raw.ach[id];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.ach[id] = int(v, 0, 0, line.tiers.length);
  }

  if (isObj(raw.events)) for (const [id, def] of Object.entries(EVENT_MAP)) {
    const e = raw.events[id];
    if (!isObj(e)) continue;
    const period = date(e.period);
    if (!period) continue;
    const progress: Record<string, number> = {};
    if (isObj(e.progress)) for (const o of def.objectives) {
      const v = e.progress[o.key];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) progress[o.key] = int(v, 0, 0, o.goal);
    }
    out.events[id] = { period, progress, claimed: e.claimed === true };
  }

  if (Array.isArray(raw.history)) {
    const ids = new Set<string>();
    for (const r of raw.history) {
      const rec = cleanRecord(r);
      if (!rec || ids.has(rec.id)) continue;
      ids.add(rec.id); out.history.push(rec);
      if (out.history.length >= LIVE_LIMITS.history) break;
    }
  }

  if (isObj(raw.heroes)) {
    if (isObj(raw.heroes.owned)) for (const id of Object.keys(HERO_MAP)) {
      const h = raw.heroes.owned[id];
      if (isObj(h)) out.heroes.owned[id] = { lv: int(h.lv, 1, 1, HERO_MAX_LEVEL) };
    }
    const sel = raw.heroes.selected;
    out.heroes.selected = typeof sel === 'string' && Object.hasOwn(out.heroes.owned, sel) ? sel : null;
  }

  if (isObj(raw.seen)) {
    for (const k of Object.keys(raw.seen)) {
      if (Object.keys(out.seen).length >= LIVE_LIMITS.seen) break;
      if (raw.seen[k] === true && SAFE_KEY.test(k) && !UNSAFE.includes(k)) out.seen[k] = true;
    }
  }
  return out;
}
