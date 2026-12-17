// SAHİBİ: HESAP 09. /api/health ve /api/save AYNEN korunur; hesap ve dünya uçları eklendi.
import { authenticate, handleLogin, handleLogout, handleMe, handleRegister, handleStats, unauthorized } from './accounts';
import type { Env } from './d1';
import { clientIp, fail, json, methodNotAllowed } from './http';
import { handleAttack, handleNeighbors } from './world';
import { CONFIG } from './config';
import { cleanup } from './maintenance';

export type { Env } from './d1';

const validId = (value: string | null): value is string => !!value && /^[a-z0-9-]{20,80}$/i.test(value);

/** Hesap ve dünya uçları. Eşleşmezse null (istek statik dosyalara düşer). `now` SUNUCU saatidir. */
async function routeAccountsAndWorld(request: Request, env: Env, url: URL, now: number): Promise<Response | null> {
  const path = url.pathname;
  const routes: Record<string, string> = {
    '/api/account/register': 'POST', '/api/account/login': 'POST', '/api/account/logout': 'POST',
    '/api/account/me': 'GET', '/api/account/stats': 'PUT',
    '/api/world/neighbors': 'GET', '/api/world/attack': 'POST',
  };
  if (!(path in routes)) return path.startsWith('/api/account/') || path.startsWith('/api/world/') ? fail(404, 'not_found', 'Böyle bir uç yok.') : null;
  if (request.method !== routes[path]) return methodNotAllowed(routes[path]);
  const db = env.DB;
  if (!db) return fail(503, 'unavailable', 'Veritabanı bağlı değil.');
  try {
    if (path === '/api/account/register') return await handleRegister(db, request, clientIp(request), now);
    if (path === '/api/account/login') return await handleLogin(db, request, clientIp(request), now);
    if (path === '/api/account/logout') return await handleLogout(db, request);
    const me = await authenticate(db, request, now);
    if (!me) return unauthorized();
    if (path === '/api/account/me') return await handleMe(db, me, now);
    if (path === '/api/account/stats') return await handleStats(db, request, me, now);
    if (path === '/api/world/neighbors') return await handleNeighbors(db, url, me, now);
    return await handleAttack(db, request, me, now);
  } catch {
    return fail(503, 'unavailable', 'Veritabanı hatası. Biraz sonra tekrar dene.'); // iç hata metni dışarı verilmez
  }
}

/** Tüm istekler buradan geçer. `now`: sunucu saati (testte sabit verilebilir). */
export async function handle(request: Request, env: Env, now: number): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/api/health' && request.method === 'GET') {
    return json({ ok: true, service: 'arena-api', database: !!env.DB });
  }
  // İstemci saatini kalibre etmek için sunucu saati (kimlik ve veritabanı gerekmez; /api/health yanıtı değişmedi).
  if (url.pathname === '/api/time' && request.method === 'GET') return json({ ok: true, serverNow: now });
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
      // İyimser eşzamanlılık: istemci `X-Base-Updated-At` gönderirse yalnızca satır hâlâ o sürümdeyse yazılır
      // (başka cihaz yazdıysa 409). Başlık yoksa eski davranış: koşulsuz yazma. Her iki durumda da yazma sıklığı sınırlıdır.
      const baseHeader = request.headers.get('X-Base-Updated-At');
      const base = baseHeader !== null && /^\d{1,15}$/.test(baseHeader) ? Number(baseHeader) : null;
      try {
        const res = await env.DB.prepare(`INSERT INTO player_saves (player_id, save_json, updated_at)
          VALUES (?1, ?2, ?3)
          ON CONFLICT(player_id) DO UPDATE SET save_json = excluded.save_json, updated_at = excluded.updated_at
          WHERE (?4 IS NULL OR player_saves.updated_at = ?4) AND player_saves.updated_at <= ?5`)
          .bind(id, encoded, now, base, now - CONFIG.saveMinGapMs).run();
        if ((res.meta?.changes ?? 0) === 1) return json({ ok: true, saved: true, updatedAt: now });
        const cur = await env.DB.prepare('SELECT updated_at FROM player_saves WHERE player_id = ?1 LIMIT 1').bind(id).first<{ updated_at: number }>();
        if (base !== null && cur && cur.updated_at !== base) return json({ ok: false, error: 'Save changed on another device.', code: 'conflict', updatedAt: cur.updated_at }, 409);
        return json({ ok: false, error: 'Too many saves. Try again shortly.', code: 'rate_limited' }, 429, { 'Retry-After': String(Math.ceil(CONFIG.saveMinGapMs / 1000)) });
      } catch { return json({ ok: false, error: 'Database write failed.' }, 503); }
    }
    return json({ ok: false, error: 'Method not allowed.' }, 405);
  }
  const account = await routeAccountsAndWorld(request, env, url, now);
  if (account) return account;
  return env.ASSETS.fetch(request);
}

/** Cron Trigger: günde bir, süresi dolan satırları temizler. Hata verirse Cloudflare günlüğüne düşer; oyun etkilenmez. */
export async function runMaintenance(env: Env, now: number): Promise<void> {
  if (!env.DB) return;
  const r = await cleanup(env.DB, now);
  console.log('arena-maintenance', JSON.stringify(r));
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => handle(request, env, Date.now()),
  scheduled: (_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): void => { ctx.waitUntil(runMaintenance(env, Date.now())); },
};
