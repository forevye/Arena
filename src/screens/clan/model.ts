// Klan ekranının SAF mantığı (DOM yok). Gerçek klan/sohbet sunucusu YOK: burada yalnızca
//  - bu cihazda geçerli yerel işlevler (kart isteği, yerel sohbet notları),
//  - açıkça "ÖRNEK" etiketli önizleme verisi
// bulunur. Hiçbiri gerçek oyuncu gibi sunulmaz. Testler: tests/social.test.ts
import type { ChatMsg, SaveData } from '../../../shared/types';
import type { IconName } from '../../art/icon-names';
import { B, CARDS, CARD_MAP, isSpell } from '../../../shared/rules/data';
import { chestReady, dailyStatus, freeChestReady } from '../../../shared/rules/progress';
import { isCanonTroop } from '../profile/model';

/* ───────────── Rütbeler ve örnek klan (ÖNİZLEME) ───────────── */

export type ClanRank = 'leader' | 'deputy' | 'elder' | 'member';
export interface RankDef { id: ClanRank; label: string; desc: string; icon: IconName }
/** GDD §24: Lider, yardımcı lider, kıdemli üye, üye. Açıklamalar yalnızca rolün adını anlatır; oyun mekaniği eklemez. */
export const RANKS: readonly RankDef[] = [
  { id: 'leader', label: 'Lider', desc: 'Klanın yöneticisi.', icon: 'crown' },
  { id: 'deputy', label: 'Yardımcı Lider', desc: 'Yönetimde lidere eşlik eder.', icon: 'shield' },
  { id: 'elder', label: 'Kıdemli Üye', desc: 'Klanın deneyimli üyesi.', icon: 'star' },
  { id: 'member', label: 'Üye', desc: 'Klanın temel üyesi.', icon: 'sword' },
];
export const rankDef = (id: ClanRank): RankDef => RANKS.find(r => r.id === id) ?? RANKS[RANKS.length - 1];

export interface SampleMember { id: string; name: string; rank: ClanRank; trophies: number; troop: string }
/** HEPSİ ÖRNEK: gerçek oyuncu değildir. Portreler kanonik birliklerdendir. */
export const SAMPLE_MEMBERS: readonly SampleMember[] = [
  { id: 'ornek-1', name: 'Kül Nöbetçisi', rank: 'leader', trophies: 2310, troop: 'oathknight' },
  { id: 'ornek-2', name: 'Mor Mühür', rank: 'deputy', trophies: 1840, troop: 'sigil_mage' },
  { id: 'ornek-3', name: 'Kemik Fısıltısı', rank: 'elder', trophies: 1215, troop: 'bonecaller' },
  { id: 'ornek-4', name: 'Sis Gölgesi', rank: 'member', trophies: 960, troop: 'shadeassassin' },
  { id: 'ornek-5', name: 'Obsidyen Yumruk', rank: 'member', trophies: 410, troop: 'obsidiangolem' },
];
export const SAMPLE_CLAN = { name: 'Örnek Klan', capacity: 30, emblem: 5 } as const;
export const sampleClanStats = (): { members: number; capacity: number; trophies: number } =>
  ({ members: SAMPLE_MEMBERS.length, capacity: SAMPLE_CLAN.capacity, trophies: SAMPLE_MEMBERS.reduce((a, m) => a + m.trophies, 0) });

export interface SampleEvent { id: string; icon: IconName; text: string; agoMs: number }
export const SAMPLE_EVENTS: readonly SampleEvent[] = [
  { id: 'e1', icon: 'sword', text: 'Mor Mühür bir dostluk savaşı kazandı.', agoMs: 12 * 60_000 },
  { id: 'e2', icon: 'clan', text: 'Kül Nöbetçisi klana katıldı.', agoMs: 2 * 3_600_000 },
  { id: 'e3', icon: 'deck', text: 'Kemik Fısıltısı bir birlik kartı istedi.', agoMs: 5 * 3_600_000 },
];

/** Karanlık Klan Salonu (clanhouse) binasının oyuncunun hisarındaki durumu. */
export function hallStatus(save: SaveData): { state: 'none' | 'building' | 'ready'; level: number } {
  const b = save.farm.buildings.find(x => x.kind === 'clanhouse');
  if (!b) return { state: 'none', level: 0 };
  if (b.upgrading && b.level < 1) return { state: 'building', level: 0 };
  return { state: 'ready', level: Math.max(1, b.level) };
}

/* ───────────── Birlik / kart isteği (YEREL) ───────────── */

