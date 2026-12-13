// Profil, ayarlar ve klan ekranlarının SAF mantığı (DOM yok, testlenebilir). Testler: tests/social.test.ts
// Bu dosya yalnızca okur: kayıt değişiklikleri ekranlardan `update(s => …)` ile yapılır.
import type { CardDef, SaveData } from '../../../shared/types';
import type { IconName } from '../../art/icon-names';
import { B, CARD_MAP } from '../../../shared/rules/data';
import { statValue, xpForNext } from '../../../shared/rules/progress';
import { hashStr } from '../../../shared/rng';

/* ───────────── Kanonik birlikler (avatar kaynağı) ───────────── */

/**
 * Ürün kanonu: yeni oyunun 10 birliği (ORTAK_TALİMAT). Avatar ve klan örnekleri YALNIZCA bunlardan seçilir;
 * eski hayvan kimlikleri (yalnızca kayıt göçü içindir) bu ekranlarda hiçbir koşulda gösterilmez.
 */
export const CANON_TROOPS: readonly { id: string; name: string }[] = [
  { id: 'dreadguard', name: 'Kara Muhafız' },
  { id: 'veilarcher', name: 'Peçe Okçusu' },
  { id: 'sigil_mage', name: 'Mühür Büyücüsü' },
  { id: 'miregoblin', name: 'Bataklık Goblini' },
  { id: 'oathknight', name: 'Yeminli Şövalye' },
  { id: 'bonecaller', name: 'Kemik Çağıran' },
  { id: 'plaguealchemist', name: 'Veba Simyacısı' },
  { id: 'shadeassassin', name: 'Gölge Suikastçısı' },
  { id: 'obsidiangolem', name: 'Obsidyen Golem' },
  { id: 'hellbrute', name: 'Cehennem Celladı' },
];
const CANON_IDS = new Set(CANON_TROOPS.map(t => t.id));
export const isCanonTroop = (id: string): boolean => CANON_IDS.has(id);
/** Kayıt göçü planıyla aynı geri dönüş: tanınmayan/eski avatar → dreadguard. */
export const DEFAULT_AVATAR = CANON_TROOPS[0].id;
export const resolveAvatarId = (id: string | null | undefined): string => (id && CANON_IDS.has(id) ? id : DEFAULT_AVATAR);

type CardLookup = Record<string, CardDef | undefined>;

/** Görünen birlik adı: kart verisi varsa oradan, yoksa kanon adı. */
export function troopName(id: string, cards: CardLookup = CARD_MAP): string {
  return cards[id]?.name ?? CANON_TROOPS.find(t => t.id === id)?.name ?? id;
}

export type AvatarState = 'selected' | 'owned' | 'locked' | 'unavailable';
export interface AvatarOption { id: string; name: string; state: AvatarState }

/**
 * Avatar seçenekleri (10 kanonik birlik).
 *  - unavailable: kart verisinde bu kimlik yok → kayıt temizleyicisi (normalizeSave) kabul etmez, seçilemez.
 *  - locked: kart henüz keşfedilmedi.
 */
export function avatarOptions(save: SaveData, cards: CardLookup = CARD_MAP): AvatarOption[] {
  const current = resolveAvatarId(save.profile.avatar);
  return CANON_TROOPS.map(t => {
    const exists = !!cards[t.id];
    const owned = (save.cards[t.id]?.lv ?? 0) >= 1;
    const state: AvatarState = !exists ? 'unavailable' : !owned ? 'locked' : t.id === current ? 'selected' : 'owned';
    return { id: t.id, name: troopName(t.id, cards), state };
  });
}

/** Arma (amblem) kayıtta saklanmaz: oyuncu etiketinden kararlı biçimde türetilir. */
export const emblemIndexFor = (tag: string, count: number): number => (count > 0 ? hashStr(tag) % count : 0);

/* ───────────── Ad denetimi ───────────── */

export const NAME_MAX = 16;
export type NameCheck = { ok: true; value: string } | { ok: false; reason: string };

