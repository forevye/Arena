import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave, normalizeSave } from '../shared/save';
import { ensureExt } from '../shared/contract/v3';
import {
  activeConstruction, buyTraderOffer, collectWorkerTask, hasMine, refreshWanderingTrader,
  sendWorker, TRADER_STAY_MS, type WorkerResult,
} from '../shared/workers';

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const save = () => { const s = newSave(T0, 77123); s.res.gold = 50_000; return s; };
const ok = (r: WorkerResult): void => assert.equal(r.ok, true, r.reason ?? 'işlem başarısız');

test('Gezgin lama tüccarı planlanır, geldiğinde stok deterministiktir ve süre bitince ayrılır', () => {
  const s = save();
  refreshWanderingTrader(s, T0);
  const wf = ensureExt(s).workforce;
  assert.equal(wf.trader, null);
  const arrival = wf.nextTraderAt;
  assert.ok(arrival > T0);
  refreshWanderingTrader(s, arrival - 1);
  assert.equal(wf.trader, null);
  refreshWanderingTrader(s, arrival);
  assert.ok(wf.trader);
  assert.equal(wf.trader!.leavesAt, arrival + TRADER_STAY_MS);
  const snapshot = JSON.stringify(wf.trader!.offers);
  refreshWanderingTrader(s, arrival + 1000);
  assert.equal(JSON.stringify(wf.trader!.offers), snapshot);
  refreshWanderingTrader(s, arrival + TRADER_STAY_MS);
  assert.equal(wf.trader, null);
});

test('Gezgin tüccar işçi sözleşmesini ve nadir dekoru tek seferlik satar', () => {
  const s = save();
  refreshWanderingTrader(s, T0);
  refreshWanderingTrader(s, ensureExt(s).workforce.nextTraderAt);
  const trader = ensureExt(s).workforce.trader!;
  const workerOffer = trader.offers.find(o => o.kind === 'worker')!;
  const before = s.res.gold;
  const hired = buyTraderOffer(s, workerOffer.id, T0 + 20 * MIN);
  ok(hired);
  assert.equal(ensureExt(s).workforce.workers.length, 1);
  assert.equal(s.res.gold, before - workerOffer.price);
  assert.equal(trader.offers.some(o => o.id === workerOffer.id), false);
  assert.equal(buyTraderOffer(s, workerOffer.id, T0 + 21 * MIN).ok, false);

  const assetOffer = trader.offers.find(o => o.kind === 'asset')!;
  ok(buyTraderOffer(s, assetOffer.id, T0 + 22 * MIN));
  if (assetOffer.kind === 'asset') assert.equal(ensureExt(s).world.assetInventory[assetOffer.asset], 1);
});

test('İşçi tarlaya gönderilir, erken toplama reddedilir ve hasat ambarına gelir', () => {
  const s = save();
  const wf = ensureExt(s).workforce;
  wf.workers.push({ id: 'w-farm', name: 'Ekin', specialty: 'farmer', hiredAt: T0, missionsDone: 0, assignment: null });
  const before = s.res.gold;
  ok(sendWorker(s, 'w-farm', 'farm', T0));
  assert.equal(s.res.gold, before - 25);
  const assigned = wf.workers[0]!.assignment!;
  assert.equal(collectWorkerTask(s, 'w-farm', assigned.readyAt - 1).ok, false);
  const result = collectWorkerTask(s, 'w-farm', assigned.readyAt);
  ok(result);
  assert.equal(result.reward?.amount, 6);
  assert.equal(wf.workers[0]!.assignment, null);
  assert.equal(wf.workers[0]!.missionsDone, 1);
});

test('Madenci yalnızca maden kuruluysa gönderilir ve altın/öz üretir', () => {
  const s = save();
  const wf = ensureExt(s).workforce;
  wf.workers.push({ id: 'w-mine', name: 'Kaya', specialty: 'miner', hiredAt: T0, missionsDone: 0, assignment: null });
  assert.equal(hasMine(s), true, 'başlangıç üssünde maden var');
  ok(sendWorker(s, 'w-mine', 'mine', T0));
  const ready = wf.workers[0]!.assignment!.readyAt;
  const beforeGold = s.res.gold;
  const result = collectWorkerTask(s, 'w-mine', ready);
  ok(result);
  assert.equal(result.reward?.gold, 125);
  assert.ok(s.res.gold > beforeGold - 35);
});

test('Usta şantiyeye gönderildiğinde inşaat süresini kısaltır', () => {
  const s = save();
  const building = s.farm.buildings.find(b => b.kind === 'barn')!;
  building.upgrading = { toLevel: 2, startedAt: T0, endsAt: T0 + 60 * MIN };
  const wf = ensureExt(s).workforce;
  wf.workers.push({ id: 'w-build', name: 'Bora', specialty: 'builder', hiredAt: T0, missionsDone: 0, assignment: null });
  const before = activeConstruction(s)[0]!.endsAt;
  const result = sendWorker(s, 'w-build', 'construction', T0, building.id);
  ok(result);
  assert.equal(before - building.upgrading!.endsAt, 15 * MIN);
  const ready = wf.workers[0]!.assignment!.readyAt;
  assert.equal(collectWorkerTask(s, 'w-build', ready).ok, true);
});

test('İşçi ataması ve tüccar stoğu kayıt içe aktarımında korunur; bozuk görev ayıklanır', () => {
  const s = save();
  const wf = ensureExt(s).workforce;
  wf.workers.push({ id: 'w-safe', name: 'Mira', specialty: 'farmer', hiredAt: T0, missionsDone: 2, assignment: { task: 'farm', startedAt: T0, readyAt: T0 + 10 * MIN } });
  refreshWanderingTrader(s, T0);
  refreshWanderingTrader(s, wf.nextTraderAt);
  const raw = JSON.parse(JSON.stringify(s));
  raw.ext.workforce.workers.push({ id: 'bad', name: 'x', specialty: 'slave', hiredAt: T0, missionsDone: 0, assignment: { task: 'steal', startedAt: T0, readyAt: T0 + 1000 } });
  const loaded = normalizeSave(raw, T0 + 1);
  assert.equal(loaded.ext!.workforce.workers.length, 1);
  assert.equal(loaded.ext!.workforce.workers[0]!.assignment!.task, 'farm');
  assert.ok(loaded.ext!.workforce.trader);
});
