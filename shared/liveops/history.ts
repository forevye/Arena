// Savaş geçmişi: oyunun KENDİ hesapladığı sonuçlar (settle.ts'te, ödül uygulandıktan sonra, savaş başına tek kez).
// Kişisel veri yoktur; rakip, oyun içi bot adıdır. Son 30 savaş tutulur.
import type { BattleResult, Rewards, SaveData } from '../types';
import { LIVE_LIMITS } from './defs';
import { ensureLive, type BattleRecord } from './state';
import { safeTime } from './time';

export function recordBattle(s: SaveData, r: BattleResult, rw: Rewards, now: number, hero?: string): BattleRecord {
  const live = ensureLive(s);
  const t = safeTime(now);
  const base = `b${t.toString(36)}`;
  let id = base;
  for (let n = 1; live.history.some(h => h.id === id); n++) id = `${base}-${n}`;     // aynı milisaniyede bile benzersiz
  const rec: BattleRecord = {
    id, t, mode: r.mode, outcome: r.outcome,
    stars: Math.max(0, Math.min(3, r.mode === 'raid' ? r.stars : 0)),
    destruction: Math.max(0, Math.min(100, Math.round(r.mode === 'raid' ? r.destruction : 0))),
    towers: Math.max(0, Math.min(99, r.stats.towersDestroyed)), lostTowers: Math.max(0, Math.min(99, r.stats.towersLost)),
    opponent: r.opponent.name.slice(0, 24), oppLevel: Math.max(1, Math.min(99, r.opponent.level)), oppTrophies: Math.max(0, Math.min(1e5, r.opponent.trophies)),
    trophies: Math.max(-999, Math.min(999, rw.trophies)), gold: Math.max(0, Math.min(1e7, rw.gold)), xp: Math.max(0, Math.min(1e6, rw.xp)),
    durationSec: Math.max(0, Math.min(3600, Math.round(r.durationSec))),
  };
  if (rw.chest) rec.chest = rw.chest;
  if (hero) rec.hero = hero;
  live.history.unshift(rec);
  if (live.history.length > LIVE_LIMITS.history) live.history.length = LIVE_LIMITS.history;
  return rec;
}

export interface HistorySummary { total: number; wins: number; losses: number; draws: number; trophies: number; gold: number }
/** Yalnızca gerçek savaşlar (savunma testleri hariç) özetlenir. */
export function historySummary(s: SaveData): HistorySummary {
  const list = ensureLive(s).history.filter(h => h.mode !== 'defense');
  return {
    total: list.length, wins: list.filter(h => h.outcome === 'win').length, losses: list.filter(h => h.outcome === 'lose').length,
    draws: list.filter(h => h.outcome === 'draw').length, trophies: list.reduce((n, h) => n + h.trophies, 0), gold: list.reduce((n, h) => n + h.gold, 0),
  };
}
