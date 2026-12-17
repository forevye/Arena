// Birlik eğitimi: Kışla kuyruğu, kapasite, iptal/iade ve baskın gücü. Tek yetkili kural katmanı; arayüz yalnızca gösterir.
//
// Modeller:
//  - army.reserve  : savaş PLANI (en çok 10). Arena ve deste akışları eskisi gibi serbestçe düzenler.
//  - army.ready    : EĞİTİLMİŞ birlikler. Baskına yalnızca hazır olanlar gider; baskında ölenler buradan düşer.
//  - army.queue    : Kışla eğitim kuyruğu (sıralı). Eğitim yalnızca planın eksik kısmını tamamlar.
// Kapasite: hazır + kuyruktaki birliklerin toplamı en çok MAX_TROOPS (10).
import type { SaveData, TrainJob } from '../types';
import { B, BUILDING_MAP, CARD_MAP, MAX_TROOPS, isTroop } from './data';
import { levelOf, owns } from './cards';
import { armyTotal, type Reserve } from './army';

const T = B.training;

type Result = { ok: boolean; reason?: string };

export const readyOf = (a: SaveData['army']): Reserve => a.ready ?? a.reserve;
export const queueOf = (a: SaveData['army']): readonly TrainJob[] => a.queue ?? [];

/** Eğitim yapılabilen (tamamlanmış) Kışla'nın en yüksek seviyesi; yoksa 0. */
export const shelterLevel = (save: Pick<SaveData, 'farm'>): number =>
  Math.max(0, ...save.farm.buildings.filter(b => b.kind === 'shelter' && b.level >= 1).map(b => b.level));

const tier = <V>(arr: readonly V[], level: number, fallback: V): V => (level < 1 ? fallback : arr[Math.min(level, arr.length) - 1] ?? fallback);
/** Aynı anda kuyrukta bekleyebilecek birlik sayısı (Kışla seviyesine bağlı). */
export const trainSlots = (save: Pick<SaveData, 'farm'>): number => tier(T.shelter.slots, shelterLevel(save), 0);
/** Eğitim süresi indirimi (%), Kışla seviyesine bağlı. */
export const trainSpeedPct = (save: Pick<SaveData, 'farm'>): number => tier(T.shelter.speedPct, shelterLevel(save), 0);
export const TRAIN_MAX_SLOTS: number = Math.max(...T.shelter.slots);

const energyOf = (id: string): number => { const c = CARD_MAP[id]; return c && isTroop(c) ? c.cost : 0; };
const rarityMult = (id: string): number => (T.rarityMult as Record<string, number>)[CARD_MAP[id]?.rarity ?? 'normal'] ?? 1;

/** Bir birliğin eğitim altını: kart seviyesi arttıkça artar. */
export function trainGold(id: string, cardLevel: number): number {
  const lv = Math.max(1, Math.min(B.maxCardLevel, Math.floor(cardLevel) || 1));
  return Math.max(1, Math.ceil(T.goldPerEnergy * energyOf(id) * rarityMult(id) * (1 + T.levelCostStep * (lv - 1))));
}
/** Bir birliğin eğitim süresi (sn): enerji maliyeti ve nadirliğe bağlı, Kışla hız bonusuyla kısalır. */
export function trainSec(id: string, speedPct: number): number {
  const base = T.secPerEnergy * energyOf(id) * rarityMult(id);
  return Math.max(T.minSec, Math.ceil(base * (1 - Math.max(0, Math.min(90, speedPct)) / 100)));
}
export interface TrainQuote { id: string; gold: number; sec: number }
export function trainQuote(save: SaveData, id: string): TrainQuote | null {
  const c = CARD_MAP[id];
  if (!c || !isTroop(c)) return null;
  return { id, gold: trainGold(id, Math.max(1, levelOf(save, id))), sec: trainSec(id, trainSpeedPct(save)) };
}

