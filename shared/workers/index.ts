// Gezgin tüccar ve sözleşmeli işçi sistemi.
// İnsanlar eşya gibi alınıp satılmaz: oyuncu ücretli iş sözleşmeleri yapar.
import type { SaveData } from '../types';
import {
  CROP_IDS, ensureExt, addItem, totalItems, inventoryCapacity,
  type ContractWorker, type FarmAssetId, type TraderOffer, type WorkerSpecialty, type WorkerTask,
} from '../contract/v3';
import { FARM_ASSETS } from '../living-world';
import { addGold } from '../rules/progress';
import { essenceCap } from '../rules/farm';
import { hashStr, mulberry32, pick, rngInt, shuffle } from '../rng';

export const MAX_CONTRACT_WORKERS = 4;
export const TRADER_STAY_MS = 25 * 60_000;
export const TRADER_INTERVAL_MS = 6 * 60 * 60_000;
const MIN = 60_000;
const SPECIALTY_NAMES: Record<WorkerSpecialty, string> = { miner: 'Madenci', builder: 'Usta', farmer: 'Çiftçi' };
const TASK_NAMES: Record<WorkerTask, string> = { mine: 'Madene', construction: 'Şantiyeye', farm: 'Tarlaya' };
const HIRE_COST: Record<WorkerSpecialty, number> = { miner: 950, builder: 1150, farmer: 850 };
const MISSION_COST: Record<WorkerTask, number> = { mine: 35, construction: 50, farm: 25 };
const MISSION_TIME: Record<WorkerTask, number> = { mine: 18 * MIN, construction: 12 * MIN, farm: 10 * MIN };
const VISITOR_NAMES = ['Gezgin Tüccar Rüzgâr', 'Kervancı Mira', 'Yolcu Poyraz', 'Gezgin Tüccar Lora'];
const WORKER_NAMES = ['Arin', 'Mira', 'Bora', 'Deren', 'Ekin', 'Kaya', 'Lina', 'Mert', 'Nora', 'Rüzgâr', 'Suna', 'Tuna'];
const RARE_ASSETS: readonly FarmAssetId[] = [
  'waterfall', 'wood_bridge', 'stone_bridge', 'watermill', 'lily_pond', 'duck_pond',
  'fountain', 'fishing_pier', 'willow_tree', 'spring_arch', 'summer_lantern', 'autumn_bale', 'winter_lights',
];

export interface WorkerResult { ok: boolean; reason?: string; worker?: ContractWorker; reward?: { gold?: number; essence?: number; crop?: string; amount?: number; speedMinutes?: number } }
const fail = (reason: string): WorkerResult => ({ ok: false, reason });
const workerOf = (s: SaveData, id: string): ContractWorker | undefined => ensureExt(s).workforce.workers.find(w => w.id === id);

/** Tüccar ziyaretini kayıtlı ve deterministik biçimde günceller. İlk karşılaşma kısa bir bekleme süresiyle planlanır. */
export function refreshWanderingTrader(s: SaveData, now: number): void {
  if (!Number.isFinite(now) || now < 0) return;
  const wf = ensureExt(s).workforce;
  if (wf.trader && now >= wf.trader.leavesAt) wf.trader = null;
  if (!wf.nextTraderAt) {
    const rng = mulberry32((ensureExt(s).world.seed ^ hashStr('first-llama-visit')) >>> 0);
    wf.nextTraderAt = now + rngInt(rng, 4, 8) * MIN;
  }
  if (wf.trader || now < wf.nextTraderAt) return;

  const visitNo = Math.floor(now / TRADER_INTERVAL_MS);
  const rng = mulberry32((ensureExt(s).world.seed ^ hashStr(`llama-merchant:${visitNo}:${wf.nextId}`)) >>> 0);
  const visitId = `llama-${visitNo.toString(36)}-${wf.nextId.toString(36)}`;
  const offers: TraderOffer[] = [];
  if (wf.workers.length < MAX_CONTRACT_WORKERS) {
    const specialty = pick(rng, ['miner', 'builder', 'farmer'] as const);
    offers.push({ id: `${visitId}-worker`, kind: 'worker', specialty, price: HIRE_COST[specialty] });
  }
  const assets = shuffle(rng, [...RARE_ASSETS]).slice(0, 3);
  for (let i = 0; i < assets.length; i++) {
    const asset = assets[i]!;
    const def = FARM_ASSETS.find(x => x.id === asset)!;
    offers.push({ id: `${visitId}-asset-${i}`, kind: 'asset', asset, price: def.price });
  }
  wf.trader = { id: visitId, name: pick(rng, VISITOR_NAMES), arrivedAt: now, leavesAt: now + TRADER_STAY_MS, offers };
  wf.nextTraderAt = now + TRADER_INTERVAL_MS + rngInt(rng, 0, 90) * MIN;
  wf.nextId++;
}

