// HESAP 09 — sunucu: hesap, koruma, saldırı kilidi. Sahte D1 = gerçek SQLite (node:sqlite) + gerçek migration dosyaları.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import worker, { handle, type Env } from '../server/index';
import type { D1Database, D1Statement } from '../server/d1';
import type { ApiError, AttackOk, AuthOk, MeOk, NeighborsOk } from '../server/api-types';
import { spiralCell } from '../server/plots';
import { CONFIG } from '../server/config';
import { hashPassword, verifyPassword } from '../server/crypto';
import { PROTECTION_MS, PROTECTED_DAILY_ATTACKS } from '../shared/contract/v3';
import { createNetClient } from '../src/net/client';

const MIG = (f: string): string => readFileSync(fileURLToPath(new URL(`../migrations/${f}`, import.meta.url)), 'utf8');
const MIGRATIONS = ['0001_create_player_saves.sql', '0002_accounts_world.sql', '0003_indexes_cleanup.sql'];
const DAY = 24 * 3600 * 1000;
const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const PW = 'sağlam-parola-1';

interface Fake { env: Env; sql: DatabaseSync }
function fakeD1(sql: DatabaseSync): D1Database {
  return {
    prepare(query: string): D1Statement {
      let params: SQLInputValue[] = [];
      // Node's built-in SQLite binds ?1 differently from Cloudflare D1. Convert
      // numbered placeholders to positional ? while preserving repeated indexes.
      const positional = () => {
        const indexes = [...query.matchAll(/\?(\d+)/g)].map(m => Number(m[1]) - 1);
        return { sql: query.replace(/\?\d+/g, '?'), args: indexes.length ? indexes.map(i => params[i]) : params };
      };
      const st: D1Statement = {
        bind(...v: unknown[]) { params = v as SQLInputValue[]; return st; },
        async first<T>() { const p = positional(); const r = sql.prepare(p.sql).get(...p.args); return r ? ({ ...r } as T) : null; },
        async all<T>() { const p = positional(); return { success: true, results: sql.prepare(p.sql).all(...p.args).map(r => ({ ...r }) as T) }; },
        async run() { const p = positional(); const i = sql.prepare(p.sql).run(...p.args); return { success: true, meta: { changes: Number(i.changes) } }; },
      };
      return st;
    },
  };
}
function makeEnv(): Fake {
  const sql = new DatabaseSync(':memory:');
  for (const f of MIGRATIONS) sql.exec(MIG(f));
  return { sql, env: { DB: fakeD1(sql), ASSETS: { fetch: async () => new Response('static asset') } } };
}

type ErrFields = Partial<Omit<ApiError, 'ok'>>;
interface CallOpts { body?: unknown; token?: string; ip?: string; now?: number }
async function call<T = Record<string, unknown>>(f: Fake, method: string, path: string, o: CallOpts = {}): Promise<{ status: number; body: T & ErrFields; headers: Headers }> {
  const headers: Record<string, string> = { 'CF-Connecting-IP': o.ip ?? '1.1.1.1' };
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (o.token) headers.Authorization = `Bearer ${o.token}`;
  const res = await handle(new Request(`https://arena.test${path}`, { method, headers, ...(o.body !== undefined ? { body: JSON.stringify(o.body) } : {}) }), f.env, o.now ?? T0);
  return { status: res.status, body: await res.json() as T & ErrFields, headers: res.headers };
}
const register = (f: Fake, name: string, o: CallOpts & { password?: string } = {}) =>
  call<AuthOk>(f, 'POST', '/api/account/register', { ...o, body: { name, password: o.password ?? PW } });
async function signUp(f: Fake, name: string, now = T0, ip = '1.1.1.1'): Promise<{ token: string; id: string }> {
  const r = await register(f, name, { now, ip });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { token: r.body.session.token, id: r.body.account.id };
}

