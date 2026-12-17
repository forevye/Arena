// Canlı işlemler İÇERİK TANIMLARI: görevler, kademeli başarımlar, etkinlikler, kahramanlar.
// Veri + saf yardımcılar; durum yoktur. Sayılar tek yerde burada; ekranlar ve kurallar buradan okur.
// Mevcut B.quests / B.achievements (game_balance.json) BOZULMAZ: buradakiler onlara EKLENİR.
import type { ChestType, SaveData, SpellFx } from '../types';

/* ───────────── Oyun olayları ───────────── */

/**
 * Görev, başarım ve etkinlik ilerlemesini besleyen GERÇEK oyun olayları.
 * Hepsi kuralların içinden (shared/…) tetiklenir; arayüzde "ilerleme ver" düğmesi yoktur.
 */
export type GameEvent =
  | 'battle' | 'win' | 'cardPlayed' | 'goldEarned' | 'stars' | 'cardUpgrade' | 'buildUpgrade' | 'spellCast'   // eski görev olayları
  | 'collect' | 'harvest' | 'order' | 'landClaim' | 'animalProduct' | 'goods'                                   // üs / çiftlik / dünya
  | 'arenaWin' | 'raidWin' | 'towers' | 'heroUse'                                                              // savaş ayrıntıları
  | 'clanDonate';                                                                                              // klan katkısı (altın)

export const GAME_EVENTS: readonly GameEvent[] = [
  'battle', 'win', 'cardPlayed', 'goldEarned', 'stars', 'cardUpgrade', 'buildUpgrade', 'spellCast',
  'collect', 'harvest', 'order', 'landClaim', 'animalProduct', 'goods', 'arenaWin', 'raidWin', 'towers', 'heroUse', 'clanDonate',
];
export const isGameEvent = (v: unknown): v is GameEvent => typeof v === 'string' && (GAME_EVENTS as readonly string[]).includes(v);

/** Ödül şekli. Sandık yuvası doluysa sandıklı ödül alınmaz (ödül kaybolmaz). */
export interface LiveReward { gold?: number; gems?: number; essence?: number; xp?: number; chest?: ChestType }

/** Üst sınırlar: bozuk/şişirilmiş kayıt ödül tanımını değiştiremez, tanım zaten sabittir; bu sınırlar yalnızca temizleyici içindir. */
export const LIVE_LIMITS = {
  counter: 1_000_000_000, questProgress: 1_000_000, history: 30, eventProgress: 1_000_000, heroLevel: 10, achTier: 12,
  seen: 120, idLen: 40, textLen: 40,
} as const;

/* ───────────── Görevler ───────────── */

export type QuestFamily = 'combat' | 'economy' | 'build' | 'world';
export interface QuestDefX {
  id: string; name: string; desc: string; event: GameEvent; goal: number; reward: LiveReward;
  /** Oyuncu bu seviyeye gelmeden görev seçilmez ve gösterilirse kilitli görünür. */
  minLevel?: number;
  family?: QuestFamily;
}

/**
 * EK günlük görevler (mevcut 8 görev B.quests'te kalır). Yeni hedef türleri: kaynak toplama, hasat, sipariş.
 * Ödüller mevcut günlük görev ödülleriyle (100–200 altın, 3–5 mücevher, ahşap/gümüş sandık) aynı aralıktadır.
 */
export const EXTRA_DAILY: readonly QuestDefX[] = [
  { id: 'collect3', name: 'Hazine Bekçisi', desc: 'Madenlerden 3 kez kaynak topla', event: 'collect', goal: 3, reward: { gold: 110 } },
  { id: 'harvest6', name: 'Hasat Zamanı', desc: '6 ekin hasat et', event: 'harvest', goal: 6, reward: { gold: 90, xp: 20 } },
  { id: 'order1', name: 'Tüccarın Dostu', desc: '1 sipariş teslim et', event: 'order', goal: 1, reward: { gems: 3 }, minLevel: 2 },
];

