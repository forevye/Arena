// Oyuncu kaydının tek sahibi. Tüm değişiklikler `update()` ile yapılır; kayıt otomatik saklanır.
// Kurallar (shared/rules) saf fonksiyonlardır ve doğrudan `SaveData` üzerinde çalışır — sunucuya taşınabilir.
import type { SaveData } from '../../shared/types';
import { LEGACY_KEY, SAVE_KEY, BACKUP_KEY, CONTENT_REV, inspectSave, newSave, normalizeSave } from '../../shared/save';
import { dayKey, ensureQuests, tickBuildings, tickTraining } from '../../shared/rules';
import { liveClock } from '../../shared/liveops/feed';
import { markAnnounced, newUnlocks } from '../../shared/liveops/roadmap';
import { hashStr, mulberry32, type Rng } from '../../shared/rng';
import { clockNow, initClock, pulseClock, resumeClock } from './clock';

let save: SaveData = newSave(Date.now());
let storageOk = true;
let timeOffset = 0;
let saveTimer = 0;
let notifyQueued = false;
/** Kayıt her değiştiğinde artar (update/tick/import/reset). Çizim önbellekleri her karede JSON üretmek yerine bunu karşılaştırır. */
let rev = 0;
export const getRev = (): number => rev;
const listeners = new Set<() => void>();
const bus = new Map<string, Set<(arg: unknown) => void>>();

/** Oyun saati (ms): güvenilir saat (`shared/rules/clock.ts`) — cihaz saati geri alınsa ya da ileri sıçratılsa da bedava süre kazandırmaz.
 *  Sadece hata ayıklamada (`?debug=1`) kaydırılabilir. */
export const now = (): number => clockNow() + timeOffset;
export const getSave = (): SaveData => save;
export const isStorageOk = (): boolean => storageOk;

/** Genel amaçlı rastgele sayı üreteci (sandık, bot seçimi...). Savaş simülasyonu kendi tohumunu kullanır. */
export const rng: Rng = mulberry32((Date.now() ^ hashStr(navigator.userAgent || 'x')) >>> 0);

function readStorage(key: string): string | null {
  try { return localStorage.getItem(key); } catch { storageOk = false; return null; }
}
/** Yazım başarısı son yazıma göre bildirilir: depolama sonradan düzelirse uyarı da kalkar. */
function writeStorage(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); storageOk = true; return true; } catch { storageOk = false; return false; }
}

export type SaveBlock = 'future' | 'corrupt' | 'backup-failed' | 'unreadable';
let blocked: SaveBlock | null = null;
let rawText: string | null = null;
export const getSaveBlock = (): SaveBlock | null => blocked;
export const getRawBackup = (): string | null => rawText;

/** Ham kaydı yedekler; mevcut farklı yedeği ezmez. Yazım doğrulanamazsa false. */
function backup(text: string): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(BACKUP_KEY) && localStorage.getItem(k) === text) return true;   // aynı kayıt zaten yedekte
    }
    const key = localStorage.getItem(BACKUP_KEY) === null ? BACKUP_KEY : `${BACKUP_KEY}.${Date.now()}`;
    localStorage.setItem(key, text);
    return localStorage.getItem(key) === text;
  } catch { return false; }
}

function load(t: number): SaveData | null {
  try { rawText = localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(LEGACY_KEY); }
  catch { storageOk = false; blocked = 'unreadable'; return null; }
  if (rawText === null) return null;
  let raw: unknown;
  try { raw = JSON.parse(rawText); } catch { raw = null; }
  const status = inspectSave(raw);
  const old = status !== 'ok' || (raw as { contentRev?: number }).contentRev !== CONTENT_REV;
  const saved = !old || backup(rawText);
  if (status === 'future' || status === 'corrupt') { blocked = status; return null; }
  if (!saved) { blocked = 'backup-failed'; return null; }
  try { return normalizeSave(raw, t); } catch { blocked = 'corrupt'; return null; }
}