/* ── migration ── */
test('Migration 0002: yalnızca ekleme (DROP/DELETE/UPDATE/ALTER yok) ve tekrar çalışınca zarar vermez', () => {
  const text = MIG('0002_accounts_world.sql').replace(/--.*$/gm, '');
  assert.doesNotMatch(text, /\b(DROP|DELETE|UPDATE|ALTER|TRUNCATE|REPLACE)\b/i);
  const f = makeEnv();
  f.sql.exec(MIG('0002_accounts_world.sql')); // ikinci kez
  const tables = f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => String(r.name));
  for (const t of ['player_saves', 'accounts', 'plots', 'sessions', 'login_attempts', 'attacks', 'attack_locks']) assert.ok(tables.includes(t), t);
});

/* ── eski uçlar ── */
test('Eski uçlar: /api/health ve /api/save aynı çalışır (gerçek SQLite üzerinde)', async () => {
  const f = makeEnv();
  const health = await call(f, 'GET', '/api/health');
  assert.deepEqual(health.body, { ok: true, service: 'arena-api', database: true });
  const id = 'b2d1a58e-5d45-4bc1-9a8a-9a3c2c03c1c5';
  const put = await handle(new Request('https://arena.test/api/save', { method: 'PUT', headers: { 'X-Player-Id': id }, body: JSON.stringify({ save: { v: 2, x: 1 } }) }), f.env, T0);
  assert.equal(put.status, 200);
  const get = await handle(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': id } }), f.env, T0);
  assert.deepEqual((await get.json() as { save: unknown }).save, { v: 2, x: 1 });
  const other = await handle(new Request('https://arena.test/index.html'), f.env, T0);
  assert.equal(await other.text(), 'static asset');
  assert.equal((await worker.fetch(new Request('https://arena.test/api/health'), f.env)).status, 200);
});

/* ── parola ── */
test('Parola: PBKDF2 tuzlu, düz saklanmaz, doğrulama çalışır', async () => {
  const a = await hashPassword('merhaba-dunya'); const b = await hashPassword('merhaba-dunya');
  assert.match(a, /^pbkdf2-sha256\$100000\$/);
  assert.notEqual(a, b); // tuz farklı
  assert.ok(!a.includes('merhaba-dunya'));
  assert.equal(await verifyPassword('merhaba-dunya', a), true);
  assert.equal(await verifyPassword('merhaba-dunyA', a), false);
  assert.equal(await verifyPassword('x', 'bozuk'), false);
  assert.equal(await verifyPassword('x', 'pbkdf2-sha256$999999999$AAAA$AAAA'), false);
});

/* ── kayıt ── */
test('Kayıt: hesap açılır, koruma SUNUCU saatiyle 3 gün, parola veritabanında düz değil, istemci saati yok sayılır', async () => {
  const f = makeEnv();
  const r = await call<AuthOk>(f, 'POST', '/api/account/register', { now: T0, body: { name: 'Zeynep_1', password: PW, now: 1, protectedUntil: 5 } });
  assert.equal(r.status, 201);
  assert.equal(r.body.account.protectedUntil, T0 + PROTECTION_MS);
  assert.equal(r.body.account.protectedLeftMs, PROTECTION_MS);
  assert.equal(r.body.serverNow, T0);
  assert.match(r.body.session.token, /^[A-Za-z0-9_-]{43}$/);
  const row = f.sql.prepare('SELECT * FROM accounts').get() as Record<string, unknown>;
  assert.equal(row.protected_until, T0 + PROTECTION_MS);
  assert.ok(String(row.pass_hash).startsWith('pbkdf2-sha256$'));
  assert.ok(!JSON.stringify(row).includes(PW));
  const sess = f.sql.prepare('SELECT token_hash FROM sessions').get() as { token_hash: string };
  assert.notEqual(sess.token_hash, r.body.session.token); // belirteç düz saklanmaz
});

test('Çift kayıt: aynı ad (büyük/küçük harf farkıyla da) 409, tek hesap kalır', async () => {
  const f = makeEnv();
  await signUp(f, 'Kahraman');
  const again = await register(f, 'Kahraman', { now: T0 + 1000, ip: '2.2.2.2' });
  assert.equal(again.status, 409); assert.equal(again.body.code, 'name_taken');
  const upper = await register(f, 'KAHRAMAN', { now: T0 + 2000, ip: '3.3.3.3' });
  assert.equal(upper.status, 409);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM accounts').get() as { n: number }).n, 1);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM plots').get() as { n: number }).n, 1);
});

