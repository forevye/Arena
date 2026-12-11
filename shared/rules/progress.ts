// İlerleme ve ekonomi: ödüller, sandıklar, günlük giriş, görevler, başarılar, XP.
import type { BattleResult, ChestSlot, ChestType, Rarity, Rewards, SaveData } from '../types';
import { B, CARDS, CHEST_MAP, RARITY_ORDER } from './data';
import { grantCard, regionIndex } from './cards';
import { pick, rngInt, weighted, type Rng } from '../rng';

export const dayKey = (now: number): string => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/* ── Altın / XP / seviye ── */
export function addGold(save: SaveData, n: number): void {
  if (n <= 0) return;
  save.res.gold += n; save.stats.goldEarned += n;
  questEvent(save, 'goldEarned', n);
}
export const xpForNext = (level: number): number => B.xp.base + B.xp.perLevel * (level - 1);
/** XP ekler, atlanan seviye sayısını döndürür (her seviye mücevher verir). */
export function addXp(save: SaveData, xp: number): number {
  const p = save.profile; let gained = 0;
  p.xp += xp;
  while (p.level < B.maxPlayerLevel && p.xp >= xpForNext(p.level)) {
    p.xp -= xpForNext(p.level); p.level++; gained++;
    save.res.gems += B.xp.levelUpGems;
  }
  if (p.level >= B.maxPlayerLevel) p.xp = Math.min(p.xp, xpForNext(p.level) - 1);
  return gained;
}

/* ── Sandıklar ── */
let chestUid = 0;
export function addChest(save: SaveData, type: ChestType, now: number, instant = false): ChestSlot | null {
  const idx = save.chests.findIndex(s => !s);
  if (idx < 0) return null;
  const slot: ChestSlot = { uid: `c${now.toString(36)}${(chestUid++).toString(36)}`, type, readyAt: instant ? now : now + CHEST_MAP[type].unlockSec * 1000 };
  save.chests[idx] = slot;
  return slot;
}
export const chestRemainingSec = (s: ChestSlot, now: number): number => Math.max(0, Math.ceil((s.readyAt - now) / 1000));
export const chestReady = (s: ChestSlot, now: number): boolean => s.readyAt <= now;
export const chestSkipGems = (s: ChestSlot, now: number): number => chestReady(s, now) ? 0 : Math.max(1, Math.ceil(chestRemainingSec(s, now) / 60));

export interface ChestLoot { gold: number; gems: number; essence: number; cards: { id: string; n: number }[] }

/** Sandık içeriğini hesaplar. Açık kartlar: kazanılmış en yüksek bölgenin kartları. */
export function rollChest(save: SaveData, type: ChestType, rng: Rng): ChestLoot {
  const def = CHEST_MAP[type];
  const region = regionIndex(save.res.bestTrophies);
  const pool = CARDS.filter(c => c.unlockRegion <= region);
  const loot: ChestLoot = {
    gold: rngInt(rng, def.gold[0], def.gold[1]),
    gems: rng() < def.gemChance ? rngInt(rng, def.gems[0], def.gems[1]) : 0,
    essence: def.essence[1] > 0 ? rngInt(rng, def.essence[0], def.essence[1]) : 0,
    cards: [],
  };
  const acc: Record<string, number> = {};
  for (let i = 0; i < def.rolls; i++) {
    const wantSpell = rng() < def.spellChance;
    let cands = pool.filter(c => (c.kind === 'spell') === wantSpell);
    if (!cands.length) cands = pool;
    const rars = RARITY_ORDER.filter(r => (def.rarityW[r] ?? 0) > 0 && cands.some(c => c.rarity === r));
    let rarity: Rarity;
    if (i === 0 && def.guaranteed && cands.some(c => c.rarity === def.guaranteed)) rarity = def.guaranteed;
    else if (rars.length) rarity = weighted(rng, rars.map(r => ({ w: def.rarityW[r]!, v: r })));
    else rarity = cands[0].rarity;
    const same = cands.filter(c => c.rarity === rarity);
    const c = pick(rng, same.length ? same : cands);
    const [lo, hi] = B.chestCopies[c.rarity];
    acc[c.id] = (acc[c.id] ?? 0) + rngInt(rng, lo, hi);
  }
  loot.cards = Object.entries(acc).map(([id, n]) => ({ id, n }));
  return loot;
}

/** Ödülü hesaba işler; yeni keşfedilen kart kimliklerini döndürür. */
export function applyLoot(save: SaveData, loot: ChestLoot): string[] {
  addGold(save, loot.gold);
  save.res.gems += loot.gems; save.res.essence += loot.essence;
  const discovered: string[] = [];
  for (const c of loot.cards) if (grantCard(save, c.id, c.n).discovered) discovered.push(c.id);
  return discovered;
}

