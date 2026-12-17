// Kahramanlar (Geliştirici 3): kurallar ve baskın simülasyonundaki GERÇEK etkileri.
// Çalıştır: tsx --test tests/heroes.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRaidSim, type RaidSetup, type RaidSim } from '../src/sim';
import { newSave } from '../shared/save';
import { HEROES, HERO_MAX_LEVEL, HERO_UPGRADE, heroLevelCap } from '../shared/liveops/defs';
import { HERO_TIER_NAMES, canUnlockHero, heroBattle, heroLevel, heroTexts, heroTier, ownedHeroes, selectHero, selectedHero, unlockHero, upgradeHero, upgradeInfo } from '../shared/liveops/heroes';
import { achievementLines } from '../shared/liveops/achievements';
import { ensureLive } from '../shared/liveops/state';
import type { BuildingInst, SaveData } from '../shared/types';

const NOW = Date.UTC(2026, 11, 16, 12);
function fresh(level = 12): SaveData {
  const s = newSave(NOW, 31);
  s.profile.level = level; s.res.gold = 500_000; s.res.essence = 10_000;
  return s;
}

/* ───────────── Kurallar ───────────── */

test('katalog: 3 kahraman, farklı roller, artan açılma seviyesi, tam yükseltme tablosu', () => {
  assert.equal(HEROES.length, 3);
  assert.equal(new Set(HEROES.map(h => h.id)).size, 3);
  assert.equal(new Set(HEROES.map(h => h.role)).size, 3);
  assert.deepEqual(HEROES.map(h => h.unlock.level), [4, 8, 12]);
  assert.equal(HERO_UPGRADE.length, HERO_MAX_LEVEL - 1);
  HERO_UPGRADE.forEach((c, i) => { if (i) { assert.ok(c.gold > HERO_UPGRADE[i - 1].gold); assert.ok(c.essence > HERO_UPGRADE[i - 1].essence); } });
  for (const h of HEROES) assert.ok(h.active.cooldown >= 30 && h.active.cooldown <= 60, `${h.id}: bekleme süresi makul`);
  assert.deepEqual([1, 4, 7, 10, 30].map(heroLevelCap), [1, 2, 3, 4, 10]);
  assert.deepEqual([1, 2, 3, 5, 6, 9, 10].map(heroTier), [1, 1, 2, 2, 3, 3, 4]);
  assert.deepEqual(Object.values(HERO_TIER_NAMES), ['Çırak', 'Savaşçı', 'Kıdemli', 'Efsane']);
});

test('savaş parametreleri: seviye arttıkça güçlenir; bilinmeyen kahraman null; seviye kırpılır', () => {
  assert.equal(heroBattle('yok', 1), null);
  assert.equal(heroBattle('__proto__', 1), null);
  for (const h of HEROES) {
    let last = heroBattle(h.id, 1)!;
    for (let lv = 2; lv <= HERO_MAX_LEVEL; lv++) {
      const b = heroBattle(h.id, lv)!;
      assert.ok(b.value >= last.value, `${h.id} ${lv}`);
      assert.ok(b.hpMult >= last.hpMult && b.dmgMult >= last.dmgMult && b.spellMult >= last.spellMult);
      last = b;
    }
    assert.ok(last.value > heroBattle(h.id, 1)!.value, 'son seviye ilkinden güçlü');
    assert.deepEqual(heroBattle(h.id, 99), heroBattle(h.id, HERO_MAX_LEVEL));
    assert.deepEqual(heroBattle(h.id, -4), heroBattle(h.id, 1));
  }
  const ash = heroBattle('ash_warden', 5)!, vm = heroBattle('veil_marshal', 5)!, oracle = heroBattle('storm_oracle', 5)!;
  assert.deepEqual([ash.hpMult > 1, ash.dmgMult, ash.spellMult], [true, 1, 1]);
  assert.deepEqual([vm.hpMult, vm.dmgMult > 1, vm.spellMult], [1, true, 1]);
  assert.deepEqual([oracle.hpMult, oracle.dmgMult, oracle.spellMult > 1], [1, 1, true]);
  assert.match(heroTexts(HEROES[0], 5).passive, /birlik canı \+%15/);
  assert.match(heroTexts(HEROES[2], 10).active, /Yıldırım Hükmü: 413 hasar, 50 sn bekleme/);
});