test('Kayıt doğrulaması: kötü ad/parola/bot adı/bozuk gövde 400; yanlış yöntem 405', async () => {
  const f = makeEnv();
  let n = 0;
  for (const body of [
    { name: 'ab', password: PW }, { name: 'x'.repeat(21), password: PW }, { name: 'a b c', password: PW }, { name: '<b>x</b>', password: PW },
    { name: ' Boşluklu', password: PW }, { name: 'Güzel', password: 'kısa' }, { name: 'Güzel', password: 'x'.repeat(129) },
    { name: 'Parolaadi', password: 'PAROLAADI' }, { name: 'bot_7', password: PW }, { name: 'BOT', password: PW },
    { name: 42, password: PW }, { name: 'Güzel' }, { name: 'Güzel', password: PW, playerId: 'kısa' },
  ]) {
    const r = await call<ApiError>(f, 'POST', '/api/account/register', { body, ip: `9.9.9.${n++}` });
    assert.equal(r.status, 400, JSON.stringify(body));
  }
  const bad = await handle(new Request('https://arena.test/api/account/register', { method: 'POST', body: '{bozuk' }), f.env, T0);
  assert.equal(bad.status, 400);
  const huge = await call<ApiError>(f, 'POST', '/api/account/register', { body: { name: 'Büyük', password: 'x'.repeat(10_000) } });
  assert.equal(huge.status, 413);
  assert.equal((await call(f, 'GET', '/api/account/register')).status, 405);
  assert.equal((await call(f, 'GET', '/api/account/yok')).status, 404);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM accounts').get() as { n: number }).n, 0);
});

test('Kayıt: aynı IP saatte en çok 10 deneme', async () => {
  const f = makeEnv();
  for (let i = 0; i < CONFIG.register.perIp.max; i++) await register(f, `Oyuncu${i}`, { now: T0 + i, ip: '5.5.5.5' });
  const blocked = await register(f, 'FazlaOyuncu', { now: T0 + 100, ip: '5.5.5.5' });
  assert.equal(blocked.status, 429); assert.ok((blocked.body.retryAfterSec ?? 0) > 0);
  assert.ok(blocked.headers.get('Retry-After'));
  const elsewhere = await register(f, 'FazlaOyuncu', { now: T0 + 100, ip: '6.6.6.6' });
  assert.equal(elsewhere.status, 201);
  const later = await register(f, 'GeçOyuncu', { now: T0 + CONFIG.register.perIp.lockMs + 1000, ip: '5.5.5.5' });
  assert.equal(later.status, 201);
});

/* ── giriş ── */
test('Giriş: doğru parola oturum verir; yanlış parola ve olmayan ad aynı 401 mesajı', async () => {
  const f = makeEnv();
  await signUp(f, 'Giren');
  const ok = await call<AuthOk>(f, 'POST', '/api/account/login', { body: { name: 'giren', password: PW }, now: T0 + 5000 });
  assert.equal(ok.status, 200); assert.equal(ok.body.account.name, 'Giren');
  const wrong = await call<ApiError>(f, 'POST', '/api/account/login', { body: { name: 'Giren', password: 'yanlış-parola' } });
  const ghost = await call<ApiError>(f, 'POST', '/api/account/login', { body: { name: 'Olmayan', password: PW } });
  assert.equal(wrong.status, 401); assert.equal(ghost.status, 401);
  assert.equal(wrong.body.error, ghost.body.error);
  assert.equal(wrong.body.code, 'bad_credentials');
  assert.ok(!JSON.stringify(wrong.body).includes('pbkdf2'));
});

