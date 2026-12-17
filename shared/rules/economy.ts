// Ekonomi görünümü: tek yetkili kural katmanı. Arayüz bu fonksiyonların döndürdüğü değerleri yalnızca gösterir;
// fiyat, süre, kapasite ve kilit kuralları `game_balance.json` + `farm.ts` içindedir ve burada çoğaltılmaz.
import type { BuildingKind, SaveData } from '../types';
import { BUILDINGS, BUILDING_MAP } from './data';
import { essenceCap, isProducer, levelDef, limitFor, maxLevelFor, stored, upgradeInfo, walletCap, type UpgradeInfo } from './farm';

export type ResourceKind = 'gold' | 'essence' | 'gems';
export interface ResourceLine {
  kind: ResourceKind;
  amount: number;
  /** Cüzdan üst sınırı (toplama bunu aşmaz); mücevher için null. */
  cap: number | null;
  /** Tüm üreticilerin saatlik toplam üretimi. */
  perHour: number;
  /** Üreticilerde toplanmayı bekleyen miktar. */
  waiting: number;
  /** Cüzdan dolu: toplama engellenir. */
  walletFull: boolean;
  /** En yakın üretici deposunun dolmasına kalan süre (ms); üretici yoksa ya da hepsi doluysa null. */
  msToFull: number | null;
}

function producers(save: Pick<SaveData, 'farm'>, now: number, kind: 'goldfield' | 'lab'): Pick<ResourceLine, 'perHour' | 'waiting' | 'msToFull'> {
  let perHour = 0, waiting = 0;
  let msToFull: number | null = null;
  for (const b of save.farm.buildings) {
    if (b.kind !== kind || b.level < 1 || !isProducer(b.kind)) continue;
    const l = levelDef(kind, b.level);
    const rate = l.perHour ?? 0;
    const have = stored(b, now);
    perHour += rate;
    waiting += have;
    if (rate > 0 && have < (l.capacity ?? 0)) {
      const ms = ((l.capacity ?? 0) - have) / rate * 3_600_000;
      msToFull = msToFull === null ? ms : Math.min(msToFull, ms);
    }
  }
  return { perHour, waiting: Math.floor(waiting), msToFull };
}

/** Kaynak özeti (altın, öz, mücevher): miktar, üst sınır, üretim hızı, bekleyen miktar ve dolma süresi. */
export function resourceSummary(save: Pick<SaveData, 'farm' | 'res'>, now: number): ResourceLine[] {
  const gcap = walletCap(save), ecap = essenceCap(save);
  return [
    { kind: 'gold', amount: save.res.gold, cap: gcap, walletFull: save.res.gold >= gcap, ...producers(save, now, 'goldfield') },
    { kind: 'essence', amount: save.res.essence, cap: ecap, walletFull: save.res.essence >= ecap, ...producers(save, now, 'lab') },
    { kind: 'gems', amount: save.res.gems, cap: null, walletFull: false, perHour: 0, waiting: 0, msToFull: null },
  ];
}

// ───────────── Ana salon (Lanetli Kale) kilitleri ─────────────

export const BARN_MAX_LEVEL: number = BUILDING_MAP.barn.maxLevel;

export interface BarnUnlock { kind: BuildingKind; name: string; count: number; maxLevel: number }
/** Verilen ana salon seviyesinde kurulabilen yapılar, adetleri ve en yüksek seviyeleri. */
export function barnUnlocks(level: number): BarnUnlock[] {
  const out: BarnUnlock[] = [];
  for (const d of BUILDINGS) {
    if (d.id === 'barn') continue;
    const count = limitFor(d.id, level);
    if (count > 0) out.push({ kind: d.id, name: d.name, count, maxLevel: maxLevelFor(d.id, level) });
  }
  return out;
}

