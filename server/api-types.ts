// SAHİBİ: HESAP 09. Sunucu ↔ istemci yanıt şekilleri. Yalnızca tip; çalışma zamanı kodu yok.
export interface PublicAccount {
  id: string; name: string; level: number; trophies: number;
  /** Koruma bitişi: SUNUCU saatiyle, ms. */
  protectedUntil: number; protectedLeftMs: number;
  gx: number; gy: number;
}
export interface SessionInfo { token: string; expiresAt: number }
export interface TimeOk { ok: true; serverNow: number }
export interface AuthOk { ok: true; session: SessionInfo; account: PublicAccount; serverNow: number }
export interface MeOk { ok: true; account: PublicAccount; attacksToday: number; attackLimit: number; serverNow: number }
export interface Neighbor {
  id: string; name: string; level: number; trophies: number;
  gx: number; gy: number; distance: number;
  protectedUntil: number; protectedLeftMs: number;
  /** Şu an başkası bu hedefe saldırıyor. */
  locked: boolean;
}
export interface NeighborsOk { ok: true; me: PublicAccount; radius: number; neighbors: Neighbor[]; serverNow: number }
export interface AttackOk {
  ok: true; attackId: string; startedAt: number; lockExpiresAt: number;
  target: Pick<Neighbor, 'id' | 'name' | 'level' | 'trophies'>;
  attacksToday: number; attacksLeft: number; serverNow: number;
}
export interface StatsOk { ok: true; account: PublicAccount; serverNow: number }

export type ApiErrorCode =
  | 'bad_request' | 'too_large' | 'unauthorized' | 'not_found' | 'method_not_allowed'
  | 'name_taken' | 'bad_credentials' | 'rate_limited'
  | 'target_protected' | 'target_locked' | 'daily_limit' | 'self_attack' | 'out_of_range'
  | 'unavailable';
export interface ApiError {
  ok: false; error: string; code: ApiErrorCode;
  retryAfterSec?: number; protectedUntil?: number; attacksLeft?: number;
}