test('Giriş sınırı: 5 yanlıştan sonra doğru parola bile 429; süre dolunca açılır; başka ad etkilenmez', async () => {
  const f = makeEnv();
  await signUp(f, 'Kilitli'); await signUp(f, 'Rahat', T0, '8.8.8.8');
  for (let i = 0; i < CONFIG.login.perName.max; i++) {
    const r = await call(f, 'POST', '/api/account/login', { body: { name: 'Kilitli', password: 'yanlış-parola' }, now: T0 + i * 1000, ip: `7.7.7.${i}` });
    assert.equal(r.status, 401);
  }
  const locked = await call<ApiError>(f, 'POST', '/api/account/login', { body: { name: 'Kilitli', password: PW }, now: T0 + 10_000, ip: '7.7.7.99' });
  assert.equal(locked.status, 429); assert.equal(locked.body.code, 'rate_limited'); assert.ok(locked.body.retryAfterSec! > 0);
  const other = await call(f, 'POST', '/api/account/login', { body: { name: 'Rahat', password: PW }, now: T0 + 10_000, ip: '8.8.8.8' });
  assert.equal(other.status, 200);
  const free = await call(f, 'POST', '/api/account/login', { body: { name: 'Kilitli', password: PW }, now: T0 + 5000 + CONFIG.login.perName.lockMs + CONFIG.login.perName.windowMs, ip: '7.7.7.99' });
  assert.equal(free.status, 200);
});

test('Giriş sınırı: başarılı giriş sayacı sıfırlar; tek IP 20 yanlıştan sonra kilitlenir', async () => {
  const f = makeEnv();
  await signUp(f, 'Sayaç');
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < CONFIG.login.perName.max - 1; i++) await call(f, 'POST', '/api/account/login', { body: { name: 'Sayaç', password: 'yanlış-parola' }, now: T0 + round });
    assert.equal((await call(f, 'POST', '/api/account/login', { body: { name: 'Sayaç', password: PW }, now: T0 + round })).status, 200);
  }
  const g = makeEnv();
  for (let i = 0; i < CONFIG.login.perIp.max; i++) await call(g, 'POST', '/api/account/login', { body: { name: `Hayalet${i}`, password: PW }, now: T0, ip: '4.4.4.4' });
  const r = await call<ApiError>(g, 'POST', '/api/account/login', { body: { name: 'Hayalet99', password: PW }, now: T0 + 1, ip: '4.4.4.4' });
  assert.equal(r.status, 429);
});

/* ── oturum ── */
test('Oturum: belirteçsiz/sahte/süresi dolmuş 401; çıkış belirteci siler; en çok 5 oturum', async () => {
  const f = makeEnv();
  const { token } = await signUp(f, 'Oturumcu');
  assert.equal((await call(f, 'GET', '/api/account/me')).status, 401);
  assert.equal((await call(f, 'GET', '/api/account/me', { token: 'A'.repeat(43) })).status, 401);
  const me = await call<MeOk>(f, 'GET', '/api/account/me', { token, now: T0 + 1000 });
  assert.equal(me.status, 200); assert.equal(me.body.attackLimit, PROTECTED_DAILY_ATTACKS); assert.equal(me.body.attacksToday, 0);
  assert.equal((await call(f, 'GET', '/api/account/me', { token, now: T0 + CONFIG.sessionMs + 1 })).status, 401);
  assert.equal((await call(f, 'POST', '/api/account/logout', { token })).status, 200);
  assert.equal((await call(f, 'GET', '/api/account/me', { token, now: T0 + 1000 })).status, 401);
  for (let i = 0; i < 8; i++) await call(f, 'POST', '/api/account/login', { body: { name: 'Oturumcu', password: PW }, now: T0 + 10 + i });
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM sessions').get() as { n: number }).n, CONFIG.maxSessionsPerAccount);
});

