// Gotik bölge paletleri. Mevcut `ThemeId` kimlikleri (meadow/wheat/forest/snow/kingdom) korunur; her biri bir Gotik bölgeye eşlenir.
// `src/art/palette.ts` içindeki THEMES başka modüllerce (arena) kullanıldığı için DEĞİŞTİRİLMEZ; dünya çizimi bu paletleri kullanır.
import type { BuildingKind, ThemeId } from '../../../shared/types';

export interface GothicTheme {
  id: ThemeId;
  /** Bölgenin Gotik görünüm adı */
  name: string;
  // zemin
  groundA: string; groundB: string; groundLine: string; groundCrack: string; moss: string;
  dirt: string; dirtDark: string; edge: string; edgeDark: string;
  // sıvılar (göl)
  pool: string; poolDeep: string; poolGlow: string; foam: string;
  // doğa
  leaf: string; leafDark: string; trunk: string; trunkDark: string; flowerA: string; flowerB: string;
  // malzeme
  stone: string; stoneLight: string; stoneDark: string; obsidian: string;
  roof: string; roofAlt: string; wood: string; woodDark: string; iron: string; ironLight: string;
  bone: string; gold: string; goldDark: string;
  // vurgu / ışık
  accent: string; accentSoft: string; flame: string; flameCore: string; banner: string; bannerTrim: string; windowGlow: string;
  // arka plan
  skyTop: string; skyBottom: string; fog: string; moon: string;
  /** Karlı bölgede üst yüzeylerdeki kar örtüsü rengi */
  snow: string | null;
}

/** Gotik mürekkep: tüm kalın dış çizgiler (koyu mor-siyah). */
export const INK_G = '#1A0F24';