/**
 * İstek süresi YALNIZCA bu cihazdaki görsel bir sayaçtır (sunucu yok → kimse bağış yapamaz).
 * Klan sunucusu gelince süreyi sunucu belirler; bu sabit o zaman kalkar.
 */
export const REQUEST_TTL_MS = 8 * 3_600_000;

/** İstenebilir kart: kanonik birlik ya da büyü. Eski hayvan kimlikleri hiçbir zaman istenemez/gösterilmez. */
export const isRequestable = (id: string): boolean => {
  const c = CARD_MAP[id];
  return !!c && (isSpell(c) || isCanonTroop(id));
};
/** Oyuncunun sahip olduğu (seviye ≥ 1) istenebilir kartlar, veri sırasıyla. */
export const requestableCards = (save: SaveData): string[] => CARDS.filter(c => isRequestable(c.id) && (save.cards[c.id]?.lv ?? 0) >= 1).map(c => c.id);

export type RequestInfo = { state: 'none' } | { state: 'active'; id: string; endsAt: number } | { state: 'expired'; id: string };
export function requestInfo(save: SaveData, t: number): RequestInfo {
  const id = save.clan.requestCard;
  if (!id || !isRequestable(id)) return { state: 'none' };
  const endsAt = save.clan.requestAt + REQUEST_TTL_MS;
  return save.clan.requestAt > 0 && t < endsAt ? { state: 'active', id, endsAt } : { state: 'expired', id };
}
export function setRequest(save: SaveData, id: string, t: number): { ok: boolean; reason?: string } {
  if (!isRequestable(id) || (save.cards[id]?.lv ?? 0) < 1) return { ok: false, reason: 'Bu kart istenemez.' };
  if (requestInfo(save, t).state === 'active') return { ok: false, reason: 'Zaten açık bir isteğin var.' };
  save.clan.requestCard = id; save.clan.requestAt = t;
  return { ok: true };
}
export function cancelRequest(save: SaveData): void { save.clan.requestCard = null; save.clan.requestAt = 0; }

/* ───────────── Yerel sohbet notları ───────────── */

export const CHAT_MAX_LEN = 140;      // kayıt temizleyicisiyle (normalizeSave) aynı sınır
export const CHAT_COOLDOWN_MS = 2000; // gönderme hızı sınırı (GDD §25)
export const CHAT_KEEP = 50;          // kayıt temizleyicisi son 50'yi tutar

/** Kontrol/biçim karakterlerini ve fazla boşluğu temizler. */
export const sanitizeChat = (raw: string): string => raw.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();

export function sendChat(save: SaveData, raw: string, t: number): { ok: boolean; reason?: string; msg?: ChatMsg } {
  const text = sanitizeChat(raw);
  if (!text) return { ok: false, reason: 'Mesaj boş olamaz.' };
  if (text.length > CHAT_MAX_LEN) return { ok: false, reason: `Mesaj en fazla ${CHAT_MAX_LEN} karakter olabilir.` };
  const chat = save.clan.chat;
  const last = chat[chat.length - 1];
  if (last && t >= last.t && t - last.t < CHAT_COOLDOWN_MS) return { ok: false, reason: 'Çok hızlı yazıyorsun; birkaç saniye bekle.' };
  const msg: ChatMsg = { id: 'm' + t.toString(36) + (chat.length % 36).toString(36), t, text, mine: true };
  chat.push(msg);
  if (chat.length > CHAT_KEEP) chat.splice(0, chat.length - CHAT_KEEP);
  return { ok: true, msg };
}
export function clearChat(save: SaveData): void { save.clan.chat = []; }

/* ───────────── Ödül/görev bekleyenleri ───────────── */

export interface RewardsPending { daily: number; freeChest: number; chests: number; quests: number; total: number }
/** Kabuktaki kırmızı nokta mantığıyla aynı koşullar: günlük giriş, ücretsiz sandık, hazır sandık, tamamlanmış görev. */
export function rewardsPending(save: SaveData, t: number): RewardsPending {
  const daily = dailyStatus(save, t).canClaim ? 1 : 0;
  const freeChest = freeChestReady(save, t) ? 1 : 0;
  const chests = save.chests.filter(c => !!c && chestReady(c, t)).length;
  const quests = save.quests.list.filter(q => { const d = B.quests.find(x => x.id === q.id); return !!d && !q.claimed && q.progress >= d.goal; }).length;
  return { daily, freeChest, chests, quests, total: daily + freeChest + chests + quests };
}
