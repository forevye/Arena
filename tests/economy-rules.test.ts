// Ekonomi kural katmanı: öz/altın deposu, kaynak özeti, ana salon kilitleri, seviye faydası, çift işlem engelleri.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../shared/save';
import { B, BUILDINGS } from '../shared/rules/data';
import { build, canBuild, collect, essenceCap, limitFor, maxLevelFor, startUpgrade, upgradeInfo, walletCap } from '../shared/rules/farm';
import { BARN_MAX_LEVEL, barnUnlockLines, barnUnlocks, levelDelta, requiredBarnLevel, resourceSummary, upgradePreview } from '../shared/rules/economy';
import type { BuildingInst, SaveData } from '../shared/types';

const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const H = 3_600_000;
const kindOf = (s: SaveData, kind: string): BuildingInst => s.farm.buildings.find(b => b.kind === kind)!;
function withLab(stock: number): { s: SaveData; lab: BuildingInst } {
  const s = newSave(T0);
  const lab: BuildingInst = { id: 'lab_t', kind: 'lab', x: 12, y: 12, level: 1, prodAt: T0, stock };
  s.farm.buildings.push(lab);
  return { s, lab };
}

test('öz deposu: toplama üst sınırı aşmaz; dolunca net mesajla reddeder; tekrar toplama çift ödül vermez', () => {
  const { s, lab } = withLab(60);
  s.res.essence = essenceCap(s) - 10;
  const a = collect(s, lab.id, T0);
  assert.ok(a.ok); assert.equal(a.essence, 10);
  assert.equal(s.res.essence, essenceCap(s));
  assert.equal(Math.floor(lab.stock!), 50, 'kalan stok depoda bekler');
  const b = collect(s, lab.id, T0);
  assert.equal(b.ok, false);
  assert.match(b.reason!, /Öz deposu dolu/);
  assert.equal(s.res.essence, essenceCap(s), 'reddedilen toplama bakiyeyi değiştirmez');
  s.res.essence -= 100;
  const c = collect(s, lab.id, T0);
  assert.equal(c.essence, 50);
  const d = collect(s, lab.id, T0);
  assert.equal(d.ok, false);
  assert.match(d.reason!, /Henüz biriken yok/);
  assert.equal(s.res.essence, essenceCap(s) - 100 + 50, 'toplam kazanç = 10 + 50, çift ödül yok');
});

test('öz üst sınırı: en pahalı tek harcamayı karşılar ve laboratuvar kapasitesiyle büyür', () => {
  const s = newSave(T0);
  const priciest = Math.max(...B.upgrade.essence);
  assert.ok(essenceCap(s) >= priciest, `taban ${essenceCap(s)} < en pahalı kart geliştirme ${priciest}`);
  const base = essenceCap(s);
  s.farm.buildings.push({ id: 'lab_t', kind: 'lab', x: 12, y: 12, level: 2, prodAt: T0, stock: 0 });
  assert.equal(essenceCap(s), base + 120, 'laboratuvar seviye 2 kapasitesi eklenir');
});

test('altın deposu: dolu cüzdanda toplama reddedilir, kısmi toplamada stok kaybolmaz', () => {
  const s = newSave(T0);
  const mine = kindOf(s, 'goldfield');
  mine.prodAt = T0; mine.stock = 100;
  s.res.gold = walletCap(s) - 5;
  const a = collect(s, mine.id, T0);
  assert.equal(a.gold, 5);
  assert.equal(Math.floor(mine.stock!), 95);
  const b = collect(s, mine.id, T0);
  assert.equal(b.ok, false);
  assert.match(b.reason!, /Depo dolu/);
});

test('kaynak özeti: üretim hızı, bekleyen miktar, doluma kalan süre ve cüzdan durumu', () => {
  const s = newSave(T0);
  const mine = kindOf(s, 'goldfield');
  mine.prodAt = T0; mine.stock = 0;
  const [gold, essence, gems] = resourceSummary(s, T0 + H);
  assert.equal(gold.kind, 'gold');
  assert.equal(gold.perHour, 120);
  assert.equal(gold.waiting, 120);
  assert.equal(gold.msToFull, 1.5 * H, '300 kapasite, 120/sa, 120 birikmiş: 1,5 saat');
  assert.equal(gold.cap, walletCap(s));
  assert.equal(gold.walletFull, false);
  assert.equal(essence.perHour, 0, 'laboratuvar yok');
  assert.equal(essence.msToFull, null);
  assert.equal(gems.cap, null);
  const full = resourceSummary(s, T0 + 10 * H)[0];
  assert.equal(full.waiting, 300, 'üretici kapasitesinde durur');
  assert.equal(full.msToFull, null);
  s.res.gold = walletCap(s);
  assert.equal(resourceSummary(s, T0)[0].walletFull, true);
});

test('ana salon kilitleri: adet ve seviye sınırları seviye arttıkça azalmaz; her seviye somut bir şey açar', () => {
  assert.equal(BARN_MAX_LEVEL, 4);
  for (let lvl = 2; lvl <= BARN_MAX_LEVEL; lvl++) {
    const before = new Map(barnUnlocks(lvl - 1).map(u => [u.kind, u]));
    for (const u of barnUnlocks(lvl)) {
      const p = before.get(u.kind);
      if (p) { assert.ok(u.count >= p.count, `${u.kind} adedi azaldı`); assert.ok(u.maxLevel >= p.maxLevel, `${u.kind} seviyesi azaldı`); }
    }
    assert.ok(barnUnlockLines(lvl).length > 0, `ana salon ${lvl} hiçbir şey açmıyor`);
  }
  assert.ok(barnUnlockLines(2).some(l => l.includes('Altın Madeni') && l.includes('1 → 2')));
  assert.ok(barnUnlockLines(2).some(l => l.startsWith('Yeni: Rün Laboratuvarı')));
  assert.ok(barnUnlockLines(1).length >= 5, 'seviye 1 listesi başlangıç yapılarını sayar');
});

