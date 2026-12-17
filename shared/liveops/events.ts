// Etkinlikler: tanımlar defs.ts'te, zaman penceresi sunucu (UTC) takvimine göre, ilerleme gerçek oyun olaylarından.
// Mevcut "Bereket Festivali" (shared/progression) yeniden yazılmaz; burada aynı görünüme uyarlanır.
import type { SaveData } from '../types';
import { claimEvent, eventView, WEEKLY_EVENT } from '../progression';
import { grantReward } from '../rules/progress';
import { EVENTS, EVENT_CLAIM_GRACE_MS, EVENT_MAP, type EventDef, type LiveReward } from './defs';
import { eventWindow, inGrace, liveClock } from './feed';
import { ensureLive } from './state';
import { utcWeekStart, WEEK_MS, windowOpen } from './time';

export interface EventObjectiveView { key: string; name: string; goal: number; value: number; done: boolean; icon?: string }
export type EventStatus = 'active' | 'grace' | 'upcoming' | 'locked';
export interface EventView {
  id: string; source: 'engine' | 'harvest'; name: string; desc: string; status: EventStatus;
  start: number; end: number;
  /** active: bitişe, grace: ödül hakkının bitişine, upcoming: başlangıca kalan süre (ms). */
  leftMs: number;
  /** Aynı oluşum için tekil anahtar: sunucu "bir kez al" defterinde kullanılır. */
  period: string;
  objectives: EventObjectiveView[]; complete: boolean; claimed: boolean; claimable: boolean;
  reward: LiveReward; minLevel: number;
}

/** Sunucu defteri anahtarı: hesap + etkinlik + oluşum başına yalnızca bir kez. */
export const eventLedgerKey = (id: string, period: string): string => `event:${id}:${period}`;

function engineView(s: SaveData, def: EventDef, now: number): EventView {
  const w = eventWindow(def, now);
  const st = ensureLive(s).events[def.id];
  const mine = !!st && st.period === w.key;
  const objectives: EventObjectiveView[] = def.objectives.map(o => {
    const value = mine ? Math.min(o.goal, st.progress[o.key] ?? 0) : 0;
    return { key: o.key, name: o.name, goal: o.goal, value, done: value >= o.goal };
  });
  const complete = objectives.every(o => o.done);
  const claimed = mine && st.claimed;
  const open = windowOpen(w, now), grace = inGrace(w, now);
  let status: EventStatus = open ? 'active' : grace && mine ? 'grace' : 'upcoming';
  if (s.profile.level < def.minLevel) status = 'locked';
  const upcomingStart = now < w.start ? w.start : w.start + WEEK_MS;
  const leftMs = status === 'active' ? w.end - now : status === 'grace' ? w.end + EVENT_CLAIM_GRACE_MS - now : upcomingStart - now;
  return {
    id: def.id, source: 'engine', name: def.name, desc: def.desc, status, start: status === 'upcoming' ? upcomingStart : w.start, end: status === 'upcoming' ? upcomingStart + (w.end - w.start) : w.end,
    leftMs, period: w.key, objectives, complete, claimed, claimable: (status === 'active' || status === 'grace') && complete && !claimed,
    reward: def.reward, minLevel: def.minLevel,
  };
}

function harvestView(s: SaveData, now: number): EventView {
  const v = eventView(s, now);
  const start = utcWeekStart(now);
  const objectives: EventObjectiveView[] = WEEKLY_EVENT.objectives.map(o => ({ key: o.key, name: o.name, goal: o.goal, value: Math.min(o.goal, v.progress[o.key]), done: v.progress[o.key] >= o.goal, icon: o.icon }));
  return {
    id: WEEKLY_EVENT.id, source: 'harvest', name: WEEKLY_EVENT.name, desc: WEEKLY_EVENT.description, status: 'active',
    start, end: start + WEEK_MS, leftMs: start + WEEK_MS - now, period: v.week, objectives, complete: v.complete, claimed: v.claimed,
    claimable: v.complete && !v.claimed, reward: { gold: WEEKLY_EVENT.reward.gold, essence: WEEKLY_EVENT.reward.essence, xp: WEEKLY_EVENT.reward.xp }, minLevel: 1,
  };
}

/** Bütün etkinlikler: önce şimdi geçerli olanlar, sonra yaklaşanlar. */
export function eventViews(s: SaveData, now: number): EventView[] {
  const t = liveClock(s, now);
  const list = [harvestView(s, t), ...EVENTS.map(d => engineView(s, d, t))];
  const order: Record<EventStatus, number> = { active: 0, grace: 1, upcoming: 2, locked: 3 };
  return list.sort((a, b) => order[a.status] - order[b.status]);
}

/** Etkinlik ödülünü ver. Yalnızca pencere (veya ödül bekleme süresi) içinde, hedefler tamamlandıysa, oluşum başına bir kez. */
export function claimEventReward(s: SaveData, id: string, now: number): { ok: boolean; reason?: string; period?: string } {
  const t = liveClock(s, now);          // geri alınamaz saat: cihaz saati geri sarılarak ödül yeniden açılamaz
  if (id === WEEKLY_EVENT.id) {
    const r = claimEvent(s, t);
    return r.ok ? { ok: true, period: eventView(s, t).week } : r;
  }
  const def = Object.hasOwn(EVENT_MAP, id) ? EVENT_MAP[id] : undefined;
  if (!def) return { ok: false, reason: 'Etkinlik bulunamadı.' };
  if (s.profile.level < def.minLevel) return { ok: false, reason: `Etkinlik ${def.minLevel}. seviyede açılır.` };
  const w = eventWindow(def, t);
  const st = ensureLive(s).events[def.id];
  if (!st || st.period !== w.key) return { ok: false, reason: 'Etkinlik şu an aktif değil.' };
  if (!windowOpen(w, t) && !inGrace(w, t)) return { ok: false, reason: 'Etkinlik sona erdi.' };
  if (st.claimed) return { ok: false, reason: 'Bu etkinliğin ödülü zaten alındı.' };
  if (!def.objectives.every(o => (st.progress[o.key] ?? 0) >= o.goal)) return { ok: false, reason: 'Önce bütün etkinlik hedeflerini tamamla.' };
  const g = grantReward(s, def.reward, t, false);
  if (!g.ok) return g;
  st.claimed = true;
  return { ok: true, period: w.key };
}

/** Ödül bekleyen etkinlik sayısı (rozet için). */
export const claimableEventCount = (s: SaveData, now: number): number => eventViews(s, now).filter(e => e.claimable).length;
