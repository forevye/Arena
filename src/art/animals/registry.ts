// Birim kayıt defteri: 10 kanonik birlik + eski kimlikler için GEÇİCİ uyumluluk katmanı.
import type { UnitDef } from './rig';
import { evolveUnit } from './evolution';
import { dreadguard } from './dreadguard';
import { veilarcher } from './veilarcher';
import { sigil_mage } from './sigil_mage';
import { miregoblin } from './miregoblin';
import { oathknight } from './oathknight';
import { bonecaller } from './bonecaller';
import { plaguealchemist } from './plaguealchemist';
import { shadeassassin } from './shadeassassin';
import { obsidiangolem } from './obsidiangolem';
import { hellbrute } from './hellbrute';

export const TROOP_ART_IDS = ['dreadguard', 'veilarcher', 'sigil_mage', 'miregoblin', 'oathknight', 'bonecaller', 'plaguealchemist', 'shadeassassin', 'obsidiangolem', 'hellbrute'] as const;
export type TroopArtId = typeof TROOP_ART_IDS[number];

const UNITS: Partial<Record<TroopArtId, UnitDef>> = { dreadguard, veilarcher, sigil_mage, miregoblin, oathknight, bonecaller, plaguealchemist, shadeassassin, obsidiangolem, hellbrute };

/**
 * UYUMLULUK KATMANI (entegrasyon sonunda silinebilir): `screens/*` ve balance verisi eski kimliklerle çalıştığı sürece
 * çağıranın yanlışlıkla eski hayvan görmemesi için eski kimlikler ID_MAPPING.md'deki yeni birliğin çizimine yönlenir.
 * Hiçbir yerde hayvan çizilmez.
 */
export const LEGACY_ART_ALIAS: Readonly<Record<string, TroopArtId>> = {
  goat: 'dreadguard', pig: 'sigil_mage', cow: 'oathknight', chicken: 'veilarcher', zebra: 'miregoblin',
  sheep: 'bonecaller', duck: 'plaguealchemist', horse: 'hellbrute', fox: 'shadeassassin', bear: 'obsidiangolem',
};

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
/**
 * Kimlikten çizim tanımı. Bilinmeyen kimlik → Kara Muhafız (asla hayvan/boş çizim yok).
 * `level` (kart seviyesi, 1–8) görsel evrim kademesini seçer; verilmezse / geçersizse 1 = taban çizim (eski çağrılar değişmez).
 */
export function resolveUnit(id: string, level?: number): UnitDef {
  const k = (has(LEGACY_ART_ALIAS, id) ? LEGACY_ART_ALIAS[id] : id) as TroopArtId;
  const base = UNITS[k] ?? UNITS.dreadguard!;
  return level === undefined ? base : evolveUnit(base, level);
}
/** Kimlik bilinen (kanonik ya da eski takma ad) bir birlik mi? */
export const isKnownTroopArt = (id: string): boolean => has(LEGACY_ART_ALIAS, id) || (TROOP_ART_IDS as readonly string[]).includes(id);
