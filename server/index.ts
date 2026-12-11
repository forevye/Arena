export interface Env {
  DB?: D1Database;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface D1Result<T = unknown> { success: boolean; results?: T[]; meta?: Record<string, unknown> }
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = unknown>(): Promise<T | null>;
  run<T = unknown>(): Promise<D1Result<T>>;
}
interface D1Database { prepare(query: string): D1Statement }

const json = (data: unknown, status = 200): Response => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
const validId = (value: string | null): value is string => !!value && /^[a-z0-9-]{20,80}$/i.test(value);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({ ok: true, service: 'arena-api', database: !!env.DB });
    }
    if (url.pathname === '/api/save') {
      if (!env.DB) return json({ ok: false, error: 'D1 database is not connected.' }, 503);
      const id = request.headers.get('X-Player-Id');
      if (!validId(id)) return json({ ok: false, error: 'Invalid player id.' }, 400);

      if (request.method === 'GET') {
        try {
          const row = await env.DB.prepare('SELECT save_json, updated_at FROM player_saves WHERE player_id = ?1 LIMIT 1').bind(id).first<{ save_json: string; updated_at: number }>();
          if (!row) return json({ ok: false, error: 'Save not found.' }, 404);
          let save: unknown;
          try { save = JSON.parse(row.save_json); } catch { return json({ ok: false, error: 'Stored save is invalid.' }, 500); }
          return json({ ok: true, save, updatedAt: row.updated_at });
        } catch { return json({ ok: false, error: 'Database read failed.' }, 503); }
      }

      if (request.method === 'PUT') {
        const length = Number(request.headers.get('Content-Length') ?? 0);
        if (length > 600_000) return json({ ok: false, error: 'Save is too large.' }, 413);
        let body: { save?: unknown };
        try { body = await request.json() as { save?: unknown }; } catch { return json({ ok: false, error: 'Invalid JSON.' }, 400); }
        const raw = body?.save;
        if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 2) return json({ ok: false, error: 'Unsupported save version.' }, 400);
        const encoded = JSON.stringify(raw);
        if (encoded.length > 600_000) return json({ ok: false, error: 'Save is too large.' }, 413);
        try {
          await env.DB.prepare(`INSERT INTO player_saves (player_id, save_json, updated_at)
            VALUES (?1, ?2, ?3)
            ON CONFLICT(player_id) DO UPDATE SET save_json = excluded.save_json, updated_at = excluded.updated_at`)
            .bind(id, encoded, Date.now()).run();
          return json({ ok: true, saved: true });
        } catch { return json({ ok: false, error: 'Database write failed.' }, 503); }
      }
      return json({ ok: false, error: 'Method not allowed.' }, 405);
    }
    return env.ASSETS.fetch(request);
  },
};
