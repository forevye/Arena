// Savaş Merkezi — DOM'suz görünüm modelleri, ÇEKİRDEK (merkez ekranı bunu kullanır; birim testli: tests/battle-center.test.ts).
// Hiçbir ödül/ekonomi kuralı yeniden yazılmaz: progress / army / cards kuralları çağrılır, burada yalnızca gösterime çevrilir.
// Not: `isAnimal`/`MAX_ANIMALS` gibi geçici adlara bağlanılmaz; kart türü `kind === 'spell'` ile ayrılır (animal→troop göçünden etkilenmez).
// Yalnızca ilk kullanımda yüklenen pencerelerin ihtiyaç duyduğu modeller pure-more.ts içindedir (ana paket bütçesi için).
import type { ChestType, RegionDef, SaveData } from '../../../shared/types';
import * as dataModule from '../../../shared/rules/data';
import { B, CHEST_MAP, DECK_SIZE, REGIONS } from '../../../shared/rules/data';
import { armyTotal, checkArmy, checkDeck, checkDeckArmy } from '../../../shared/rules/army';
import { nextRegion, owns, regionOf } from '../../../shared/rules/cards';
import { chestReady, chestRemainingSec, chestSkipGems, dailyStatus, dayKey, freeChestReady, statValue } from '../../../shared/rules/progress';
import { achievementName, questName, regionName, regionTag } from './lore';

/** Bir savaşta en çok birlik. Veri modülündeki ad (MAX_TROOPS | MAX_ANIMALS) hangisiyse o; yoksa kanon değeri 10. */
const dm = dataModule as unknown as Record<string, unknown>;
export const ARMY_CAP: number = typeof dm.MAX_TROOPS === 'number' ? dm.MAX_TROOPS : typeof dm.MAX_ANIMALS === 'number' ? dm.MAX_ANIMALS : 10;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const hasFreeSlot = (save: SaveData): boolean => save.chests.some(s => !s);

/* ───────────── Bölge ve kupa ───────────── */
export interface RegionProgress {
  region: RegionDef; next: RegionDef | null; name: string; nextName: string | null; tag: string;
  /** 0..1 — sonraki bölgeye ilerleme (son bölgede 1) */
  frac: number; remaining: number;
}
export function regionProgress(trophies: number): RegionProgress {
  const t = Math.max(0, trophies);
  const region = regionOf(t), next = nextRegion(t);
  const span = next ? next.minTrophies - region.minTrophies : 0;
  return {
    region, next, name: regionName(region), nextName: next ? regionName(next) : null, tag: regionTag(region),
    frac: next && span > 0 ? clamp((t - region.minTrophies) / span, 0, 1) : 1,
    remaining: next ? Math.max(0, next.minTrophies - t) : 0,
  };
}

export const winRate = (save: SaveData): number => save.stats.battles > 0 ? Math.round(save.stats.wins / save.stats.battles * 100) : 0;

/** Bugünkü bot zaferi sayısı ve tam ödül sınırı (progress.ts içindeki günlük sınırın gösterimi). */
export function botLimit(save: SaveData, now: number): { wins: number; limit: number; over: boolean } {
  const wins = save.botWins.day === dayKey(now) ? save.botWins.n : 0;
  const limit = B.arena.botDailyFullRewardWins;
  return { wins, limit, over: wins >= limit };
}

/* ───────────── Savaşa hazırlık ───────────── */
export type FixTarget = 'deck' | 'army' | null;
export interface Readiness {
  ok: boolean; fix: FixTarget; errors: string[];
  deckCount: number; deckSize: number; armyCount: number; armyCap: number;
}
function readinessBase(save: SaveData): Omit<Readiness, 'ok' | 'fix' | 'errors'> {
  return { deckCount: save.deck.length, deckSize: DECK_SIZE, armyCount: armyTotal(save.army.reserve), armyCap: ARMY_CAP };
}
/** Karanlık Arena: 8 kartlık tam deste + deste ile ordunun uyumu. Kurallar army.ts'ten gelir. */
export function arenaReadiness(save: SaveData): Readiness {
  const owned = (id: string): boolean => owns(save, id);
  const base = readinessBase(save);
  const deck = checkDeck(save.deck, owned, true);
  if (!deck.ok) return { ...base, ok: false, fix: 'deck', errors: deck.errors };
  const army = checkArmy(save.army.reserve, owned);
  if (!army.ok) return { ...base, ok: false, fix: 'army', errors: army.errors };
  const link = checkDeckArmy(save.deck, save.army.reserve);
  if (!link.ok) return { ...base, ok: false, fix: 'army', errors: link.errors };
  return { ...base, ok: true, fix: null, errors: [] };
}
/** Hisar Baskını: en az bir birlik ve geçerli ordu. */
export function raidReadiness(save: SaveData): Readiness {
  const base = readinessBase(save);
  if (base.armyCount <= 0) return { ...base, ok: false, fix: 'army', errors: ['Ordunda hiç birlik yok. Önce birlik seç.'] };
  const army = checkArmy(save.army.reserve, id => owns(save, id));
  if (!army.ok) return { ...base, ok: false, fix: 'army', errors: army.errors };
  return { ...base, ok: true, fix: null, errors: [] };
}