export function buyTraderOffer(s: SaveData, offerId: string, now: number): WorkerResult {
  const wf = ensureExt(s).workforce, trader = wf.trader;
  if (!trader || now >= trader.leavesAt) return fail('Gezgin tüccar artık burada değil.');
  const index = trader.offers.findIndex(o => o.id === offerId);
  if (index < 0) return fail('Bu teklif artık stokta yok.');
  const offer = trader.offers[index]!;
  if (s.res.gold < offer.price) return fail(`Yeterli altın yok. ${offer.price.toLocaleString('tr-TR')} altın gerekiyor.`);

  if (offer.kind === 'worker') {
    if (wf.workers.length >= MAX_CONTRACT_WORKERS) return fail(`En fazla ${MAX_CONTRACT_WORKERS} sözleşmeli işçi çalıştırabilirsin.`);
    const rng = mulberry32((ensureExt(s).world.seed ^ hashStr(`${trader.id}:${offer.id}:name`)) >>> 0);
    const name = pick(rng, WORKER_NAMES);
    const id = `worker-${wf.nextId.toString(36)}`;
    s.res.gold -= offer.price;
    const worker: ContractWorker = { id, name, specialty: offer.specialty, hiredAt: now, missionsDone: 0, assignment: null };
    wf.workers.push(worker); wf.nextId++;
    trader.offers.splice(index, 1);
    return { ok: true, worker };
  }

  const stored = ensureExt(s).world.assetInventory[offer.asset] ?? 0;
  if (stored >= 100) return fail('Bu dekorun çiftlik deposu dolu.');
  s.res.gold -= offer.price;
  ensureExt(s).world.assetInventory[offer.asset] = stored + 1;
  trader.offers.splice(index, 1);
  return { ok: true };
}

/** Aktif maden yapısı: altın madeni veya öz laboratuvarı. */
export function hasMine(s: SaveData): boolean {
  return s.farm.buildings.some(b => (b.kind === 'goldfield' || b.kind === 'lab') && b.level >= 1 && !b.upgrading);
}
export function activeConstruction(s: SaveData): { id: string; name: string; endsAt: number }[] {
  const labels: Record<string, string> = { barn: 'Ambar', shelter: 'Sığınak', camp: 'Kamp', goldfield: 'Altın Madeni', storage: 'Depo', lab: 'Laboratuvar', tower: 'Kule', archer: 'Okçu Kulesi', mortar: 'Havan', shrine: 'Tapınak', fence: 'Çit', board: 'Görev Panosu', clanhouse: 'Klan Evi' };
  return s.farm.buildings.filter(b => !!b.upgrading).map(b => ({ id: b.id, name: labels[b.kind] ?? b.kind, endsAt: b.upgrading!.endsAt }));
}

export function sendWorker(s: SaveData, workerId: string, task: WorkerTask, now: number, targetBuildingId?: string): WorkerResult {
  const w = workerOf(s, workerId);
  if (!w) return fail('İşçi bulunamadı.');
  if (w.assignment) return fail('Bu işçi hâlâ görevde. Önce görevini tamamlayıp ödülünü al.');
  if (!['mine', 'construction', 'farm'].includes(task)) return fail('Geçersiz görev.');

  let target: SaveData['farm']['buildings'][number] | undefined;
  if (task === 'mine' && !hasMine(s)) return fail('Önce Altın Madeni veya Laboratuvar kurmalısın.');
  if (task === 'construction') {
    target = s.farm.buildings.find(b => b.id === targetBuildingId && !!b.upgrading);
    if (!target?.upgrading) return fail('İşçi göndermek için devam eden bir inşaat seçmelisin.');
  }
  if (task === 'farm' && !ensureExt(s).garden.fields.length) return fail('Önce tarla alanı açmalısın.');
  const wage = MISSION_COST[task];
  if (s.res.gold < wage) return fail(`Görev ücreti için ${wage} altın gerekiyor.`);

  let speedMinutes = 0;
  if (task === 'construction' && target?.upgrading) {
    const desired = w.specialty === 'builder' ? 15 : 8;
    const before = target.upgrading.endsAt;
    target.upgrading.endsAt = Math.max(now + MIN, before - desired * MIN);
    speedMinutes = Math.max(0, Math.floor((before - target.upgrading.endsAt) / MIN));
  }
  s.res.gold -= wage;
  w.assignment = { task, startedAt: now, readyAt: now + MISSION_TIME[task], ...(task === 'construction' && targetBuildingId ? { targetBuildingId } : {}) };
  return { ok: true, worker: w, reward: speedMinutes ? { speedMinutes } : undefined };
}

export function collectWorkerTask(s: SaveData, workerId: string, now: number): WorkerResult {
  const w = workerOf(s, workerId), a = w?.assignment;
  if (!w || !a) return fail('Toplanacak işçi görevi yok.');
  if (now < a.readyAt) return fail(`Görev henüz bitmedi. ${Math.ceil((a.readyAt - now) / MIN)} dakika daha gerekiyor.`);

  let reward: NonNullable<WorkerResult['reward']> = {};
  if (a.task === 'mine') {
    const gold = w.specialty === 'miner' ? 125 : 85;
    const maxEssence = essenceCap(s);
    const essence = Math.min(w.specialty === 'miner' ? 4 : 2, Math.max(0, maxEssence - s.res.essence));
    addGold(s, gold); s.res.essence += essence;
    reward = { gold, essence };
  } else if (a.task === 'farm') {
    const rng = mulberry32((ensureExt(s).world.seed ^ hashStr(`${w.id}:${a.startedAt}:harvest`)) >>> 0);
    const crop = pick(rng, CROP_IDS);
    const amount = w.specialty === 'farmer' ? 6 : 4;
    if (totalItems(s) + amount > inventoryCapacity(s)) return fail('Ambar dolu. Yer açınca işçi ödülünü tekrar toplayabilirsin.');
    if (!addItem(s, crop, amount)) return fail('Ürün ambara eklenemedi.');
    reward = { crop, amount };
  } else if (a.task === 'construction') {
    const gold = w.specialty === 'builder' ? 45 : 25;
    addGold(s, gold);
    reward = { gold };
  }
  w.assignment = null; w.missionsDone++;
  return { ok: true, worker: w, reward };
}

export const workerSpecialtyName = (specialty: WorkerSpecialty): string => SPECIALTY_NAMES[specialty];
export const workerTaskName = (task: WorkerTask): string => TASK_NAMES[task];
export const workerHireCost = (specialty: WorkerSpecialty): number => HIRE_COST[specialty];
