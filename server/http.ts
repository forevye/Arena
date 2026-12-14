// SAHİBİ: HESAP 09. Yanıt ve gövde okuma yardımcıları.
import type { ApiError, ApiErrorCode } from './api-types';

export const json = (data: unknown, status = 200, extra: Record<string, string> = {}): Response => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
});

export function fail(status: number, code: ApiErrorCode, error: string, extra: Partial<ApiError> = {}): Response {
  const body: ApiError = { ok: false, error, code, ...extra };
  const headers: Record<string, string> = {};
  if (extra.retryAfterSec) headers['Retry-After'] = String(extra.retryAfterSec);
  return json(body, status, headers);
}

export type Body = { ok: true; body: Record<string, unknown> } | { ok: false; res: Response };

export async function readBody(request: Request, maxBytes: number): Promise<Body> {
  const declared = Number(request.headers.get('Content-Length') ?? 0);
  if (declared > maxBytes) return { ok: false, res: fail(413, 'too_large', 'İstek çok büyük.') };
  let text: string;
  try { text = await request.text(); } catch { return { ok: false, res: fail(400, 'bad_request', 'İstek okunamadı.') }; }
  if (text.length > maxBytes) return { ok: false, res: fail(413, 'too_large', 'İstek çok büyük.') };
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return { ok: false, res: fail(400, 'bad_request', 'Geçersiz JSON.') }; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, res: fail(400, 'bad_request', 'Gövde bir nesne olmalı.') };
  return { ok: true, body: parsed as Record<string, unknown> };
}

export const methodNotAllowed = (allow: string): Response => json(
  { ok: false, error: 'Bu yöntem desteklenmiyor.', code: 'method_not_allowed' satisfies ApiErrorCode }, 405, { Allow: allow },
);

/** İstemci adresi: yalnızca Cloudflare'ın koyduğu başlık. Yoksa tek ortak kova. */
export const clientIp = (request: Request): string => request.headers.get('CF-Connecting-IP') ?? 'unknown';
