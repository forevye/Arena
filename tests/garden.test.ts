import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../shared/save';
import {
  CROP_IDS, MAX_FIELDS, MAX_SILO_LEVEL, START_FIELDS, ensureExt, itemCount, siloCapacity, totalItems,
} from '../shared/contract/v3';
import {
  cropInfo, growthStage, harvest, nextFieldUnlock, plant, remainingMs, siloUpgradeCost, unlockField, upgradeSilo,
} from '../shared/garden';
import type { SaveData } from '../shared/types';

const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
const fresh = (level = 1, gold = 400): SaveData => {
  const s = newSave(NOW, 7);
  s.profile.level = level; s.res.gold = gold;
  return s;
};
/** Başarısız işlem kaydı bayt bayt aynı bırakmalı. */
const rejects = (s: SaveData, fn: () => { ok: boolean; reason?: string }, reason: RegExp) => {
  const before = JSON.stringify(s);
  const r = fn();
  assert.equal(r.ok, false);
  assert.match(r.reason ?? '', reason);
  assert.equal(JSON.stringify(s), before);
};

test('5 bitki: süreler 1 dk – 4 saat arasında ve artan sırada', () => {
  const times = CROP_IDS.map(id => cropInfo(id).growMs);
  assert.equal(times.length, 5);
  assert.equal(times[0], 60_000);
  assert.equal(times[4], 4 * 3600_000);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('parasız oyuncu en ucuz tohumu yine ekebilir', () => {
  const s = fresh(1, 0);
  assert.equal(plant(s, 0, 'ash_wheat', NOW).ok, true);
  assert.equal(s.res.gold, 0);
});

test('ekim altın düşer; dolu tarla, düşük seviye ve yetersiz altın reddedilir', () => {
  const s = fresh(2, 15);
  assert.equal(plant(s, 0, 'bone_pumpkin', NOW).ok, true);
  assert.equal(s.res.gold, 5);
  rejects(s, () => plant(s, 0, 'ash_wheat', NOW), /dolu/);
  rejects(s, () => plant(s, 1, 'bone_pumpkin', NOW), /altın/);
  rejects(s, () => plant(s, 1, 'shadow_grape', NOW), /seviye 7/);
});

test('geçersiz tarla numarası ve bilinmeyen bitki', () => {
  const s = fresh();
  for (const f of [-1, START_FIELDS, 99, 1.5, NaN]) {
    rejects(s, () => plant(s, f, 'ash_wheat', NOW), /Geçersiz tarla/);
    rejects(s, () => harvest(s, f, NOW), /Geçersiz tarla/);
    assert.equal(growthStage(s, f, NOW), 0);
    assert.equal(remainingMs(s, f, NOW), null);
  }
  rejects(s, () => plant(s, 0, 'yok' as never, NOW), /Bilinmeyen/);
  rejects(s, () => harvest(s, 0, NOW), /boş/);
});

test('erken hasat reddedilir; 3 aşama ve zaman damgasıyla büyüme', () => {
  const s = fresh();
  plant(s, 0, 'ash_wheat', NOW);
  assert.equal(growthStage(s, 0, NOW), 0);
  assert.equal(growthStage(s, 0, NOW + 30_000), 1);
  rejects(s, () => harvest(s, 0, NOW + 59_999), /olgunlaşmadı/);
  assert.equal(growthStage(s, 0, NOW + 60_000), 2);
  // oyun günlerce kapalı kalsa da hasat edilir
  const later = JSON.parse(JSON.stringify(s)) as SaveData;
  assert.equal(harvest(later, 0, NOW + 7 * 86400_000).ok, true);
  assert.equal(itemCount(later, 'ash_wheat'), 2);
  assert.equal(ensureExt(later).garden.fields[0], null);
  assert.equal(later.profile.xp, s.profile.xp + 1);
});

test('saat geri alınırsa kalan süre büyüme süresini aşmaz', () => {
  const s = fresh();
  plant(s, 0, 'ash_wheat', NOW);
  assert.equal(remainingMs(s, 0, NOW - 3600_000), 60_000);
});

test('dolu ambar: hasat reddedilir, ekin tarlada kalır', () => {
  const s = fresh();
  plant(s, 0, 'ash_wheat', NOW);
  ensureExt(s).garden.inventory.flour = siloCapacity(0) - 1; // 1 boşluk, ürün 2
  rejects(s, () => harvest(s, 0, NOW + 60_000), /Ambar dolu/);
  ensureExt(s).garden.inventory.flour = siloCapacity(0) - 2;
  assert.equal(harvest(s, 0, NOW + 60_000).ok, true);
  assert.equal(totalItems(s), siloCapacity(0));
});

test('ambar yükseltme: yetersiz altın ve en çok 20 seviye', () => {
  const s = fresh(1, 100);
  rejects(s, () => upgradeSilo(s), /altın/);
  s.res.gold = 500_000;
  for (let i = 0; i < MAX_SILO_LEVEL; i++) assert.equal(upgradeSilo(s).ok, true);
  assert.equal(ensureExt(s).garden.siloLevel, MAX_SILO_LEVEL);
  assert.equal(siloUpgradeCost(s), null);
  rejects(s, () => upgradeSilo(s), /en üst/);
});

test('yeni tarla: seviye ve altın şartı, 6’dan 96 parsele kadar kademeli açılır', () => {
  const s = fresh(1, 100_000);
  rejects(s, () => unlockField(s), /seviye 2/);
  s.profile.level = 100; s.res.gold = 0;
  rejects(s, () => unlockField(s), /altın/);
  s.res.gold = 100_000_000;
  for (let i = START_FIELDS; i < MAX_FIELDS; i++) assert.equal(unlockField(s).ok, true);
  assert.equal(ensureExt(s).garden.fields.length, MAX_FIELDS);
  assert.equal(nextFieldUnlock(s), null);
  rejects(s, () => unlockField(s), /Tüm tarlalar/);
  assert.equal(plant(s, MAX_FIELDS - 1, 'ash_wheat', NOW).ok, true);
});

test('ext olmayan eski kayıt: başarısız işlem ext eklemez, ekim ekler', () => {
  const s = fresh();
  delete s.ext;
  rejects(s, () => harvest(s, 0, NOW), /boş/);
  rejects(s, () => upgradeSilo({ ...s, res: { ...s.res, gold: 0 } }), /altın/);
  assert.equal(s.ext, undefined);
  assert.equal(plant(s, 0, 'ash_wheat', NOW).ok, true);
  assert.equal(ensureExt(s).garden.fields.length, START_FIELDS);
});