/** Yalnızca temiz metin: harf/rakam/işaret birleştirici + boşluk . _ ' ’ -; en çok 16 UTF-16 birimi (kayıt sınırıyla aynı). */
export function sanitizeName(raw: string): NameCheck {
  let s = raw.normalize('NFC').replace(/[^\p{L}\p{N}\p{M} ._'’-]/gu, '').replace(/ +/g, ' ').trim();
  let out = '';
  for (const ch of s) { if (out.length + ch.length > NAME_MAX) break; out += ch; }
  s = out.trim();
  if (!s) return { ok: false, reason: 'Ad boş olamaz. Harf, rakam ve boşluk kullan.' };
  if (!/[\p{L}\p{N}]/u.test(s)) return { ok: false, reason: 'Ad en az bir harf veya rakam içermeli.' };
  return { ok: true, value: s };
}

/* ───────────── Seviye, istatistik, başarım ───────────── */

export interface LevelInfo { level: number; xp: number; need: number; frac: number; max: boolean }
export function levelProgress(save: SaveData): LevelInfo {
  const level = save.profile.level;
  const max = level >= B.maxPlayerLevel;
  const need = xpForNext(level);
  return { level, xp: save.profile.xp, need, frac: max ? 1 : Math.max(0, Math.min(1, save.profile.xp / need)), max };
}

export const winRate = (st: SaveData['stats']): number => (st.battles > 0 ? Math.max(0, Math.min(1, st.wins / st.battles)) : 0);

export interface StatRow { id: string; label: string; value: number; icon: IconName; kind?: 'pct' }
/** Savaş istatistikleri; ilk üçü büyük kutu, kalanı satır olarak gösterilir. */
export function statRows(save: SaveData): StatRow[] {
  const s = save.stats;
  return [
    { id: 'battles', label: 'Savaş', value: s.battles, icon: 'sword' },
    { id: 'wins', label: 'Zafer', value: s.wins, icon: 'trophy' },
    { id: 'rate', label: 'Zafer oranı', value: winRate(s), icon: 'crown', kind: 'pct' },
    { id: 'losses', label: 'Yenilgi', value: s.losses, icon: 'skull' },
    { id: 'draws', label: 'Beraberlik', value: s.draws, icon: 'flag' },
    { id: 'arenaWins', label: 'Arena zaferi', value: s.arenaWins, icon: 'm-arena' },
    { id: 'raidWins', label: 'Baskın zaferi', value: s.raidWins, icon: 'm-raid' },
    { id: 'stars', label: 'Yıldız', value: s.stars, icon: 'star' },
    { id: 'towers', label: 'Yıkılan kule', value: s.towersDestroyed, icon: 'tower' },
    { id: 'damage', label: 'Verilen hasar', value: s.damage, icon: 'bolt' },
    { id: 'cards', label: 'Oynanan kart', value: s.cardsPlayed, icon: 'deck' },
    { id: 'spells', label: 'Kullanılan büyü', value: s.spellsCast, icon: 'sp-lightning' },
    { id: 'gold', label: 'Kazanılan altın', value: s.goldEarned, icon: 'gold' },
  ];
}

export interface AchievementRow { id: string; name: string; desc: string; value: number; goal: number; frac: number; done: boolean; gems: number }
export function achievementRows(save: SaveData): AchievementRow[] {
  return B.achievements.map(a => {
    const raw = statValue(save, a.stat);
    return { id: a.id, name: a.name, desc: a.desc, value: Math.min(raw, a.goal), goal: a.goal, frac: Math.max(0, Math.min(1, raw / a.goal)), done: !!save.achievements[a.id], gems: a.gems };
  });
}

/* ───────────── Yedek (dışa/içe aktarma) ───────────── */

/** store.importSave ile aynı üst sınır; aşağıdaki denetim yalnızca onay penceresi için ön kontroldür, asıl doğrulama importSave'dedir. */
export const BACKUP_MAX_CHARS = 600_000;
export type BackupCheck =
  | { ok: true; summary: { name: string; level: number; trophies: number } }
  | { ok: false; reason: string };

export function inspectBackupText(text: string): BackupCheck {
  if (!text.trim()) return { ok: false, reason: 'Boş metin.' };
  if (text.length > BACKUP_MAX_CHARS) return { ok: false, reason: 'Kayıt çok büyük.' };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: 'Geçerli bir kayıt değil.' }; }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, reason: 'Geçerli bir kayıt değil.' };
  const o = raw as Record<string, unknown>;
  if (o.v !== 2) return { ok: false, reason: 'Bu kayıt sürümü desteklenmiyor.' };
  const p = (typeof o.profile === 'object' && o.profile !== null ? o.profile : {}) as Record<string, unknown>;
  const r = (typeof o.res === 'object' && o.res !== null ? o.res : {}) as Record<string, unknown>;
  const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, NAME_MAX) : 'Adsız oyuncu';
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  return { ok: true, summary: { name, level: Math.max(1, num(p.level)), trophies: num(r.trophies) } };
}

/** arena-kayit-yedegi-2026-12-12.json (cihazın yerel tarihi) */
export function backupFileName(t: number): string {
  const d = new Date(t);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `arena-kayit-yedegi-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}
