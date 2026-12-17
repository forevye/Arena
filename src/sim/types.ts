// SAVAŞ SİMÜLASYONU SÖZLEŞMESİ — sim ajanı uygular, görünüm ajanı kullanır. Yalnızca EKLEME yapılabilir (Edit ile), silme/yeniden adlandırma yok.
// Simülasyon DOM/Canvas bilmez; saf, tohumlu (shared/rng.ts mulberry32) ve deterministiktir. Birim: dünya karesi, saniye.
import type { BattleResult, ThemeId, BuildingInst } from '../../shared/types';

export type Team = 0 | 1;                 // 0 = oyuncu, 1 = rakip (bot)

export interface SideSetup {
  name: string; botId?: string;
  deck: string[];                          // 8 kart kimliği (arena)
  levels: Record<string, number>;          // kart başına seviye
  reserve: Record<string, number>;         // birlik başına adet, toplam ≤ 10 (ReserveTracker)
}

/* ───────────── ARENA ───────────── */
export interface ArenaSetup {
  seed: number; theme: ThemeId; player: SideSetup; enemy: SideSetup;
  towerLevel: number;                      // kule/kale seviye çarpanı (levelMult('tower', n))
  /** true: oyuncu hamlelerini simülasyon kendisi yapar (otomatik test/denge çalıştırması) */
  autoPlayer?: boolean;
}
export type UnitState = 'spawning' | 'idle' | 'walk' | 'attack' | 'dead';
export interface ArenaUnit {
  id: number; team: Team; card: string; level: number;
  x: number; y: number; hp: number; maxHp: number; radius: number;
  facing: 1 | -1; state: UnitState; animT: number; atk: number;   // atk: 0..1 saldırı animasyon ilerlemesi
  hitFlash: number; spawnT: number;                                 // spawnT: 0..1 (sahneye iniş animasyonu)
  shield: number; slowed: boolean; hasted: boolean; poisoned: boolean; frozen: boolean; stunned: boolean; enraged: boolean;
  deadT: number;                                                    // ölüm animasyonu ilerlemesi 0..1 (state='dead')
}
export interface ArenaTower {
  id: number; team: Team; kind: 'side' | 'castle'; lane: 0 | 1;     // lane: 0 sol, 1 sağ (kale için 0)
  x: number; y: number; hp: number; maxHp: number; alive: boolean; awake: boolean;
  hitFlash: number; atk: number;
}
export interface Projectile {
  id: number; team: Team; kind: 'arrow' | 'bolt' | 'cannon' | 'water' | 'spit';
  x1: number; y1: number; x2: number; y2: number; t: number; dur: number;   // t: 0..1
}
export interface ZoneEffect { id: number; team: Team; fx: 'heal' | 'lightning' | 'haste' | 'shield' | 'poison' | 'freeze'; x: number; y: number; radius: number; age: number; life: number }
export interface HandCard { card: string; cost: number; kind: 'troop' | 'spell'; left: number /* birlik: kalan adet; büyü: -1 */ }

export type PlayCheck = { ok: true } | { ok: false; reason: string };
export type ArenaEvent =
  | { e: 'spawn'; unit: number; card: string; team: Team; x: number; y: number }
  | { e: 'attack'; from: number; team: Team; kind: 'melee' | 'ranged' | 'tower'; x: number; y: number; heavy: boolean }
  | { e: 'hit'; x: number; y: number; dmg: number; target: 'unit' | 'tower'; team: Team }
  | { e: 'death'; unit: number; card: string; team: Team; x: number; y: number }
  | { e: 'towerHit'; tower: number; dmg: number }
  | { e: 'towerDown'; tower: number; team: Team; kind: 'side' | 'castle' }
  | { e: 'castleWake'; tower: number; team: Team }
  | { e: 'spell'; card: string; fx: ZoneEffect['fx']; team: Team; x: number; y: number; radius: number }
  | { e: 'phase'; phase: ArenaPhase }
  | { e: 'doubleEnergy' }
  | { e: 'denied'; reason: string }
  | { e: 'end'; outcome: 'win' | 'lose' | 'draw' };
export type ArenaPhase = 'countdown' | 'fight' | 'overtime' | 'ended';

