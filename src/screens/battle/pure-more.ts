// Savaş Merkezi — DOM'suz görünüm modelleri, İLK KULLANIMDA YÜKLENEN pencereler için (sandık olasılıkları, rakipler, sonuç ekranı).
// Çekirdek modeller pure-core.ts içindedir; tests bunların hepsini `pure.ts` üzerinden test eder.
import type { BattleResult, BotFarmSave, ChestType, Rewards, SaveData } from '../../../shared/types';
import { B, CHEST_MAP } from '../../../shared/rules/data';
import { regionOf } from '../../../shared/rules/cards';
import { raidLoot } from '../../../shared/rules/progress';
import { botName, regionName } from './lore';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export interface ChestInfo {
  name: string; rolls: number; gold: [number, number]; gemChance: number; gems: [number, number]; essence: [number, number];
  spellChance: number; odds: { rarity: string; pct: number }[]; guaranteed: string | null;
}
/** Oyuncuya gösterilecek olasılık özeti (GDD §20: olasılıklar merkezi tanımdan gelir ve gösterilir). */
export function chestInfo(type: ChestType): ChestInfo | null {
  const d = CHEST_MAP[type];
  if (!d) return null;
  const entries = (Object.entries(d.rarityW) as [string, number | undefined][]).filter(([, w]) => (w ?? 0) > 0) as [string, number][];
  const total = entries.reduce((a, [, w]) => a + w, 0) || 1;
  return {
    name: d.name, rolls: d.rolls, gold: d.gold, gemChance: d.gemChance, gems: d.gems, essence: d.essence, spellChance: d.spellChance,
    odds: entries.map(([rarity, w]) => ({ rarity, pct: Math.round(w / total * 100) })), guaranteed: d.guaranteed ?? null,
  };
}

/* ───────────── Hisar Baskını rakipleri ───────────── */
export interface OpponentView {
  id: string; botId: string; name: string; power: number; trophies: number;
  lootMax: number; lootHalf: number; penalty: boolean; penaltyLeftSec: number; source: BotFarmSave;
}
export const MAX_OPPONENTS = 4;
/** Tek rakip için görünüm. Ganimet tahmini `raidLoot` ile hesaplanır (yıkım %100 ve yıldız eşiği); tekrar saldırı cezası kuralda uygulanır. */
export function opponentView(save: SaveData, o: BotFarmSave, now: number): OpponentView {
  const cd = save.raid.cooldowns[o.id] ?? 0;
  const penalty = cd > now;
  return {
    id: o.id, botId: o.botId, name: botName(o.botId, o.name), power: o.power, trophies: o.trophies,
    lootMax: raidLoot(save, o, 100, now), lootHalf: raidLoot(save, o, B.raid.starPct, now),
    penalty, penaltyLeftSec: penalty ? Math.ceil((cd - now) / 1000) : 0, source: o,
  };
}
export const opponentViews = (save: SaveData, now: number): OpponentView[] =>
  save.raid.opponents.slice(0, MAX_OPPONENTS).map(o => opponentView(save, o, now));
/** Savaş sonucundaki rakip adı/botId ile kayıtlı baskın rakibini bulur ("Tekrar" için). */
export function findOpponentFor(save: SaveData, info: { name: string; botId: string }): BotFarmSave | null {
  return save.raid.opponents.find(o => o.botId === info.botId && (o.name === info.name || botName(o.botId, o.name) === info.name)) ?? null;
}

/* ───────────── Sonuç ekranı ───────────── */
export type Tone = 'win' | 'lose' | 'draw';
export interface ResultLine { key: 'gold' | 'xp' | 'trophies' | 'gems' | 'essence'; n: number }
export interface ResultStat { key: string; label: string; value: number; unit: 'num' | 'sec' | 'pct' }
export interface ResultView {
  tone: Tone; mode: BattleResult['mode']; title: string; reason: string;
  stars: number | null; crowns: { mine: number; theirs: number } | null; destruction: number | null; loot: number | null;
  lines: ResultLine[]; cards: { id: string; n: number }[];
  chest: ChestType | null; chestLost: boolean; levelUp: number | null;
  regionChange: { fromName: string; toName: string; up: boolean } | null;
  note: string | null; stats: ResultStat[];
  opponent: { name: string; isBot: boolean; level: number; trophies: number };
  rewardsMissing: boolean;
}
const TITLES: Record<Tone, string> = { win: 'ZAFER', lose: 'YENİLGİ', draw: 'BERABERLİK' };

