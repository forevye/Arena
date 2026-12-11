import { exportSave, getSave, importSave, subscribe } from './store';

type CloudState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';
let state: CloudState = 'local';
let message = 'Cloudflare bağlantısı henüz kurulmadı.';
let timer = 0;
let inFlight = false;
const listeners = new Set<() => void>();
let cachedPlayerId: string | null = null;
let queuedSync = false;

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

async function requestSave(method: 'GET' | 'PUT'): Promise<Response> {
  const id = playerId();
  return fetch('/api/save', {
    method,
    headers: { 'X-Player-Id': id, ...(method === 'PUT' ? { 'Content-Type': 'application/json' } : {}) },
    ...(method === 'PUT' ? { body: JSON.stringify({ save: JSON.parse(exportSave()) }) } : {}),
    cache: 'no-store',
  });
}

export async function syncNow(): Promise<boolean> {
  if (inFlight) { queuedSync = true; return false; }
  inFlight = true; setState('syncing', 'Bulut kaydı eşitleniyor…');
  try {
    const remote = await requestSave('GET');
    if (remote.status === 404) {
      const saved = await requestSave('PUT');
      if (!saved.ok) throw new Error('İlk kayıt sunucuya yazılamadı.');
    } else if (remote.ok) {
      const data = await remote.json() as { save?: { lastSeen?: number } };
      const local = getSave();
      if (data.save && Number(data.save.lastSeen ?? 0) > local.lastSeen) {
        importSave(JSON.stringify(data.save));
      } else {
        const saved = await requestSave('PUT');
        if (!saved.ok) throw new Error('Kayıt sunucuya yazılamadı.');
      }
    } else throw new Error(`Sunucu yanıtı: ${remote.status}`);
    setState('synced', 'Bulut kaydı güncel.'); return true;
  } catch (e) {
    const text = e instanceof Error ? e.message : 'Bağlantı kurulamadı.';
    setState('offline', `Yerel kayıt çalışıyor; bulut eşitlemesi beklemede. ${text}`); return false;
  } finally {
    inFlight = false;
    if (queuedSync) {
      queuedSync = false;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => { void syncNow(); }, 300);
    }
  }
}

export async function initCloudSync(): Promise<void> {
  if (location.protocol === 'file:') { setState('local', 'Yerel dosya modu: bulut eşitlemesi bu adreste çalışmaz.'); return; }
  subscribe(() => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => { void syncNow(); }, 2500);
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
