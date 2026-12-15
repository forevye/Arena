// SAHİBİ: HESAP 09. D1 tabanlı deneme sınırı (giriş ve kayıt). Anahtarlar özetlenir: ham ad/IP saklanmaz.
import type { D1Database } from './d1';
import { sha256Hex } from './crypto';

export interface Rule { readonly windowMs: number; readonly max: number; readonly lockMs: number }

export async function limitKey(prefix: 'n' | 'i' | 'r', value: string): Promise<string> {
  return `${prefix}:${(await sha256Hex(value)).slice(0, 32)}`;
}

/** Anahtarlardan herhangi biri kilitliyse kalan ms; değilse 0. */
export async function lockedForMs(db: D1Database, keys: string[], now: number): Promise<number> {
  if (!keys.length) return 0;
  const marks = keys.map((_, i) => `?${i + 1}`).join(', ');   // tek sorgu: anahtar başına gidiş-dönüş yok
  const row = await db.prepare(`SELECT MAX(locked_until) AS until FROM login_attempts WHERE key IN (${marks})`).bind(...keys).first<{ until: number | null }>();
  return Math.max(0, (row?.until ?? 0) - now);
}

/** Tek ifadeyle (yarış güvenli) sayaç artırır; pencere dolduysa sıfırdan başlar, sınıra varınca kilitler. */
export async function recordHit(db: D1Database, key: string, now: number, rule: Rule): Promise<void> {
  await db.prepare(`INSERT INTO login_attempts (key, fails, window_start, locked_until)
    VALUES (?1, 1, ?2, CASE WHEN 1 >= ?4 THEN ?2 + ?5 ELSE 0 END)
    ON CONFLICT(key) DO UPDATE SET
      fails = CASE WHEN ?2 - window_start > ?3 THEN 1 ELSE fails + 1 END,
      window_start = CASE WHEN ?2 - window_start > ?3 THEN ?2 ELSE window_start END,
      locked_until = CASE WHEN (CASE WHEN ?2 - window_start > ?3 THEN 1 ELSE fails + 1 END) >= ?4 THEN ?2 + ?5 ELSE locked_until END`)
    .bind(key, now, rule.windowMs, rule.max, rule.lockMs).run();
}

export async function clearKey(db: D1Database, key: string): Promise<void> {
  await db.prepare('DELETE FROM login_attempts WHERE key = ?1').bind(key).run();
}
