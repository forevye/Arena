// Gotik bölge paletleri. Mevcut `ThemeId` kimlikleri (meadow/wheat/forest/snow/kingdom) korunur; her biri bir Gotik bölgeye eşlenir.
// `src/art/palette.ts` içindeki THEMES başka modüllerce (arena) kullanıldığı için DEĞİŞTİRİLMEZ; dünya çizimi bu paletleri kullanır.
import type { BuildingKind, ThemeId } from '../../../shared/types';
import type { FarmSeason, WorldStyle } from '../../../shared/contract/v3';
import { THEMES, mix } from '../palette';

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
    groundA: '#3F4637', groundB: '#353B30', groundLine: '#241F1C', groundCrack: '#1F1B18', moss: '#56713F',
    dirt: '#7A6A52', dirtDark: '#4B3A2E', edge: '#33423B', edgeDark: '#212C27',
    pool: '#3F6488', poolDeep: '#27426A', poolGlow: '#86DCFF', foam: '#CBE8F6',
    leaf: '#52476E', leafDark: '#322A4B', trunk: '#4D3E42', trunkDark: '#2E2429', flowerA: '#C79BFF', flowerB: '#7FE3FF',
    stone: '#8C8780', stoneLight: '#B4AFA6', stoneDark: '#5D5A58', obsidian: '#2F2B42',
    roof: '#7A1F2B', roofAlt: '#4F5E73', wood: '#855A33', woodDark: '#573922', iron: '#524E60', ironLight: '#837E97',
    bone: '#E9DFC8', gold: '#F4BC4C', goldDark: '#B9812A',
    accent: '#B07CFF', accentSoft: '#DCC4FF', flame: '#FF9B3D', flameCore: '#FFE38C', banner: '#BC3550', bannerTrim: '#F4BC4C', windowGlow: '#FFC864',
    skyTop: '#1B1830', skyBottom: '#3F3D63', fog: '#9298BC', moon: '#E9E4FF', snow: null,
  },
  // Kül Düzlükleri: yanık toprak, kor çatlaklar, pas rengi taş
  wheat: {
    id: 'wheat', name: 'Kül Düzlükleri',
    groundA: '#4B3A2E', groundB: '#3A2C23', groundLine: '#2A1E18', groundCrack: '#F0732E', moss: '#6B5B38',
    dirt: '#8A7355', dirtDark: '#3A2C23', edge: '#3E2E28', edgeDark: '#291D19',
    pool: '#E65F22', poolDeep: '#A02D12', poolGlow: '#FFB04A', foam: '#FFD79A',
    leaf: '#463A3E', leafDark: '#2A2024', trunk: '#35292C', trunkDark: '#1E1618', flowerA: '#FF8A3D', flowerB: '#FFD36B',
    stone: '#9A8C84', stoneLight: '#BDB0A4', stoneDark: '#645853', obsidian: '#2E2528',
    roof: '#9A4B2A', roofAlt: '#4F5E73', wood: '#855A33', woodDark: '#573922', iron: '#51484C', ironLight: '#82777D',
    bone: '#EADEC2', gold: '#F4BC4C', goldDark: '#B9812A',
    accent: '#FF8A3D', accentSoft: '#FFC98A', flame: '#FF7A2A', flameCore: '#FFE27A', banner: '#C84A2A', bannerTrim: '#F4BC4C', windowGlow: '#FFB347',
    skyTop: '#2A1614', skyBottom: '#6E3D2C', fog: '#C98C6C', moon: '#FFD9A8', snow: null,
  },
  // Lanetli Orman: zehirli yeşil ışık, yosunlu taş, çarpık ağaçlar
  forest: {
    id: 'forest', name: 'Lanetli Orman',
    groundA: '#34473B', groundB: '#2B3C31', groundLine: '#1A2D22', groundCrack: '#1B3027', moss: '#4C7A50',
    dirt: '#6A6044', dirtDark: '#3A3426', edge: '#25402F', edgeDark: '#16261E',
    pool: '#2F8265', poolDeep: '#1A5642', poolGlow: '#6AF0A8', foam: '#C9FBE2',
    leaf: '#32705A', leafDark: '#1D4538', trunk: '#433E36', trunkDark: '#2A2621', flowerA: '#6AF0A8', flowerB: '#C98CFF',
    stone: '#8A9088', stoneLight: '#B0B7AB', stoneDark: '#555C57', obsidian: '#243432',
    roof: '#7A1F2B', roofAlt: '#4F5E73', wood: '#855A33', woodDark: '#573922', iron: '#46525C', ironLight: '#7B8C94',
    bone: '#DFE6D2', gold: '#E9BB4A', goldDark: '#B3802A',
    accent: '#6AF0A8', accentSoft: '#B8FFD9', flame: '#8CFF7A', flameCore: '#E8FFA0', banner: '#6E41A6', bannerTrim: '#6AF0A8', windowGlow: '#9CFFB0',
    skyTop: '#0F1F1B', skyBottom: '#2A4E41', fog: '#82B9A0', moon: '#D8FFE9', snow: null,
  },
  // Buzul Mezarlığı: soluk mavi kar, buz mavisi alevler, don tutmuş taş
  snow: {
    id: 'snow', name: 'Buzul Mezarlığı',
    groundA: '#62748C', groundB: '#566880', groundLine: '#4B5C73', groundCrack: '#6C86A5', moss: '#9DB2C8',
    dirt: '#8A93A0', dirtDark: '#5A6678', edge: '#5C7088', edgeDark: '#3E4F66',
    pool: '#4F86B3', poolDeep: '#2D5A86', poolGlow: '#8FEFFF', foam: '#FFFFFF',
    leaf: '#2F5E59', leafDark: '#1F413E', trunk: '#4C424A', trunkDark: '#312931', flowerA: '#8FEFFF', flowerB: '#FFFFFF',
    stone: '#A9B0C2', stoneLight: '#D2D8E4', stoneDark: '#6D758C', obsidian: '#2D3652',
    roof: '#7A1F2B', roofAlt: '#4F5E73', wood: '#6F5645', woodDark: '#4A382F', iron: '#58627C', ironLight: '#919DBA',
    bone: '#EEF3F8', gold: '#EBC65C', goldDark: '#B98E2E',
    accent: '#7AE4FF', accentSoft: '#C8F5FF', flame: '#7AD8FF', flameCore: '#E8FBFF', banner: '#4062C2', bannerTrim: '#E6F2FF', windowGlow: '#BDEBFF',
    skyTop: '#141C33', skyBottom: '#40567C', fog: '#BACEE8', moon: '#F2F8FF', snow: '#F3F8FD',
  },
  // Kızıl Taht: obsidyen-erguvan taş, kan kırmızısı ve altın, yüksek kuleler
  kingdom: {
    id: 'kingdom', name: 'Kızıl Taht',
    groundA: '#473A44', groundB: '#3A2F38', groundLine: '#2B1D2C', groundCrack: '#D23B52', moss: '#64465F',
    dirt: '#7A5A5C', dirtDark: '#47303A', edge: '#38263E', edgeDark: '#241730',
    pool: '#9A2038', poolDeep: '#5F1126', poolGlow: '#FF5A6E', foam: '#FFB3BD',
    leaf: '#8F2B4A', leafDark: '#5C1A32', trunk: '#41303A', trunkDark: '#281C24', flowerA: '#FF5A6E', flowerB: '#FFC93C',
    stone: '#948A9E', stoneLight: '#B9AEC4', stoneDark: '#62586F', obsidian: '#2E2240',
    roof: '#7A1F2B', roofAlt: '#4F5E73', wood: '#7A4A3A', woodDark: '#4C2D26', iron: '#524862', ironLight: '#887CA0',
    bone: '#EBE0CC', gold: '#FFC93C', goldDark: '#C2841A',
    accent: '#FFC93C', accentSoft: '#FFE9A6', flame: '#FF5A3D', flameCore: '#FFD27A', banner: '#C41F42', bannerTrim: '#FFC93C', windowGlow: '#FFB35A',
    skyTop: '#1A0C22', skyBottom: '#5E2746', fog: '#C77D9E', moon: '#FF9AA8', snow: null,
  },
};