test('requiredBarnLevel: canBuild/upgradeInfo kurallarıyla tutarlı', () => {
  for (const d of BUILDINGS) {
    if (d.id === 'barn') { assert.equal(requiredBarnLevel('barn'), 1); continue; }
    const first = requiredBarnLevel(d.id, 1);
    assert.ok(first !== null, `${d.id} hiçbir ana salon seviyesinde kurulamıyor`);
    assert.ok(limitFor(d.id, first!) > 0);
    if (first! > 1) assert.equal(limitFor(d.id, first! - 1), 0, `${d.id}: bir alt seviyede de açık`);
    for (let lv = 1; lv <= d.maxLevel; lv++) {
      const need = requiredBarnLevel(d.id, lv);
      if (need === null) continue;
      assert.ok(maxLevelFor(d.id, need) >= lv);
      if (need > 1 && limitFor(d.id, need - 1) > 0) assert.ok(maxLevelFor(d.id, need - 1) < lv, `${d.id} L${lv}: gereken seviye en düşük değil`);
    }
  }
  // Gerçek kural: laboratuvar ana salon 1'de kurulamaz, 2'de kurulur.
  const s = newSave(T0); s.res.gold = 100000;
  assert.equal(canBuild(s, 'lab').ok, false);
  kindOf(s, 'barn').level = 2;
  assert.equal(canBuild(s, 'lab').ok, true);
});

test('seviye faydası: üretim/kapasite artışı somut değerlerle gösterilir', () => {
  const d = levelDelta('goldfield', 1, 2);
  const per = d.find(e => e.key === 'perHour')!;
  assert.deepEqual([per.from, per.to], [120, 220]);
  const cap = d.find(e => e.key === 'capacity')!;
  assert.deepEqual([cap.from, cap.to], [300, 550]);
  const fresh = levelDelta('goldfield', 0, 1);
  assert.equal(fresh.find(e => e.key === 'perHour')!.from, null, 'yeni yapıda önceki değer yok');
});

test('geliştirme ön izlemesi: engel olsa da fayda gösterilir; bilinmeyen yapı null', () => {
  const s = newSave(T0);
  const barn = kindOf(s, 'barn');
  s.res.gold = 0;
  const p = upgradePreview(s, barn.id)!;
  assert.equal(p.info.ok, false);
  assert.match(p.info.reason!, /altının yok/);
  assert.ok(p.barnLines.length > 0);
  assert.equal(p.info.toLevel, 2);
  assert.equal(p.requiredBarn, 1);
  assert.equal(upgradePreview(s, 'yok'), null);
  const maxed = kindOf(s, 'camp');
  const pm = upgradePreview(s, maxed.id)!;
  assert.equal(pm.info.maxed, true);
  assert.deepEqual(pm.deltas, [], 'en üst seviyede fark yok');
});

test('çift başlatma: aynı yapıya iki geliştirme başlatılamaz; altın bir kez düşer', () => {
  const s = newSave(T0); s.res.gold = 100000;
  const mine = kindOf(s, 'goldfield');
  const a = startUpgrade(s, mine.id, T0);
  assert.ok(a.ok);
  const after = s.res.gold;
  const b = startUpgrade(s, mine.id, T0);
  assert.equal(b.ok, false);
  assert.match(b.reason!, /Zaten geliştiriliyor/);
  assert.equal(s.res.gold, after, 'ikinci istek altın düşmez');
});

test('çıraklar: üçüncü eşzamanlı işlem "Tüm çıraklar meşgul" der ve altın düşmez', () => {
  const s = newSave(T0); s.res.gold = 100000;
  kindOf(s, 'barn').level = 3;
  assert.ok(startUpgrade(s, kindOf(s, 'goldfield').id, T0).ok);
  assert.ok(startUpgrade(s, kindOf(s, 'storage').id, T0).ok);
  const gold = s.res.gold;
  const third = upgradeInfo(s, kindOf(s, 'tower').id);
  assert.equal(third.ok, false);
  assert.match(third.reason!, /çırak/);
  const b = build(s, 'fence', 12, 12, 0, T0);
  assert.ok(b.ok, 'süresiz (anlık) yapı çırak gerektirmez');
  assert.equal(s.res.gold, gold - 10);
});

test('uç değerler: negatif/sıfır/devasa miktarlar kaynak özetini ve toplamayı bozmaz', () => {
  const s = newSave(T0);
  s.res.gold = 1e9; s.res.essence = 1e7;
  const mine = kindOf(s, 'goldfield'); mine.stock = 5e8; mine.prodAt = T0;
  const r = collect(s, mine.id, T0);
  assert.equal(r.ok, false, 'cüzdan sınırının çok üstünde: toplama yok');
  assert.equal(s.res.gold, 1e9);
  s.res.gold = 0;
  assert.equal(resourceSummary(s, T0 - 5 * H)[0].waiting, Math.floor(mine.stock!), 'geçmiş saat üretimi azaltmaz/negatif yapmaz');
  const lines = resourceSummary(s, T0);
  for (const l of lines) assert.ok(Number.isFinite(l.amount) && l.waiting >= 0 && (l.msToFull === null || l.msToFull >= 0));
});