/* ── arazi yerleşimi ── */
test('Sarmal: hücreler benzersiz ve ardışık olanlar komşu', () => {
  const seen = new Set<string>(); let prev = spiralCell(0);
  assert.deepEqual(prev, [0, 0]);
  for (let k = 0; k < 2000; k++) {
    const c = spiralCell(k); const key = c.join(',');
    assert.ok(!seen.has(key), `tekrar: k=${k}`); seen.add(key);
    if (k > 0) assert.ok(Math.max(Math.abs(c[0] - prev[0]), Math.abs(c[1] - prev[1])) === 1, `k=${k} komşu değil`);
    prev = c;
  }
  for (let k = 0; k < 9; k++) assert.ok(Math.max(...spiralCell(k).map(Math.abs)) <= 1);
  for (let k = 9; k < 25; k++) assert.equal(Math.max(...spiralCell(k).map(Math.abs)), 2);
});

test('Yerleşim: yeni oyuncular yan yana, aynı hücre iki kez verilmez; dolu hücre atlanır', async () => {
  const f = makeEnv();
  const ids: string[] = [];
  for (let i = 0; i < 12; i++) ids.push((await signUp(f, `Komşu${i}`, T0, `10.0.0.${i}`)).id);
  const cells = f.sql.prepare('SELECT gx, gy FROM plots').all().map(r => `${r.gx},${r.gy}`);
  assert.equal(new Set(cells).size, 12);
  const far = f.sql.prepare('SELECT MAX(MAX(ABS(gx), ABS(gy))) AS m FROM plots').get() as { m: number };
  assert.ok(far.m <= 2);
  // Birisi sıradaki hücreyi (kayıt sayısı = 13 → hücre 13) çoktan almışsa kayıt bir sonrakine yerleşir.
  const taken = spiralCell(13);
  f.sql.prepare('INSERT INTO plots (account_id, gx, gy) VALUES (?, ?, ?)').run('elle-eklenen', taken[0], taken[1]);
  const extra = await register(f, 'Yarışçı', { now: T0, ip: '10.9.9.9' });
  assert.equal(extra.status, 201);
  assert.deepEqual([extra.body.account.gx, extra.body.account.gy], spiralCell(14));
  assert.equal((f.sql.prepare(`SELECT COUNT(DISTINCT gx || ',' || gy) AS n FROM plots`).get() as { n: number }).n, 14);
});

