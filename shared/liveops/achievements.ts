// Kademeli başarımlar: her hat birden fazla kademeden oluşur; kademe ödülü bir kez alınır (ach[hat] = alınan kademe sayısı).
import type { SaveData } from '../types';
import { grantReward } from '../rules/progress';
import { ACH_LINES, ACH_LINE_MAP, type AchGroup, type AchLine, type LiveReward } from './defs';
import { ensureLive } from './state';

export interface AchTierView { index: number; goal: number; reward: LiveReward; state: 'claimed' | 'ready' | 'locked' }
export interface AchLineView {
  id: string; name: string; group: AchGroup;
  /** Sıradaki (alınmamış) kademeye göre yazılmış açıklama; hat bittiyse son kademe. */
  desc: string; value: number; tiers: AchTierView[];
  claimed: number; ready: number; next: AchTierView | null; complete: boolean;
}

const describe = (line: AchLine, goal: number): string => line.desc.replace('{n}', goal.toLocaleString('tr-TR'));

export function achievementLine(s: SaveData, line: AchLine): AchLineView {
  const claimed = Math.min(line.tiers.length, ensureLive(s).ach[line.id] ?? 0);
  const value = Math.max(0, Math.floor(line.value(s)));
  const tiers: AchTierView[] = line.tiers.map((t, index) => ({
    index, goal: t.goal, reward: t.reward, state: index < claimed ? 'claimed' : value >= t.goal ? 'ready' : 'locked',
  }));
  const next = tiers.find(t => t.state !== 'claimed') ?? null;
  return {
    id: line.id, name: line.name, group: line.group, desc: describe(line, (next ?? tiers[tiers.length - 1]).goal), value, tiers,
    claimed, ready: tiers.filter(t => t.state === 'ready').length, next, complete: claimed >= line.tiers.length,
  };
}
export const achievementLines = (s: SaveData): AchLineView[] => ACH_LINES.map(l => achievementLine(s, l));

/**
 * Hattın sıradaki kademesini alır. Kademeler sırayla alınır; bir çağrı yalnızca BİR kademe verir,
 * aynı kademe ikinci kez verilmez (ach sayacı alma ile aynı anda artar).
 */
export function claimAchievement(s: SaveData, id: string, now: number): { ok: boolean; reason?: string; tier?: number; reward?: LiveReward } {
  const line = Object.hasOwn(ACH_LINE_MAP, id) ? ACH_LINE_MAP[id] : undefined;
  if (!line) return { ok: false, reason: 'Başarım bulunamadı.' };
  const live = ensureLive(s);
  const claimed = Math.min(line.tiers.length, live.ach[id] ?? 0);
  const tier = line.tiers[claimed];
  if (!tier) return { ok: false, reason: 'Bu başarımın bütün kademeleri alındı.' };
  if (Math.floor(line.value(s)) < tier.goal) return { ok: false, reason: 'Kademe henüz tamamlanmadı.' };
  const g = grantReward(s, tier.reward, now, false);
  if (!g.ok) return g;
  live.ach[id] = claimed + 1;
  return { ok: true, tier: claimed, reward: tier.reward };
}

/** Alınmayı bekleyen kademe sayısı (rozet için). */
export const claimableAchievements = (s: SaveData): number => achievementLines(s).reduce((n, l) => n + l.ready, 0);