test('açma: seviye, altın ve öz şartı; bedel bir kez düşer; ilk kahraman otomatik seçilir', () => {
  const s = fresh(3);
  assert.match(unlockHero(s, 'ash_warden').reason!, /4\. seviyede/);
  s.profile.level = 4; s.res.gold = 599; 
  assert.match(unlockHero(s, 'ash_warden').reason!, /altın/);
  s.res.gold = 10_000; s.res.essence = 19;
  assert.match(unlockHero(s, 'ash_warden').reason!, /öz/);
  s.res.essence = 100;
  const [g, e] = [s.res.gold, s.res.essence];
  assert.equal(unlockHero(s, 'ash_warden').ok, true);
  assert.deepEqual([g - s.res.gold, e - s.res.essence], [600, 20]);
  assert.equal(selectedHero(s)?.id, 'ash_warden');
  assert.equal(unlockHero(s, 'ash_warden').ok, false, 'ikinci kez açılmaz');
  assert.equal(g - s.res.gold, 600, 'ikinci denemede ücret alınmaz');
  s.profile.level = 8;
  assert.equal(unlockHero(s, 'veil_marshal').ok, true);
  assert.equal(selectedHero(s)?.id, 'ash_warden', 'seçim ikinci kahramanla değişmez');
  assert.equal(unlockHero(s, 'uydurma').ok, false);
  assert.deepEqual(ownedHeroes(s), ['ash_warden', 'veil_marshal']);
  assert.equal(canUnlockHero(s, 'storm_oracle').ok, false);
});

test('yükseltme: maliyet düşer, oyuncu seviyesiyle sınırlıdır, en üst seviyede durur', () => {
  const s = fresh(4);
  unlockHero(s, 'ash_warden');
  assert.equal(heroLevel(s, 'ash_warden'), 1);
  assert.equal(upgradeInfo(s, 'ash_warden').ok, true);
  const gold = s.res.gold;
  assert.equal(upgradeHero(s, 'ash_warden').ok, true);
  assert.equal(heroLevel(s, 'ash_warden'), 2);
  assert.equal(gold - s.res.gold, HERO_UPGRADE[0].gold);
  const capped = upgradeHero(s, 'ash_warden');             // oyuncu 4: sınır 2
  assert.equal(capped.ok, false); assert.match(capped.reason!, /Oyuncu seviyen 7/);
  assert.equal(heroLevel(s, 'ash_warden'), 2);
  s.profile.level = 30;
  while (heroLevel(s, 'ash_warden') < HERO_MAX_LEVEL) assert.equal(upgradeHero(s, 'ash_warden').ok, true);
  assert.equal(upgradeHero(s, 'ash_warden').ok, false);
  assert.equal(upgradeInfo(s, 'ash_warden').capped, true);
  assert.equal(upgradeHero(s, 'veil_marshal').ok, false, 'sahip olunmayan kahraman yükseltilemez');
  const poor = fresh(30); unlockHero(poor, 'ash_warden'); poor.res.gold = 10;
  assert.match(upgradeHero(poor, 'ash_warden').reason!, /altın/);
  assert.equal(heroLevel(poor, 'ash_warden'), 1);
});

test('seçim: sahip olunmayan kahraman seçilemez; kahramansız savaşa çıkılabilir; "Komutanın Yolu" başarımı seviyeden beslenir', () => {
  const s = fresh(30);
  assert.equal(selectHero(s, 'ash_warden').ok, false);
  assert.equal(selectedHero(s), null);
  unlockHero(s, 'ash_warden'); unlockHero(s, 'veil_marshal');
  assert.equal(selectHero(s, 'veil_marshal').ok, true);
  assert.deepEqual(selectedHero(s), { id: 'veil_marshal', level: 1 });
  assert.equal(selectHero(s, null).ok, true);
  assert.equal(selectedHero(s), null);
  ensureLive(s).heroes.selected = 'storm_oracle';        // bozuk kayıt: sahip değil
  assert.equal(selectedHero(s), null);
  while (heroLevel(s, 'ash_warden') < 6) upgradeHero(s, 'ash_warden');
  const line = achievementLines(s).find(l => l.id === 'commander')!;
  assert.deepEqual([line.value, line.ready], [6, 2]);
});

/* ───────────── Baskın simülasyonu: gerçek etkiler ───────────── */

const barn: BuildingInst[] = [{ id: 'barn', kind: 'barn', x: 6, y: 6, level: 1 }];
const toughBarn: BuildingInst[] = [{ id: 'barn', kind: 'barn', x: 6, y: 6, level: 4 }];   // 2800 can: test boyunca yıkılmaz
const raid = (hero: { id: string; level: number } | undefined, over: Partial<RaidSetup['attacker']> = {}, mode: 'raid' | 'defense' = 'raid', buildings: BuildingInst[] = barn): RaidSetup => ({
  seed: 7, theme: 'meadow', mode, opponent: { name: 'B', botId: 'usta', level: 3, trophies: 100, power: 3 }, buildings, lootable: 1000,
  attacker: { reserve: { dreadguard: 3, veilarcher: 2 }, levels: {}, spells: ['lightning', 'heal', 'haste'], levelBase: 3, ...(hero ? { hero } : {}), ...over },
});
const run = (sim: RaidSim, sec: number): void => { for (let i = 0; i < Math.round(sec * 30); i++) sim.step(1 / 30); };
const barnHp = (sim: RaidSim): number => sim.buildings.find(b => b.id === 'barn')!.hp;