export interface ArenaSim {
  readonly phase: ArenaPhase;
  readonly clock: number;                  // ekranda gösterilen kalan süre (sn); geri sayımda countdownSec
  readonly time: number;
  readonly doubleEnergy: boolean;
  readonly energy: number;                 // oyuncu, kesirli (0..10)
  readonly hand: readonly HandCard[];      // 4 kart
  readonly next: string;                   // sıradaki kart
  readonly units: readonly ArenaUnit[];
  readonly towers: readonly ArenaTower[];
  readonly projectiles: readonly Projectile[];
  readonly zones: readonly ZoneEffect[];
  readonly crowns: [number, number];       // [oyuncunun yıktığı, rakibin yıktığı] kule sayısı
  readonly deployed: number;               // oyuncunun sahaya çıkardığı birlik sayısı (≤10)
  readonly reserveLeft: Record<string, number>;   // oyuncunun kalan birlikleri
  step(dt: number): void;                  // sabit adım içeride yapılır; dt ≤ 0.1
  canPlay(hand: number, x: number, y: number): PlayCheck;   // x,y dünya karesi
  play(hand: number, x: number, y: number): PlayCheck;
  drainEvents(): ArenaEvent[];
  surrender(): void;
  result(): BattleResult | null;           // bitince dolu
}

/* ───────────── BASKIN ───────────── */
export interface RaidSetup {
  seed: number; theme: ThemeId; mode: 'raid' | 'defense';
  opponent: { name: string; botId: string; level: number; trophies: number; power: number };
  buildings: BuildingInst[];               // hedef çiftlik (kopya; sim kendi can durumunu tutar)
  attacker: { reserve: Record<string, number>; levels: Record<string, number>; spells: string[]; levelBase: number; /** Seçili kahraman (yalnızca baskın; yoksa kahramansız). */ hero?: { id: string; level: number } };
  /** Baskına uğrayan bot ülkenin hazır savunma ordusu. */
  garrison?: { reserve: Record<string, number>; levels: Record<string, number>; levelBase: number; hpMult?: number };
  lootable: number;                        // yıkımın %100'ünde alınabilecek altın (raidLoot'a girdi)
}
export interface RaidUnit {
  id: number; team: Team; card: string; level: number; x: number; y: number; hp: number; maxHp: number; radius: number;
  facing: 1 | -1; state: UnitState; animT: number; atk: number; hitFlash: number; spawnT: number; deadT: number;
  shield: number; slowed: boolean; hasted: boolean; poisoned: boolean; frozen: boolean; stunned: boolean; enraged: boolean;
}
export interface RaidBuilding {
  id: string; kind: BuildingInst['kind']; level: number; x: number; y: number; w: number; d: number; rot: 0 | 1;
  hp: number; maxHp: number; destroyed: boolean; hitFlash: number; atk: number;
}
export type RaidEvent =
  | { e: 'deploy'; unit: number; card: string; team: Team; x: number; y: number }
  | { e: 'attack'; team: Team; kind: 'melee' | 'ranged' | 'tower'; x: number; y: number; heavy: boolean }
  | { e: 'hit'; team: Team; x: number; y: number; dmg: number; target: 'unit' | 'building' }
  | { e: 'death'; unit: number; card: string; team: Team; x: number; y: number }
  | { e: 'buildingDown'; id: string; kind: BuildingInst['kind'] }
  | { e: 'spell'; card: string; fx: ZoneEffect['fx']; team: Team; x: number; y: number; radius: number }
  | { e: 'star'; stars: number }
  | { e: 'end'; stars: number };
/** Savaştaki kahramanın anlık durumu (arayüz bekleme süresini buradan çizer). */
export interface HeroInfo {
  id: string; name: string; level: number; fx: ZoneEffect['fx']; radius: number;
  cooldown: number;           // sn
  left: number;               // kalan bekleme (sn)
  ready: boolean; casts: number;
}
export interface RaidSim {
  readonly phase: 'deploy' | 'ended';
  readonly clock: number;                  // kalan sn (180'den)
  readonly units: readonly RaidUnit[];
  readonly buildings: readonly RaidBuilding[];
  readonly projectiles: readonly Projectile[];
  readonly zones: readonly ZoneEffect[];
  readonly stars: number; readonly destruction: number;    // 0..100
  readonly loot: number;                                   // şu ana dek kazanılan ganimet
  readonly reserveLeft: Record<string, number>;
  readonly spellsLeft: Record<string, number>;
  readonly deployed: number;
  step(dt: number): void;
  canDeploy(card: string, x: number, y: number): PlayCheck;     // geçerli bölge: yapı alanının dışı, halka genişliği RAID.deployRing
  deploy(card: string, x: number, y: number): PlayCheck;
  canCast(card: string, x: number, y: number): PlayCheck;
  cast(card: string, x: number, y: number): PlayCheck;
  /** Kahraman (isteğe bağlı): seçili kahraman varsa durumu ve etkin yeteneği. */
  readonly hero?: HeroInfo | null;
  canCastHero?(x: number, y: number): PlayCheck;
  castHero?(x: number, y: number): PlayCheck;
  drainEvents(): RaidEvent[];
  endNow(): void;                          // oyuncu savaşı bitirir
  result(): BattleResult | null;
}
