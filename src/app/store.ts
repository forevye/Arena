// Oyuncu kaydının tek sahibi. Tüm değişiklikler `update()` ile yapılır; kayıt otomatik saklanır.
// Kurallar (shared/rules) saf fonksiyonlardır ve doğrudan `SaveData` üzerinde çalışır — sunucuya taşınabilir.
import type { SaveData } from '../../shared/types';
import { LEGACY_KEY, SAVE_KEY, newSave, normalizeSave, parseSave } from '../../shared/save';
import { dayKey, ensureQuests, tickBuildings } from '../../shared/rules';
import { hashStr, mulberry32, type Rng } from '../../shared/rng';

let save: SaveData = newSave(Date.now());
let storageOk = true;
let timeOffset = 0;
let saveTimer = 0;
let notifyQueued = false;
const listeners = new Set<() => void>();
const bus = new Map<string, Set<(arg: unknown) => void>>();

/** Oyun saati (ms). Sadece hata ayıklamada (`?debug=1`) kaydırılabilir. */
export const now = (): number => Date.now() + timeOffset;
export const getSave = (): SaveData => save;
export const isStorageOk = (): boolean => storageOk;

/** Genel amaçlı rastgele sayı üreteci (sandık, bot seçimi...). Savaş simülasyonu kendi tohumunu kullanır. */
export const rng: Rng = mulberry32((Date.now() ^ hashStr(navigator.userAgent || 'x')) >>> 0);

function readStorage(key: string): string | null {
  try { return localStorage.getItem(key); } catch { storageOk = false; return null; }
}
function writeStorage(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { storageOk = false; }
}

export function init(): { isNew: boolean } {
  const t = now();
  let loaded = parseSave(readStorage(SAVE_KEY), t);
  let isNew = false;
  if (!loaded) {
    const legacy = readStorage(LEGACY_KEY);
    if (legacy) { try { loaded = normalizeSave(JSON.parse(legacy), t); } catch { loaded = null; } }
  }
  if (!loaded) { loaded = newSave(t); isNew = true; }
  save = loaded;
  tick();
  persistNow();
  window.addEventListener('pagehide', persistNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persistNow(); });
  return { isNew };
}

function schedulePersist(): void {
  if (saveTimer) return;
  saveTimer = window.setTimeout(() => { saveTimer = 0; persistNow(); }, 400);
}
export function persistNow(): void {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
  save.lastSeen = now();
  writeStorage(SAVE_KEY, JSON.stringify(save));
}

function notify(): void {
  if (notifyQueued) return;
  notifyQueued = true;
  queueMicrotask(() => {
    notifyQueued = false;
    for (const fn of Array.from(listeners)) { try { fn(); } catch (e) { console.error(e); } }
  });
}

/** Kaydı değiştir: `update(s => { s.res.gold += 5; })`. Dönen değeri geri verir. Dinleyiciler birleştirilerek bir kez çağrılır. */
export function update<T>(fn: (s: SaveData) => T): T {
  const r = fn(save);
  schedulePersist(); notify();
  return r;
}
export function subscribe(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function on<T = unknown>(event: string, fn: (arg: T) => void): () => void {
  let set = bus.get(event);
  if (!set) { set = new Set(); bus.set(event, set); }
  set.add(fn as (arg: unknown) => void);
  return () => { set!.delete(fn as (arg: unknown) => void); };
}
export function emit(event: string, arg?: unknown): void {
  const set = bus.get(event);
  if (set) for (const fn of Array.from(set)) { try { fn(arg); } catch (e) { console.error(e); } }
}

/** Saniyede bir çağrılır: biten inşaatları işler, günlük görevleri yeniler. */
export function tick(): void {
  const t = now();
  let changed = false;
  const done = tickBuildings(save, t);
  if (done.length) { changed = true; emit('buildingDone', done); }
  if (save.quests.day !== dayKey(t)) { ensureQuests(save, t, rng); changed = true; emit('questReset'); }
  if (changed) { schedulePersist(); notify(); }
}

export function exportSave(): string { return JSON.stringify(save); }
export function importSave(text: string): { ok: boolean; reason?: string } {
  if (!text.trim()) return { ok: false, reason: 'Boş metin.' };
  if (text.length > 600_000) return { ok: false, reason: 'Kayıt çok büyük.' };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: 'Geçerli bir kayıt değil.' }; }
  if (typeof raw !== 'object' || raw === null || (raw as { v?: unknown }).v !== 2) return { ok: false, reason: 'Bu kayıt sürümü desteklenmiyor.' };
  save = normalizeSave(raw, now());
  persistNow(); notify(); emit('imported');
  return { ok: true };
}
export function resetSave(): void {
  save = newSave(now());
  persistNow(); notify(); emit('imported');
}

// Hata ayıklama kancası: yalnızca ?debug=1 ile ya da geliştirme sunucusunda.
const dbg = (typeof location !== 'undefined' && /[?&]debug=1/.test(location.search)) || !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV;
if (dbg) {
  (window as unknown as Record<string, unknown>).__cc = {
    save: () => save, update, now, rng,
    skip: (ms: number) => { timeOffset += ms; tick(); notify(); },
    reset: resetSave,
  };
}
