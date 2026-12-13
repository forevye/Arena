// Sanat modüllerinin tek giriş noktası. Arayüz kodu yalnızca buradan içe aktarır.
import { CARD_MAP } from '../../shared/rules/data';
import { getCardArtUrl as animalArt, getPortraitUrl as animalPortrait, initAnimalArt } from './animals';
import { getSpellArtUrl } from './cards-art';

export { icon, unitIcon, ICON_NAMES, UNIT_ICON_IDS, type IconName, type UnitIconId, type UnitIconName, type AnyIconName } from './icons';
export { drawAnimalSprite, animalScale, getPortraitUrl, type SpriteOpts, type AnimalAnim } from './animals';
export { getSpellArtUrl, getChestUrl, getEmblemUrl, EMBLEM_COUNT, drawSpellFx, getRarityFrameUrl, RARITY_FRAME_W, RARITY_FRAME_H } from './cards-art';

/** Kart kimliği (hayvan ya da büyü) için kart illüstrasyonunun data URL'si. */
export function getCardArtUrl(id: string): string {
  const c = CARD_MAP[id];
  return c && c.kind === 'spell' ? getSpellArtUrl(id) : animalArt(id);
}

/** Açılışta çağrılır: gerekli görselleri hazırlar. İlerleme 0..1. */
export async function initArt(onProgress?: (p: number) => void): Promise<void> {
  initAnimalArt(p => onProgress?.(p * 0.7));
  await new Promise(r => setTimeout(r, 0));
  onProgress?.(1);
}

/** Profil fotoğrafı için: hayvan portresi. */
export const avatarUrl = (animalId: string): string => animalPortrait(animalId);
