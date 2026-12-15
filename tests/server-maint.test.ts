// Sunucu: /api/save eşzamanlılık + yazma sınırı, günlük temizlik, 0003 göçü. Sahte D1 = gerçek SQLite + gerçek göç dosyaları.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import worker, { handle, runMaintenance, type Env } from '../server/index';
import type { D1Database, D1Statement } from '../server/d1';
import { cleanup } from '../server/maintenance';
import { CONFIG } from '../server/config';
import { limitKey, lockedForMs, recordHit } from '../server/ratelimit';

const MIG = (f: string): string => readFileSync(fileURLToPath(new URL(`../migrations/${f}`, import.meta.url)), 'utf8');
const FILES = ['0001_create_player_saves.sql', '0002_accounts_world.sql', '0003_indexes_cleanup.sql'];
const DAY = 24 * 3600 * 1000, T0 = Date.UTC(2026, 11, 15, 12, 0, 0), ID = 'b2d1a58e-5d45-4bc1-9a8a-9a3c2c03c1c5';

function fakeD1(sql: DatabaseSync): D1Database {
  return {
    prepare(query: string): D1Statement {
      let params: SQLInputValue[] = [];
      const pos = () => { const idx = [...query.matchAll(/\?(\d+)/g)].map(m => Number(m[1]) - 1); return { q: query.replace(/\?\d+/g, '?'), a: idx.length ? idx.map(i => params[i]) : params }; };
      const st: D1Statement = {
        bind(...v: unknown[]) { params = v as SQLInputValue[]; return st; },
        async first<T>() { const p = pos(); const r = sql.prepare(p.q).get(...p.a); return r ? ({ ...r } as T) : null; },
        async all<T>() { const p = pos(); return { success: true, results: sql.prepare(p.q).all(...p.a).map(r => ({ ...r }) as T) }; },
        async run() { const p = pos(); const i = sql.prepare(p.q).run(...p.a); return { success: true, meta: { changes: Number(i.changes) } }; },
      };
      return st;
    },
  };
}
function makeEnv(files = FILES): { env: Env; sql: DatabaseSync } {
  const sql = new DatabaseSync(':memory:');
  for (const f of files) sql.exec(MIG(f));
  return { sql, env: { DB: fakeD1(sql), ASSETS: { fetch: async () => new Response('static') } } };
}
const put = (env: Env, now: number, save: object, base?: number) => handle(new Request('https://arena.test/api/save', {
  method: 'PUT', headers: { 'X-Player-Id': ID, ...(base !== undefined ? { 'X-Base-Updated-At': String(base) } : {}) }, body: JSON.stringify({ save }),
}), env, now);

test('Migration 0003: yalnızca indeks ekler, tekrar çalışınca zarar vermez', () => {
  const text = MIG('0003_indexes_cleanup.sql').replace(/--.*$/gm, '');
  assert.doesNotMatch(text, /\b(DROP|DELETE|UPDATE|ALTER|TRUNCATE|REPLACE|INSERT)\b/i);
  assert.doesNotMatch(text, /CREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF NOT EXISTS)/i);
  const { sql } = makeEnv(); sql.exec(MIG('0003_indexes_cleanup.sql'));
  const idx = sql.prepare("SELECT name FROM sqlite_master WHERE type='index'").all().map(r => String(r.name));
  for (const n of ['idx_sessions_expires', 'idx_login_attempts_window', 'idx_attack_locks_expires', 'idx_attacks_started', 'idx_player_saves_updated', 'idx_accounts_last_login']) assert.ok(idx.includes(n), n);
});