const countIn = (list: readonly TrainJob[], id: string): number => list.filter(j => j.id === id).length;

export interface ArmyStatus {
  capacity: number;
  /** Eğitilmiş birlik sayısı (yedek dahil). */
  ready: number;
  /** Kuyrukta bekleyen/eğitilen birlik sayısı. */
  queued: number;
  /** Plandaki toplam birlik. */
  plan: number;
  /** Kapasitede kalan boş yer. */
  free: number;
  /** Plana göre eksik (eğitilmeli) birlikler. */
  missing: Reserve;
  /** Planda yer almayan ama eğitilmiş birlikler (yedek): kapasiteyi doldurabilir, terhis edilebilir. */
  bench: Reserve;
}
export function armyStatus(save: SaveData): ArmyStatus {
  const ready = readyOf(save.army), queue = queueOf(save.army), plan = save.army.reserve;
  const missing: Reserve = {}, bench: Reserve = {};
  for (const id of new Set([...Object.keys(plan), ...Object.keys(ready)])) {
    const need = (plan[id] ?? 0) - (ready[id] ?? 0) - countIn(queue, id);
    if (need > 0) missing[id] = need;
    const extra = (ready[id] ?? 0) - (plan[id] ?? 0);
    if (extra > 0) bench[id] = extra;
  }
  const r = armyTotal(ready);
  return { capacity: MAX_TROOPS, ready: r, queued: queue.length, plan: armyTotal(plan), free: Math.max(0, MAX_TROOPS - r - queue.length), missing, bench };
}

export interface TrainCheck extends Result { quote?: TrainQuote }
export function canTrain(save: SaveData, id: string): TrainCheck {
  const c = CARD_MAP[id];
  if (!c || !isTroop(c)) return { ok: false, reason: 'Yalnızca birlik kartları eğitilir.' };
  if (!owns(save, id)) return { ok: false, reason: `${c.name} kartına sahip değilsin.` };
  const slots = trainSlots(save);
  if (slots <= 0) return { ok: false, reason: `${BUILDING_MAP.shelter.name} olmadan eğitim yapılamaz.` };
  const quote = trainQuote(save, id)!;
  const st = armyStatus(save);
  if (st.queued >= slots) return { ok: false, reason: `Eğitim kuyruğu dolu (${st.queued}/${slots}). ${BUILDING_MAP.shelter.name} seviyesi yükseldikçe yuva artar.`, quote };
  if (st.free <= 0) return { ok: false, reason: st.ready >= MAX_TROOPS && Object.keys(st.bench).length ? `Ordu kapasitesi dolu (${MAX_TROOPS}/${MAX_TROOPS}). Planda olmayan yedek birlikleri terhis et.` : `Ordu kapasitesi dolu (${MAX_TROOPS}/${MAX_TROOPS}).`, quote };
  if (!(st.missing[id] > 0)) return { ok: false, reason: `Planında ${c.name} için boş yer yok. Önce ordu planını düzenle.`, quote };
  if (save.res.gold < quote.gold) return { ok: false, reason: 'Yeterli altının yok.', quote };
  return { ok: true, quote };
}

function activate(job: TrainJob, at: number): void { job.startedAt = at; job.endsAt = at + job.dur * 1000; }

/** Süresi dolan eğitimleri tamamlar (çevrimdışı geçen süre dahil; sıradaki iş öncekinin bittiği anda başlar). Biten birlik kimliklerini döndürür. */
export function tickTraining(save: SaveData, now: number): string[] {
  const q = save.army.queue;
  if (!q?.length) return [];
  const done: string[] = [];
  const ready = (save.army.ready ??= { ...save.army.reserve });
  for (let guard = 0; guard < 64 && q.length; guard++) {
    const head = q[0];
    if (head.endsAt === undefined || head.startedAt === undefined) activate(head, now);   // bozuk/eksik zaman damgası: şimdi başlat
    if (head.endsAt! > now) break;
    const at = head.endsAt!;
    q.shift();
    if (armyTotal(ready) < MAX_TROOPS) { ready[head.id] = (ready[head.id] ?? 0) + 1; done.push(head.id); }
    if (q[0]) activate(q[0], at);
  }
  return done;
}

