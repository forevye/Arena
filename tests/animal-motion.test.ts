import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newPose } from '../src/art/animals/rig';
import { samplePose } from '../src/art/animals/motion';
import { TROOP_ART_IDS, resolveUnit } from '../src/art/animals/registry';
import type { AnimalAnim, Pose } from '../src/art/animals/rig';

const ANIMS: readonly AnimalAnim[] = ['idle', 'walk', 'attack', 'hit', 'die', 'cheer'];
const TIMES = [0, 0.08, 0.17, 0.33, 0.51, 0.78, 1.1, 2.4, 8.75] as const;
const pose = (id: string, anim: AnimalAnim, t: number, atk = 0.51, die = 0.4, flash = 0.7): Pose =>
  samplePose(resolveUnit(id), anim, t, atk, die, flash, newPose());
const values = (p: Pose): number[] => Object.values(p);

 test('animasyon motoru: 10 kanonik birlik × 6 durum × zaman örneklerinde sonlu poz üretir', () => {
  assert.equal(TROOP_ART_IDS.length, 10);
  for (const id of TROOP_ART_IDS) for (const anim of ANIMS) for (const t of TIMES) {
    const p = pose(id, anim, t);
    assert.equal(values(p).length, 28, `${id}/${anim}: Pose alan sayısı değişti`);
    assert.ok(values(p).every(Number.isFinite), `${id}/${anim}/${t}: NaN/Infinity poz değeri`);
  }
});

test('animasyon motoru: aynı girdiler daima aynı pozu üretir; rastgelelik veya birim başına gizli durum yoktur', () => {
  for (const id of TROOP_ART_IDS) for (const anim of ANIMS) for (const t of TIMES) {
    assert.deepEqual(values(pose(id, anim, t)), values(pose(id, anim, t)), `${id}/${anim}/${t}`);
  }
});

test('animasyon motoru: idle, walk, attack ve cheer zaman içinde hareket eder', () => {
  for (const id of TROOP_ART_IDS) for (const anim of ['idle', 'walk', 'attack', 'cheer'] as const) {
    const a = values(pose(id, anim, 0));
    const b = values(pose(id, anim, 0.19));
    assert.notDeepEqual(a, b, `${id}/${anim}: hareket zamanla değişmiyor`);
  }
});

test('animasyon motoru: birimlerin yürüyüş imzaları aynı değildir', () => {
  const signatures = new Set(TROOP_ART_IDS.map(id => values(pose(id, 'walk', 0.23)).map(v => v.toFixed(4)).join(',')));
  assert.equal(signatures.size, TROOP_ART_IDS.length);
});

test('animasyon motoru: uç/bozuk zaman ve ilerleme girdileri güvenli biçimde sınırlandırılır', () => {
  for (const id of TROOP_ART_IDS) {
    for (const [t, atk, die, flash] of [[NaN, NaN, NaN, NaN], [Infinity, -5, -2, Infinity], [-Infinity, 5, 4, -3]] as const) {
      const p = samplePose(resolveUnit(id), 'attack', t, atk, die, flash, newPose());
      assert.ok(values(p).every(Number.isFinite), `${id}: geçersiz girdide sonlu olmayan poz`);
    }
  }
});