/** Haftalık görevler: Pazartesi 00:00 UTC'de yenilenir; her hafta farklı aileden 3 görev seçilir. */
export const WEEKLY_POOL: readonly QuestDefX[] = [
  { id: 'w_battle12', name: 'Haftalık Savaşçı', desc: '12 savaş oyna', event: 'battle', goal: 12, reward: { gold: 500 }, family: 'combat' },
  { id: 'w_win6', name: 'Zafer Haftası', desc: '6 savaş kazan', event: 'win', goal: 6, reward: { chest: 'silver', gems: 5 }, family: 'combat' },
  { id: 'w_stars10', name: 'Yıldız Hasadı', desc: 'Baskınlarda 10 yıldız kazan', event: 'stars', goal: 10, reward: { gems: 12 }, family: 'combat' },
  { id: 'w_spell15', name: 'Büyü Ustası', desc: '15 büyü kullan', event: 'spellCast', goal: 15, reward: { gold: 300, essence: 10 }, family: 'combat' },
  { id: 'w_gold2500', name: 'Hazine Avcısı', desc: '2500 altın topla', event: 'goldEarned', goal: 2500, reward: { gems: 10, gold: 300 }, family: 'economy' },
  { id: 'w_harvest30', name: 'Bereketli Hafta', desc: '30 ekin hasat et', event: 'harvest', goal: 30, reward: { gold: 350, essence: 15 }, family: 'economy' },
  { id: 'w_order5', name: 'Tüccar Kervanı', desc: '5 sipariş teslim et', event: 'order', goal: 5, reward: { gold: 450 }, family: 'economy', minLevel: 2 },
  { id: 'w_build4', name: 'Büyük İnşaat', desc: '4 yapıyı geliştir veya inşa et', event: 'buildUpgrade', goal: 4, reward: { gold: 400, gems: 8 }, family: 'build' },
  { id: 'w_cardup3', name: 'Silah Ustası', desc: '3 kartı geliştir', event: 'cardUpgrade', goal: 3, reward: { gems: 10, essence: 30 }, family: 'build' },
  { id: 'w_land2', name: 'Sınır Genişletme', desc: '2 arazi parseli satın al', event: 'landClaim', goal: 2, reward: { gems: 15 }, family: 'world', minLevel: 3 },
];
export const WEEKLY_COUNT = 3;

/* ───────────── Kademeli başarımlar ───────────── */

export type AchGroup = 'build' | 'war' | 'economy' | 'world' | 'social' | 'hero';
export interface AchTier { goal: number; reward: LiveReward }
export interface AchLine {
  id: string; name: string; group: AchGroup;
  /** "{n}" yerine hedef sayısı gelir. */
  desc: string;
  /** Çevrimdışı hesaplanan güncel değer; mümkün olduğunda kayıttan TÜRETİLİR (geriye dönük de doğru, şişirilemez). */
  value: (s: SaveData) => number;
  tiers: readonly AchTier[];
}

const live = (s: SaveData, e: GameEvent): number => s.live?.counters[e] ?? 0;
const barns = (s: SaveData): number => s.farm.buildings.reduce((m, b) => (b.kind === 'barn' && !b.upgrading ? Math.max(m, b.level) : m), 0);
/** Duvar parçaları sayılmaz: ucuz duvar döşeyerek seviye toplamı şişirilemesin. */
const buildingLevels = (s: SaveData): number => s.farm.buildings.reduce((n, b) => (b.kind === 'fence' ? n : n + Math.max(0, b.level)), 0);
const cardLevels = (s: SaveData): number => Object.values(s.cards).reduce((n, c) => n + Math.max(0, c.lv - 1), 0);
const bestHero = (s: SaveData): number => Object.values(s.live?.heroes.owned ?? {}).reduce((m, h) => Math.max(m, h.lv), 0);

/**
 * Mevcut B.achievements (1/10/50 zafer, kupa, yıldız, koleksiyon) AYNEN çalışır ve profilde görünür;
 * aşağıdakiler onlarla ÇAKIŞMAYAN uzun vadeli hatlardır (aynı eşik iki kez ödenmez).
 * Denge: kademe başına en fazla 60 mücevher; ilk kademeler birkaç oyun oturumunda, son kademeler haftalarca sürer.
 */
