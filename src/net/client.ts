// SAHİBİ: HESAP 09. Sunucu hesabı istemcisi; Profil ekranındaki hesap ve komşu paneline bağlı.
// Oturum belirteci localStorage'da; fetch ve depolama dışarıdan verilebilir (test için).
import type { ApiError, AttackOk, AuthOk, MeOk, NeighborsOk, StatsOk, TimeOk } from '../../server/api-types';

export type NetResult<T> =
  | T
  | { ok: false; error: string; code: ApiError['code'] | 'network'; status: number; retryAfterSec?: number; protectedUntil?: number; attacksLeft?: number };
type Fail = Extract<NetResult<{ ok: true }>, { ok: false }>;

export interface NetStorage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface NetOptions {
  fetch?: (input: string, init?: RequestInit) => Promise<Response>;
  storage?: NetStorage | null;
  /** İstemci saati (ms). Yalnızca sunucu saatiyle farkı ölçmek için. */
  clock?: () => number;
}

const TOKEN_KEY = 'arena-session';
const PLAYER_KEY = 'arena-player-id';

function browserStorage(): NetStorage | null { try { return globalThis.localStorage ?? null; } catch { return null; } }

export function createNetClient(opts: NetOptions = {}) {
  const doFetch = opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const clock = opts.clock ?? (() => Date.now());
  const store = (): NetStorage | null => (opts.storage !== undefined ? opts.storage : browserStorage());
  let memoryToken: string | null = null;
  /** sunucu saati − istemci saati; her yanıtla güncellenir. */
  let skewMs = 0;

  const readToken = (): string | null => { try { return store()?.getItem(TOKEN_KEY) ?? memoryToken; } catch { return memoryToken; } };
  const writeToken = (t: string | null): void => {
    memoryToken = t;
    try { const s = store(); if (s) { if (t) s.setItem(TOKEN_KEY, t); else s.removeItem(TOKEN_KEY); } } catch { /* depolama kapalı: bellekte kalır */ }
  };
  const readPlayerId = (): string | undefined => { try { return store()?.getItem(PLAYER_KEY) ?? undefined; } catch { return undefined; } };

  async function call<T extends { ok: true }>(method: string, path: string, body?: unknown, auth = true): Promise<NetResult<T>> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = auth ? readToken() : null;
    if (auth && !token) return { ok: false, error: 'Giriş yapılmamış.', code: 'unauthorized', status: 401 };
    if (token) headers.Authorization = `Bearer ${token}`;
    let res: Response;
    try {
      res = await doFetch(path, { method, headers, cache: 'no-store', ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    } catch {
      return { ok: false, error: 'Sunucuya ulaşılamadı.', code: 'network', status: 0 };
    }
    let data: unknown;
    try { data = await res.json(); } catch { return { ok: false, error: 'Sunucu yanıtı okunamadı.', code: 'network', status: res.status }; }
    const d = data as { ok?: boolean; serverNow?: number; error?: string; code?: ApiError['code']; retryAfterSec?: number; protectedUntil?: number; attacksLeft?: number };
    if (typeof d.serverNow === 'number') skewMs = d.serverNow - clock();
    if (res.status === 401 && auth) writeToken(null); // oturum geçersiz: sil, yeniden giriş istensin
    if (!res.ok || d.ok !== true) {
      const f: Fail = { ok: false, error: d.error ?? `Sunucu yanıtı: ${res.status}`, code: d.code ?? 'unavailable', status: res.status };
      if (d.retryAfterSec !== undefined) f.retryAfterSec = d.retryAfterSec;
      if (d.protectedUntil !== undefined) f.protectedUntil = d.protectedUntil;
      if (d.attacksLeft !== undefined) f.attacksLeft = d.attacksLeft;
      return f;
    }
    return data as T;
  }

  async function authed(r: NetResult<AuthOk>): Promise<NetResult<AuthOk>> {
    if (r.ok) writeToken(r.session.token);
    return r;
  }

  return {
    hasSession: (): boolean => !!readToken(),
    register: async (name: string, password: string): Promise<NetResult<AuthOk>> =>
      authed(await call<AuthOk>('POST', '/api/account/register', { name, password, ...(readPlayerId() ? { playerId: readPlayerId() } : {}) }, false)),
    login: async (name: string, password: string): Promise<NetResult<AuthOk>> =>
      authed(await call<AuthOk>('POST', '/api/account/login', { name, password }, false)),
    logout: async (): Promise<void> => { if (readToken()) await call<{ ok: true }>('POST', '/api/account/logout', undefined, true); writeToken(null); },
    me: (): Promise<NetResult<MeOk>> => call<MeOk>('GET', '/api/account/me'),
    /** Sunucu saati (kimlik gerekmez): oyun saatini kalibre etmek için. */
    time: (): Promise<NetResult<TimeOk>> => call<TimeOk>('GET', '/api/time', undefined, false),
    neighbors: (radius?: number): Promise<NetResult<NeighborsOk>> =>
      call<NeighborsOk>('GET', `/api/world/neighbors${radius ? `?radius=${Math.floor(radius)}` : ''}`),
    attack: (targetId: string): Promise<NetResult<AttackOk>> => call<AttackOk>('POST', '/api/world/attack', { targetId }),
    /** Bildirilen seviye/kupa: sunucu doğrulamaz, yalnızca komşu listesinde görünür. */
    reportStats: (level: number, trophies: number): Promise<NetResult<StatsOk>> => call<StatsOk>('PUT', '/api/account/stats', { level, trophies }),
    /** Sunucu saatine göre şimdi (ms). Koruma sayacı için `Date.now()` yerine bunu kullan. */
    serverNow: (): number => clock() + skewMs,
    protectionLeftMs: (protectedUntil: number): number => Math.max(0, protectedUntil - (clock() + skewMs)),
  };
}

export type NetClient = ReturnType<typeof createNetClient>;
/** Uygulamanın ortak istemcisi. İçe aktarmak depolamaya dokunmaz; ilk çağrıda dokunur. */
export const net: NetClient = createNetClient();
