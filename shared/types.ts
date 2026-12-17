// Arena — ortak veri tipleri (istemci + ileride sunucu aynı tanımı kullanır)

export type TroopId = 'dreadguard' | 'veilarcher' | 'sigil_mage' | 'miregoblin' | 'oathknight'
  | 'bonecaller' | 'plaguealchemist' | 'shadeassassin' | 'obsidiangolem' | 'hellbrute';
export type Rarity = 'normal' | 'ender' | 'destansi' | 'efsanevi' | 'ozel';
export type CardKind = 'troop' | 'spell';
export type TargetMode = 'nearest' | 'building' | 'weakest';
export type RaidTargetMode = 'nearest' | 'defense' | 'resource';
export type AttackType = 'melee' | 'ranged';
export type ThemeId = 'meadow' | 'wheat' | 'forest' | 'snow' | 'kingdom';

export type AbilityDef =
  | { id: 'thirdStrike'; name: string; desc: string; every: number; mult: number }
  | { id: 'charge'; name: string; desc: string; dist: number; mult: number }
  | { id: 'stomp'; name: string; desc: string; radius: number; splashMult: number }
  | { id: 'ranged'; name: string; desc: string }
  | { id: 'stunFirst'; name: string; desc: string; stun: number }
  | { id: 'healAura'; name: string; desc: string; radius: number; hps: number }
  | { id: 'splashSlow'; name: string; desc: string; radius: number; splashMult: number; slow: number; slowSec: number }
  | { id: 'backstab'; name: string; desc: string; hpFrac: number; mult: number }
  | { id: 'rage'; name: string; desc: string; hpFrac: number; aspd: number };

export type SpellFx = 'heal' | 'lightning' | 'haste' | 'shield' | 'poison' | 'freeze';
export interface SpellDef {
  fx: SpellFx; radius: number; duration: number; value: number;
  tick?: number; slow?: number; buildingMult?: number; text: string;
}

interface CardBase {
  id: string; name: string; rarity: Rarity; role: string; cost: number;
  unlockRegion: number; color: string; desc: string;
}
type TroopBase = CardBase & {
  kind: 'troop'; id: TroopId;
  hp: number; dmg: number; atkInterval: number; range: number; speed: number; radius: number;
  target: TargetMode; raidTarget: RaidTargetMode; ability: AbilityDef;
};
export type TroopDef = TroopBase & (
  | { attackType: 'melee'; projSpeed?: never }
  | { attackType: 'ranged'; projSpeed: number });
export type SpellCardDef = CardBase & { kind: 'spell'; spell: SpellDef };
export type CardDef = TroopDef | SpellCardDef;
/** @deprecated `TroopDef` kullanın. */
export type AnimalDef = TroopDef;

export type BuildingKind =
  | 'barn' | 'shelter' | 'camp' | 'goldfield' | 'storage' | 'lab' | 'tower' | 'archer' | 'mortar' | 'shrine' | 'fence' | 'board' | 'clanhouse';

export interface BuildingLevelDef {
  cost: number; time: number; hp: number;
  perHour?: number; capacity?: number; protectPct?: number;
  /** Savunma: hasar, saldırı aralığı (sn) ve menzil (kare). */
  dmg?: number; atkInterval?: number; range?: number;
  /** Savunma: bu mesafeden yakın hedeflere atamaz (kare). */
  minRange?: number;
  /** Savunma (alan): isabet noktası çevresindeki yarıçap (kare); alandaki tüm saldırganlar `dmg` alır. */
  splash?: number;
  /** Savunma (destek): yavaşlatma oranı (0..1) ve süresi (sn); menzildeki tüm saldırganlara uygulanır. */
  slow?: number; slowSec?: number;
  /** Savunma (destek): her atımda menzildeki savunma birliklerine verilen can. */
  heal?: number;
}
/** Savunma yapısı sınıfı ve hedefleme kuralı (açık ve deterministik). */
export type DefenseClass = 'single' | 'ranged' | 'area' | 'support';
export type DefenseTarget = 'nearest' | 'weakest' | 'cluster' | 'aura';
export interface DefenseRule { cls: DefenseClass; target: DefenseTarget }
export interface BuildingDef {
  id: BuildingKind; name: string; w: number; d: number; maxLevel: number; role: string; desc: string;
  /** Yalnızca savunma yapılarında: sınıf ve hedefleme kuralı. */
  defense?: DefenseRule;
  levels: BuildingLevelDef[];
  limits?: Record<string, number[]>;
  maxLevelByBarn?: Record<string, number[]>;
}

export interface RegionDef { id: number; name: string; theme: ThemeId; minTrophies: number; desc: string }

export interface ChestDef {
  id: string; name: string; unlockSec: number; rolls: number; spellChance: number;
  rarityW: Partial<Record<Rarity, number>>; gold: [number, number]; gemChance: number;
  gems: [number, number]; essence: [number, number]; guaranteed?: Rarity;
}
export type ChestType = 'wood' | 'silver' | 'gold' | 'magic' | 'legend';

export interface BotProfile {
  id: string; name: string; avatar: string; style: 'acemi' | 'savunmaci' | 'hucumcu' | 'dengeli' | 'usta';
  minRegion: number; levelOffset: number; think: [number, number]; spellUse: number; desc: string;
}

/* ───────────── Kayıt (save) modeli ───────────── */

export interface CardState { lv: number; n: number }   // lv>=1: sahip; n: sonraki seviye için biriken kopya

