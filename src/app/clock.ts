// Güvenilir oyun saatinin tarayıcı bağlantısı: cihaz saati, monoton saat, yerel depolama ve sunucu saati.
// Kuralların kendisi `shared/rules/clock.ts` içindedir (saf ve testli); burada yalnızca giriş/çıkış vardır.
import { SERVER_FRESH_MS, cleanClock, readClock, type ClockEvent, type ClockState } from '../../shared/rules/clock';

const KEY = 'cc2.clock';

let state: ClockState | null = null;
/** Son okumadaki monoton saat. */
let monoAt = 0;
/** Bu oturumda monoton bir başlangıç var mı? Arka plandan dönünce false olur (uyku sırasında monoton saat durmuş olabilir). */
let live = false;
/** En son görülen güvenilir zaman: dışarıya verilen saat asla geri gitmez. */
let high = 0;
let server: { at: number; mono: number } | null = null;
let lastEvent: ClockEvent = 'ok';

const mono = (): number => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

function load(): ClockState | null {
  try { return cleanClock(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return null; }
}
function persist(): void {
  try { if (state) localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* depolama kapalı: oturum içi koruma sürer */ }
}

/** Sunucu saati tahmini: son yanıttan beri geçen süre monoton saatle eklenir (cihaz saati değiştirilse de bozulmaz). Bayatsa null. */
export function serverEstimate(): number | null {
  if (!server) return null;
  const age = mono() - server.mono;
  return age >= 0 && age <= SERVER_FRESH_MS ? server.at + age : null;
}

export function initClock(): ClockEvent {
  state = load();
  const r = readClock(state, { wall: Date.now(), mono: null, server: null });
  state = r.state; lastEvent = r.event; monoAt = mono(); live = true; server = null;
  persist();
  return lastEvent;
}

/** Güvenilir oyun saati (ms). Okumalar arasında monoton saatle akar; hiçbir zaman geri gitmez. */
export function clockNow(): number {
  if (!state) initClock();
  high = Math.max(high, state!.t + Math.max(0, mono() - monoAt));
  return high;
}

/** Saniyede bir ve önemli anlarda: cihaz saatini güvenilir saatle karşılaştırır. */
export function pulseClock(): ClockEvent {
  if (!state) return initClock();
  const m = mono();
  const r = readClock(state, { wall: Date.now(), mono: live ? m - monoAt : null, server: serverEstimate() });
  state = r.state; monoAt = m; live = true; lastEvent = r.event;
  high = Math.max(high, state.t);
  persist();
  return lastEvent;
}

/** Sekme/uygulama arka plandan döndü: yeni oturum gibi okunur (çevrimdışı süre, üst sınırla sayılır). Eski sunucu tahmini atılır. */
export function resumeClock(): ClockEvent {
  live = false; server = null;
  return pulseClock();
}

/** Sunucudan saat geldi (`rttMs`: istek-yanıt süresi; yarısı yolda geçen süre sayılır). */
export function noteServerTime(serverNow: number, rttMs = 0): void {
  if (!Number.isFinite(serverNow) || serverNow <= 0) return;
  server = { at: serverNow + Math.max(0, Math.min(rttMs, 10_000)) / 2, mono: mono() };
}

export const lastClockEvent = (): ClockEvent => lastEvent;

/** Yalnızca testler için. */
export function resetClockForTests(): void { state = null; high = 0; server = null; live = false; lastEvent = 'ok'; monoAt = 0; }
