import { exportSave, getSave, importSave, subscribe } from './store';
import { nextDelayMs, payloadSig } from './sync-policy';

type CloudState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';
let state: CloudState = 'local';
let message = 'Cloudflare bağlantısı henüz kurulmadı.';
let timer = 0;
let inFlight = false;
const listeners = new Set<() => void>();
let cachedPlayerId: string | null = null;
let queuedSync = false;
/** Bu oturumda sunucudaki kayıtla bir kez karşılaştırıldı mı? Sonraki yazmalar GET'siz; çakışmayı sunucu 409 ile bildirir. */
let reconciled = false;
let baseUpdatedAt: number | null = null;   // sunucudaki satırın son bilinen updated_at değeri
let lastSig = '';                          // en son başarılı yazılan kaydın parmak izi
let lastPutAt = 0;
let failures = 0;

function setState(next: CloudState, text: string): void { state = next; message = text; for (const f of listeners) f(); }
export function cloudStatus(): { state: CloudState; message: string; playerId: string } {
  return { state, message, playerId: playerId() };
}
export function onCloudStatus(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }
function createPlayerId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof c?.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function playerId(): string {
  if (cachedPlayerId) return cachedPlayerId;
  const key = 'arena-player-id';
  try {
    const existing = localStorage.getItem(key);
    cachedPlayerId = existing || createPlayerId();
    if (!existing) localStorage.setItem(key, cachedPlayerId);
  } catch {
    cachedPlayerId = createPlayerId();
  }
  return cachedPlayerId;
}

async function requestSave(method: 'GET' | 'PUT', body = ''): Promise<Response> {
  const id = playerId();
  return fetch('/api/save', {
    method,
    headers: {
      'X-Player-Id': id,
      ...(method === 'PUT' ? { 'Content-Type': 'application/json' } : {}),
      ...(method === 'PUT' && baseUpdatedAt !== null ? { 'X-Base-Updated-At': String(baseUpdatedAt) } : {}),
    },
    ...(method === 'PUT' ? { body: `{"save":${body}}` } : {}),   // exportSave() zaten JSON: yeniden ayrıştırıp serileştirme yok
    cache: 'no-store',
  });
}

/** PUT sonucunu işler: başarıda parmak izi ve sürüm güncellenir; 409'da sonraki turda yeniden karşılaştırılır. */
async function putSave(body: string): Promise<'ok' | 'conflict'> {
  const res = await requestSave('PUT', body);
  if (res.status === 409) { reconciled = false; baseUpdatedAt = null; return 'conflict'; }
  if (!res.ok) throw new Error(res.status === 429 ? 'Sunucu çok sık yazma istediğini bildirdi.' : 'Kayıt sunucuya yazılamadı.');
  const data = await res.json().catch(() => ({})) as { updatedAt?: number };
  if (typeof data.updatedAt === 'number') baseUpdatedAt = data.updatedAt;
  lastSig = payloadSig(body); lastPutAt = Date.now();
  return 'ok';
}

export async function syncNow(): Promise<boolean> {
  if (inFlight) { queuedSync = true; return false; }
  inFlight = true; setState('syncing', 'Bulut kaydı eşitleniyor…');
  let retryAgain = false;
  try {
    const body = exportSave();
    if (!body) { setState('local', 'Kayıt korumada: bulut eşitlemesi beklemede.'); return false; }
    if (reconciled) {
      // Hızlı yol: değişen bir şey yoksa ağa hiç çıkma; varsa tek PUT (GET yok).
      if (payloadSig(body) === lastSig) { setState('synced', 'Bulut kaydı güncel.'); failures = 0; return true; }
      if ((await putSave(body)) === 'ok') { failures = 0; setState('synced', 'Bulut kaydı güncel.'); return true; }
      retryAgain = true;   // başka cihaz yazmış: aşağıdaki tam karşılaştırmayı hemen yap
    }
    const remote = await requestSave('GET');
    if (remote.status === 404) {
      baseUpdatedAt = null;
      if ((await putSave(body)) !== 'ok') throw new Error('İlk kayıt sunucuya yazılamadı.');
    } else if (remote.ok) {
      const data = await remote.json() as { save?: { lastSeen?: number }; updatedAt?: number };
      const local = getSave();
      baseUpdatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : null;
      if (data.save && Number(data.save.lastSeen ?? 0) > local.lastSeen) {
        importSave(JSON.stringify(data.save));
        lastSig = payloadSig(exportSave());
      } else if ((await putSave(body)) !== 'ok') throw new Error('Kayıt başka bir cihazda değişti; yeniden denenecek.');
    } else throw new Error(`Sunucu yanıtı: ${remote.status}`);
    reconciled = true; failures = 0; retryAgain = false;
    setState('synced', 'Bulut kaydı güncel.'); return true;
  } catch (e) {
    failures++;
    const text = e instanceof Error ? e.message : 'Bağlantı kurulamadı.';
    setState('offline', `Yerel kayıt çalışıyor; bulut eşitlemesi beklemede. ${text}`); return false;
  } finally {
    inFlight = false;
    if (queuedSync || failures > 0 || retryAgain) {
      queuedSync = false;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => { void syncNow(); }, failures > 0 ? nextDelayMs(Date.now(), lastPutAt, failures) : 300);
    }
  }
}

export async function initCloudSync(): Promise<void> {
  if (location.protocol === 'file:') { setState('local', 'Yerel dosya modu: bulut eşitlemesi bu adreste çalışmaz.'); return; }
  subscribe(() => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => { void syncNow(); }, nextDelayMs(Date.now(), lastPutAt, failures));
  });
  window.addEventListener('online', () => { void syncNow(); });
  try {
    const health = await fetch('/api/health', { cache: 'no-store' });
    if (!health.ok) throw new Error('API bulunamadı.');
    await syncNow();
  } catch {
    setState('local', 'Yerel kayıt aktif. Cloudflare kurulunca otomatik eşitleme açılır.');
  }
}
