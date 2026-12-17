// Birlik görsel evrimi (kart seviyesi 1–8): saf mantık testleri. Canvas gerektirmez; çizim doğruluğu src/art/animals/_lab.ts (?mode=evo) ile gözle denetlenir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newPose } from '../src/art/animals/rig';
import { samplePose } from '../src/art/animals/motion';
import { TROOP_ART_IDS, resolveUnit } from '../src/art/animals/registry';
import { MAX_VISUAL_LEVEL, clampVisualLevel, evolutionUnlocks, evolutionUnlocksBetween, evoTierName, isMajorEvoLevel, EVO_TIER_NAMES } from '../src/art/animals/evolution';
import { EVOS } from '../src/art/animals/evo';
import { MAX_CARD_LEVEL } from '../shared/rules/data';

const LEVELS = Array.from({ length: MAX_VISUAL_LEVEL }, (_, i) => i + 1);

test('görsel seviye üst sınırı kart seviyesi üst sınırıyla aynı', () => {
  assert.equal(MAX_VISUAL_LEVEL, MAX_CARD_LEVEL);
  assert.equal(EVO_TIER_NAMES.length, MAX_VISUAL_LEVEL);
});

test('clampVisualLevel: geçersiz değerler güvenle 1–8 aralığına çevrilir', () => {
  for (const [input, want] of [[1, 1], [8, 8], [0, 1], [-5, 1], [9, 8], [99, 8], [4.4, 4], [4.6, 5], [NaN, 1], [Infinity, 1], [-Infinity, 1], [undefined, 1], [null, 1], ['5', 5], ['abc', 1]] as const) {
    assert.equal(clampVisualLevel(input), want, `girdi: ${String(input)}`);
  }
});

test('evoTierName / isMajorEvoLevel: seviye adları ve büyük eşikler (4 ve 8)', () => {
  assert.equal(evoTierName(1), 'Acemi'); assert.equal(evoTierName(8), 'Şampiyon'); assert.equal(evoTierName(NaN), 'Acemi');
  assert.deepEqual(LEVELS.filter(isMajorEvoLevel), [4, 8]);
});

test('geriye dönük uyum: seviye verilmezse / 1 ise taban çizim nesnesinin kendisi döner', () => {
  for (const id of TROOP_ART_IDS) {
    const base = resolveUnit(id);
    assert.equal(resolveUnit(id, 1), base); assert.equal(resolveUnit(id, 0), base); assert.equal(resolveUnit(id, NaN), base);
    assert.equal(base.lv, undefined);
  }
});

test('her kanonik birlik için 2–8 evrimi tanımlı ve yapı korunuyor (aynı slotlar, ölçek, gölge, stil)', () => {
  for (const id of TROOP_ART_IDS) {
    assert.ok(EVOS[id], `${id}: evrim tanımı yok`);
    const base = resolveUnit(id);
    for (const lv of LEVELS.slice(1)) {
      const u = resolveUnit(id, lv);
      assert.notEqual(u, base, `${id} sv${lv}`);
      assert.equal(u.lv, lv); assert.equal(u.id, base.id); assert.equal(u.name, base.name);
      assert.deepEqual(u.order, base.order); assert.deepEqual(Object.keys(u.parts).sort(), Object.keys(base.parts).sort());
      assert.equal(u.scale, base.scale, `${id}: evrim karakter boyunu değiştirmemeli`);
      assert.deepEqual(u.shadow, base.shadow); assert.equal(u.style, base.style);
    }
  }
});

test('önbellek: aynı (birlik, seviye) için aynı nesne; farklı seviyeler farklı nesne', () => {
  for (const id of TROOP_ART_IDS) {
    assert.equal(resolveUnit(id, 5), resolveUnit(id, 5)); assert.equal(resolveUnit(id, 5), resolveUnit(id, 5.2));
    const set = new Set(LEVELS.map(l => resolveUnit(id, l)));
    assert.equal(set.size, MAX_VISUAL_LEVEL);
  }
});

test('boyanan alan (bb) ve kart kadrajı evrimle yalnızca büyür, asla küçülmez', () => {
  for (const id of TROOP_ART_IDS) {
    const base = resolveUnit(id);
    for (const lv of LEVELS.slice(1)) {
      const u = resolveUnit(id, lv);
      for (const slot of base.order) {
        const a = base.parts[slot]!.bb, b = u.parts[slot]!.bb;
        assert.ok(b[0] <= a[0] && b[1] <= a[1] && b[2] >= a[2] && b[3] >= a[3], `${id} sv${lv} ${slot}: bb küçüldü`);
      }
      const a = base.bounds, b = u.bounds;
      assert.ok(b[0] <= a[0] && b[1] <= a[1] && b[2] >= a[2] && b[3] >= a[3], `${id} sv${lv}: bounds küçüldü`);
    }
  }
});

test('animasyon motoru evrimli birimlerle de sonlu poz üretir (6 durum × 8 seviye)', () => {
  for (const id of TROOP_ART_IDS) for (const lv of LEVELS) for (const anim of ['idle', 'walk', 'attack', 'hit', 'die', 'cheer'] as const) {
    const p = samplePose(resolveUnit(id, lv), anim, 0.37, 0.5, 0.4, 0.7, newPose());
    for (const v of Object.values(p)) assert.ok(Number.isFinite(v), `${id} sv${lv} ${anim}`);
  }
});

test('açılan parçalar: seviye 1 boş; 2–8 her birlik için en az bir yeni parça adı', () => {
  for (const id of TROOP_ART_IDS) {
    assert.deepEqual(evolutionUnlocks(id, 1), []);
    for (const lv of LEVELS.slice(1)) {
      const list = evolutionUnlocks(id, lv);
      assert.ok(list.length >= 1, `${id} sv${lv}: açılan parça yok`);
      assert.ok(list.every(s => s.trim().length > 2), `${id} sv${lv}: boş ad`);
    }
    assert.ok(evolutionUnlocks(id, 4).length >= 2 && evolutionUnlocks(id, 8).length >= 2, `${id}: büyük eşikler (4, 8) zengin olmalı`);
  }
  assert.deepEqual(evolutionUnlocks('bilinmeyen', 5), []);
});

test('evolutionUnlocksBetween: atlanan seviyelerin tüm parçalarını sırayla toplar', () => {
  const id = TROOP_ART_IDS[0];
  assert.deepEqual(evolutionUnlocksBetween(id, 3, 3), []);
  assert.deepEqual(evolutionUnlocksBetween(id, 3, 5), [...evolutionUnlocks(id, 4), ...evolutionUnlocks(id, 5)]);
  assert.deepEqual(evolutionUnlocksBetween(id, 1, 99), LEVELS.slice(1).flatMap(l => evolutionUnlocks(id, l)));
  assert.deepEqual(evolutionUnlocksBetween(id, 6, 2), []);
});