export const gothic = (id: ThemeId | undefined): GothicTheme => GOTHIC[id ?? 'meadow'] ?? GOTHIC.meadow;

/** Yapıların Gotik görünen adları (arayüz sahipleri için başvuru; oyun verisi `BUILDING_MAP` içindedir ve burada değiştirilmez). */
export const GOTHIC_BUILDING_NAMES: Readonly<Record<BuildingKind, string>> = {
  barn: 'Lanetli Kale', shelter: 'Birlik Kışlası', camp: 'Savaş Kampı', goldfield: 'Altın Madeni', storage: 'Hazine Mahzeni',
  lab: 'Rün Laboratuvarı', tower: 'Gözetleme Kulesi', archer: 'Gölge Okçu Kulesi', mortar: 'Kor Havanı', shrine: 'Rün Sunağı',
  fence: 'Savunma Duvarı', board: 'Görev Dikilitaşı', clanhouse: 'Karanlık Klan Salonu',
};


/** İki dünya modu: mevcut karanlık palet korunur; Yaşayan Dünya parlak çiftlik paletini mevsime göre dönüştürür. */
export function worldTheme(id: ThemeId | undefined, style: WorldStyle = 'gothic', season: FarmSeason = 'spring'): GothicTheme {
  const base = gothic(id);
  if (style !== 'living') return base;
  const p = THEMES[id ?? 'meadow'];
  const autumn = season === 'autumn', winter = season === 'winter', summer = season === 'summer';
  const leaf = winter ? '#477D55' : autumn ? '#D58A35' : summer ? mix(p.leaf, '#8ED34D', 0.28) : p.leaf;
  const leafDark = winter ? '#28563D' : autumn ? '#9B5D2B' : p.leafDark;
  const flowers = winter ? '#CDE9F7' : autumn ? '#F39B45' : summer ? '#FFE36B' : '#F48EB8';
  return {
    ...base,
    name: ({ meadow: 'Yeşil Vadi', wheat: 'Altın Çayırlar', forest: 'Canlı Orman', snow: 'Karlı Yayla', kingdom: 'Renkli Krallık' } as Record<ThemeId, string>)[id ?? 'meadow'],
    groundA: winter ? '#EAF4F5' : autumn ? '#AFC56D' : p.grassA,
    groundB: winter ? '#D5E8EB' : autumn ? '#9BAF58' : p.grassB,
    groundLine: winter ? '#C4D9DF' : autumn ? '#829A4A' : p.grassLine,
    groundCrack: winter ? '#C7DDE7' : p.dirtDark,
    moss: winter ? '#91B99A' : p.edge,
    dirt: p.dirt, dirtDark: p.dirtDark, edge: p.edge, edgeDark: p.grassLine,
    pool: winter ? '#8CCDE8' : p.water, poolDeep: p.waterDeep, poolGlow: '#B9F3FF', foam: p.foam,
    leaf, leafDark, trunk: p.trunk, trunkDark: mix(p.trunk, '#4D3527', 0.45),
    flowerA: flowers, flowerB: winter ? '#FFFFFF' : autumn ? '#FFD36B' : '#FFE36A',
    stone: p.stone, stoneLight: mix(p.stone, '#FFFFFF', 0.35), stoneDark: p.stoneDark, obsidian: '#665B58',
    roof: '#D75A50', roofAlt: '#5A9AC4', wood: p.wood, woodDark: p.woodDark, iron: '#687D86', ironLight: '#B7CBD0',
    bone: '#FFF5D6', gold: '#F4BC4C', goldDark: '#B9812A',
    accent: p.accent, accentSoft: mix(p.accent, '#FFFFFF', 0.48), flame: '#FF9B3D', flameCore: '#FFE38C', banner: '#E76F8A', bannerTrim: '#FFE36A', windowGlow: '#FFE7A0',
    skyTop: mix(p.sky, '#FFFFFF', winter ? 0.05 : 0.12), skyBottom: winter ? '#E7F3F8' : mix(p.sky, p.grassA, 0.18), fog: winter ? '#FFFFFF' : '#EAF7E6', moon: '#FFF5D0',
    snow: winter ? '#F8FCFF' : null,
  };
}
