// SAHİBİ: HESAP 09. Cloudflare D1'in kullandığımız küçük yüzeyi.
export interface D1Meta { changes?: number; [key: string]: unknown }
export interface D1Result<T = unknown> { success: boolean; results?: T[]; meta?: D1Meta }
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run<T = unknown>(): Promise<D1Result<T>>;
}
export interface D1Database { prepare(query: string): D1Statement }

export interface Env {
  DB?: D1Database;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/** UNIQUE / PRIMARY KEY çakışması mı? (D1 hata metni "UNIQUE constraint failed: ..." içerir.) */
export const isUniqueViolation = (e: unknown): boolean =>
  e instanceof Error && /unique|constraint/i.test(e.message);
