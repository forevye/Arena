// SAHİBİ: HESAP 05. Dünya haritası, koruma ve saldırı sınırı. Zaman her zaman `now` ile gelir.
import type { SaveData } from '../types';
import { BOT_REBUILD_MS, PROTECTED_DAILY_ATTACKS, PROTECTION_MS, ensureExt, type Res, type WorldPlot } from '../contract/v3';
import { dayKey } from '../rules/progress';
import { layoutFor, toWorldPlot } from './map';

export { WORLD_MIN, WORLD_MAX, BLOCK_SIZE, blockOf, ringOf, plotId } from './map';

/** Kayda dokunmadan tohum: ext yoksa `ensureExt` ile aynı varsayılan (createdAt). */
const seedOf = (s: SaveData): number => (s.ext?.world.seed ?? s.createdAt) >>> 0;
const lastAttack = (s: SaveData, id: string): number | undefined => s.ext?.world.lastAttackAt[id];
/** Bugün yapılmış saldırı sayısı; gün değiştiyse 0 (kaydı değiştirmez). */
const attacksToday = (s: SaveData, now: number): number => (s.ext && s.ext.world.day === dayKey(now) ? s.ext.world.attacksToday : 0);

function leftText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(min / 60), m = min % 60;
  return h > 0 ? `${h} sa ${m} dk` : `${m} dk`;
}

/** Tohuma göre sabit harita. Botların yeniden kurulma durumu (`rebuildUntil`) kayıttan türetilir. */
export function worldPlots(s: SaveData, now: number): WorldPlot[] {
  return layoutFor(seedOf(s)).plots.map(p => {
    const w = toWorldPlot(p);
    if (p.kind === 'me') { w.name = s.profile.name; w.level = s.profile.level; w.trophies = s.res.trophies; }
    if (p.kind === 'bot') {
      const until = (lastAttack(s, p.id) ?? -Infinity) + BOT_REBUILD_MS;
      if (until > now) w.rebuildUntil = until;
    }
    return w;
  });
}

/** Kalan koruma süresi (ms): kayıt `createdAt`'ten itibaren 3 gün. Saat geri giderse en çok 3 gün gösterir. */
export function protectionLeftMs(s: SaveData, now: number): number {
  return Math.min(PROTECTION_MS, Math.max(0, s.createdAt + PROTECTION_MS - now));
}

/** Bugün kalan saldırı hakkı; koruma bittiyse sınır yoktur (null). */
export function attacksLeftToday(s: SaveData, now: number): number | null {
  if (protectionLeftMs(s, now) <= 0) return null;
  return Math.max(0, PROTECTED_DAILY_ATTACKS - attacksToday(s, now));
}

/** Korumadayken SALDIRABİLİR ama günde en çok 3; koruma bitince sınır yok. Kaydı değiştirmez. */
export function canAttack(s: SaveData, plotId: string, now: number): Res {
  const p = layoutFor(seedOf(s)).byId.get(plotId);
  if (!p) return { ok: false, reason: 'Bu parsel haritada yok.' };
  if (p.kind === 'me') return { ok: false, reason: 'Kendi hisarına saldıramazsın.' };
  if (p.kind !== 'bot') return { ok: false, reason: 'Bu parsel boş; saldırılacak kimse yok.' };
  const at = lastAttack(s, p.id);
  if (at !== undefined && at + BOT_REBUILD_MS > now) {
    return { ok: false, reason: `${p.name} hisarını yeniden kuruyor. ${leftText(at + BOT_REBUILD_MS - now)} sonra saldırabilirsin.` };
  }
  const left = attacksLeftToday(s, now);
  if (left !== null && left <= 0) {
    return { ok: false, reason: `Koruma sürerken günde en fazla ${PROTECTED_DAILY_ATTACKS} saldırı yapabilirsin. Yarın tekrar dene.` };
  }
  return { ok: true };
}

/** Saldırıyı işler: günlük sayaç (gün değiştiyse sıfırdan) ve botun yeniden kurulma süresi. Bot olmayan parselde hiçbir şey yapmaz. */
export function recordAttack(s: SaveData, plotId: string, now: number): void {
  const p = layoutFor(seedOf(s)).byId.get(plotId);
  if (!p || p.kind !== 'bot') return;
  const w = ensureExt(s).world, day = dayKey(now);
  w.attacksToday = (w.day === day ? w.attacksToday : 0) + 1;
  w.day = day;
  w.lastAttackAt[p.id] = now;
}