test('/api/save: başlıksız yazma eskisi gibi çalışır; çok sık yazma 429 + Retry-After alır', async () => {
  const { env } = makeEnv();
  const first = await put(env, T0, { v: 2, a: 1 });
  assert.equal(first.status, 200);
  assert.equal((await first.json() as { updatedAt: number }).updatedAt, T0);
  const tooSoon = await put(env, T0 + CONFIG.saveMinGapMs - 1, { v: 2, a: 2 });
  assert.equal(tooSoon.status, 429);
  assert.ok(Number(tooSoon.headers.get('Retry-After')) >= 1);
  assert.equal((await put(env, T0 + CONFIG.saveMinGapMs, { v: 2, a: 3 })).status, 200);
  const get = await handle(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': ID } }), env, T0);
  assert.deepEqual((await get.json() as { save: unknown }).save, { v: 2, a: 3 });
});

test('/api/save: X-Base-Updated-At eşleşirse yazar, başka cihaz yazdıysa 409 verir ve kaydı ezmez', async () => {
  const { env } = makeEnv();
  const r1 = await put(env, T0, { v: 2, dev: 'A' });
  const t1 = (await r1.json() as { updatedAt: number }).updatedAt;
  const r2 = await put(env, T0 + 10_000, { v: 2, dev: 'A2' }, t1);          // doğru sürüm
  assert.equal(r2.status, 200);
  const t2 = (await r2.json() as { updatedAt: number }).updatedAt;
  const stale = await put(env, T0 + 20_000, { v: 2, dev: 'B' }, t1);        // eski sürümle gelen ikinci cihaz
  assert.equal(stale.status, 409);
  const body = await stale.json() as { code: string; updatedAt: number };
  assert.equal(body.code, 'conflict'); assert.equal(body.updatedAt, t2);
  const get = await handle(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': ID } }), env, T0);
  assert.deepEqual((await get.json() as { save: unknown }).save, { v: 2, dev: 'A2' }, 'eski sürüm yeni kaydı ezmemeli');
  assert.equal((await put(env, T0 + 30_000, { v: 2, dev: 'x' }, 12345 as number)).status, 409, 'var olmayan sürüm = çakışma');
  const bad = await handle(new Request('https://arena.test/api/save', { method: 'PUT', headers: { 'X-Player-Id': ID, 'X-Base-Updated-At': 'abc' }, body: JSON.stringify({ save: { v: 2 } }) }), env, T0 + 60_000);
  assert.equal(bad.status, 200, 'geçersiz başlık yok sayılır (eski istemci uyumu)');
});

test('Temizlik: süresi dolanlar silinir, geçerli oturum/kilit/saldırı kayıtları ve oyuncu kayıtları korunur', async () => {
  const { env, sql } = makeEnv();
  const ins = (q: string, ...a: SQLInputValue[]) => sql.prepare(q).run(...a);
  ins('INSERT INTO sessions VALUES (?,?,?,?)', 'old', 'a1', T0 - 40 * DAY, T0 - 10 * DAY);
  ins('INSERT INTO sessions VALUES (?,?,?,?)', 'live', 'a1', T0 - DAY, T0 + 29 * DAY);
  ins('INSERT INTO login_attempts VALUES (?,?,?,?)', 'stale', 3, T0 - 5 * 3600_000, 0);
  ins('INSERT INTO login_attempts VALUES (?,?,?,?)', 'recent', 3, T0 - 60_000, 0);
  ins('INSERT INTO login_attempts VALUES (?,?,?,?)', 'locked', 5, T0 - 5 * 3600_000, T0 + 60_000);
  ins('INSERT INTO attack_locks VALUES (?,?,?,?,?)', 't1', 'x', 'at1', T0 - 3600_000, T0 - 1);
  ins('INSERT INTO attack_locks VALUES (?,?,?,?,?)', 't2', 'x', 'at2', T0, T0 + 600_000);
  ins("INSERT INTO attacks VALUES (?,?,?,?,?,'started')", 'old', 'x', 't', '2026-10-01', T0 - 60 * DAY);
  ins("INSERT INTO attacks VALUES (?,?,?,?,?,'started')", 'new', 'x', 't', '2026-12-14', T0 - DAY);
  ins('INSERT INTO player_saves VALUES (?,?,?)', 'p1', '{"v":2}', T0 - 400 * DAY);
  const r = await cleanup(env.DB!, T0);
  assert.deepEqual(r, { sessions: 1, loginAttempts: 1, attackLocks: 1, attacks: 1 });
  const left = (t: string, col: string) => sql.prepare(`SELECT ${col} AS k FROM ${t} ORDER BY ${col}`).all().map(x => String(x.k));
  assert.deepEqual(left('sessions', 'token_hash'), ['live']);
  assert.deepEqual(left('login_attempts', 'key'), ['locked', 'recent']);
  assert.deepEqual(left('attack_locks', 'target_id'), ['t2']);
  assert.deepEqual(left('attacks', 'id'), ['new']);
  assert.deepEqual(left('player_saves', 'player_id'), ['p1'], 'eski de olsa oyuncu kaydı otomatik silinmez');
  assert.deepEqual(await cleanup(env.DB!, T0), { sessions: 0, loginAttempts: 0, attackLocks: 0, attacks: 0 }, 'ikinci çalıştırma zararsız');
});

test('Temizlik: 500\'den fazla satır turlar hâlinde silinir; scheduled() ve DB yokken runMaintenance çökmez', async () => {
  const { env, sql } = makeEnv();
  const st = sql.prepare('INSERT INTO sessions VALUES (?,?,?,?)');
  sql.exec('BEGIN'); for (let i = 0; i < 1200; i++) st.run(`s${i}`, 'a', 0, 1); sql.exec('COMMIT');
  assert.equal((await cleanup(env.DB!, T0)).sessions, 1200);
  await runMaintenance({ ASSETS: env.ASSETS }, T0);   // DB yok: sessizce döner
  let waited: Promise<unknown> | null = null;
  worker.scheduled(null, env, { waitUntil: p => { waited = p; } });
  assert.ok(waited); await waited;
});

test('Hız sınırı: tek sorguyla en geç kilit bitişi bulunur', async () => {
  const { env } = makeEnv();
  const a = await limitKey('n', 'ali'), b = await limitKey('i', '1.2.3.4');
  assert.equal(await lockedForMs(env.DB!, [a, b], T0), 0);
  assert.equal(await lockedForMs(env.DB!, [], T0), 0);
  const rule = { windowMs: 60_000, max: 2, lockMs: 120_000 };
  await recordHit(env.DB!, a, T0, rule); await recordHit(env.DB!, a, T0, rule);
  assert.equal(await lockedForMs(env.DB!, [a, b], T0), 120_000);
  assert.equal(await lockedForMs(env.DB!, [a, b], T0 + 130_000), 0);
});
