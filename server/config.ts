// SAHİBİ: HESAP 09. Sunucu sayıları tek yerde. Sözleşmedeki iki sabit oradan alınır.
import { PROTECTION_MS, PROTECTED_DAILY_ATTACKS } from '../shared/contract/v3';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const CONFIG = {
  /** Yeni hesabın koruma süresi (SUNUCU saatiyle). */
  protectionMs: PROTECTION_MS,
  /** Hâlâ korumadaki oyuncunun günlük saldırı sınırı. */
  protectedDailyAttacks: PROTECTED_DAILY_ATTACKS,
  /** Koruması bitmiş oyuncunun günlük saldırı sınırı. VARSAYIM: sözleşmede yok, Hesap 10 / sahibi onaylasın. */
  dailyAttacks: 10,
  /** Bir hedefe başlatılan saldırı kilidi bu kadar sürer; sonuç doğrulaması olmadığı için kendiliğinden düşer. */
  attackLockMs: 10 * MIN,
  sessionMs: 30 * DAY,
  maxSessionsPerAccount: 5,
  /** Cloudflare Workers PBKDF2 için en çok 100000 yineleme kabul eder. */
  pbkdf2Iterations: 100_000,
  name: { min: 3, max: 20 },
  password: { min: 8, max: 128 },
  login: {
    perName: { windowMs: 15 * MIN, max: 5, lockMs: 15 * MIN },
    perIp: { windowMs: 15 * MIN, max: 20, lockMs: 15 * MIN },
  },
  register: { perIp: { windowMs: HOUR, max: 10, lockMs: HOUR } },
  neighbors: { defaultRadius: 3, maxRadius: 6, limit: 60 },
  plotMaxTries: 64,
  /** /api/save: aynı oyuncu için iki yazma arasındaki en kısa süre (D1 ücretsiz yazma kotasını korur). */
  saveMinGapMs: 2000,
  /** Bitmiş saldırı kayıtları bu kadar gün saklanır, sonra günlük temizlikte silinir. */
  attackLogDays: 30,
  bodyMaxBytes: 4096,
  levelMax: 200,
  trophiesMax: 100_000,
} as const;

/** Günlük sınırın günü: sunucunun UTC günü (YYYY-MM-DD). */
export const dayKey = (now: number): string => new Date(now).toISOString().slice(0, 10);
