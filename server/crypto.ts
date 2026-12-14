// SAHİBİ: HESAP 09. Parola (PBKDF2-SHA256, tuzlu) ve rastgele belirteç yardımcıları. Yalnızca Web Crypto.
import { CONFIG } from './config';

const enc = new TextEncoder();
const FORMAT = 'pbkdf2-sha256';

export function randomBytes(n: number): Uint8Array {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}
export const toHex = (b: Uint8Array): string => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const toB64 = (b: Uint8Array): string => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
export const toB64Url = (b: Uint8Array): string => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64(s: string): Uint8Array | null {
  try { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; } catch { return null; }
}
export const randomId = (bytes: number): string => toHex(randomBytes(bytes));

export async function sha256Hex(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text) as BufferSource)));
}

// (TypeScript sürümleri arasında Uint8Array jenerik farkı olduğu için BufferSource'a açıkça çeviriyoruz.)
async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password) as BufferSource, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256));
}

/** Sabit süreli karşılaştırma (uzunluk farkı da tüm döngüyü çalıştırır). */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/** `pbkdf2-sha256$<yineleme>$<tuz>$<özet>` — parola düz saklanmaz, her hesabın tuzu ayrıdır. */
export async function hashPassword(password: string, iterations: number = CONFIG.pbkdf2Iterations): Promise<string> {
  const salt = randomBytes(16);
  return `${FORMAT}$${iterations}$${toB64(salt)}$${toB64(await derive(password, salt, iterations))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [fmt, iterText, saltText, hashText] = stored.split('$');
  const iterations = Number(iterText);
  if (fmt !== FORMAT || !Number.isInteger(iterations) || iterations < 1 || iterations > 1_000_000) return false;
  const salt = fromB64(saltText ?? ''); const expected = fromB64(hashText ?? '');
  if (!salt || !expected) return false;
  return timingSafeEqual(await derive(password, salt, iterations), expected);
}

/** Olmayan ad için de aynı işi yapıp süre farkından hesap varlığı sızmasın. */
let dummy: Promise<string> | null = null;
export async function burnPasswordTime(password: string): Promise<void> {
  dummy ??= hashPassword('arena-dummy-password');
  await verifyPassword(password, await dummy);
}