export interface TrainStart extends Result { job?: TrainJob }
/** Kuyruğa bir birlik ekler. `uid` aynı istek tekrarlanırsa ikinci kez ücret alınmasını önler. */
export function startTraining(save: SaveData, id: string, now: number, uid?: string): TrainStart {
  tickTraining(save, now);
  const queue = (save.army.queue ??= []);
  const jobUid = uid ?? `${now.toString(36)}${queue.length}${id.slice(0, 3)}`;
  const dup = queue.find(j => j.uid === jobUid);
  if (dup) return { ok: true, job: dup };
  const chk = canTrain(save, id);
  if (!chk.ok) return chk;
  const q = chk.quote!;
  save.res.gold -= q.gold;
  const job: TrainJob = { uid: jobUid, id, dur: q.sec, cost: q.gold };
  if (!queue.length) activate(job, now);
  queue.push(job);
  return { ok: true, job };
}

/** Eğitimi iptal eder: sıradaki iş tam, eğitilmekte olan kısmi iade alır. Biten iş iptal edilemez. */
export function cancelTraining(save: SaveData, uid: string, now: number): Result & { refund: number } {
  tickTraining(save, now);
  const queue = save.army.queue ?? [];
  const i = queue.findIndex(j => j.uid === uid);
  if (i < 0) return { ok: false, reason: 'Bu eğitim bulunamadı ya da zaten tamamlandı.', refund: 0 };
  const job = queue[i];
  const pct = i === 0 ? T.refundActivePct : T.refundQueuedPct;
  const refund = Math.max(0, Math.min(job.cost, Math.floor(job.cost * pct / 100)));
  queue.splice(i, 1);
  if (i === 0 && queue[0]) activate(queue[0], now);
  save.res.gold += refund;
  return { ok: true, refund };
}

/** Planda olmayan yedek birlikleri terhis eder (iade yok); planlanmış birlik asla terhis edilmez. */
export function dismissBench(save: SaveData, id: string, n = 1): Result & { removed: number } {
  if (!Number.isInteger(n) || n < 1) return { ok: false, reason: 'Geçersiz adet.', removed: 0 };
  const ready = save.army.ready;
  const extra = (ready?.[id] ?? 0) - (save.army.reserve[id] ?? 0);
  if (!ready || extra <= 0) return { ok: false, reason: 'Terhis edilecek yedek birlik yok.', removed: 0 };
  const take = Math.min(n, extra);
  ready[id] -= take;
  if (ready[id] <= 0) delete ready[id];
  return { ok: true, removed: take };
}

/** Kuyruğun tamamını mücevherle bitirir (kalan süreye göre). */
export function trainingGems(save: Pick<SaveData, 'army'>, now: number): number {
  const q = queueOf(save.army);
  if (!q.length) return 0;
  let sec = 0;
  q.forEach((j, i) => { sec += i === 0 && j.endsAt !== undefined ? Math.max(0, (j.endsAt - now) / 1000) : j.dur; });
  return Math.max(1, Math.ceil(sec * T.gemPerSec));
}
export function speedUpTraining(save: SaveData, now: number): Result & { gems: number } {
  tickTraining(save, now);
  const q = save.army.queue ?? [];
  if (!q.length) return { ok: false, reason: 'Hızlandırılacak eğitim yok.', gems: 0 };
  const gems = trainingGems(save, now);
  if (save.res.gems < gems) return { ok: false, reason: 'Yeterli mücevherin yok.', gems };
  save.res.gems -= gems;
  const ready = (save.army.ready ??= { ...save.army.reserve });
  for (const j of q) if (armyTotal(ready) < MAX_TROOPS) ready[j.id] = (ready[j.id] ?? 0) + 1;
  save.army.queue = [];
  return { ok: true, gems };
}