export function init(): { isNew: boolean; blocked: SaveBlock | null } {
  initClock();
  const t = now();
  blocked = null;
  const loaded = load(t);
  const isNew = !loaded && !blocked;
  save = loaded ?? newSave(t);   // engelliyken yalnızca bellekte yer tutucu
  rev++;
  tick();
  persistNow();
  window.addEventListener('pagehide', persistNow);
  window.addEventListener('pageshow', e => { if ((e as { persisted?: boolean }).persisted) { resumeClock(); tick(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) persistNow(); else { resumeClock(); tick(); } });
  return { isNew, blocked };
}

/** Yalnızca açık oyuncu onayından sonra çağrılmalı. */
export function confirmNewSave(): { ok: boolean; reason?: string } {
  if (!blocked) return { ok: false, reason: 'Kayıt engelli değil.' };
  if (rawText === null || !backup(rawText)) return { ok: false, reason: 'Eski kayıt yedeklenemedi.' };
  blocked = null;
  resetSave();
  return { ok: true };
}

function schedulePersist(): void {
  if (saveTimer) return;
  saveTimer = window.setTimeout(() => { saveTimer = 0; persistNow(); }, 400);
}
/**
 * Kaydı hemen yazar. Dönüş: yazım başarılıysa true (kayıt korumadaysa yazılacak bir şey yoktur → true).
 * Arayüz, para/arazi gibi önemli işlemlerden sonra false dönerse oyuncuyu açıkça uyarmalıdır.
 */
export function persistNow(): boolean {
  if (blocked) return true;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
  save.lastSeen = now();
  return writeStorage(SAVE_KEY, JSON.stringify(save));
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
  rev++; schedulePersist(); notify();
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
  pulseClock();
  const t = now();
  let changed = false;
  const done = tickBuildings(save, t);
  if (done.length) { changed = true; emit('buildingDone', done); }
  const trained = tickTraining(save, t);
  if (trained.length) { changed = true; emit('trainingDone', trained); }
  // Görev/etkinlik zamanı geri alınamaz saatle ilerler; günlük/haftalık yenilemeler saat geri sarılarak tekrarlanamaz.
  const lt = liveClock(save, t);
  if (save.quests.day !== dayKey(lt)) { ensureQuests(save, lt, rng); changed = true; emit('questReset'); }
  const fresh = newUnlocks(save);
  if (fresh.length) { markAnnounced(save, fresh); changed = true; emit('unlock', fresh); }
  if (changed) { rev++; schedulePersist(); notify(); }
}

export function exportSave(): string { return blocked ? '' : JSON.stringify(save); }
export function importSave(text: string): { ok: boolean; reason?: string } {
  if (blocked) return { ok: false, reason: 'Mevcut kayıt korumada.' };
  if (!text.trim()) return { ok: false, reason: 'Boş metin.' };
  if (text.length > 600_000) return { ok: false, reason: 'Kayıt çok büyük.' };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: 'Geçerli bir kayıt değil.' }; }
  if (typeof raw !== 'object' || raw === null || (raw as { v?: unknown }).v !== 2) return { ok: false, reason: 'Bu kayıt sürümü desteklenmiyor.' };
  try { save = normalizeSave(raw, now()); } catch { return { ok: false, reason: 'Kayıt bozuk ya da daha yeni sürümden.' }; }
  rev++; persistNow(); notify(); emit('imported');
  return { ok: true };
}
export function resetSave(): void {
  if (blocked) return;
  save = newSave(now()); rev++;
  persistNow(); notify(); emit('imported');
}

// Hata ayıklama kancası: yalnızca ?debug=1 ile ya da geliştirme sunucusunda.
const dbg = (typeof location !== 'undefined' && /[?&]debug=1/.test(location.search)) || !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV;
if (dbg) {
  (window as unknown as Record<string, unknown>).__cc = {
    save: () => save, update, now, rng,
    skip: (ms: number) => { timeOffset += ms; rev++; tick(); notify(); },
    reset: resetSave,
  };
}
