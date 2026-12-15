// Günlük temizlik (Cloudflare Cron Trigger). Süresi dolan oturum/kilit/deneme satırları ve eski saldırı kayıtları silinir;
// oyuncu kayıtları (player_saves) ve hesaplar ASLA otomatik silinmez. Her çalıştırma sınırlı sayıda ifade kullanır.
import { CONFIG } from './config';
import type { D1Database } from './d1';

export interface CleanupResult { sessions: number; loginAttempts: number; attackLocks: number; attacks: number }

const DAY = 24 * 60 * 60_000;
const BATCH = 500;
const MAX_ROUNDS = 4;   // tablo başına en çok 4 × 500 satır; kalanı ertesi gün

/** `rowid` alt sorgusuyla sınırlı silme (D1'de DELETE ... LIMIT yok). Etkilenen satır sayısını döndürür. */
async function purge(db: D1Database, table: string, where: string, ...params: unknown[]): Promise<number> {
  let total = 0;
  for (let i = 0; i < MAX_ROUNDS; i++) {
    const r = await db.prepare(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE ${where} LIMIT ${BATCH})`).bind(...params).run();
    const n = r.meta?.changes ?? 0;
    total += n;
    if (n < BATCH) break;
  }
  return total;
}

export async function cleanup(db: D1Database, now: number): Promise<CleanupResult> {
  return {
    sessions: await purge(db, 'sessions', 'expires_at <= ?1', now),
    // Pencere ve kilit bittiyse sayaç anlamsızdır (en uzun pencere: kayıt, 1 saat; payı ×2).
    loginAttempts: await purge(db, 'login_attempts', 'locked_until <= ?1 AND window_start < ?2', now, now - 2 * 60 * 60_000),
    attackLocks: await purge(db, 'attack_locks', 'expires_at <= ?1', now),
    attacks: await purge(db, 'attacks', 'started_at < ?1', now - CONFIG.attackLogDays * DAY),
  };
}
