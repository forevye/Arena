import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from '../server/index';

const PLAYER_ID = 'b2d1a58e-5d45-4bc1-9a8a-9a3c2c03c1c5';

function mockEnv(): Env {
  const rows = new Map<string, { save_json: string; updated_at: number }>();
  const DB = {
    prepare(sql: string) {
      let values: unknown[] = [];
      const statement = {
        bind(...args: unknown[]) { values = args; return statement; },
        async first<T>() {
          if (!sql.startsWith('SELECT')) return null;
          return (rows.get(String(values[0])) ?? null) as T | null;
        },
        async run<T>() {
          if (sql.includes('INSERT INTO player_saves')) {
            rows.set(String(values[0]), { save_json: String(values[1]), updated_at: Number(values[2]) });
          }
          return { success: true, results: [], meta: { changes: 1 } } as unknown as { success: boolean; results?: T[] };
        },
      };
      return statement;
    },
  };
  return {
    DB: DB as unknown as NonNullable<Env['DB']>,
    ASSETS: { fetch: async () => new Response('static asset') },
  };
}

test('Worker: sağlık endpointi D1 bağını raporlar', async () => {
  const response = await worker.fetch(new Request('https://arena.test/api/health'), mockEnv());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, service: 'arena-api', database: true });
});

test('Worker: kayıt doğrulaması, yazma ve okuma akışı', async () => {
  const env = mockEnv();
  const invalid = await worker.fetch(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': 'short' } }), env);
  assert.equal(invalid.status, 400);

  const missing = await worker.fetch(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': PLAYER_ID } }), env);
  assert.equal(missing.status, 404);

  const saved = { v: 2, lastSeen: 123456, profile: { name: 'Oyuncu' } };
  const put = await worker.fetch(new Request('https://arena.test/api/save', {
    method: 'PUT', headers: { 'X-Player-Id': PLAYER_ID, 'Content-Type': 'application/json' },
    body: JSON.stringify({ save: saved }),
  }), env);
  assert.equal(put.status, 200);
  const putBody = await put.json() as { ok: boolean; saved: boolean; updatedAt: unknown };
  assert.equal(putBody.ok, true);
  assert.equal(putBody.saved, true);
  assert.equal(typeof putBody.updatedAt, 'number');   // istemci bir sonraki yazmada X-Base-Updated-At olarak geri gönderir

  const get = await worker.fetch(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': PLAYER_ID } }), env);
  assert.equal(get.status, 200);
  const body = await get.json() as { save: typeof saved };
  assert.deepEqual(body.save, saved);
});

test('Worker: D1 bağlı değilken kayıt endpointi 503 döner', async () => {
  const env: Env = { ASSETS: { fetch: async () => new Response('static asset') } };
  const response = await worker.fetch(new Request('https://arena.test/api/save', { headers: { 'X-Player-Id': PLAYER_ID } }), env);
  assert.equal(response.status, 503);
});
