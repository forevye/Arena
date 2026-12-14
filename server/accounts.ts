// SAHİBİ: HESAP 09. Kayıt, giriş, oturum, hesap bilgisi.
import type { AuthOk, MeOk, PublicAccount, SessionInfo, StatsOk } from './api-types';
import { CONFIG, dayKey } from './config';
import { burnPasswordTime, hashPassword, randomBytes, randomId, sha256Hex, toB64Url, verifyPassword } from './crypto';
import { type D1Database, isUniqueViolation } from './d1';
import { fail, json, readBody } from './http';
import { clearKey, limitKey, lockedForMs, recordHit } from './ratelimit';
import { allocatePlot, plotOf } from './plots';

export interface AccountRow {
  id: string; name: string; name_key: string; pass_hash: string; player_id: string | null;
  level: number; trophies: number; created_at: number; protected_until: number; last_login_at: number;
}
const COLS = 'id, name, name_key, pass_hash, player_id, level, trophies, created_at, protected_until, last_login_at';

const NAME_RE = new RegExp(`^[\\p{L}\\p{N}_-]{${CONFIG.name.min},${CONFIG.name.max}}$`, 'u');
const BOT_LIKE = /^bot[\s_\-\d]*$/;
const PLAYER_ID_RE = /^[a-z0-9-]{20,80}$/i;
const nameKeyOf = (name: string): string => name.normalize('NFKC').toLowerCase();

export function validateName(name: unknown): string | null {
  if (typeof name !== 'string') return 'Oyuncu adı gerekli.';
  const n = name.normalize('NFKC').trim();
  if (n !== name) return 'Ad başında/sonunda boşluk veya garip karakter olamaz.';
  if (!NAME_RE.test(n)) return `Ad ${CONFIG.name.min}-${CONFIG.name.max} karakter olmalı; yalnızca harf, rakam, _ ve - kullanılabilir.`;
  if (BOT_LIKE.test(nameKeyOf(n))) return 'Bu ad botlara ayrılmış.';
  return null;
}
export function validatePassword(password: unknown, name: string): string | null {
  if (typeof password !== 'string') return 'Parola gerekli.';
  if (password.length < CONFIG.password.min) return `Parola en az ${CONFIG.password.min} karakter olmalı.`;
  if (password.length > CONFIG.password.max) return `Parola en çok ${CONFIG.password.max} karakter olabilir.`;
  if (password.toLowerCase() === name.toLowerCase()) return 'Parola oyuncu adıyla aynı olamaz.';
  return null;
}

export function publicAccount(a: AccountRow, plot: { gx: number; gy: number } | null, now: number): PublicAccount {
  return {
    id: a.id, name: a.name, level: a.level, trophies: a.trophies,
    protectedUntil: a.protected_until, protectedLeftMs: Math.max(0, a.protected_until - now),
    gx: plot?.gx ?? 0, gy: plot?.gy ?? 0,
  };
}