export const GOTHIC: Record<ThemeId, GothicTheme> = {
  // Sisli Vadi: mavi-mor alacakaranlık, kasvetli yeşil zemin, kızıl sancaklar
  meadow: {
    id: 'meadow', name: 'Sisli Vadi',
    groundA: '#5C7058', groundB: '#536750', groundLine: '#3F5340', groundCrack: '#2A382F', moss: '#7A9468',
    dirt: '#76695C', dirtDark: '#524840', edge: '#33423B', edgeDark: '#212C27',
    pool: '#3F6488', poolDeep: '#27426A', poolGlow: '#86DCFF', foam: '#CBE8F6',
    leaf: '#52476E', leafDark: '#322A4B', trunk: '#4D3E42', trunkDark: '#2E2429', flowerA: '#C79BFF', flowerB: '#7FE3FF',
    stone: '#76728C', stoneLight: '#9D99B6', stoneDark: '#514D69', obsidian: '#2F2B42',
    roof: '#932F49', roofAlt: '#4F3D80', wood: '#6C4B3B', woodDark: '#47302A', iron: '#524E60', ironLight: '#837E97',
    bone: '#E9DFC8', gold: '#F4BC4C', goldDark: '#B9812A',
    accent: '#B07CFF', accentSoft: '#DCC4FF', flame: '#FF9B3D', flameCore: '#FFE38C', banner: '#BC3550', bannerTrim: '#F4BC4C', windowGlow: '#FFC864',
    skyTop: '#1B1830', skyBottom: '#3F3D63', fog: '#9298BC', moon: '#E9E4FF', snow: null,
  },
  // Kül Düzlükleri: yanık toprak, kor çatlaklar, pas rengi taş
  wheat: {
    id: 'wheat', name: 'Kül Düzlükleri',
    groundA: '#74635A', groundB: '#6A5A51', groundLine: '#4F4038', groundCrack: '#F0732E', moss: '#88745A',
    dirt: '#80654C', dirtDark: '#58422F', edge: '#3E2E28', edgeDark: '#291D19',
    pool: '#E65F22', poolDeep: '#A02D12', poolGlow: '#FFB04A', foam: '#FFD79A',
    leaf: '#463A3E', leafDark: '#2A2024', trunk: '#35292C', trunkDark: '#1E1618', flowerA: '#FF8A3D', flowerB: '#FFD36B',
    stone: '#85746F', stoneLight: '#AC9A91', stoneDark: '#5A4A45', obsidian: '#2E2528',
    roof: '#A9502F', roofAlt: '#4A373B', wood: '#614332', woodDark: '#41291F', iron: '#51484C', ironLight: '#82777D',
    bone: '#EADEC2', gold: '#F4BC4C', goldDark: '#B9812A',
    accent: '#FF8A3D', accentSoft: '#FFC98A', flame: '#FF7A2A', flameCore: '#FFE27A', banner: '#C84A2A', bannerTrim: '#F4BC4C', windowGlow: '#FFB347',
    skyTop: '#2A1614', skyBottom: '#6E3D2C', fog: '#C98C6C', moon: '#FFD9A8', snow: null,
  },
  // Lanetli Orman: zehirli yeşil ışık, yosunlu taş, çarpık ağaçlar
  forest: {
    id: 'forest', name: 'Lanetli Orman',
    groundA: '#416B58', groundB: '#396250', groundLine: '#2B4C3D', groundCrack: '#1B3027', moss: '#58946B',
    dirt: '#625C48', dirtDark: '#443F32', edge: '#25402F', edgeDark: '#16261E',
    pool: '#2F8265', poolDeep: '#1A5642', poolGlow: '#6AF0A8', foam: '#C9FBE2',
    leaf: '#32705A', leafDark: '#1D4538', trunk: '#433E36', trunkDark: '#2A2621', flowerA: '#6AF0A8', flowerB: '#C98CFF',
    stone: '#657C76', stoneLight: '#8FA8A1', stoneDark: '#41554F', obsidian: '#243432',
    roof: '#463F78', roofAlt: '#2F5C4C', wood: '#5D4833', woodDark: '#3D2E21', iron: '#46525C', ironLight: '#7B8C94',
    bone: '#DFE6D2', gold: '#E9BB4A', goldDark: '#B3802A',
    accent: '#6AF0A8', accentSoft: '#B8FFD9', flame: '#8CFF7A', flameCore: '#E8FFA0', banner: '#6E41A6', bannerTrim: '#6AF0A8', windowGlow: '#9CFFB0',
    skyTop: '#0F1F1B', skyBottom: '#2A4E41', fog: '#82B9A0', moon: '#D8FFE9', snow: null,
  },
  // Buzul Mezarlığı: soluk mavi kar, buz mavisi alevler, don tutmuş taş
  snow: {
    id: 'snow', name: 'Buzul Mezarlığı',
    groundA: '#A9BDD1', groundB: '#9FB4CB', groundLine: '#7F98B3', groundCrack: '#6C86A5', moss: '#CBDCEB',
    dirt: '#7E8CA0', dirtDark: '#5A6678', edge: '#5C7088', edgeDark: '#3E4F66',
    pool: '#4F86B3', poolDeep: '#2D5A86', poolGlow: '#8FEFFF', foam: '#FFFFFF',
    leaf: '#2F5E59', leafDark: '#1F413E', trunk: '#4C424A', trunkDark: '#312931', flowerA: '#8FEFFF', flowerB: '#FFFFFF',
    stone: '#7C89A5', stoneLight: '#A9B6CE', stoneDark: '#535E7A', obsidian: '#2D3652',
    roof: '#34417F', roofAlt: '#5C71AB', wood: '#5B4B4E', woodDark: '#3C3036', iron: '#58627C', ironLight: '#919DBA',
    bone: '#EEF3F8', gold: '#EBC65C', goldDark: '#B98E2E',
    accent: '#7AE4FF', accentSoft: '#C8F5FF', flame: '#7AD8FF', flameCore: '#E8FBFF', banner: '#4062C2', bannerTrim: '#E6F2FF', windowGlow: '#BDEBFF',
    skyTop: '#141C33', skyBottom: '#40567C', fog: '#BACEE8', moon: '#F2F8FF', snow: '#F3F8FD',
  },
  // Kızıl Taht: obsidyen-erguvan taş, kan kırmızısı ve altın, yüksek kuleler
  kingdom: {
    id: 'kingdom', name: 'Kızıl Taht',
    groundA: '#6D5069', groundB: '#634762', groundLine: '#4B3452', groundCrack: '#D23B52', moss: '#80607C',
    dirt: '#745864', dirtDark: '#503A47', edge: '#38263E', edgeDark: '#241730',
    pool: '#9A2038', poolDeep: '#5F1126', poolGlow: '#FF5A6E', foam: '#FFB3BD',
    leaf: '#8F2B4A', leafDark: '#5C1A32', trunk: '#41303A', trunkDark: '#281C24', flowerA: '#FF5A6E', flowerB: '#FFC93C',
    stone: '#84709A', stoneLight: '#A894BD', stoneDark: '#58476E', obsidian: '#2E2240',
    roof: '#AA243F', roofAlt: '#3C2852', wood: '#5E403C', woodDark: '#3E2927', iron: '#524862', ironLight: '#887CA0',
    bone: '#EBE0CC', gold: '#FFC93C', goldDark: '#C2841A',
    accent: '#FFC93C', accentSoft: '#FFE9A6', flame: '#FF5A3D', flameCore: '#FFD27A', banner: '#C41F42', bannerTrim: '#FFC93C', windowGlow: '#FFB35A',
    skyTop: '#1A0C22', skyBottom: '#5E2746', fog: '#C77D9E', moon: '#FF9AA8', snow: null,
  },
};

export const gothic = (id: ThemeId | undefined): GothicTheme => GOTHIC[id ?? 'meadow'] ?? GOTHIC.meadow;

/** Yapıların Gotik görünen adları (arayüz sahipleri için başvuru; oyun verisi `BUILDING_MAP` içindedir ve burada değiştirilmez). */
export const GOTHIC_BUILDING_NAMES: Readonly<Record<BuildingKind, string>> = {
  barn: 'Lanetli Kale', shelter: 'Birlik Kışlası', camp: 'Savaş Kampı', goldfield: 'Altın Madeni', storage: 'Hazine Mahzeni',
  lab: 'Rün Laboratuvarı', tower: 'Gözetleme Kulesi', fence: 'Savunma Duvarı', board: 'Görev Dikilitaşı', clanhouse: 'Karanlık Klan Salonu',
};
