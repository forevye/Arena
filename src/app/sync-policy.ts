// Bulut eşitlemesinin saf kuralları (DOM/ağ yok → test edilebilir).

/** Kayıt metninin parmak izi: `lastSeen` hariç (her kayıtta değişir). Aynıysa sunucuya yeniden yazmaya gerek yok. */
export function payloadSig(json: string): string {
  const text = json.replace(/"lastSeen":\d+/g, '"lastSeen":0');
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 16777619) >>> 0; b = (Math.imul(b, 31) + text.charCodeAt(i)) >>> 0; }
  return `${text.length}.${a.toString(36)}.${b.toString(36)}`;
}

export const SYNC = {
  /** Son değişiklikten sonra beklenecek süre. */
  debounceMs: 4000,
  /** İki başarılı yazma arasındaki en kısa süre. */
  minGapMs: 12_000,
  /** Hata sonrası ilk bekleme ve tavan (üstel artar). */
  backoffBaseMs: 15_000, backoffMaxMs: 300_000,
} as const;

/** Art arda `failures` hatadan sonraki bekleme. */
export const backoffMs = (failures: number): number =>
  failures <= 0 ? 0 : Math.min(SYNC.backoffMaxMs, SYNC.backoffBaseMs * 2 ** Math.min(10, failures - 1));

/** Bir sonraki eşitlemeye kaç ms var? (hata bekleme süresi ve en kısa aralık birlikte gözetilir) */
export function nextDelayMs(now: number, lastPutAt: number, failures: number): number {
  return Math.max(SYNC.debounceMs, lastPutAt + SYNC.minGapMs - now, backoffMs(failures));
}