test('sim/pasif: Kül Bekçisi indirilen her birliğin canını seviyeyle artırır; kahramansız değişmez', () => {
  const plain = createRaidSim(raid(undefined)), hero = createRaidSim(raid({ id: 'ash_warden', level: 5 }));
  plain.deploy('dreadguard', 1, 8); hero.deploy('dreadguard', 1, 8);
  const base = plain.units[0].maxHp;
  assert.equal(hero.units[0].maxHp, Math.round(base * 1.15));
  assert.equal(hero.units[0].hp, hero.units[0].maxHp, 'tam canla iner');
  assert.equal(plain.units[0].maxHp, base);
});

test('sim/pasif: Peçe Mareşali birliklerin verdiği hasarı artırır (Sv.10: +%25)', () => {
  const dmg = (hero?: { id: string; level: number }): number => {
    const sim = createRaidSim(raid(hero, { reserve: { dreadguard: 1 }, spells: [] }, 'raid', toughBarn));
    sim.deploy('dreadguard', 1, 8);
    run(sim, 14);
    return 2800 - barnHp(sim);
  };
  const plain = dmg(), buffed = dmg({ id: 'veil_marshal', level: 10 });
  assert.ok(plain > 0, 'birlik yapıya vurdu');
  const ratio = buffed / plain;
  assert.ok(ratio > 1.2 && ratio < 1.3, `hasar oranı ${ratio.toFixed(3)} ≈ 1.25`);
});

test('sim/pasif: Fırtına Kahini büyü gücünü artırır (yıldırım yapıya daha çok vurur)', () => {
  const dmg = (hero?: { id: string; level: number }): number => {
    const sim = createRaidSim(raid(hero));
    assert.equal(sim.cast('lightning', 7, 7).ok, true);
    sim.step(1 / 30);
    return 900 - barnHp(sim);
  };
  const plain = dmg(), buffed = dmg({ id: 'storm_oracle', level: 10 });
  assert.ok(plain > 0);
  assert.ok(Math.abs(buffed / plain - 1.4) < 0.05, `büyü bonusu ${buffed}/${plain}`);
});

test('sim/etkin: Kül Perdesi yarıçaptaki dost birliklere kalkan verir, dışındakine vermez; bekleme süresi işler', () => {
  const sim = createRaidSim(raid({ id: 'ash_warden', level: 3 }));
  const info = sim.hero!;
  assert.deepEqual([info.id, info.level, info.ready, info.left, info.cooldown], ['ash_warden', 3, true, 0, 40]);
  sim.deploy('dreadguard', 1, 8); sim.deploy('dreadguard', 15, 8);          // biri yakın, biri uzak
  run(sim, 2);
  const near = sim.units[0], far = sim.units[1];
  const x = near.x, y = near.y;
  assert.equal(sim.canCastHero!(x, y).ok, true);
  assert.equal(sim.castHero!(x, y).ok, true);
  const value = heroBattle('ash_warden', 3)!.value;
  assert.equal(sim.units[0].shield, value);
  assert.equal(sim.units[1].shield, 0, 'yarıçap dışındaki birlik kalkan almaz');
  const ev = sim.drainEvents().find(e => e.e === 'spell');
  assert.deepEqual(ev && ev.e === 'spell' ? [ev.card, ev.fx, ev.team] : null, ['hero:ash_warden', 'shield', 0]);
  assert.equal(sim.castHero!(x, y).ok, false, 'bekleme sürüyor');
  void far;
});

test('sim/etkin: bekleme süresi işler; süre dolunca yetenek yeniden kullanılır; hak sayısı yoktur', () => {
  const sim = createRaidSim(raid({ id: 'ash_warden', level: 3 }));
  assert.equal(sim.castHero!(7, 7).ok, true);
  const blocked = sim.castHero!(7, 7);
  assert.equal(blocked.ok, false); assert.match(blocked.reason!, /hazır değil/);
  assert.equal(sim.hero!.ready, false); assert.ok(sim.hero!.left > 39 && sim.hero!.left <= 40);
  assert.equal(sim.hero!.casts, 1);
  run(sim, 39);
  assert.equal(sim.castHero!(7, 7).ok, false, '39 sn sonra hâlâ beklemede');
  run(sim, 1.2);
  assert.equal(sim.hero!.ready, true);
  assert.equal(sim.castHero!(7, 7).ok, true, 'bekleme bitince yeniden kullanılır');
  assert.equal(sim.hero!.casts, 2);
  sim.endNow();
  assert.equal(sim.castHero!(7, 7).ok, false, 'savaş bitince yetenek kullanılamaz');
  assert.equal(sim.hero!.ready, false);
});

