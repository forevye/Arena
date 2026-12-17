// LANETLİ HİSAR — kullanıcıya görünen bina/dekor adları ve kural mesajlarının hisar diline çevrisi.
//
// Bu dosya yalnızca GÖRÜNÜM metni üretir. Bina `kind` kimlikleri (barn, goldfield …), `save.farm` alanı,
// `shared/rules/farm.ts` ve denge verisi (`game_balance.json`) DEĞİŞMEZ; onların sahibi 10 numaralı hesaptır.
//
// Görünen bina adları yeni Gotik ürün kanonundan (`GOTHIC_BUILDING_NAMES`) gelir.
// Bina kimlikleri ve ekonomi verileri `shared/` içinde korunur; eski açıklama/metinler yalnızca
// görünüm sınırında güvenli Gotik metinlerle değiştirilir.
import { BUILDING_MAP } from '../../../shared/rules/data';
import type { BuildingKind } from '../../../shared/types';
import { GOTHIC_BUILDING_NAMES, sceneryLabel, type SceneryKind } from '../../art/world';

/** Lanetli Hisar görünen adları ve açıklamaları. Açıklamalar yalnızca mevcut mekaniği anlatır; yeni mekanik vaat etmez. */
const FALLBACK: Readonly<Record<BuildingKind, { name: string; desc: string }>> = {
  barn: { name: 'Lanetli Kale', desc: 'Hisarın kalbi. Seviyesi yeni yapıları ve yüksek seviyeleri açar.' },
  shelter: { name: 'Birlik Kışlası', desc: 'Birlik kartlarının barındığı kışla.' },
  camp: { name: 'Savaş Kampı', desc: 'Savaş öncesi ordunu burada kurarsın.' },
  goldfield: { name: 'Altın Madeni', desc: 'Zamanla altın üretir. Dokunarak topla.' },
  storage: { name: 'Hazine Mahzeni', desc: 'Altın depolama sınırını artırır ve bir kısmını baskınlardan korur.' },
  lab: { name: 'Rün Laboratuvarı', desc: 'Zamanla büyü özü üretir. Büyü kartlarını geliştirmek için gerekir.' },
  tower: { name: 'Gözetleme Kulesi', desc: 'Baskınlarda yaklaşan birliklere ok atar.' },
  archer: { name: 'Gölge Okçu Kulesi', desc: 'Uzun menzilli ve hızlı atar; menzildeki en zayıf saldırganı hedefler.' },
  mortar: { name: 'Kor Havanı', desc: 'Yavaş ve uzaktan atar; en kalabalık saldırgan kümesine alan hasarı verir. Yakındakilere atamaz.' },
  shrine: { name: 'Rün Sunağı', desc: 'Menzildeki saldırganları yavaşlatıp hafifçe yaralar; savunma garnizonunu iyileştirir.' },
  fence: { name: 'Savunma Duvarı', desc: 'Saldırganların yolunu uzatır; kırılmadan geçemezler.' },
  board: { name: 'Görev Dikilitaşı', desc: 'Günlük görevlerin kazılı olduğu dikilitaş.' },
  clanhouse: { name: 'Karanlık Klan Salonu', desc: 'Klan özelliklerinin kapısı.' },
};

/** Paylaşılan veride kalmış eski görünen adlar (yalnızca eski olup olmadığını anlamak için; ekranda ASLA gösterilmez). */
const LEGACY_NAME: ReadonlySet<string> = new Set([
  'Büyük Ahır', 'Hayvan Barınağı', 'Birlik Kampı', 'Altın Tarlası', 'Depo',
  'Büyü Laboratuvarı', 'Savunma Kulesi', 'Çit', 'Görev Panosu', 'Klan Evi',
]);
/** Çiftlik sözcüğü içermeyen ama bu ekranda doğru olmayan eski açıklamalar ("dokununca … açar" bu ekranda yok). */
const LEGACY_DESC: ReadonlySet<string> = new Set([
  'Birlik kartların burada talim eder. Dokununca koleksiyonu açar.',
  'Günlük görevlerin burada yazılı. Dokununca görevleri açar.',
  'Günlük görevlerin burada asılı. Dokununca görevleri açar.',
  'Klan özelliklerinin kapısı. Dokununca klan ekranını açar.',
]);
/** Eski çiftlik/hayvan/tarla/saman sözcükleri: paylaşılan metinde geçiyorsa o metin gösterilmez. */
const FARM_WORDS = /(?<![\p{L}])(?:çiftlik|çiftliğ|çiftçi|hayvan|ahır|tarla|saman)/iu;

