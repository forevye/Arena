// Canlı işlemlerin YAPRAK katmanı: yalnızca tür/veri/zaman içe aktarır; rules/progress.ts bunu çağırır.
// Görev, başarım ve etkinlik ilerlemesi buradan, GERÇEK oyun olaylarıyla beslenir (arayüzde sahte ilerleme yok).
import type { SaveData } from '../types';
import { hashStr, mulberry32, shuffle } from '../rng';
import { EVENTS, EVENT_CLAIM_GRACE_MS, LIVE_LIMITS, WEEKLY_COUNT, WEEKLY_POOL, type EventDef, type GameEvent, type QuestDefX } from './defs';
import { ensureLive, type LiveEventState, type LiveQuest } from './state';
import { safeTime, utcWeekKey, weeklyWindow, windowOpen, WEEK_MS, type Window } from './time';

export const weeklyDef = (id: string): QuestDefX | undefined => WEEKLY_POOL.find(d => d.id === id);

/**
 * Haftalık görev seçimi: hafta anahtarı + hesap tohumu → aynı hafta, aynı hesap, aynı liste
 * (uygulamayı yeniden açmak veya cihaz değiştirmek listeyi değiştirmez). Mümkünse farklı ailelerden 3 görev.
 */
export function pickWeekly(s: SaveData, week: string): LiveQuest[] {
  const rng = mulberry32(hashStr(`${week}|${s.createdAt}`));
  const pool = shuffle(rng, WEEKLY_POOL.filter(d => (d.minLevel ?? 1) <= s.profile.level));
  const out: QuestDefX[] = [];
  const families = new Set<string>();
  for (const d of pool) {
    if (out.length >= WEEKLY_COUNT) break;
    if (d.family && families.has(d.family)) continue;
    if (d.family) families.add(d.family);
    out.push(d);
  }
  for (const d of pool) { if (out.length >= WEEKLY_COUNT) break; if (!out.includes(d)) out.push(d); }
  return out.map(d => ({ id: d.id, progress: 0, claimed: false }));
}

/** Etkinliğin `now` anında ilgili olan oluşumu: bu haftaki başladıysa o, değilse geçen haftakinin (ödül bekleme süresi için). */
export function eventWindow(def: EventDef, now: number): Window {
  const cur = weeklyWindow(now, def.dayOffset, def.days);
  return now >= cur.start ? cur : weeklyWindow(now - WEEK_MS, def.dayOffset, def.days);
}
/** Bitmiş ama ödülü hâlâ alınabilen (tolerans içinde) mi? */
export const inGrace = (w: Window, now: number): boolean => now >= w.end && now < w.end + EVENT_CLAIM_GRACE_MS;

function freshEvent(def: EventDef, w: Window): LiveEventState {
  return { period: w.key, progress: Object.fromEntries(def.objectives.map(o => [o.key, 0])), claimed: false };
}

/**
 * Zaman ilerlemesini kayda işler: haftalık görev listesini yeniler, açık etkinlik pencereleri için durum açar.
 * Saat değişimini (hafta/etkinlik başlangıcı) tek yerde ele alır; döndürdüğü true, kayıtta değişiklik olduğu demektir.
 */
export function syncLive(s: SaveData, now: number): boolean {
  const t = safeTime(now);
  if (t <= 0) return false;
  const live = ensureLive(s);
  let changed = false;
  const week = utcWeekKey(t);
  if (live.weekly.week !== week) { live.weekly = { week, list: pickWeekly(s, week) }; changed = true; }
  for (const def of EVENTS) {
    if (s.profile.level < def.minLevel) continue;
    const w = eventWindow(def, t);
    const st = live.events[def.id];
    // yalnızca pencere AÇIKKEN yeni oluşuma geçilir; bitmiş oluşumun durumu (ödül bekleme süresi için) korunur
    if (windowOpen(w, t) && (!st || st.period !== w.key)) { live.events[def.id] = freshEvent(def, w); changed = true; }
  }
  return changed;
}

/**
 * Canlı işlemlerin TEK zaman girişi: verilen saati kayıttaki en ileri güvenilir zamanın (`clock.seen`) altına
 * indirmez, ardından haftalık görev / etkinlik pencerelerini eşitler. Saat geri alınarak etkinlik ya da görev
 * ödülü yeniden açılamaz. Dönen değer, çağıranın kullanacağı güvenilir "şimdi"dir.
 */
export function liveClock(s: SaveData, now: number): number {
  const live = ensureLive(s);
  const t = Math.max(safeTime(now), live.clock.seen);
  live.clock.seen = t;
  syncLive(s, t);
  return t;
}

/**
 * Gerçek bir oyun olayını işler. Tek giriş noktası: questEvent (progress.ts) günlük görevleri kendisi besler,
 * sonra bunu çağırır; çağıran `now` bilmiyorsa son görülen güvenilir saat kullanılır.
 */
export function liveFeed(s: SaveData, event: GameEvent, amount: number, now?: number): void {
  const n = Math.floor(amount);
  if (!(n > 0)) return;
  const live = ensureLive(s);
  live.counters[event] = Math.min(LIVE_LIMITS.counter, (live.counters[event] ?? 0) + n);
  const t = liveClock(s, now ?? 0);
  if (t <= 0) return;                         // saat henüz bilinmiyor (ilk tick öncesi): yalnızca ömür sayacı artar
  for (const q of live.weekly.list) {
    if (q.claimed) continue;
    const d = weeklyDef(q.id);
    if (d && d.event === event) q.progress = Math.min(d.goal, q.progress + n);
  }
  for (const def of EVENTS) {
    if (s.profile.level < def.minLevel) continue;
    const w = eventWindow(def, t);
    const st = live.events[def.id];
    if (!windowOpen(w, t) || !st || st.period !== w.key || st.claimed) continue;   // bitmiş/alınmış etkinlik ilerlemez
    for (const o of def.objectives) if (o.event === event) st.progress[o.key] = Math.min(o.goal, (st.progress[o.key] ?? 0) + n);
  }
}
