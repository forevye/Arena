// Canlı işlemler (görev, başarım, etkinlik, klan) için ZAMAN KATMANI.
// Günlük/haftalık yenilenme cihazın yerel saat dilimine değil, UTC'ye (sunucunun günü) göre belirlenir:
// aynı anahtar istemcide de, sunucuda da (server/config.ts dayKey) aynı gün sayılır.
// Saf işlevler; Date.now() çağırmaz, saat her zaman çağırandan gelir.

export const MIN_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;
/** Date nesnesinin desteklediği üst sınır; bunun ötesi geçersiz zaman sayılır. */
export const MAX_TIME = 8.64e15;

/** Sonlu ve aralık içinde bir zaman yap; bozuk değer 0 olur (toISOString RangeError atmasın). */
export const safeTime = (t: number): number => (typeof t === 'number' && Number.isFinite(t) ? Math.min(MAX_TIME, Math.max(0, Math.floor(t))) : 0);

/** UTC günü: "YYYY-MM-DD". */
export const utcDayKey = (t: number): string => new Date(safeTime(t)).toISOString().slice(0, 10);

/** O günün UTC 00:00 anı (ms). */
export const utcDayStart = (t: number): number => {
  const d = new Date(safeTime(t));
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
export const nextDayStart = (t: number): number => utcDayStart(t) + DAY_MS;

/** Hafta Pazartesi 00:00 UTC'de başlar; anahtar o Pazartesi'nin günüdür ("YYYY-MM-DD"). */
export const utcWeekStart = (t: number): number => {
  const d = new Date(safeTime(t));
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - sinceMonday);
};
export const utcWeekKey = (t: number): string => new Date(utcWeekStart(t)).toISOString().slice(0, 10);
export const nextWeekStart = (t: number): number => utcWeekStart(t) + WEEK_MS;

/** Etkinlik penceresi: haftanın `dayOffset`. gününden (0 = Pazartesi) başlar, `days` gün sürer. */
export interface Window { key: string; start: number; end: number }
export function weeklyWindow(now: number, dayOffset: number, days: number): Window {
  const offset = Math.max(0, Math.min(6, Math.floor(dayOffset)));
  const length = Math.max(1, Math.min(7, Math.floor(days)));
  const start = utcWeekStart(now) + offset * DAY_MS;
  return { key: utcDayKey(start), start, end: start + length * DAY_MS };
}
/** Pencere şu an açık mı? (başlangıç dahil, bitiş hariç) */
export const windowOpen = (w: Window, now: number): boolean => now >= w.start && now < w.end;

/** Kalan süreyi "2g 3sa" / "5sa 12dk" / "9dk" biçiminde yazar. */
export function leftText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / MIN_MS));
  const d = Math.floor(total / 1440), h = Math.floor((total % 1440) / 60), m = total % 60;
  if (d > 0) return `${d}g ${h}sa`;
  if (h > 0) return `${h}sa ${m}dk`;
  return `${Math.max(1, m)}dk`;
}

/* ───────────── Güvenilir saat ───────────── */

export interface ClockState {
  /** Şimdiye kadar görülen en ileri güvenilir zaman (ms). Saat geri alınsa bile düşmez. */
  seen: number;
}

/**
 * Canlı işlemler için kullanılacak "şimdi".
 *  - Sunucu saati biliniyorsa (`serverNowMs`): sunucu esastır, kayıttaki iz sunucuya göre düzeltilir
 *    (cihaz saatini ileri alıp sonra sunucuya bağlanan oyuncunun izi böylece geri döner).
 *  - Sunucuya hiç ulaşılamadıysa: cihaz saati kullanılır ama GERİ ALINAMAZ — daha önce görülen
 *    en ileri zamanın altına inmez; günlük/haftalık sıfırlamayı saati geri sararak tekrar yaşatmak olmaz.
 * Cihaz saatini İLERİ almak çevrimdışıyken engellenemez; sunucuya bağlanınca düzeltilir.
 */
export function trustedNow(clock: ClockState, localNow: number, serverNowMs: number | null = null): number {
  if (serverNowMs !== null && Number.isFinite(serverNowMs)) {
    const t = safeTime(serverNowMs);
    clock.seen = t;
    return t;
  }
  const t = Math.max(safeTime(localNow), clock.seen);
  clock.seen = t;
  return t;
}