/**
 * Baskına çıkacak kuvvet: garnizona ayrılanlar evde kalır; kalan plan, eğitilmiş birliklerle sınırlanır.
 * Garnizondaki birlikler de önce hazır birliklerden sayılır (eğitilmemiş birlik savunmaz).
 */
export function garrisonForce(save: Pick<SaveData, 'army'>): Reserve {
  const out: Reserve = {};
  const ready = readyOf(save.army);
  for (const [id, n] of Object.entries(save.army.garrison ?? {})) {
    const k = Math.min(n, save.army.reserve[id] ?? 0, ready[id] ?? 0);
    if (k > 0) out[id] = k;
  }
  return out;
}
export function raidForce(save: Pick<SaveData, 'army'>): Reserve {
  const out: Reserve = {};
  const ready = readyOf(save.army), home = garrisonForce(save);
  for (const [id, plan] of Object.entries(save.army.reserve)) {
    const n = Math.max(0, Math.min(plan - (save.army.garrison?.[id] ?? 0), (ready[id] ?? 0) - (home[id] ?? 0)));
    if (n > 0) out[id] = n;
  }
  return out;
}

/** Baskında ölen birlikleri hazır birliklerden düşer (kalanlar geri döner). Düşülen adetleri döndürür. */
export function applyCasualties(save: SaveData, lost: Readonly<Record<string, number>>): Reserve {
  const ready = (save.army.ready ??= { ...save.army.reserve });
  const out: Reserve = {};
  for (const [id, n] of Object.entries(lost)) {
    const want = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;   // NaN/Infinity/negatif: kayıt bozulmaz
    const k = Math.min(want, ready[id] ?? 0);
    if (!(k > 0)) continue;
    ready[id] -= k; out[id] = k;
    if (ready[id] <= 0) delete ready[id];
  }
  return out;
}

/** Kayıt sağlamlaştırma: eski kayıtta ready yok → plan eğitilmiş sayılır; bozuk/taşan değerler budanır. */
export function reconcileArmy(save: SaveData): void {
  const a = save.army;
  const clean: Reserve = {};
  let total = 0;
  for (const [id, n] of Object.entries(a.ready ?? a.reserve)) {
    const c = CARD_MAP[id];
    if (!c || !isTroop(c) || !Number.isFinite(n)) continue;
    const k = Math.min(Math.max(0, Math.floor(n)), MAX_TROOPS - total);
    if (k > 0) { clean[id] = k; total += k; }
  }
  a.ready = clean;
  const q: TrainJob[] = [];
  const seen = new Set<string>();
  const maxSec = 3600;
  for (const j of Array.isArray(a.queue) ? a.queue : []) {
    if (!j || typeof j !== 'object' || typeof j.id !== 'string' || typeof j.uid !== 'string') continue;
    const c = CARD_MAP[j.id];
    if (!c || !isTroop(c) || seen.has(j.uid) || j.uid.length > 40) continue;
    if (q.length >= TRAIN_MAX_SLOTS || total + q.length >= MAX_TROOPS) break;
    const maxCost = trainGold(j.id, B.maxCardLevel);
    const job: TrainJob = {
      uid: j.uid, id: j.id,
      dur: Math.min(maxSec, Math.max(T.minSec, Math.floor(Number.isFinite(j.dur) ? j.dur : trainSec(j.id, 0)))),
      cost: Math.min(maxCost, Math.max(0, Math.floor(Number.isFinite(j.cost) ? j.cost : 0))),
    };
    if (!q.length && Number.isFinite(j.startedAt) && Number.isFinite(j.endsAt)) { job.startedAt = j.startedAt; job.endsAt = j.endsAt; }
    seen.add(j.uid);
    q.push(job);
  }
  a.queue = q;
}