test('sim/etkin: Peçe Mareşali dost birlikleri hızlandırır; Fırtına Kahini yapıya hasar verir', () => {
  const sim = createRaidSim(raid({ id: 'veil_marshal', level: 1 }));
  sim.deploy('dreadguard', 1, 8);
  run(sim, 2);
  assert.equal(sim.units[0].hasted, false);
  assert.equal(sim.castHero!(sim.units[0].x, sim.units[0].y).ok, true);
  sim.step(1 / 30);
  assert.equal(sim.units[0].hasted, true);

  const storm = createRaidSim(raid({ id: 'storm_oracle', level: 4 }));
  const before = barnHp(storm);
  assert.equal(storm.castHero!(7, 7).ok, true);
  storm.step(1 / 30);
  const b = heroBattle('storm_oracle', 4)!;
  assert.ok(Math.abs((before - barnHp(storm)) - b.value * 0.5) <= 1, 'yapıya %50 hasar');
  assert.equal(storm.castHero!(7, 7).ok, false);
  assert.equal(storm.canCastHero!(-3, 4).ok, false);
});

test('sim/güvenlik: savunma testinde ve kahramansız savaşta kahraman yoktur; bilinmeyen kahraman reddedilir; belirlenimci', () => {
  const none = createRaidSim(raid(undefined));
  assert.equal(none.hero, null);
  assert.equal(none.castHero!(7, 7).ok, false);
  const defense = createRaidSim(raid({ id: 'ash_warden', level: 5 }, {}, 'defense'));
  assert.equal(defense.hero, null, 'savunma testinde saldıran bottur');
  assert.throws(() => createRaidSim(raid({ id: 'uydurma', level: 1 })), /Bilinmeyen kahraman/);
  const play = (): unknown[] => {
    const sim = createRaidSim(raid({ id: 'ash_warden', level: 6 }));
    sim.deploy('dreadguard', 1, 8); sim.deploy('veilarcher', 15, 8);
    const out: unknown[] = [];
    for (let i = 0; i < 600; i++) { if (i === 90) sim.castHero!(5, 8); sim.step(1 / 30); out.push(...sim.drainEvents()); }
    return [...out, sim.units.map(u => [u.hp, u.shield]), barnHp(sim)];
  };
  assert.deepEqual(play(), play());
});

test('sim/hak: kahraman yeteneği büyü hakkı tüketmez, büyü kartları eskisi gibi çalışır', () => {
  const sim = createRaidSim(raid({ id: 'storm_oracle', level: 2 }));
  const left = { ...sim.spellsLeft };
  assert.equal(sim.castHero!(7, 7).ok, true);
  assert.deepEqual(sim.spellsLeft, left);
  assert.equal(sim.cast('lightning', 7, 7).ok, true);
  assert.equal(sim.spellsLeft.lightning, left.lightning - 1);
});

/* ───────────── Otomatik hedef ve portre ───────────── */

import { heroTarget } from '../src/battle/hero-target';
import { heroPortraitUrl } from '../src/art/hero';

test('hero-target: yıldırım yapı kümesine, kalkan/hız dost birlik kümesine otomatik hedeflenir', () => {
  const storm = createRaidSim(raid({ id: 'storm_oracle', level: 3 }));
  const b = storm.buildings[0];
  assert.deepEqual(heroTarget(storm), { x: b.x + b.w / 2, y: b.y + b.d / 2 });
  const ash = createRaidSim(raid({ id: 'ash_warden', level: 3 }));
  assert.equal(heroTarget(ash), null, 'sahada birlik yokken hedef yok');
  ash.deploy('dreadguard', 1, 8); ash.deploy('dreadguard', 15, 8);
  run(ash, 2);
  const t = heroTarget(ash)!;
  assert.ok(t.x < 8, 'dost birliklerden birinin üstü seçildi');
  assert.equal(ash.castHero!(t.x, t.y).ok, true);
  assert.deepEqual(ash.units.map(u => u.shield > 0), [true, false], 'yalnızca yarıçaptaki birlik kalkan aldı');
  assert.equal(heroTarget(createRaidSim(raid(undefined))), null);
});

test('portre: seviye kademesiyle EVRİLİR (parça eklenir), aynı kademede aynı görsel; bilinmeyen kimlik çökmez', () => {
  const urls = [1, 3, 6, 10].map(lv => heroPortraitUrl('veil_marshal', lv));
  assert.equal(new Set(urls).size, 4, 'her kademe farklı görünüm');
  assert.ok(urls[3].length > urls[0].length, 'üst kademede daha çok parça var');
  assert.equal(heroPortraitUrl('veil_marshal', 4), urls[1], 'aynı kademe aynı görsel');
  assert.equal(heroPortraitUrl('uydurma', 1).startsWith('data:image/svg+xml'), true);
});
