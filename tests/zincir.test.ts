// Birleştirme testi: ek → biç → üret → sat → yeniden yükle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave } from '../shared/save';
import { plant, harvest } from '../shared/garden';
import { startJob, collectJob, listOnStall, collectStall, priceRange, stallSaleMs } from '../shared/trade';

test('tarım → üretim → satış zinciri yeniden yüklemede korunur', () => {
  let t = 1_700_000_000_000;
  const s = newSave(t, 7);
  s.profile.level = 2;
  for (const f of [0, 1]) assert.equal(plant(s, f, 'ash_wheat', t).ok, true);
  t += 3_600_000;
  for (const f of [0, 1]) assert.equal(harvest(s, f, t).ok, true);
  assert.equal(startJob(s, 'mill', t).ok, true);
  t += 3_600_000;
  assert.equal(collectJob(s, s.ext!.trade.jobs[0].id, t).ok, true);
  const price = priceRange('flour').min;
  assert.equal(listOnStall(s, 0, 'flour', 1, price, t).ok, true);
  const s2 = parseSave(JSON.stringify(s), t)!;
  assert.deepEqual(s2.ext, s.ext);
  const gold = s2.res.gold;
  t += stallSaleMs('flour', 1, price);
  assert.equal(collectStall(s2, 0, t).ok, true);
  assert.equal(s2.res.gold, gold + price);
});