export const ACH_LINES: readonly AchLine[] = [
  { id: 'castle', name: 'Hisar Ustası', group: 'build', desc: 'Lanetli Kale\'yi {n}. seviyeye çıkar', value: barns,
    tiers: [{ goal: 2, reward: { gems: 10 } }, { goal: 3, reward: { gems: 20, gold: 300 } }, { goal: 4, reward: { gems: 40, gold: 800 } }] },
  { id: 'builder', name: 'Mimar', group: 'build', desc: 'Yapı seviyeleri toplamı {n} olsun', value: buildingLevels,
    tiers: [{ goal: 12, reward: { gold: 150 } }, { goal: 20, reward: { gems: 8 } }, { goal: 30, reward: { gems: 20 } }, { goal: 42, reward: { gems: 40 } }] },
  { id: 'land', name: 'Toprak Sahibi', group: 'world', desc: '{n} arazi parseline sahip ol', value: s => s.ext?.world.ownedLand.length ?? 0,
    tiers: [{ goal: 1, reward: { gems: 5 } }, { goal: 5, reward: { gems: 10, gold: 200 } }, { goal: 15, reward: { gems: 25 } }, { goal: 40, reward: { gems: 60 } }] },
  { id: 'victor', name: 'Efsane Komutan II', group: 'war', desc: 'Toplam {n} savaş kazan', value: s => s.stats.wins,
    tiers: [{ goal: 100, reward: { gems: 30 } }, { goal: 250, reward: { gems: 45 } }, { goal: 600, reward: { gems: 60 } }] },
  { id: 'upgrader', name: 'Birlik Gelişimi', group: 'war', desc: 'Kart seviyeleri toplamı +{n} olsun', value: cardLevels,
    tiers: [{ goal: 3, reward: { gems: 5 } }, { goal: 12, reward: { gems: 15 } }, { goal: 28, reward: { gems: 35 } }, { goal: 50, reward: { gems: 60 } }] },
  { id: 'farmer', name: 'Hasat Efendisi', group: 'economy', desc: '{n} ekin hasat et', value: s => live(s, 'harvest'),
    tiers: [{ goal: 25, reward: { gold: 150 } }, { goal: 100, reward: { gems: 12 } }, { goal: 400, reward: { gems: 30 } }] },
  { id: 'trader', name: 'Tüccar', group: 'economy', desc: '{n} sipariş teslim et', value: s => live(s, 'order'),
    tiers: [{ goal: 5, reward: { gold: 200 } }, { goal: 25, reward: { gems: 12 } }, { goal: 100, reward: { gems: 35 } }] },
  { id: 'commander', name: 'Komutanın Yolu', group: 'hero', desc: 'Bir kahramanı {n}. seviyeye çıkar', value: bestHero,
    tiers: [{ goal: 3, reward: { gems: 8 } }, { goal: 6, reward: { gems: 20 } }, { goal: 10, reward: { gems: 45 } }] },
];
export const ACH_LINE_MAP: Readonly<Record<string, AchLine>> = Object.fromEntries(ACH_LINES.map(l => [l.id, l]));

/* ───────────── Etkinlikler (yeniden kullanılabilir altyapı) ───────────── */

export interface EventObjectiveDef { key: string; name: string; event: GameEvent; goal: number }
export interface EventDef {
  id: string; name: string; desc: string;
  /** Haftanın kaçıncı gününden (0 = Pazartesi) başlar ve kaç gün sürer; hepsi UTC (sunucu) zamanıdır. */
  dayOffset: number; days: number;
  minLevel: number;
  objectives: readonly EventObjectiveDef[];
  reward: LiveReward;
}
/** Bitişten sonra ödülün hâlâ alınabildiği süre (hedefler bitişten ÖNCE tamamlanmışsa). */
export const EVENT_CLAIM_GRACE_MS = 24 * 3_600_000;

/**
 * İlk sürümde tek, sağlam altyapı: yeni etkinlik eklemek = bu listeye bir kayıt eklemek.
 * (Mevcut "Bereket Festivali" shared/progression'da kalır; Etkinlik ekranı ikisini birlikte gösterir.)
 */
export const EVENTS: readonly EventDef[] = [
  {
    id: 'weekend_conquest', name: 'Fetih Hafta Sonu', desc: 'Cuma 00:00 – Pazartesi 00:00 (UTC). Arena ve baskınlarda üstünlük kur.',
    dayOffset: 4, days: 3, minLevel: 2,
    objectives: [
      { key: 'wins', name: 'Arena zaferi kazan', event: 'arenaWin', goal: 3 },
      { key: 'stars', name: 'Baskınlarda yıldız topla', event: 'stars', goal: 6 },
      { key: 'towers', name: 'Kule yık', event: 'towers', goal: 5 },
    ],
    reward: { gold: 900, gems: 15, essence: 25, chest: 'gold' },
  },
];
export const EVENT_MAP: Readonly<Record<string, EventDef>> = Object.fromEntries(EVENTS.map(e => [e.id, e]));

/* ───────────── Kahramanlar ───────────── */

export type HeroId = 'ash_warden' | 'veil_marshal' | 'storm_oracle';
export const HERO_IDS: readonly HeroId[] = ['ash_warden', 'veil_marshal', 'storm_oracle'];
export const HERO_MAX_LEVEL = 10;

