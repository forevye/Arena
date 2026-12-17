// Sunucu saatiyle yavaş kalibrasyon: açılışta, uygulamaya dönünce ve birkaç dakikada bir. Ağ yoksa sessizce vazgeçer.
// Sunucu saati otoritedir: çevrimdışıyken geride kalan süre yetiştirilir, ileri alınmış cihaz saati sunucu yetişene kadar bekletilir.
import { B } from '../../shared/rules/data';
import { net } from '../net/client';
import { noteServerTime, pulseClock } from './clock';

const PERIOD_MS = B.economy.serverSyncMinutes * 60_000;
let started = false;
let busy = false;

export async function syncServerTime(): Promise<boolean> {
  if (busy) return false;
  busy = true;
  try {
    const t0 = performance.now();
    const r = await net.time();
    if (!r.ok) return false;
    noteServerTime(r.serverNow, performance.now() - t0);
    pulseClock();
    return true;
  } catch { return false; }
  finally { busy = false; }
}

export function startTimeSync(): void {
  if (started) return;
  started = true;
  void syncServerTime();
  window.setInterval(() => { if (!document.hidden) void syncServerTime(); }, PERIOD_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncServerTime(); });
}
