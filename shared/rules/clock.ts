// Güvenilir oyun saati. Cihaz saati geri alınır ya da ileri sıçratılırsa üretim, inşa, eğitim ve sandık süreleri
// bedava ilerlemesin. Saf fonksiyonlar: DOM, localStorage ve fetch yok; depolama ve sunucu saati `src/app/clock.ts` içinde bağlanır.
//
// Kurallar:
//  1) Güvenilir zaman (t) asla geri gitmez. Cihaz saati geri alınırsa oyun saati donmaz, monoton saatle (ya da yeni oturumda 0 ile) devam eder.
//  2) Aynı oturumda zaman yalnızca monoton saatle ilerler; cihaz saatindeki ileri sıçrama sayılmaz.
//     (Sekme arka plandan dönünce `mono: null` verilir ve 3. kural geçerli olur: uyku/kilit ekranı süresi kaybolmaz.)
//  3) Yeni oturumda (uygulama kapalıyken geçen süre) en çok `offlineCreditHours` kadar süre sayılır.
//  4) Taze bir sunucu saati varsa otoritedir: geride kalan süre sunucuya yetiştirilir, ileri alınmış zaman sunucu yetişene kadar bekletilir.
import { B } from './data';

export const OFFLINE_CREDIT_MS: number = B.economy.offlineCreditHours * 3_600_000;
export const CLOCK_TOLERANCE_MS: number = B.economy.clockToleranceSec * 1000;
export const SERVER_TOLERANCE_MS: number = B.economy.serverToleranceSec * 1000;
export const SERVER_FRESH_MS: number = B.economy.serverFreshMinutes * 60_000;

/** t: son güvenilir oyun zamanı; w: o ana karşılık gelen cihaz saati. */
export interface ClockState { t: number; w: number }
export type ClockEvent = 'ok' | 'rewind' | 'jump' | 'offline-cap' | 'server-hold';
export interface ClockInput {
  /** Cihaz saati (Date.now). */
  wall: number;
  /** Aynı oturumda son okumadan beri monoton saatin (performance.now) ilerlediği ms; oturum yeni başladıysa null. */
  mono: number | null;
  /** Sunucu saati tahmini (taze bir yanıttan türetilmiş); yoksa null. */
  server?: number | null;
}
export interface ClockReading {
  state: ClockState;
  event: ClockEvent;
  /** Cihaz saatine göre geçen ama oyun saatine eklenmeyen süre (ms). */
  ignoredMs: number;
}

const validTime = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

export const freshClock = (wall: number, server?: number | null): ClockState => ({ t: validTime(server) ? server : wall, w: wall });

/** Kayıtlı durumu doğrular; bozuksa null (yeni saat başlatılır). */
export function cleanClock(raw: unknown): ClockState | null {
  if (!raw || typeof raw !== 'object') return null;
  const { t, w } = raw as Record<string, unknown>;
  return validTime(t) && validTime(w) ? { t, w } : null;
}

export function readClock(prev: ClockState | null, input: ClockInput): ClockReading {
  const wall = validTime(input.wall) ? input.wall : (prev?.w ?? 0);
  const server = validTime(input.server) ? input.server : null;
  if (!prev || !validTime(prev.t) || !validTime(prev.w)) return { state: freshClock(wall, server), event: 'ok', ignoredMs: 0 };

  const dWall = wall - prev.w;
  let advance: number;
  let event: ClockEvent = 'ok';
  let ignored = 0;

  if (input.mono !== null && Number.isFinite(input.mono)) {
    // Aynı oturum: gerçek ilerlemenin tek kaynağı monoton saattir; cihaz saati yalnızca sapmayı sınıflamak için okunur.
    // (Tolerans içindeki küçük sapmalar da sayılmaz: yoksa saniyede bir küçük ileri sıçrama ile zaman hızlandırılabilirdi.)
    const mono = Math.max(0, input.mono);
    const diff = dWall - mono;
    advance = mono;
    if (diff < -CLOCK_TOLERANCE_MS) event = 'rewind';
    else if (diff > CLOCK_TOLERANCE_MS) { event = 'jump'; ignored = diff; }
  } else if (dWall < 0) {
    // Yeni oturum, cihaz saati geride: bu aralıkta ilerleme yok (ama kayıp da yok).
    advance = 0;
    if (dWall < -CLOCK_TOLERANCE_MS) event = 'rewind';
  } else if (dWall > OFFLINE_CREDIT_MS) {
    advance = OFFLINE_CREDIT_MS; event = 'offline-cap'; ignored = dWall - OFFLINE_CREDIT_MS;
  } else advance = dWall;

  let t = prev.t + advance;
  if (server !== null) {
    if (t < server) { t = server; ignored = 0; if (event === 'offline-cap') event = 'ok'; }          // sunucu onayladı: tüm süre sayılır
    else if (t > server + SERVER_TOLERANCE_MS) { t = Math.max(prev.t, server + SERVER_TOLERANCE_MS); event = 'server-hold'; }
  }
  return { state: { t, w: wall }, event, ignoredMs: ignored };
}