export interface OpenChestResult { ok: boolean; reason?: string; loot?: ChestLoot; discovered?: string[]; type?: ChestType; gemsSpent?: number }
export function openChest(save: SaveData, index: number, rng: Rng, now: number, useGems = false): OpenChestResult {
  const slot = save.chests[index];
  if (!slot) return { ok: false, reason: 'Bu yuvada sandık yok.' };
  let spent = 0;
  if (!chestReady(slot, now)) {
    if (!useGems) return { ok: false, reason: 'Sandık henüz hazır değil.' };
    spent = chestSkipGems(slot, now);
    if (save.res.gems < spent) return { ok: false, reason: 'Yeterli mücevherin yok.' };
    save.res.gems -= spent;
  }
  const loot = rollChest(save, slot.type, rng);
  const discovered = applyLoot(save, loot);
  save.chests[index] = null;
  return { ok: true, loot, discovered, type: slot.type, gemsSpent: spent };
}

export const freeChestReady = (save: SaveData, now: number): boolean => now >= save.freeChestAt;
export function claimFreeChest(save: SaveData, now: number): { ok: boolean; reason?: string } {
  if (!freeChestReady(save, now)) return { ok: false, reason: 'Ücretsiz sandık henüz hazır değil.' };
  const slot = addChest(save, B.freeChest.type as ChestType, now, true);
  if (!slot) return { ok: false, reason: 'Sandık yuvaların dolu. Önce bir sandık aç.' };
  save.freeChestAt = now + B.freeChest.everySec * 1000;
  return { ok: true };
}

/* ── Günlük giriş ödülü ── */
export function dailyStatus(save: SaveData, now: number): { canClaim: boolean; day: number; streak: number } {
  const today = dayKey(now);
  const canClaim = save.daily.lastClaimDay !== today;
  const yesterday = dayKey(now - 86400000);
  const streak = save.daily.lastClaimDay === yesterday || !canClaim ? save.daily.streak : 0;
  const day = canClaim ? (streak % B.dailyRewards.length) : ((save.daily.streak - 1) % B.dailyRewards.length);
  return { canClaim, day, streak };
}
export type RewardSpec = { gold?: number; gems?: number; chest?: string };
export function claimDaily(save: SaveData, now: number): { ok: boolean; reason?: string; reward?: RewardSpec } {
  const st = dailyStatus(save, now);
  if (!st.canClaim) return { ok: false, reason: 'Bugünkü ödülü zaten aldın.' };
  const reward = B.dailyRewards[st.day] as RewardSpec;
  if (reward.chest && !save.chests.some(s => !s)) return { ok: false, reason: 'Sandık yuvaların dolu. Önce bir sandık aç.' };
  if (reward.gold) addGold(save, reward.gold);
  if (reward.gems) save.res.gems += reward.gems;
  if (reward.chest) addChest(save, reward.chest as ChestType, now, true);
  save.daily.lastClaimDay = dayKey(now);
  save.daily.streak = st.streak + 1;
  return { ok: true, reward };
}

/* ── Görevler ── */
export function ensureQuests(save: SaveData, now: number, rng: Rng): boolean {
  const day = dayKey(now);
  if (save.quests.day === day && save.quests.list.length) return false;
  const pool = B.quests.slice();
  const list: { id: string; progress: number; claimed: boolean }[] = [];
  while (list.length < B.dailyQuestCount && pool.length) {
    const q = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    list.push({ id: q.id, progress: 0, claimed: false });
  }
  save.quests = { day, list };
  return true;
}
export type QuestEvent = 'battle' | 'win' | 'cardPlayed' | 'goldEarned' | 'stars' | 'cardUpgrade' | 'buildUpgrade' | 'spellCast';
export function questEvent(save: SaveData, event: QuestEvent, amount = 1): void {
  for (const q of save.quests.list) {
    const def = B.quests.find(d => d.id === q.id);
    if (def && def.event === event && !q.claimed) q.progress = Math.min(def.goal, q.progress + amount);
  }
}
export function claimQuest(save: SaveData, id: string, now: number): { ok: boolean; reason?: string } {
  const q = save.quests.list.find(x => x.id === id);
  const def = B.quests.find(d => d.id === id);
  if (!q || !def) return { ok: false, reason: 'Görev bulunamadı.' };
  if (q.claimed) return { ok: false, reason: 'Ödül zaten alındı.' };
  if (q.progress < def.goal) return { ok: false, reason: 'Görev henüz tamamlanmadı.' };
  const r = def.reward as RewardSpec;
  if (r.chest && !save.chests.some(s => !s)) return { ok: false, reason: 'Sandık yuvaların dolu. Önce bir sandık aç.' };
  if (r.gold) addGold(save, r.gold);
  if (r.gems) save.res.gems += r.gems;
  if (r.chest) addChest(save, r.chest as ChestType, now, true);
  q.claimed = true;
  return { ok: true };
}