async function createSession(db: D1Database, accountId: string, now: number): Promise<SessionInfo> {
  const token = toB64Url(randomBytes(32));
  const expiresAt = now + CONFIG.sessionMs;
  await db.prepare('INSERT INTO sessions (token_hash, account_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(await sha256Hex(token), accountId, now, expiresAt).run();
  // Süresi dolanları ve en yeni N'den fazlasını temizle (yalnızca bu hesabın oturumları).
  await db.prepare('DELETE FROM sessions WHERE account_id = ?1 AND (expires_at <= ?2 OR token_hash NOT IN (SELECT token_hash FROM sessions WHERE account_id = ?1 ORDER BY created_at DESC, token_hash LIMIT ?3))')
    .bind(accountId, now, CONFIG.maxSessionsPerAccount).run();
  return { token, expiresAt };
}

const TOKEN_RE = /^Bearer ([A-Za-z0-9_-]{43})$/;
export const bearerToken = (request: Request): string | null => TOKEN_RE.exec(request.headers.get('Authorization') ?? '')?.[1] ?? null;

/** Geçerli oturumun sahibi; yoksa null. Süre kontrolü SUNUCU saatiyle. */
export async function authenticate(db: D1Database, request: Request, now: number): Promise<AccountRow | null> {
  const token = bearerToken(request);
  if (!token) return null;
  return db.prepare(`SELECT ${COLS.split(', ').map(c => `a.${c}`).join(', ')} FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?1 AND s.expires_at > ?2 LIMIT 1`)
    .bind(await sha256Hex(token), now).first<AccountRow>();
}
export const unauthorized = (): Response => fail(401, 'unauthorized', 'Oturum yok ya da süresi dolmuş. Yeniden giriş yap.');

const wait = (ms: number): number => Math.max(1, Math.ceil(ms / 1000));
const rateLimited = (ms: number): Response => fail(429, 'rate_limited', 'Çok fazla deneme. Biraz bekleyip tekrar dene.', { retryAfterSec: wait(ms) });

export async function handleRegister(db: D1Database, request: Request, ip: string, now: number): Promise<Response> {
  const ipKey = await limitKey('r', ip);
  const locked = await lockedForMs(db, [ipKey], now);
  if (locked > 0) return rateLimited(locked);

  const parsed = await readBody(request, CONFIG.bodyMaxBytes);
  if (!parsed.ok) return parsed.res;
  const { name, password, playerId } = parsed.body;
  const nameProblem = validateName(name);
  if (nameProblem) return fail(400, 'bad_request', nameProblem);
  const cleanName = name as string;
  const passProblem = validatePassword(password, cleanName);
  if (passProblem) return fail(400, 'bad_request', passProblem);
  if (playerId !== undefined && (typeof playerId !== 'string' || !PLAYER_ID_RE.test(playerId))) return fail(400, 'bad_request', 'Geçersiz oyuncu kimliği.');

  await recordHit(db, ipKey, now, CONFIG.register.perIp); // başarılı da olsa sayılır: toplu hesap açmayı yavaşlatır
  const nameKey = nameKeyOf(cleanName);
  const taken = await db.prepare('SELECT 1 AS x FROM accounts WHERE name_key = ?1 LIMIT 1').bind(nameKey).first();
  if (taken) return fail(409, 'name_taken', 'Bu oyuncu adı alınmış.');

  const id = randomId(16);
  const protectedUntil = now + CONFIG.protectionMs; // SUNUCU saati: istemci saati hiç kullanılmaz
  const passHash = await hashPassword(password as string);
  try {
    await db.prepare('INSERT INTO accounts (id, name, name_key, pass_hash, player_id, level, trophies, created_at, protected_until, last_login_at) VALUES (?1, ?2, ?3, ?4, ?5, 1, 0, ?6, ?7, ?6)')
      .bind(id, cleanName, nameKey, passHash, (playerId as string | undefined) ?? null, now, protectedUntil).run();
  } catch (e) {
    if (isUniqueViolation(e)) return fail(409, 'name_taken', 'Bu oyuncu adı alınmış.'); // iki istek aynı anda geldi
    throw e;
  }
  let plot: { gx: number; gy: number };
  try { plot = await allocatePlot(db, id); } catch (e) {
    await db.prepare('DELETE FROM accounts WHERE id = ?1').bind(id).run(); // arazisiz hesap bırakma
    throw e;
  }
  const session = await createSession(db, id, now);
  const row: AccountRow = { id, name: cleanName, name_key: nameKey, pass_hash: passHash, player_id: (playerId as string | undefined) ?? null, level: 1, trophies: 0, created_at: now, protected_until: protectedUntil, last_login_at: now };
  const body: AuthOk = { ok: true, session, account: publicAccount(row, plot, now), serverNow: now };
  return json(body, 201);
}

export async function handleLogin(db: D1Database, request: Request, ip: string, now: number): Promise<Response> {
  const parsed = await readBody(request, CONFIG.bodyMaxBytes);
  if (!parsed.ok) return parsed.res;
  const { name, password } = parsed.body;
  if (typeof name !== 'string' || typeof password !== 'string' || name.length > 100 || password.length > 1024) {
    return fail(400, 'bad_request', 'Ad ve parola gerekli.');
  }
  const nameKey = nameKeyOf(name.trim());
  const nKey = await limitKey('n', nameKey);
  const iKey = await limitKey('i', ip);
  const locked = await lockedForMs(db, [nKey, iKey], now);
  if (locked > 0) return rateLimited(locked); // kilitliyken doğru parola bile denenmez

  const row = await db.prepare(`SELECT ${COLS} FROM accounts WHERE name_key = ?1 LIMIT 1`).bind(nameKey).first<AccountRow>();
  let ok = false;
  if (row) ok = await verifyPassword(password, row.pass_hash);
  else await burnPasswordTime(password);
  if (!row || !ok) {
    await recordHit(db, nKey, now, CONFIG.login.perName);
    await recordHit(db, iKey, now, CONFIG.login.perIp);
    return fail(401, 'bad_credentials', 'Ad ya da parola yanlış.'); // hangisinin yanlış olduğunu söyleme
  }
  await clearKey(db, nKey);
  await db.prepare('UPDATE accounts SET last_login_at = ?2 WHERE id = ?1').bind(row.id, now).run();
  const session = await createSession(db, row.id, now);
  const body: AuthOk = { ok: true, session, account: publicAccount(row, await plotOf(db, row.id), now), serverNow: now };
  return json(body);
}

export async function handleLogout(db: D1Database, request: Request): Promise<Response> {
  const token = bearerToken(request);
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256Hex(token)).run();
  return json({ ok: true });
}

