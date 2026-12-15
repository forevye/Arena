// HESAP 04 — Tarla ekranının SAF görünüm modeli. Kayıt okur, ASLA değiştirmez; DOM bilmez (testlenebilir).
// Kurallar shared/garden içindedir; burada yalnızca "ekranda ne görünecek" hesaplanır.
import type { SaveData } from '../../../shared/types';
import {
  CROP_IDS, ITEM_IDS, ITEM_NAMES, MAX_FIELDS, MAX_SILO_LEVEL, defaultExt, inventoryCapacity,
  type CropId, type CropInfo, type GardenState, type ItemId,
} from '../../../shared/contract/v3';
import { cropInfo as ruleCropInfo, growthStage as ruleGrowthStage } from '../../../shared/garden';
import { hasResearch } from '../../../shared/progression';
import { fmtDur } from '../../ui/format';

/** Kural işlevleri dışarıdan verilebilir (testte sahte, uygulamada gerçek). */
export interface GardenDeps {
  cropInfo: (id: CropId) => CropInfo;
  growthStage: (s: SaveData, field: number, now: number) => 0 | 1 | 2;
}
export const GARDEN_DEPS: GardenDeps = { cropInfo: ruleCropInfo, growthStage: ruleGrowthStage };

/** Kaydı değiştirmeden tarla durumunu verir (ext yoksa varsayılan görünür). */
export const gardenOf = (s: SaveData): GardenState => s.ext?.garden ?? defaultExt().garden;

export type FieldState = 'empty' | 'growing' | 'ready';
export interface FieldView {
  index: number; state: FieldState; crop: CropId | null; stage: 0 | 1 | 2;
  /** 0..1 */ progress: number; endsAt: number; remainingMs: number;
  /** Çizimin değişip değişmediğini anlamak için kısa imza. */ sig: string;
}

const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);

export function fieldViews(s: SaveData, now: number, deps: GardenDeps = GARDEN_DEPS): FieldView[] {
  return gardenOf(s).fields.map((p, index): FieldView => {
    if (!p) return { index, state: 'empty', crop: null, stage: 0, progress: 0, endsAt: 0, remainingMs: 0, sig: 'e' };
    const info = deps.cropInfo(p.crop);
    const stage = deps.growthStage(s, index, now);
    const duration = Math.round(info.growMs * (hasResearch(s, 'crop_science') ? 0.9 : 1));
    const endsAt = p.plantedAt + duration;
    const state: FieldState = stage === 2 ? 'ready' : 'growing';
    const remainingMs = state === 'ready' ? 0 : Math.max(0, endsAt - now);
    return { index, state, crop: p.crop, stage, progress: duration > 0 ? clamp01((now - p.plantedAt) / duration) : 1, endsAt, remainingMs, sig: `${p.crop}:${stage}` };
  });
}

export interface SiloView { used: number; cap: number; frac: number; full: boolean; level: number; maxed: boolean }
export function siloView(s: SaveData): SiloView {
  const g = gardenOf(s);
  const used = ITEM_IDS.reduce((n, id) => n + (g.inventory[id] ?? 0), 0);
  const cap = inventoryCapacity(s);
  return { used, cap, frac: cap > 0 ? clamp01(used / cap) : 1, full: used >= cap, level: g.siloLevel, maxed: g.siloLevel >= MAX_SILO_LEVEL };
}

export const canUnlockMoreFields = (s: SaveData): boolean => gardenOf(s).fields.length < MAX_FIELDS;

export interface CropOption {
  id: CropId; name: string; seedCost: number; growMs: number; yield: number; unlockLevel: number;
  /** Oyuncu seviyesi yetmiyor. */ locked: boolean;
  /** Tohum parası yetmiyor. */ poor: boolean;
}
export function cropOptions(s: SaveData, deps: GardenDeps = GARDEN_DEPS): CropOption[] {
  return CROP_IDS.map(id => {
    const c = deps.cropInfo(id);
    return { id, name: ITEM_NAMES[id], seedCost: c.seedCost, growMs: c.growMs, yield: c.yield, unlockLevel: c.unlockLevel, locked: s.profile.level < c.unlockLevel, poor: s.res.gold < c.seedCost };
  });
}
/** Açılışta seçili gelecek tohum: önceki seçim hâlâ açıksa o, değilse açık olan ilk tohum. */
export function pickDefaultCrop(opts: CropOption[], prev: CropId | null): CropId {
  const keep = opts.find(o => o.id === prev && !o.locked);
  return (keep ?? opts.find(o => !o.locked) ?? opts[0]!).id;
}

export interface InvLine { id: ItemId; name: string; n: number }
export function inventoryList(s: SaveData): InvLine[] {
  const inv = gardenOf(s).inventory;
  return ITEM_IDS.filter(id => (inv[id] ?? 0) > 0).map(id => ({ id, name: ITEM_NAMES[id], n: inv[id]! }));
}

/** Geri sayım metni; süre bittiyse `done`. */
export const remainingLabel = (endsAt: number, now: number, done = 'Hazır'): string => (endsAt - now <= 0 ? done : fmtDur((endsAt - now) / 1000));

/* ── parmak sürükleme (toplu ekme/biçme) ── */
export type ToolMode = 'plant' | 'harvest';
export interface Stroke {
  /** Hücreyi bu sürüklemede ilk kez görüyorsak true (her hücre bir kez işlenir). */
  visit(index: number): boolean;
  win(): void;
  fail(reason: string): void;
  readonly ok: number;
  readonly reasons: string[];
}
export function createStroke(): Stroke {
  const seen = new Set<number>();
  let ok = 0;
  const reasons: string[] = [];
  return {
    visit(i) { if (seen.has(i)) return false; seen.add(i); return true; },
    win() { ok++; },
    fail(r) { if (!reasons.includes(r)) reasons.push(r); },
    get ok() { return ok; },
    get reasons() { return reasons; },
  };
}

/** Sürükleme bitince gösterilecek tek bildirim. Gösterilecek bir şey yoksa null. */
export function strokeSummary(mode: ToolMode, cropName: string, ok: number, reasons: readonly string[]): { text: string; kind: 'ok' | 'warn' } | null {
  const why = reasons[0];
  if (ok > 0) {
    const base = mode === 'plant' ? `${ok} tarla ekildi (${cropName})` : `${ok} tarla biçildi`;
    return { text: why ? `${base} · ${why}` : base, kind: 'ok' };
  }
  return why ? { text: why, kind: 'warn' } : null;
}

/** Sürükleme sırasında parmağın altındaki hücrenin dizini; hücre değilse null. */
export const cellIndexOf = (raw: string | undefined): number | null => {
  if (raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
};
