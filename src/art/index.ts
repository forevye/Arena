// Sanat modüllerinin tek giriş noktası. Arayüz kodu yalnızca buradan içe aktarır.
import { CARD_MAP } from '../../shared/rules/data';
import { getCardArtUrl as animalArt, getPortraitUrl as animalPortrait, initAnimalArt } from './animals';
import { getSpellArtUrl } from './cards-art';

export { icon, unitIcon, ICON_NAMES, UNIT_ICON_IDS, type IconName, type UnitIconId, type UnitIconName, type AnyIconName } from './icons';
export { drawAnimalSprite, animalScale, getPortraitUrl, type SpriteOpts, type AnimalAnim } from './animals';
export { clampVisualLevel, evolutionUnlocks, evolutionUnlocksBetween, evoTierName, isMajorEvoLevel, EVO_TIER_NAMES, MAX_VISUAL_LEVEL } from './animals';
export { getSpellArtUrl, getChestUrl, getEmblemUrl, EMBLEM_COUNT, drawSpellFx, getRarityFrameUrl, RARITY_FRAME_W, RARITY_FRAME_H } from './cards-art';

/** Kart kimliği (birlik ya da büyü) için kart illüstrasyonunun data URL'si. `level`: kart seviyesi (1–8) → birliğin görsel evrimi; büyülerde yok sayılır. */
export function getCardArtUrl(id: string, level?: number): string {
  const c = CARD_MAP[id];
  return c && c.kind === 'spell' ? getSpellArtUrl(id) : animalArt(id, level);
}

/** Açılışta çağrılır: gerekli görselleri hazırlar. İlerleme 0..1. `levels` (kart kimliği → seviye): oyuncunun gerçek seviyeleri hazırlanır. */
export async function initArt(onProgress?: (p: number) => void, levels?: Readonly<Record<string, number>>): Promise<void> {
  initAnimalArt(p => onProgress?.(p * 0.7), levels);
  await new Promise(r => setTimeout(r, 0));
  onProgress?.(1);
}

/** Profil fotoğrafı için: hayvan portresi. */
export const avatarUrl = (animalId: string, level?: number): string => animalPortrait(animalId, level);