/** Ana salon `level` seviyesine çıkınca ne kazanılır (önceki seviyeye göre fark), Türkçe satırlar halinde. */
export function barnUnlockLines(level: number): string[] {
  const now = barnUnlocks(level);
  const prev = level > 1 ? new Map(barnUnlocks(level - 1).map(u => [u.kind, u])) : new Map<BuildingKind, BarnUnlock>();
  const lines: string[] = [];
  for (const u of now) {
    const p = prev.get(u.kind);
    if (!p) { lines.push(`Yeni: ${u.name} (${u.count} adet, en çok seviye ${u.maxLevel})`); continue; }
    if (u.count > p.count) lines.push(`${u.name}: ${p.count} → ${u.count} adet`);
    if (u.maxLevel > p.maxLevel) lines.push(`${u.name}: en çok seviye ${p.maxLevel} → ${u.maxLevel}`);
  }
  return lines;
}

/** Bir yapıyı (ya da `level` seviyesine yükseltmeyi) açmak için gereken en düşük ana salon seviyesi; hiçbir seviyede mümkün değilse null. */
export function requiredBarnLevel(kind: BuildingKind, level = 1): number | null {
  if (kind === 'barn') return 1;
  for (let l = 1; l <= BARN_MAX_LEVEL; l++) if (limitFor(kind, l) > 0 && maxLevelFor(kind, l) >= level) return l;
  return null;
}

// ───────────── Seviye = somut fayda ─────────────

export interface EffectLine { key: string; label: string; value: number; unit: string }
/** Bir yapının belirli seviyedeki sayısal etkileri (arayüzde "Üretim 120/sa" gibi gösterilir). */
export function levelEffects(kind: BuildingKind, level: number): EffectLine[] {
  const l = levelDef(kind, level);
  const out: EffectLine[] = [];
  if (l.perHour) out.push({ key: 'perHour', label: 'Üretim', value: l.perHour, unit: '/sa' });
  if (l.capacity) out.push({ key: 'capacity', label: kind === 'storage' ? 'Depo' : 'Kapasite', value: l.capacity, unit: '' });
  if (l.protectPct) out.push({ key: 'protectPct', label: 'Korunan', value: l.protectPct, unit: '%' });
  if (l.dmg) out.push({ key: 'dmg', label: 'Hasar', value: l.dmg, unit: '' });
  if (l.range) out.push({ key: 'range', label: 'Menzil', value: l.range, unit: ' kare' });
  out.push({ key: 'hp', label: 'Dayanıklılık', value: l.hp, unit: '' });
  return out;
}

export interface EffectDelta extends EffectLine { from: number | null; to: number }
/** İki seviye arasındaki etki farkı: `from` null ise etki yeni kazanılıyor. */
export function levelDelta(kind: BuildingKind, from: number, to: number): EffectDelta[] {
  const before = new Map(levelEffects(kind, Math.max(1, from)).map(e => [e.key, e]));
  return levelEffects(kind, to).map(e => ({ ...e, to: e.value, from: from >= 1 ? (before.get(e.key)?.value ?? null) : null }));
}

export interface UpgradePreview { info: UpgradeInfo; kind: BuildingKind; deltas: EffectDelta[]; barnLines: string[]; requiredBarn: number | null }
/** Geliştirme ön izlemesi: maliyet/süre/engel nedeni + seviyenin somut faydası (ana salon için açılan içerik). */
export function upgradePreview(save: SaveData, id: string): UpgradePreview | null {
  const b = save.farm.buildings.find(o => o.id === id);
  if (!b) return null;
  const info = upgradeInfo(save, id);
  const to = info.toLevel || b.level + 1;
  const canShow = to <= BUILDING_MAP[b.kind].maxLevel;
  return {
    info, kind: b.kind,
    deltas: canShow ? levelDelta(b.kind, b.level, to) : [],
    barnLines: b.kind === 'barn' && canShow ? barnUnlockLines(to) : [],
    requiredBarn: canShow ? requiredBarnLevel(b.kind, to) : null,
  };
}