/* ── komşular ── */
test('Komşular: oturum şart; kendimi içermez; koruma/kilit bayrakları; parola özeti sızmaz', async () => {
  const f = makeEnv();
  const a = await signUp(f, 'Ahmet', T0, '1.0.0.1'); const b = await signUp(f, 'Burcu', T0, '1.0.0.2'); await signUp(f, 'Cemal', T0, '1.0.0.3');
  assert.equal((await call(f, 'GET', '/api/world/neighbors')).status, 401);
  const r = await call<NeighborsOk>(f, 'GET', '/api/world/neighbors', { token: a.token, now: T0 + 1000 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.neighbors.map(n => n.name).sort(), ['Burcu', 'Cemal']);
  assert.ok(r.body.neighbors.every(n => n.id !== a.id && n.distance >= 1 && n.protectedLeftMs === PROTECTION_MS - 1000 && n.locked === false));
  assert.ok(!JSON.stringify(r.body).includes('pbkdf2') && !JSON.stringify(r.body).includes('pass_hash'));
  // yarıçap 1..6 arasına sıkıştırılır
  assert.equal((await call<NeighborsOk>(f, 'GET', '/api/world/neighbors?radius=99', { token: a.token })).body.radius, CONFIG.neighbors.maxRadius);
  assert.equal((await call<NeighborsOk>(f, 'GET', '/api/world/neighbors?radius=abc', { token: a.token })).body.radius, CONFIG.neighbors.defaultRadius);
  void b;
});

/* ── saldırı ── */
const later = (extraMs = 0): number => T0 + PROTECTION_MS + 3600_000 + extraMs;

test('Saldırı: korumadaki hedefe saldırılamaz (403), koruma bitince olur; saldırgan kendine ve olmayana saldıramaz', async () => {
  const f = makeEnv();
  const a = await signUp(f, 'Saldırgan'); const t = await signUp(f, 'Hedef', T0, '1.0.0.2');
  const early = await call<ApiError>(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: t.id }, now: T0 + 3600_000 });
  assert.equal(early.status, 403); assert.equal(early.body.code, 'target_protected'); assert.equal(early.body.protectedUntil, T0 + PROTECTION_MS);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM attacks').get() as { n: number }).n, 0);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM attack_locks').get() as { n: number }).n, 0);
  // Sınırın tam üstü: protected_until == now artık korumasız sayılır.
  const edge = await call<AttackOk>(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: t.id }, now: T0 + PROTECTION_MS });
  assert.equal(edge.status, 200);
  const fresh = await signUp(f, 'Taze', later(0), '1.0.0.9'); // sonradan gelen yeni oyuncu korumada
  const toFresh = await call<ApiError>(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: fresh.id }, now: later(1000) });
  assert.equal(toFresh.body.code, 'target_protected');
  assert.equal((await call<ApiError>(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: a.id }, now: later() })).body.code, 'self_attack');
  assert.equal((await call(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: 'f'.repeat(32) }, now: later() })).status, 404);
  assert.equal((await call(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: "x'; DROP TABLE accounts;--" }, now: later() })).status, 400);
  assert.equal((await call(f, 'POST', '/api/world/attack', { body: { targetId: t.id } })).status, 401);
});

test('Saldırı kilidi: aynı hedefe aynı anda tek saldırı; süre dolunca açılır; komşular "locked" gösterir', async () => {
  const f = makeEnv();
  const a = await signUp(f, 'Birinci'); const b = await signUp(f, 'İkinci', T0, '1.0.0.2'); const t = await signUp(f, 'Kurban', T0, '1.0.0.3');
  const now = later();
  const first = await call<AttackOk>(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: t.id }, now });
  assert.equal(first.status, 200); assert.equal(first.body.lockExpiresAt, now + CONFIG.attackLockMs);
  const second = await call<ApiError>(f, 'POST', '/api/world/attack', { token: b.token, body: { targetId: t.id }, now: now + 1000 });
  assert.equal(second.status, 409); assert.equal(second.body.code, 'target_locked'); assert.ok(second.body.retryAfterSec! > 0);
  const own = await call<ApiError>(f, 'POST', '/api/world/attack', { token: a.token, body: { targetId: t.id }, now: now + 2000 });
  assert.equal(own.status, 409); // saldırgan da kilidi atlayamaz
  const view = await call<NeighborsOk>(f, 'GET', '/api/world/neighbors', { token: b.token, now: now + 1000 });
  assert.equal(view.body.neighbors.find(n => n.id === t.id)?.locked, true);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM attacks').get() as { n: number }).n, 1); // reddedilen kayıt bırakmaz
  const after = await call<AttackOk>(f, 'POST', '/api/world/attack', { token: b.token, body: { targetId: t.id }, now: now + CONFIG.attackLockMs });
  assert.equal(after.status, 200);
  assert.equal((f.sql.prepare('SELECT attacker_id FROM attack_locks').get() as { attacker_id: string }).attacker_id, b.id);
});

test('Saldırı kilidi: eşzamanlı iki istekten yalnızca biri geçer', async () => {
  const f = makeEnv();
  const a = await signUp(f, 'Yarış1'); const b = await signUp(f, 'Yarış2', T0, '1.0.0.2'); const t = await signUp(f, 'Yarış3', T0, '1.0.0.3');
  const now = later();
  const [x, y] = await Promise.all([a, b].map(p => call(f, 'POST', '/api/world/attack', { token: p.token, body: { targetId: t.id }, now })));
  assert.deepEqual([x.status, y.status].sort(), [200, 409]);
});