export async function attacksToday(db: D1Database, accountId: string, now: number): Promise<number> {
  const r = await db.prepare('SELECT COUNT(*) AS n FROM attacks WHERE attacker_id = ?1 AND day = ?2').bind(accountId, dayKey(now)).first<{ n: number }>();
  return r?.n ?? 0;
}
export const attackLimitFor = (a: AccountRow, now: number): number =>
  a.protected_until > now ? CONFIG.protectedDailyAttacks : CONFIG.dailyAttacks;

export async function handleMe(db: D1Database, account: AccountRow, now: number): Promise<Response> {
  const body: MeOk = {
    ok: true, account: publicAccount(account, await plotOf(db, account.id), now),
    attacksToday: await attacksToday(db, account.id, now), attackLimit: attackLimitFor(account, now), serverNow: now,
  };
  return json(body);
}

/** İstemcinin bildirdiği seviye/kupa. DOĞRULANMAZ: yalnızca komşu listesinde görünür, ödül/koruma vermez. */
export async function handleStats(db: D1Database, request: Request, account: AccountRow, now: number): Promise<Response> {
  const parsed = await readBody(request, CONFIG.bodyMaxBytes);
  if (!parsed.ok) return parsed.res;
  const { level, trophies } = parsed.body;
  if (!Number.isInteger(level) || (level as number) < 1 || (level as number) > CONFIG.levelMax) return fail(400, 'bad_request', 'Geçersiz seviye.');
  if (!Number.isInteger(trophies) || (trophies as number) < 0 || (trophies as number) > CONFIG.trophiesMax) return fail(400, 'bad_request', 'Geçersiz kupa sayısı.');
  await db.prepare('UPDATE accounts SET level = ?2, trophies = ?3 WHERE id = ?1').bind(account.id, level, trophies).run();
  const row: AccountRow = { ...account, level: level as number, trophies: trophies as number };
  const body: StatsOk = { ok: true, account: publicAccount(row, await plotOf(db, account.id), now), serverNow: now };
  return json(body);
}