function pick(shared: string | undefined, legacy: ReadonlySet<string>, fallback: string): string {
  const s = (shared ?? '').trim();
  return s && !legacy.has(s) && !FARM_WORDS.test(s) ? s : fallback;
}

/** Binanın ekranda görünen adı. */
export const buildingName = (kind: BuildingKind): string => GOTHIC_BUILDING_NAMES[kind] ?? pick(BUILDING_MAP[kind]?.name, LEGACY_NAME, FALLBACK[kind].name);
/** Binanın ekranda görünen açıklaması. */
export const buildingDesc = (kind: BuildingKind): string => pick(BUILDING_MAP[kind]?.desc, LEGACY_DESC, FALLBACK[kind].desc);

/**
 * `shared/rules/farm.ts` kural mesajlarında kalan eski çiftlik terimlerini hisar diline çevirir
 * (ör. "Önce Büyük Ahır'ı geliştir" → "Önce Lanetli Kale'yi geliştir"). Mesaj zaten temizse olduğu gibi döner.
 * Sıra önemlidir: uzun/ekli biçimler kısa olanlardan önce gelir.
 */
const LEGACY_TERMS: readonly (readonly [RegExp, string])[] = [
  [/Büyük Ahır'ın/gu, "Lanetli Kale'nin"],
  [/Büyük Ahır'ı/gu, "Lanetli Kale'yi"],
  [/Büyük Ahır'a/gu, "Lanetli Kale'ye"],
  [/Büyük Ahır/gu, 'Lanetli Kale'],
  [/Hayvan Barınağı/gu, 'Birlik Kışlası'],
  [/Birlik Kampı/gu, 'Savaş Kampı'],
  [/Altın Tarlası/gu, 'Altın Madeni'],
  [/Büyü Laboratuvarı/gu, 'Rün Laboratuvarı'],
  [/Savunma Kulesi/gu, 'Gözetleme Kulesi'],
  [/Görev Panosu/gu, 'Görev Dikilitaşı'],
  [/Klan Evi/gu, 'Karanlık Klan Salonu'],
  [/(?<![\p{L}])Depoyu(?![\p{L}])/gu, 'Mahzeni'],
  [/(?<![\p{L}])Depo(?![\p{L}])/gu, 'Hazine Mahzeni'],
  [/(?<![\p{L}])Çitler(?![\p{L}])/gu, 'Duvarlar'],
  [/(?<![\p{L}])çitler(?![\p{L}])/gu, 'duvarlar'],
  [/(?<![\p{L}])Çit(?![\p{L}])/gu, 'Duvar'],
  [/(?<![\p{L}])çit(?![\p{L}])/gu, 'duvar'],
  [/(?<![\p{L}])Üs(?![\p{L}])/gu, 'Hisar'],
];

/** Kural/yardımcı kaynaklı bir mesajı (boşsa `fallback`) ekranda göstermeden önce hisar diline çevirir. */
export function hisarText(text: string | undefined, fallback = ''): string {
  let s = text || fallback;
  for (const [re, to] of LEGACY_TERMS) s = s.replace(re, to);
  return s;
}

/** Dekor adları (sahne çizimine bağlı değildir; bilinmeyen tür genel bir ad alır). */
const DECOR_NAMES: Readonly<Record<string, string>> = {
  tree: 'Ağaç', pine: 'Çam ağacı', bush: 'Çalı', rock: 'Kaya', flowers: 'Çiçek', pond: 'Gölet', mushroom: 'Mantar',
  snowman: 'Kardan adam', sign: 'Tabela', lamp: 'Fener', crate: 'Sandık', stump: 'Kütük', banner: 'Bayrak',
};
export const decorName = (kind: string, variant = 0): string => Object.hasOwn(DECOR_NAMES, kind)
  ? sceneryLabel(kind as SceneryKind, variant)
  : 'Kalıntı';

