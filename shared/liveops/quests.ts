// Günlük + haftalık görev GÖRÜNÜMLERİ ve haftalık ödül alma. Günlük görev mantığı rules/progress.ts'te kalır
// (eski kayıtlar ve testler aynı yolu kullanır); burada ikisi tek arayüzde birleşir.
import type { SaveData } from '../types';
import { claimQuest, grantReward, questDef } from '../rules/progress';
import type { LiveReward, QuestDefX } from './defs';
import { liveClock, weeklyDef } from './feed';
import { ensureLive } from './state';
import { nextDayStart, nextWeekStart } from './time';

export type QuestKind = 'daily' | 'weekly';
export interface QuestView {
  id: string; kind: QuestKind; name: string; desc: string; goal: number; progress: number;
  done: boolean; claimed: boolean; reward: LiveReward;
}

const view = (kind: QuestKind, d: QuestDefX, q: { progress: number; claimed: boolean }): QuestView => ({
  id: d.id, kind, name: d.name, desc: d.desc, goal: d.goal, progress: Math.min(d.goal, q.progress),
  done: q.progress >= d.goal, claimed: q.claimed, reward: d.reward,
});

export function dailyQuestViews(s: SaveData): QuestView[] {
  return s.quests.list.flatMap(q => { const d = questDef(q.id); return d ? [view('daily', d, q)] : []; });
}
export function weeklyQuestViews(s: SaveData, now: number): QuestView[] {
  liveClock(s, now);
  return ensureLive(s).weekly.list.flatMap(q => { const d = weeklyDef(q.id); return d ? [view('weekly', d, q)] : []; });
}

/** Haftalık görev ödülü: tamamlanmadan ve ikinci kez alınamaz; sandık yuvası doluysa hiçbir şey verilmez. */
export function claimWeeklyQuest(s: SaveData, id: string, now: number): { ok: boolean; reason?: string } {
  const t = liveClock(s, now);
  const q = ensureLive(s).weekly.list.find(x => x.id === id);
  const d = q ? weeklyDef(id) : undefined;
  if (!q || !d) return { ok: false, reason: 'Görev bulunamadı.' };
  if (q.claimed) return { ok: false, reason: 'Ödül zaten alındı.' };
  if (q.progress < d.goal) return { ok: false, reason: 'Görev henüz tamamlanmadı.' };
  const g = grantReward(s, d.reward, t, false);
  if (!g.ok) return g;
  q.claimed = true;
  return { ok: true };
}

/** Günlük ya da haftalık: tek çağrıyla ödülü al. */
export function claimAnyQuest(s: SaveData, kind: QuestKind, id: string, now: number): { ok: boolean; reason?: string } {
  return kind === 'daily' ? claimQuest(s, id, now) : claimWeeklyQuest(s, id, now);
}

/** Sıfırlanmaya kalan süre (ms): UTC gün/hafta sınırı. */
export const dailyResetIn = (now: number): number => nextDayStart(now) - now;
export const weeklyResetIn = (now: number): number => nextWeekStart(now) - now;

/** Alınmayı bekleyen tamamlanmış görev sayısı (rozet için). */
export function claimableQuestCount(s: SaveData, now: number): number {
  const d = dailyQuestViews(s).filter(q => q.done && !q.claimed).length;
  const w = weeklyQuestViews(s, now).filter(q => q.done && !q.claimed).length;
  return d + w;
}
