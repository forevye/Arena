// Açık tarla alanı: parsel sırası, dokunma eşlemesi, yerleştirme engeli ve arazi (çayır) güvencesi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_SLOTS, FIELD_ZONE, fieldCell, fieldIndexAt, overlapsFieldZone } from '../shared/rules/field-zone';
import { checkFarmAssetPlacement, ensureFarmBiomes, generateFarmBiomes } from '../shared/living-world';
import { defaultFarm, footprint } from '../shared/rules/farm';
import { defaultExt } from '../shared/contract/v3';
import { newSave } from '../shared/save';

const NOW = Date.UTC(2026, 11, 14, 12);

test('Tarla alanı: 25 parsel, her parsel alan içinde ve benzersiz; dizin ↔ hücre gidiş-dönüş tutarlı', () => {
  assert.equal(FIELD_SLOTS, 25);
  const seen = new Set<string>();
  for (let i = 0; i < FIELD_SLOTS; i++) {
    const c = fieldCell(i)!;
    assert.ok(c.x >= FIELD_ZONE.x && c.x < FIELD_ZONE.x + FIELD_ZONE.w && c.y >= FIELD_ZONE.y && c.y < FIELD_ZONE.y + FIELD_ZONE.d, `alan dışı ${i}`);
    assert.ok(!seen.has(`${c.x},${c.y}`), `yinelenen ${i}`);
    seen.add(`${c.x},${c.y}`);
    assert.equal(fieldIndexAt(c.x + 0.5, c.y + 0.5), i);
  }
  assert.equal(fieldCell(25), null); assert.equal(fieldCell(-1), null); assert.equal(fieldCell(1.5), null);
  assert.equal(fieldIndexAt(8.9, 10), null); assert.equal(fieldIndexAt(14.01, 10), null);
});

test('Tarla alanı: başlangıç yapılarının hiçbiri alana düşmez; ilk 6 parsel ortada 3×2 blok', () => {
  for (const b of defaultFarm(0).buildings) { const f = footprint(b); assert.ok(!overlapsFieldZone(f.x, f.y, f.w, f.d), `${b.kind} tarlaya düşüyor`); }
  const first = Array.from({ length: 6 }, (_, i) => fieldCell(i)!);
  assert.equal(new Set(first.map(c => c.x)).size, 3); assert.equal(new Set(first.map(c => c.y)).size, 2);
});

test('Tarla alanı: arazi her tohumda tarla karelerinde çayırdır (nehir/orman/tepe girmez)', () => {
  for (const seed of [1, 7, 42, 1234, 8831, 99999, 4242424]) {
    const b = generateFarmBiomes(seed);
    for (let y = FIELD_ZONE.y; y < FIELD_ZONE.y + FIELD_ZONE.d; y++) for (let x = FIELD_ZONE.x; x < FIELD_ZONE.x + FIELD_ZONE.w; x++) assert.equal(b[`${x},${y}`], 'meadow', `tohum ${seed}: ${x},${y}`);
  }
});

test('Tarla alanı: eski kayıttaki orman/nehir tarla alanına taşıyorsa arazi aynı tohumdan yeniden üretilir', () => {
  const s = newSave(NOW, 8831); s.ext = defaultExt(8831);
  const b = ensureFarmBiomes(s);
  b[`${FIELD_ZONE.x + 1},${FIELD_ZONE.y + 1}`] = 'forest';
  const again = ensureFarmBiomes(s);
  assert.equal(again[`${FIELD_ZONE.x + 1},${FIELD_ZONE.y + 1}`], 'meadow');
});

test('Tarla alanı: dekor/varlık yerleştirme tarla alanına kurulamaz, dışında serbesttir', () => {
  const s = newSave(NOW, 8831); s.ext = defaultExt(8831); s.profile.level = 10; s.res.gold = 100_000;
  const inside = checkFarmAssetPlacement(s, 'oak_tree', FIELD_ZONE.x + 2.5, FIELD_ZONE.y + 2.5);
  assert.equal(inside.ok, false); assert.ok(inside.reason && inside.reason.includes('tarla'));
  const edge = checkFarmAssetPlacement(s, 'flower_bed', FIELD_ZONE.x + FIELD_ZONE.w - 0.2, FIELD_ZONE.y + 2.5);
  assert.equal(edge.ok, false);
  const free = checkFarmAssetPlacement(s, 'oak_tree', 3.5, 3.5);
  assert.notEqual(free.reason?.includes('tarla alanı'), true);
});
