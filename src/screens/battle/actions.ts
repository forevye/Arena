// Savaş Merkezi — eylemler: başlatıcıya geçiş, hazırlık yönlendirmesi, ücretsiz sandık. Ödül hesabı burada yapılmaz.
import { shell } from '../../app/shell';
import { haptic, sfx } from '../../app/audio';
import { getSave, now, update } from '../../app/store';
import { claimFreeChest } from '../../../shared/rules/progress';
import type { BotFarmSave } from '../../../shared/types';
import { Lock, arenaReadiness, raidReadiness, type Readiness } from './pure-core';

const tapLock = new Lock();
/** Hızlı çift dokunuşu yok sayar: anahtar `ms` boyunca tutulur. */
export function once(key: string, ms: number, fn: () => void): void {
  const release = tapLock.acquire(key);
  if (!release) return;
  try { fn(); } finally { window.setTimeout(release, ms); }
}

/** Deste/ordu düzenleyicisini açar; pencere sahibi (Kartlar) kaydetmediyse Kartlar sekmesine gider. */
export function openCardsFlow(which: 'deck' | 'army'): void {
  if (shell.hasOpener(which)) { shell.open(which); return; }
  for (let i = 0; i < 8 && shell.closeTopOverlay(); i++) { /* sekme değişirken açık pencereleri kapat */ }
  shell.goto('cards');
}
/** Hazır değilse nedenini söyler ve doğru düzenleyiciye yönlendirir. */
export function warnAndFix(r: Readiness): void {
  shell.toast(r.errors[0] ?? 'Savaşa çıkmadan önce deste ve ordunu hazırla.', 'warn', 3200);
  openCardsFlow(r.fix === 'army' ? 'army' : 'deck');
}

export type LaunchName = 'startArena' | 'startRaid' | 'startDefense';
/** Savaş sahnesi başlatıcısı (ayrı modül) kayıtlı değilse sahte bir şey çalıştırılmaz; açıkça söylenir. */
export function launch(name: LaunchName, arg?: unknown): boolean {
  if (!shell.hasOpener(name)) { shell.toast('Savaş sahnesi henüz hazır değil.', 'warn'); return false; }
  shell.open(name, arg);
  return true;
}
export function startArena(botId?: string): boolean {
  const r = arenaReadiness(getSave());
  if (!r.ok) { warnAndFix(r); return false; }
  return launch('startArena', botId ? { botId } : {});
}
export function startDefense(): boolean { return launch('startDefense'); }
export function startRaid(opponent: BotFarmSave): boolean {
  const r = raidReadiness(getSave());
  if (!r.ok) { warnAndFix(r); return false; }
  return launch('startRaid', { opponent });
}

/** Ücretsiz sandık: kural `claimFreeChest` içindedir (süre ve yuva kontrolü dahil); çift dokunuş yok sayılır. */
export function claimFreeChestAction(): void {
  once('free-chest', 500, () => {
    const r = update(s => claimFreeChest(s, now()));
    if (r.ok) { sfx('chest'); haptic(14); shell.toast('Ücretsiz sandık yuvana eklendi.', 'ok'); }
    else shell.toast(r.reason ?? 'Sandık alınamadı.', 'warn');
  });
}
