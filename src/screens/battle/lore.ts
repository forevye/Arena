// Savaş Merkezi — Dark Fantasy ad katmanı (DOM yok).
// Paylaşılan veri (balance JSON) bazı kimlikler için hâlâ eski çiftlik adlarını taşıyor. Veri eski adı taşıyorsa temalı ad
// gösterilir; veri temalı adlara geçtiğinde (teknik mimari teslimi) verideki ad aynen kullanılır ve bu katman kendiliğinden
// devre dışı kalır. Kimlikler değişmez (ID_MAPPING.md: bölge, bot, görev ve başarım kimlikleri sabit).
import type { ThemeId } from '../../../shared/types';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
export const roman = (n: number): string => ROMAN[n - 1] ?? String(n);

/* ── Bölgeler ── */
const REGION_LEGACY: Record<number, string> = {
  1: 'Yeşil Çayırlar', 2: 'Altın Tarlalar', 3: 'Vahşi Orman', 4: 'Donmuş Çiftlik', 5: 'Büyük Hayvan Krallığı',
};
const REGION_LORE: Record<number, { name: string; tag: string }> = {
  1: { name: 'Küllü Vadi', tag: 'Sis ve kül altında ilk nöbet başlar.' },
  2: { name: 'Kızıl Çorak', tag: 'Kurumuş topraklar, kanla çizilmiş sınırlar.' },
  3: { name: 'Gölge Ormanı', tag: 'Dallar fısıldar, gölgeler pusu kurar.' },
  4: { name: 'Buz Nekropolü', tag: 'Donmuş mezarlıkta uyuyanlar uyanıyor.' },
  5: { name: 'Obsidyen Krallık', tag: 'Karanlık tahtın gölgesi tüm hisarlara düşer.' },
};

export function regionName(r: { id: number; name: string }): string {
  return REGION_LEGACY[r.id] === r.name && REGION_LORE[r.id] ? REGION_LORE[r.id].name : r.name;
}
export function regionTag(r: { id: number; name: string; desc: string }): string {
  return REGION_LEGACY[r.id] === r.name && REGION_LORE[r.id] ? REGION_LORE[r.id].tag : r.desc;
}

/** Bölge temasına göre vurgu rengi (CSS değişkeni olarak verilir). ThemeId değerleri sabittir. */
export const THEME_TINT: Record<ThemeId, string> = {
  meadow: '#7f9a8c', wheat: '#c98b3a', forest: '#3f9a6c', snow: '#86c8ec', kingdom: '#9460e8',
};

/* ── Botlar ── */
const BOT_LORE: Record<string, string> = {
  acemi: 'Çırak Nöbetçi', savunmaci: 'Demir Bekçi', hucumcu: 'Kızıl Akıncı', dengeli: 'Sis Kâhini', usta: 'Hisar Ustası',
};
const BOT_LEGACY_RE = /çiftçi|çiftlik|dursun|hilmi|dilek/i;

/** Bot görünen adı. Gerçek oyuncu adı gibi durmaz; ekranda her zaman BOT etiketiyle birlikte gösterilir. */
export function botName(botId: string, name: string): string {
  const lore = BOT_LORE[botId];
  if (lore && (!name.trim() || BOT_LEGACY_RE.test(name))) return lore;
  return name.trim() || lore || 'Bilinmeyen Rakip';
}

/* ── Başarımlar ve görevler ── */
const ACH_LEGACY: Record<string, string> = {
  win10: 'Çiftlik Kahramanı', win50: 'Efsane Çiftçi', troph300: 'Altın Tarlalar', troph800: 'Vahşi Orman',
};
const ACH_LORE: Record<string, string> = {
  win10: 'Hisar Kahramanı', win50: 'Efsane Savaş Ağası', troph300: REGION_LORE[2].name, troph800: REGION_LORE[3].name,
};
export function achievementName(a: { id: string; name: string }): string {
  return ACH_LEGACY[a.id] === a.name ? ACH_LORE[a.id] : a.name;
}

const QUEST_LEGACY: Record<string, string> = { gold500: 'Hasat Zamanı' };
const QUEST_LORE: Record<string, string> = { gold500: 'Hazine Avı' };
export function questName(q: { id: string; name: string }): string {
  return QUEST_LEGACY[q.id] === q.name ? QUEST_LORE[q.id] : q.name;
}