test('Günlük sınır: korumadaki saldırgan günde 3; yeni UTC günü yenilenir; korumasız saldırgan 10', async () => {
  const f = makeEnv();
  const targets: string[] = [];
  for (let i = 0; i < 4; i++) targets.push((await signUp(f, `Hedef${i}`, T0, `1.1.0.${i}`)).id);
  const start = T0 + PROTECTION_MS + 3600_000;
  const me = await signUp(f, 'Gezgin', start, '1.2.0.1'); // bu hesap start'tan itibaren 3 gün korumada
  const hit = (id: string, now: number) => call<AttackOk>(f, 'POST', '/api/world/attack', { token: me.token, body: { targetId: id }, now });
  for (let i = 0; i < PROTECTED_DAILY_ATTACKS; i++) {
    const r = await hit(targets[i], start + i * 60_000);
    assert.equal(r.status, 200); assert.equal(r.body.attacksLeft, PROTECTED_DAILY_ATTACKS - 1 - i);
  }
  const over = await hit(targets[3], start + 600_000);
  assert.equal(over.status, 429); assert.equal(over.body.code, 'daily_limit');
  assert.equal((await call<MeOk>(f, 'GET', '/api/account/me', { token: me.token, now: start + 600_000 })).body.attacksToday, 3);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM attack_locks WHERE target_id = ?').get(targets[3]) as { n: number }).n, 0); // reddedilen saldırı kilit bırakmaz
  const nextDay = Math.ceil(start / DAY) * DAY + 60_000; // sonraki UTC günü, hâlâ korumada
  assert.ok(nextDay < start + PROTECTION_MS);
  assert.equal((await hit(targets[3], nextDay)).status, 200);
  // Koruması biten saldırgan: sınır 10
  const vet = await signUp(f, 'Kıdemli', T0, '1.3.0.1');
  const many: string[] = [];
  for (let i = 0; i < 11; i++) many.push((await signUp(f, `Av${i}`, T0, `1.4.0.${i}`)).id);
  const day = start + 3 * DAY;
  let okCount = 0; let last = 0;
  for (const id of many) { const r = await call(f, 'POST', '/api/world/attack', { token: vet.token, body: { targetId: id }, now: day }); if (r.status === 200) okCount++; last = r.status; }
  assert.equal(okCount, CONFIG.dailyAttacks); assert.equal(last, 429);
});

test('Günlük sınır tek ifadeyle de korunur: ön kontrol atlansa bile 4. kayıt eklenmez', async () => {
  const f = makeEnv();
  const me = await signUp(f, 'Ani', later(), '2.0.0.1');
  const targets: string[] = [];
  for (let i = 0; i < 5; i++) targets.push((await signUp(f, `Mağdur${i}`, T0, `2.1.0.${i}`)).id);
  const now = later(1000);
  const results = await Promise.all(targets.map(id => call(f, 'POST', '/api/world/attack', { token: me.token, body: { targetId: id }, now })));
  assert.equal(results.filter(r => r.status === 200).length, PROTECTED_DAILY_ATTACKS);
  assert.equal((f.sql.prepare('SELECT COUNT(*) AS n FROM attacks').get() as { n: number }).n, PROTECTED_DAILY_ATTACKS);
});

test('Seviye/kupa bildirimi: sınırlar doğrulanır, komşu listesinde görünür', async () => {
  const f = makeEnv();
  const a = await signUp(f, 'Bildiren'); const b = await signUp(f, 'Gören', T0, '3.0.0.2');
  assert.equal((await call(f, 'PUT', '/api/account/stats', { token: a.token, body: { level: 0, trophies: 5 } })).status, 400);
  assert.equal((await call(f, 'PUT', '/api/account/stats', { token: a.token, body: { level: 5, trophies: -1 } })).status, 400);
  assert.equal((await call(f, 'PUT', '/api/account/stats', { token: a.token, body: { level: 5.5, trophies: 1 } })).status, 400);
  assert.equal((await call(f, 'PUT', '/api/account/stats', { token: a.token, body: { level: 7, trophies: 420 } })).status, 200);
  const view = await call<NeighborsOk>(f, 'GET', '/api/world/neighbors', { token: b.token });
  assert.deepEqual(view.body.neighbors.map(n => [n.level, n.trophies]), [[7, 420]]);
});

