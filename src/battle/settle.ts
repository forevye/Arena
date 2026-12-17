// Savaş sonucunu kayda EN FAZLA BİR KEZ işleyen saf kapanış (DOM yok).
import type { BattleResult, Rewards, SaveData } from '../../shared/types';
import { B } from '../../shared/rules/data';
import { applyBattleResult, questEvent, raidLoot } from '../../shared/rules/progress';
import { recordBattle } from '../../shared/liveops/history';
import { eventProgress } from '../../shared/progression';
import type { Rng } from '../../shared/rng';

export interface Settled { result: BattleResult; rewards: Rewards }
export type Settle = (save: SaveData, result: BattleResult, rng: Rng, now: number) => Settled;

/**
 * Bir savaş oturumu için kapanış üretir. İkinci ve sonraki çağrılar kayda dokunmaz,
 * ilk sonucu geri verir.
 * @param target baskında rakip (ganimet + tekrar saldırı bekleme süresi için)
 * @param meta   savaşa götürülen kahraman (geçmiş kaydı ve kahraman kullanımı için)
 */
export function createSettlement(target?: { id: string; power: number }, meta?: { hero?: string | null }): Settle {
  let done: Settled | null = null;
  return (save, result, rng, now) => {
    if (done) return done;
    const raid = result.mode === 'raid' ? target : undefined;
    const r: BattleResult = { ...result };
    // Tekrar saldırı cezası, yeni bekleme süresi yazılmadan ÖNCE hesaplanır.
    if (raid) r.loot = raidLoot(save, raid, r.destruction, now);
    done = { result: r, rewards: applyBattleResult(save, r, rng, now) };
    const hero = r.mode === 'raid' && meta?.hero ? meta.hero : undefined;
    if (hero) questEvent(save, 'heroUse', 1, now);
    recordBattle(save, r, done.rewards, now, hero);          // savaş geçmişi: oyunun kendi sonucu, savaş başına tek kayıt
    if (r.outcome === 'win' && r.mode === 'raid') eventProgress(save, 'wins', 1, now);
    if (raid) save.raid.cooldowns[raid.id] = now + B.raid.botCooldownSec * 1000;
    return done;
  };
}
