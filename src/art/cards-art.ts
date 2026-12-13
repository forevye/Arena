// BÜYÜ / SANDIK / AMBLEM / NADİRLİK ÇERÇEVESİ / SAVAŞ ETKİSİ SANATI — Dark Fantasy (hesap 5).
// Dışa açık imzalar SABİTTİR (src/art/index.ts bunlara bağlıdır): getSpellArtUrl, getChestUrl, getEmblemUrl, EMBLEM_COUNT, drawSpellFx.
// Yeni: getRarityFrameUrl (+ boyut sabitleri). Çizimler kodla üretilir (görsel dosya yok); ayrıntılar src/art/cards-art/ altındadır.
// Görsel dil: rün çemberleri, ruh kıvılcımları, mor enerji, zehir sisi, buz kristali, yıldırım, koruma kalkanı. Hayvan/çiftlik sembolü yoktur.
import type { ChestType, Rarity } from '../../shared/types';
import { drawChestArt } from './cards-art/chests';
import { EMBLEM_TOTAL, drawEmblem } from './cards-art/emblems';
import { FRAME_H, FRAME_W, drawRarityFrame } from './cards-art/frames';
import { drawSpell } from './cards-art/spells';
import type { Ctx } from './cards-art/kit';

export { drawSpellFx } from './cards-art/fx';

const SPELL_IDS: readonly string[] = ['heal', 'lightning', 'haste', 'shield', 'poison', 'freeze'];
const CHEST_TYPES: readonly string[] = ['wood', 'silver', 'gold', 'magic', 'legend'];
const RARITY_IDS: readonly string[] = ['normal', 'ender', 'destansi', 'efsanevi', 'ozel'];
/** Tuval yoksa (Node testleri, sunucu) ya da bağlam alınamazsa dönen şeffaf 1×1 görsel. */
const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

const cache = new Map<string, string>();
function bake(key: string, w: number, h: number, draw: (ctx: Ctx) => void): string {
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return BLANK;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return BLANK;
  draw(ctx);
  const u = cv.toDataURL('image/png');
  cache.set(key, u);
  return u;
}

/** Büyü kartı illüstrasyonu (şeffaf PNG data URL, kare 256px). id: heal|lightning|haste|shield|poison|freeze. Bilinmeyen kimlik: mor mühür. */
export function getSpellArtUrl(id: string): string {
  const k = SPELL_IDS.includes(id) ? id : '?';
  return bake('spell:' + k, 256, 256, ctx => drawSpell(ctx, k));
}

/** Sandık görseli (şeffaf PNG, 256x256). open=true: kapak açık, içinden ışık/altın taşar. Bilinmeyen tür: ahşap. */
export function getChestUrl(type: ChestType, open = false): string {
  const k = (CHEST_TYPES.includes(type) ? type : 'wood') as ChestType;
  return bake(`chest:${k}:${open ? 1 : 0}`, 256, 256, ctx => drawChestArt(ctx, k, !!open));
}

/** Klan/profil ambleminin görseli (şeffaf PNG 128x128). index: 0..11 (dışındakiler döngüsel eşlenir). */
export function getEmblemUrl(index: number): string {
  const i = Number.isFinite(index) ? ((Math.floor(index) % EMBLEM_TOTAL) + EMBLEM_TOTAL) % EMBLEM_TOTAL : 0;
  return bake('emblem:' + i, 128, 128, ctx => drawEmblem(ctx, i));
}
export const EMBLEM_COUNT = EMBLEM_TOTAL;

/** Nadirlik çerçevesi: kart oranında (4 : 5,3) şeffaf PNG; kartın resim katmanının ÜSTÜNE, bedel/seviye/ad bandının ALTINA bindirilir. */
export function getRarityFrameUrl(rarity: Rarity): string {
  const k = (RARITY_IDS.includes(rarity) ? rarity : 'normal') as Rarity;
  return bake('frame:' + k, FRAME_W, FRAME_H, ctx => drawRarityFrame(ctx, k));
}
export const RARITY_FRAME_W = FRAME_W;
export const RARITY_FRAME_H = FRAME_H;