test('D1 yoksa hesap uçları 503 döner; veritabanı hatası iç ayrıntıyı sızdırmaz', async () => {
  const env: Env = { ASSETS: { fetch: async () => new Response('x') } };
  const r = await handle(new Request('https://arena.test/api/account/login', { method: 'POST', body: '{}' }), env, T0);
  assert.equal(r.status, 503);
  const broken: Env = { ...env, DB: { prepare: () => { throw new Error('SECRET internal detail'); } } };
  const r2 = await handle(new Request('https://arena.test/api/account/login', { method: 'POST', body: JSON.stringify({ name: 'Biri', password: PW }) }), broken, T0);
  assert.equal(r2.status, 503);
  assert.ok(!JSON.stringify(await r2.json()).includes('SECRET'));
});

/* ── istemci (src/net) ── */
test('İstemci: kayıt → saldırı akışı sunucuya karşı çalışır, belirteç saklanır, 401 oturumu siler, ağ hatası düzgün döner', async () => {
  const f = makeEnv();
  let clock = later();
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  const mk = (fetchImpl?: (i: string, init?: RequestInit) => Promise<Response>) => createNetClient({
    storage, clock: () => clock - 7_000, // istemci saati sunucudan 7 sn geride
    fetch: fetchImpl ?? ((input, init) => handle(new Request(`https://arena.test${input}`, { ...init, headers: { ...(init?.headers as Record<string, string>), 'CF-Connecting-IP': '9.0.0.1' } }), f.env, clock)),
  });
  const net = mk();
  assert.equal(net.hasSession(), false);
  const noSession = await net.me();
  assert.equal(noSession.ok === false && noSession.code, 'unauthorized');

  const victim = await signUp(f, 'İstemciHedef', T0, '9.1.1.1');
  const reg = await net.register('İstemciOyuncu', PW);
  assert.equal(reg.ok, true); assert.equal(net.hasSession(), true); assert.ok(mem.get('arena-session'));
  // İstemci saati 7 sn geride olsa da koruma sayacı sunucu saatine göre işler.
  assert.equal(net.protectionLeftMs((reg as AuthOk).account.protectedUntil), PROTECTION_MS);
  const nb = await net.neighbors();
  assert.ok(nb.ok && nb.neighbors.some(n => n.id === victim.id));
  const dup = await net.register('İstemciOyuncu', PW);
  assert.equal(dup.ok === false && dup.code, 'name_taken');
  const atk = await net.attack(victim.id);
  assert.ok(atk.ok && atk.attacksLeft === PROTECTED_DAILY_ATTACKS - 1);
  const locked = await net.attack(victim.id);
  assert.equal(locked.ok === false && locked.code, 'target_locked');
  assert.equal(locked.ok === false && locked.status, 409);
  // sunucu saati farkı: istemci 7 sn geri ama serverNow() sunucuyu verir
  assert.equal(net.serverNow(), clock);

  clock += CONFIG.sessionMs + 1000; // oturum süresi doldu
  const expired = await net.me();
  assert.equal(expired.ok === false && expired.status, 401);
  assert.equal(net.hasSession(), false); assert.equal(mem.has('arena-session'), false);

  const offline = mk(async () => { throw new TypeError('Failed to fetch'); });
  const bad = await offline.login('x', 'y');
  assert.deepEqual(bad.ok === false && [bad.code, bad.status], ['network', 0]);
  const garbage = await mk(async () => new Response('<html>', { status: 502 })).login('x', 'y');
  assert.equal(garbage.ok === false && garbage.code, 'network');
});