/** Etkin yetenek, mevcut büyü motorunu (SpellFx) kullanır: yeni bir çarpışma/hasar sistemi yoktur. */
export interface HeroActive {
  name: string; desc: string; fx: SpellFx;
  radius: number; duration: number;
  /** 1. seviyedeki büyü değeri; her seviyede `valuePerLevel` oranında artar. */
  value: number; valuePerLevel: number;
  /** Yıldırım/zehir gibi hasar büyüleri için: yapılara uygulanan çarpan (mevcut büyü kartlarıyla aynı mantık). */
  buildingMult?: number;
  /** Saniye cinsinden bekleme süresi. */
  cooldown: number;
}
export interface HeroPassive {
  name: string;
  /** Seviye başına, indirilen birliklere yüzde bonus. */
  hpPerLevel: number; dmgPerLevel: number; spellPerLevel: number;
}
export interface HeroDef {
  id: HeroId; name: string; title: string; role: string; desc: string; color: string;
  unlock: { level: number; gold: number; essence: number };
  passive: HeroPassive; active: HeroActive;
}

export const HEROES: readonly HeroDef[] = [
  {
    id: 'ash_warden', name: 'Kül Bekçisi', title: 'Koruyucu', role: 'Koruyucu', color: '#9aa7b8',
    desc: 'Ordunun önünde yürüyen kutsal zırhlı. Birlikleri dayanıklı kılar ve kalkanla korur.',
    unlock: { level: 4, gold: 600, essence: 20 },
    passive: { name: 'Kül Zırhı', hpPerLevel: 0.03, dmgPerLevel: 0, spellPerLevel: 0 },
    active: { name: 'Kül Perdesi', desc: 'Bölgedeki dost birliklere süreli kalkan verir.', fx: 'shield', radius: 3.2, duration: 6, value: 160, valuePerLevel: 0.1, cooldown: 40 },
  },
  {
    id: 'veil_marshal', name: 'Peçe Mareşali', title: 'Komutan', role: 'Komutan', color: '#c58bff',
    desc: 'Savaş alanını okuyan stratejist. Birliklerin vuruşunu güçlendirir ve ordusunu hızlandırır.',
    unlock: { level: 8, gold: 1800, essence: 50 },
    passive: { name: 'Savaş Düzeni', hpPerLevel: 0, dmgPerLevel: 0.025, spellPerLevel: 0 },
    active: { name: 'Savaş Çağrısı', desc: 'Bölgedeki dost birlikleri süreli hızlandırır.', fx: 'haste', radius: 3.6, duration: 7, value: 0.3, valuePerLevel: 0.04, cooldown: 35 },
  },
  {
    id: 'storm_oracle', name: 'Fırtına Kahini', title: 'Yıkıcı', role: 'Yıkıcı', color: '#6fd3ff',
    desc: 'Gök gürültüsünü çağıran kahin. Büyüleri güçlendirir ve savaş alanına yıldırım indirir.',
    unlock: { level: 12, gold: 3600, essence: 90 },
    passive: { name: 'Fırtına Bilgisi', hpPerLevel: 0, dmgPerLevel: 0, spellPerLevel: 0.04 },
    active: { name: 'Yıldırım Hükmü', desc: 'Hedef bölgeye ağır yıldırım indirir (yapılara %50).', fx: 'lightning', radius: 2.4, duration: 0.4, value: 240, valuePerLevel: 0.08, buildingMult: 0.5, cooldown: 50 },
  },
];
export const HERO_MAP: Readonly<Record<string, HeroDef>> = Object.fromEntries(HEROES.map(h => [h.id, h]));

/** Kahraman seviye atlama maliyeti (n → n+1). Kart yükseltme ve araştırma sinkleriyle aynı ölçekte. */
export const HERO_UPGRADE: ReadonlyArray<{ gold: number; essence: number }> = [
  { gold: 300, essence: 10 }, { gold: 700, essence: 25 }, { gold: 1500, essence: 50 }, { gold: 3000, essence: 90 },
  { gold: 5500, essence: 150 }, { gold: 9000, essence: 240 }, { gold: 14000, essence: 360 }, { gold: 21000, essence: 520 }, { gold: 30000, essence: 720 },
];
/** Kahraman seviyesi, oyuncu seviyesinin bu oranını geçemez (zorunlu grind yok, ama erken zıplama da yok). */
export const heroLevelCap = (playerLevel: number): number => Math.max(1, Math.min(HERO_MAX_LEVEL, Math.ceil(playerLevel / 3)));