/**
 * Savaş sonucunu ekran modeline çevirir. Ödül ZATEN uygulanmıştır (savaş başlatıcısı `applyBattleResult`'ı bir kez çağırır);
 * bu fonksiyon ve sonuç ekranı kayıt DEĞİŞTİRMEZ. `trophiesAfter`: ödül uygulandıktan sonraki kupa (bölge değişimi için).
 */
export function resultView(result: BattleResult, rewards: Rewards | null | undefined, trophiesAfter: number): ResultView {
  const tone: Tone = result.outcome === 'win' ? 'win' : result.outcome === 'draw' ? 'draw' : 'lose';
  const mode = result.mode;
  const s = result.stats;
  const lines: ResultLine[] = [];
  let regionChange: ResultView['regionChange'] = null;
  if (rewards) {
    if (rewards.gold) lines.push({ key: 'gold', n: rewards.gold });
    if (rewards.xp) lines.push({ key: 'xp', n: rewards.xp });
    if (rewards.trophies) lines.push({ key: 'trophies', n: rewards.trophies });
    if (rewards.gems) lines.push({ key: 'gems', n: rewards.gems });
    if (rewards.essence) lines.push({ key: 'essence', n: rewards.essence });
    if (rewards.trophies) {
      const from = regionOf(Math.max(0, trophiesAfter - rewards.trophies)), to = regionOf(Math.max(0, trophiesAfter));
      if (from.id !== to.id) regionChange = { fromName: regionName(from), toName: regionName(to), up: to.id > from.id };
    }
  }
  const stats: ResultStat[] = mode === 'arena'
    ? [
      { key: 'damage', label: 'Hasar', value: Math.round(s.damage), unit: 'num' },
      { key: 'cards', label: 'Oynanan kart', value: s.cardsPlayed, unit: 'num' },
      { key: 'deployed', label: 'Sahaya çıkan birlik', value: s.animalsDeployed, unit: 'num' },
      { key: 'lost', label: 'Kaybedilen birlik', value: s.animalsLost, unit: 'num' },
      { key: 'spells', label: 'Büyü', value: s.spellsCast, unit: 'num' },
      { key: 'time', label: 'Süre', value: result.durationSec, unit: 'sec' },
    ]
    : mode === 'raid'
      ? [
        { key: 'destruction', label: 'Yıkım', value: result.destruction, unit: 'pct' },
        { key: 'loot', label: 'Ganimet', value: Math.round(result.loot ?? 0), unit: 'num' },
        { key: 'deployed', label: 'Konuşlanan birlik', value: s.animalsDeployed, unit: 'num' },
        { key: 'lost', label: 'Kaybedilen birlik', value: s.animalsLost, unit: 'num' },
        { key: 'spells', label: 'Büyü', value: s.spellsCast, unit: 'num' },
        { key: 'time', label: 'Süre', value: result.durationSec, unit: 'sec' },
      ]
      : [
        { key: 'destruction', label: 'Hisar yıkımı', value: result.destruction, unit: 'pct' },
        { key: 'lost', label: 'Kaybedilen birlik', value: s.animalsLost, unit: 'num' },
        { key: 'time', label: 'Süre', value: result.durationSec, unit: 'sec' },
      ];
  return {
    tone, mode, title: mode === 'defense' ? 'SAVUNMA DENEMESİ' : TITLES[tone], reason: result.reason,
    stars: mode === 'raid' ? clamp(Math.round(result.stars), 0, 3) : null,
    crowns: mode === 'arena' ? { mine: clamp(s.towersDestroyed, 0, 3), theirs: clamp(s.towersLost, 0, 3) } : null,
    destruction: mode === 'arena' ? null : clamp(Math.round(result.destruction), 0, 100),
    loot: mode === 'raid' ? Math.round(result.loot ?? 0) : null,
    lines, cards: rewards?.cards ?? [], chest: rewards?.chest ?? null, chestLost: !!rewards?.chestLost,
    levelUp: rewards?.levelUp ?? null, regionChange, note: rewards?.note ?? null, stats,
    opponent: {
      name: botName(result.opponent.botId, result.opponent.name), isBot: (result.opponent as { isBot?: boolean }).isBot !== false,
      level: result.opponent.level, trophies: result.opponent.trophies,
    },
    rewardsMissing: !rewards,
  };
}

/* ───────────── Çift işlem koruması ───────────── */
/** Aynı nesne (örn. aynı BattleResult) ikinci kez "ilk" sayılmaz. Sonuç ekranının aynı sonucu iki kez göstermesini önler. */
export class SeenSet {
  private seen = new WeakSet<object>();
  first(o: object): boolean {
    if (this.seen.has(o)) return false;
    this.seen.add(o);
    return true;
  }
}