export interface BuildingInst {
  id: string; kind: BuildingKind; x: number; y: number; level: number; rot?: 0 | 1;
  upgrading?: { toLevel: number; endsAt: number; startedAt: number } | null;
  prodAt?: number;   // üretim için son eşitleme zamanı (ms)
  stock?: number;    // o ana kadar biriken (toplanmamış) üretim
}

export interface ChestSlot { uid: string; type: ChestType; readyAt: number; fromFree?: boolean }

export interface QuestState { id: string; progress: number; claimed: boolean }

export interface ChatMsg { id: string; t: number; text: string; mine: true }

export interface BotFarmSave {
  id: string; botId: string; name: string; avatar: string; seed: number; power: number; trophies: number;
}

export interface SaveStats {
  battles: number; wins: number; losses: number; draws: number; arenaWins: number; raidWins: number;
  stars: number; cardsPlayed: number; spellsCast: number; goldEarned: number; damage: number; towersDestroyed: number;
}

/** Eğitim kuyruğundaki tek birlik. Zaman damgaları yalnızca etkin (ilk) işte bulunur; sıradakiler etkinleşince hesaplanır. */
export interface TrainJob { uid: string; id: string; dur: number; cost: number; startedAt?: number; endsAt?: number }

export interface SaveData {
  v: 2;
  /** İçerik sürümü: ext içeriği geriye uyumlu biçimde genişletilebilir. */
  contentRev: number;
  /** Bu sürümün tanımadığı kartlar; arayüzde gösterilmez, silinmez. */
  legacyCards?: Record<string, CardState>;
  createdAt: number; lastSeen: number;
  profile: { name: string; tag: string; avatar: string; level: number; xp: number };
  res: { gold: number; gems: number; essence: number; trophies: number; bestTrophies: number };
  cards: Record<string, CardState>;
  /** reserve: savaş planı (en çok 10); ready: eğitilmiş, baskına hazır birlikler; queue: Kışla eğitim kuyruğu. Eski kayıtlarda ready/queue yoktur (reserve hazır sayılır). */
  army: { reserve: Record<string, number>; garrison?: Record<string, number>; ready?: Record<string, number>; queue?: TrainJob[] };
  deck: string[];
  raidSpells: string[];
  farm: { buildings: BuildingInst[]; nextId: number; /** İsteğe bağlı alan genişletmesi (eski v2 kayıtlarında yoktur). */ areaLevel?: number; /** Sökülen çevre dekorlarının kararlı kimlikleri. */ clearedDecor?: string[] };
  chests: (ChestSlot | null)[];
  freeChestAt: number;
  daily: { lastClaimDay: string; streak: number };
  quests: { day: string; list: QuestState[] };
  achievements: Record<string, boolean>;
  stats: SaveStats;
  raid: { opponents: BotFarmSave[]; cooldowns: Record<string, number>; seed: number };
  botWins: { day: string; n: number };
  settings: { sound: boolean; vibrate: boolean; quality: 'auto' | 'low' | 'medium' | 'high'; reducedMotion: boolean };
  flags: { tutorialDone: boolean; seen: Record<string, true> };
  /** Tarım, ticaret, dünya (shared/contract/v3.ts). */
  ext?: import('./contract/v3').ExtState;
  /** Canlı işlemler: haftalık görev, kademeli başarım, etkinlik, savaş geçmişi, kahramanlar (shared/liveops/state.ts). Eski kayıtlarda yoktur. */
  live?: import('./liveops/state').LiveState;
  clan: { chat: ChatMsg[]; requestCard: string | null; requestAt: number };
}

/* ───────────── Savaş sonuçları ───────────── */

export interface Rewards {
  gold: number; gems: number; essence: number; xp: number; trophies: number;
  chest?: ChestType; chestLost?: boolean; cards: { id: string; n: number }[];
  levelUp?: number; note?: string;
}

export interface OpponentInfo {
  name: string; avatar: string; isBot: true; botId: string; level: number; trophies: number;
}

export interface BattleStats {
  cardsPlayed: number; animalsDeployed: number; animalsLost: number; spellsCast: number;
  damage: number; towersDestroyed: number; towersLost: number; energySpent: number;
}

export interface BattleResult {
  mode: 'arena' | 'raid' | 'defense';
  outcome: 'win' | 'lose' | 'draw';
  stars: number; destruction: number;       // baskın için
  durationSec: number; reason: string;
  opponent: OpponentInfo;
  stats: BattleStats;
  yourTowers: number; theirTowers: number;   // arena: yıkılan kule sayıları
  loot?: number;                             // baskın: ganimet (altın)
  /** Baskın: saldıran tarafın kart başına kaybettiği (ölen) birlik sayısı. */
  losses?: Record<string, number>;
  /** Baskın/savunma: savunma yapılarının savaştaki performansı (savaş raporu). */
  defenses?: DefenseReport[];
}
/** Bir savunma yapısının tek savaştaki dökümü. */
export interface DefenseReport {
  id: string; kind: BuildingKind; level: number;
  shots: number;      // atış/atım sayısı
  damage: number;     // saldırganlara verilen toplam hasar
  kills: number;      // düşürülen saldırgan birlik
  slowed: number;     // yavaşlatılan birlik sayısı (destek)
  healed: number;     // iyileştirilen can (destek)
  destroyed: boolean; // savaş sonunda yıkıldı mı
}