/* ── Başarılar ── */
export function statValue(save: SaveData, stat: string): number {
  switch (stat) {
    case 'wins': return save.stats.wins;
    case 'bestTrophies': return save.res.bestTrophies;
    case 'stars': return save.stats.stars;
    case 'cardsOwned': return Object.values(save.cards).filter(c => c.lv >= 1).length;
    default: return 0;
  }
}
export function checkAchievements(save: SaveData): typeof B.achievements {
  const gained: typeof B.achievements = [];
  for (const a of B.achievements) {
    if (!save.achievements[a.id] && statValue(save, a.stat) >= a.goal) {
      save.achievements[a.id] = true; save.res.gems += a.gems; gained.push(a);
    }
  }
  return gained;
}

/* ── Savaş sonucu ── */
function chestForRegion(save: SaveData, rng: Rng): ChestType {
  const table = B.regionChests[Math.min(regionIndex(save.res.bestTrophies), B.regionChests.length) - 1] as unknown as Record<string, number>;
  return weighted(rng, Object.entries(table).map(([k, w]) => ({ w, v: k as ChestType })));
}

export function applyBattleResult(save: SaveData, r: BattleResult, rng: Rng, now: number): Rewards {
  const rw: Rewards = { gold: 0, gems: 0, essence: 0, xp: 0, trophies: 0, cards: [] };
  if (r.mode === 'defense') { rw.note = 'Savunma testi: ödül ya da kayıp yok.'; return rw; }

  const s = save.stats;
  s.battles++;
  if (r.outcome === 'win') s.wins++; else if (r.outcome === 'lose') s.losses++; else s.draws++;
  s.cardsPlayed += r.stats.cardsPlayed; s.spellsCast += r.stats.spellsCast;
  s.damage += Math.round(r.stats.damage); s.towersDestroyed += r.stats.towersDestroyed;
  questEvent(save, 'battle', 1);
  if (r.outcome === 'win') questEvent(save, 'win', 1);
  questEvent(save, 'cardPlayed', r.stats.cardsPlayed);
  questEvent(save, 'spellCast', r.stats.spellsCast);

  let chestChance = 0;
  if (r.mode === 'arena') {
    const t = B.rewards.arena[r.outcome];
    rw.gold = Math.round(t.gold * B.rewards.botGoldMult); rw.xp = t.xp; rw.trophies = t.trophies;
    if (r.outcome === 'win') { s.arenaWins++; chestChance = B.rewards.arena.chestChance; }
  } else {
    const st = Math.max(0, Math.min(3, r.stars));
    rw.gold = Math.round(r.loot ?? 0);
    rw.xp = B.rewards.raidXp[st];
    rw.trophies = B.raid.trophyStars[st];
    if (st >= 1) s.raidWins++;
    s.stars += st; questEvent(save, 'stars', st);
    if (st >= 2) chestChance = B.rewards.raidChestChance;
  }

  // Bot ödüllerinin kötüye kullanılmasını önleyen günlük sınır
  const day = dayKey(now);
  if (save.botWins.day !== day) save.botWins = { day, n: 0 };
  if (r.outcome === 'win') {
    save.botWins.n++;
    if (save.botWins.n > B.arena.botDailyFullRewardWins) {
      rw.gold = Math.round(rw.gold / 2); rw.xp = Math.round(rw.xp / 2); chestChance /= 2;
      rw.note = 'Günlük bot ödül sınırı aşıldı: ödüller yarıya indi.';
    }
  }

  const before = save.res.trophies;
  save.res.trophies = Math.max(0, before + rw.trophies);
  rw.trophies = save.res.trophies - before;
  save.res.bestTrophies = Math.max(save.res.bestTrophies, save.res.trophies);

  addGold(save, rw.gold);
  const lv = addXp(save, rw.xp);
  if (lv > 0) rw.levelUp = save.profile.level;

  if (chestChance > 0 && rng() < chestChance) {
    const type = chestForRegion(save, rng);
    if (addChest(save, type, now)) rw.chest = type; else rw.chestLost = true;
  }
  checkAchievements(save);
  return rw;
}

/** Bot çiftliğinden alınabilecek ganimet: yıkım yüzdesi ve tekrar saldırı cezası uygulanır. */
export function raidLoot(save: SaveData, farm: { id: string; power: number }, destructionPct: number, now: number): number {
  const lootable = B.raid.lootBase * Math.pow(farm.power, B.raid.lootPow);
  let loot = lootable * B.raid.lootPct * (Math.max(0, Math.min(100, destructionPct)) / 100);
  if ((save.raid.cooldowns[farm.id] ?? 0) > now) loot *= B.raid.repeatPenalty;
  return Math.round(loot);
}