/* ───────────── Ödül parçaları ───────────── */
export interface RewardPart { kind: 'gold' | 'gems' | 'chest'; n: number; chest?: ChestType }
type RewardSpecLike = { gold?: number; gems?: number; chest?: string };
export function rewardParts(r: RewardSpecLike): RewardPart[] {
  const out: RewardPart[] = [];
  if (r.gold) out.push({ kind: 'gold', n: r.gold });
  if (r.gems) out.push({ kind: 'gems', n: r.gems });
  if (r.chest) out.push({ kind: 'chest', n: 1, chest: r.chest as ChestType });
  return out;
}

/* ───────────── Sandıklar ───────────── */
export type SlotState = 'empty' | 'locked' | 'ready';
export interface ChestSlotView { index: number; state: SlotState; type: ChestType | null; name: string; remainingSec: number; readyAt: number; gemCost: number }
export function chestSlotViews(save: SaveData, now: number): ChestSlotView[] {
  return save.chests.map((slot, index): ChestSlotView => {
    if (!slot) return { index, state: 'empty', type: null, name: '', remainingSec: 0, readyAt: 0, gemCost: 0 };
    return {
      index, state: chestReady(slot, now) ? 'ready' : 'locked', type: slot.type, name: CHEST_MAP[slot.type]?.name ?? slot.type,
      remainingSec: chestRemainingSec(slot, now), readyAt: slot.readyAt, gemCost: chestSkipGems(slot, now),
    };
  });
}
export interface FreeChestView { ready: boolean; remainingSec: number; readyAt: number; slotFree: boolean; name: string }
export function freeChestView(save: SaveData, now: number): FreeChestView {
  return {
    ready: freeChestReady(save, now), remainingSec: Math.max(0, Math.ceil((save.freeChestAt - now) / 1000)), readyAt: save.freeChestAt,
    slotFree: hasFreeSlot(save), name: CHEST_MAP[B.freeChest.type]?.name ?? 'Sandık',
  };
}
/* ───────────── Günlük ödül ───────────── */
export interface DailyDayView { index: number; label: string; reward: RewardPart[]; state: 'claimed' | 'today' | 'upcoming' }
export interface DailyView { canClaim: boolean; day: number; streak: number; days: DailyDayView[]; blockedByChestSlots: boolean }
export function dailyView(save: SaveData, now: number): DailyView {
  const st = dailyStatus(save, now);
  const len = B.dailyRewards.length;
  const day = clamp(st.day, 0, len - 1);
  const days = B.dailyRewards.map((r, index): DailyDayView => {
    const state: DailyDayView['state'] = st.canClaim
      ? (index < day ? 'claimed' : index === day ? 'today' : 'upcoming')
      : (index <= day ? 'claimed' : 'upcoming');
    return { index, label: `Gün ${index + 1}`, reward: rewardParts(r), state };
  });
  const blocked = st.canClaim && days[day].reward.some(p => p.kind === 'chest') && !hasFreeSlot(save);
  return { canClaim: st.canClaim, day, streak: st.streak, days, blockedByChestSlots: blocked };
}

/** Yerel gece yarısına kalan saniye (günlük görevler ve ödül `dayKey` ile yerel günü kullanır). */
export function secondsToDayEnd(now: number): number {
  const d = new Date(now);
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  return Math.max(0, Math.ceil((end - now) / 1000));
}

/* ───────────── Görevler ve başarımlar ───────────── */
export interface QuestView {
  id: string; name: string; desc: string; goal: number; progress: number; frac: number;
  done: boolean; claimed: boolean; reward: RewardPart[]; blockedByChestSlots: boolean;
}
export function questViews(save: SaveData): QuestView[] {
  const out: QuestView[] = [];
  for (const q of save.quests.list) {
    const def = B.quests.find(d => d.id === q.id);
    if (!def) continue;
    const reward = rewardParts(def.reward);
    const done = q.progress >= def.goal;
    out.push({
      id: q.id, name: questName(def), desc: def.desc, goal: def.goal, progress: Math.min(q.progress, def.goal),
      frac: clamp(q.progress / def.goal, 0, 1), done, claimed: q.claimed, reward,
      blockedByChestSlots: done && !q.claimed && reward.some(p => p.kind === 'chest') && !hasFreeSlot(save),
    });
  }
  return out;
}
export const claimableQuestCount = (save: SaveData): number => questViews(save).filter(q => q.done && !q.claimed).length;

export interface AchievementView { id: string; name: string; desc: string; goal: number; value: number; frac: number; done: boolean; pending: boolean; gems: number }
export function achievementViews(save: SaveData): AchievementView[] {
  return B.achievements.map((a): AchievementView => {
    const raw = statValue(save, a.stat);
    const done = !!save.achievements[a.id];
    return {
      id: a.id, name: achievementName(a), desc: a.desc, goal: a.goal, value: Math.min(raw, a.goal), frac: clamp(raw / a.goal, 0, 1),
      done, pending: !done && raw >= a.goal, gems: a.gems,
    };
  });
}

/* ───────────── Çift işlem koruması ───────────── */
/**
 * Anahtar başına tek işlem: sandık animasyonu ya da hızlı çift dokunuş sırasında aynı işlem ikinci kez başlamaz.
 * `acquire` serbest bırakma işlevi döndürür; anahtar tutuluyorsa null.
 */
export class Lock {
  private held = new Set<string>();
  acquire(key: string): (() => void) | null {
    if (this.held.has(key)) return null;
    this.held.add(key);
    let done = false;
    return () => { if (!done) { done = true; this.held.delete(key); } };
  }
  isHeld(key: string): boolean { return this.held.has(key); }
}
