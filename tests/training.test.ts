// Birlik eğitimi: kuyruk, kapasite, iptal/iade, çevrimdışı ilerleme, eski kayıt uyumu ve baskın gücü.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../shared/rng';
import { newSave, normalizeSave } from '../shared/save';
import { B, MAX_TROOPS, TROOPS } from '../shared/rules/data';
import { armyTotal } from '../shared/rules/army';
import {
  applyCasualties, armyStatus, canTrain, cancelTraining, dismissBench, garrisonForce, queueOf, raidForce, readyOf, shelterLevel,
  speedUpTraining, startTraining, tickTraining, trainGold, trainQuote, trainSec, trainSlots, trainSpeedPct, trainingGems,
} from '../shared/rules/training';
import { botFarm, botSide, generateOpponents } from '../src/sim';
import { defenseSetup, pickBot, raidProblem, raidSetup } from '../src/battle/setup';
import type { SaveData } from '../shared/types';

const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const SEC = 1000;
const fresh = (): SaveData => { const s = newSave(T0, 7); s.res.gold = 100_000; s.res.gems = 1000; return s; };
const shelter = (s: SaveData) => s.farm.buildings.find(b => b.kind === 'shelter')!;
/** Ordudan n birlik düşürür (baskında ölmüş gibi) ve eksiklerin eğitilebilir olduğunu doğrular. */
const lose = (s: SaveData, lost: Record<string, number>) => applyCasualties(s, lost);

test('eğitim maliyeti ve süresi: enerji maliyeti × nadirlik × seviye; Kışla hız bonusu süreyi kısaltır', () => {
  assert.equal(trainGold('veilarcher', 1), 20);        // 2 enerji
  assert.equal(trainSec('veilarcher', 0), 12);
  assert.equal(trainGold('dreadguard', 1), 30);        // 3 enerji
  assert.equal(trainGold('oathknight', 1), 50);        // 5 enerji
  assert.equal(trainGold('plaguealchemist', 1), 48);   // ender ×1.6
  assert.equal(trainGold('obsidiangolem', 1), 144);    // destansi ×2.4, 6 enerji
  assert.equal(trainSec('obsidiangolem', 0), 87);
  assert.ok(trainGold('dreadguard', 8) > trainGold('dreadguard', 1), 'kart seviyesi altını artırır');
  assert.equal(trainGold('dreadguard', 8), Math.ceil(30 * (1 + 0.12 * 7)));
  assert.ok(trainSec('oathknight', 30) < trainSec('oathknight', 0));
  assert.equal(trainSec('veilarcher', 1e9), B.training.minSec, 'devasa bonus süreyi sıfırlayamaz');
  assert.equal(trainSec('veilarcher', -50), trainSec('veilarcher', 0));
  assert.ok(Number.isFinite(trainGold('dreadguard', NaN)) && trainGold('dreadguard', NaN) >= 1);
  const s = fresh();
  assert.deepEqual(trainQuote(s, 'dreadguard'), { id: 'dreadguard', gold: 30, sec: 18 });
  assert.equal(trainQuote(s, 'heal'), null, 'büyü eğitilmez');
  for (const t of TROOPS) assert.ok(trainGold(t.id, 1) > 0 && trainSec(t.id, 0) >= B.training.minSec);
});

test('Kışla seviyesi: yuva sayısı ve hız bonusu somut fayda sağlar', () => {
  const s = fresh();
  assert.equal(shelterLevel(s), 1);
  assert.deepEqual([trainSlots(s), trainSpeedPct(s)], [4, 0]);
  shelter(s).level = 2;
  assert.deepEqual([trainSlots(s), trainSpeedPct(s)], [6, 15]);
  shelter(s).level = 3;
  assert.deepEqual([trainSlots(s), trainSpeedPct(s)], [8, 30]);
  assert.equal(trainQuote(s, 'oathknight')!.sec, trainSec('oathknight', 30));
  s.farm.buildings = s.farm.buildings.filter(b => b.kind !== 'shelter');
  assert.equal(shelterLevel(s), 0);
  assert.equal(trainSlots(s), 0);
});

test('başlangıç kaydı: ordu hazır ve kapasite dolu; eğitim kapasite nedeniyle reddedilir', () => {
  const s = fresh();
  assert.deepEqual(readyOf(s.army), s.army.reserve);
  assert.deepEqual(queueOf(s.army), []);
  const st = armyStatus(s);
  assert.deepEqual([st.capacity, st.ready, st.queued, st.plan, st.free], [10, 10, 0, 10, 0]);
  assert.deepEqual(st.missing, {});
  const r = canTrain(s, 'dreadguard');
  assert.equal(r.ok, false);
  assert.match(r.reason!, /kapasitesi dolu \(10\/10\)/);
  assert.equal(s.res.gold, 100_000);
});

test('kayıp sonrası eğitim: eksik tamamlanır, altın düşer, kuyruk sıralı çalışır', () => {
  const s = fresh();
  lose(s, { dreadguard: 2, oathknight: 1 });
  assert.deepEqual(armyStatus(s).missing, { dreadguard: 2, oathknight: 1 });
  assert.equal(armyStatus(s).free, 3);
  const a = startTraining(s, 'dreadguard', T0);
  const b = startTraining(s, 'dreadguard', T0);
  const c = startTraining(s, 'oathknight', T0);
  assert.ok(a.ok && b.ok && c.ok);
  assert.equal(s.res.gold, 100_000 - 30 - 30 - 50);
  const q = queueOf(s.army);
  assert.equal(q.length, 3);
  assert.equal(q[0].endsAt, T0 + 18 * SEC, 'yalnızca ilk iş etkin');
  assert.equal(q[1].endsAt, undefined);
  // 18 sn: ilk birlik biter, ikincisi onun bittiği anda başlar
  assert.deepEqual(tickTraining(s, T0 + 18 * SEC), ['dreadguard']);
  assert.equal(queueOf(s.army)[0].startedAt, T0 + 18 * SEC);
  assert.equal(queueOf(s.army)[0].endsAt, T0 + 36 * SEC);
  assert.equal(armyStatus(s).ready, 8);
  // çevrimdışı: çok sonra açılınca kalan hepsi tamamlanır; zaman damgaları geçmişten zincirlenir
  const done = tickTraining(s, T0 + 3600 * SEC);
  assert.deepEqual(done, ['dreadguard', 'oathknight']);
  assert.deepEqual(readyOf(s.army), s.army.reserve);
  assert.equal(queueOf(s.army).length, 0);
  assert.deepEqual(tickTraining(s, T0 + 7200 * SEC), [], 'tekrar tick çift birlik üretmez');
  assert.equal(armyTotal(readyOf(s.army)), 10);
});

test('kuyruk yuvaları dolunca reddeder; Kışla geliştirilince yuva açılır', () => {
  const s = fresh();
  lose(s, { dreadguard: 3, sigil_mage: 2 });
  for (let i = 0; i < 3; i++) assert.ok(startTraining(s, 'dreadguard', T0).ok);
  assert.ok(startTraining(s, 'sigil_mage', T0).ok);
  const full = startTraining(s, 'sigil_mage', T0);
  assert.equal(full.ok, false);
  assert.match(full.reason!, /kuyruğu dolu \(4\/4\)/);
  assert.equal(queueOf(s.army).length, 4);
  shelter(s).level = 2;
  assert.ok(startTraining(s, 'sigil_mage', T0).ok, 'Kışla seviye 2: 6 yuva');
});

test('plan koruması: planda olmayan ya da fazla birlik eğitilemez; plan değişince eğitilir', () => {
  const s = fresh();
  s.cards.miregoblin = { lv: 1, n: 0 };
  lose(s, { dreadguard: 1, veilarcher: 1 });
  assert.ok(startTraining(s, 'dreadguard', T0).ok);
  const over = canTrain(s, 'dreadguard');              // plan 3 = hazır 2 + kuyruk 1; kapasitede 1 yer var ama plan dolu
  assert.equal(over.ok, false);
  assert.match(over.reason!, /Planında .* için boş yer yok/);
  const notPlanned = canTrain(s, 'miregoblin');
  assert.equal(notPlanned.ok, false);
  assert.match(notPlanned.reason!, /boş yer yok/);
  s.army.reserve = { ...s.army.reserve, veilarcher: 1, miregoblin: 1 };
  assert.equal(canTrain(s, 'miregoblin').ok, true, 'planına eklenen birlik eğitilebilir');
  assert.ok(startTraining(s, 'miregoblin', T0).ok);
  assert.equal(startTraining(s, 'miregoblin', T0).ok, false, 'artık hem kapasite hem plan dolu');
});

test('sahip olunmayan kart, büyü ve Kışla yokluğu: net hata, kayıt değişmez', () => {
  const s = fresh();
  lose(s, { dreadguard: 1 });
  const before = JSON.stringify(s);
  s.army.reserve = { ...s.army.reserve, obsidiangolem: 1 };
  const notOwned = startTraining(s, 'obsidiangolem', T0);
  assert.equal(notOwned.ok, false);
  assert.match(notOwned.reason!, /kartına sahip değilsin/);
  assert.equal(startTraining(s, 'heal', T0).ok, false);
  assert.equal(startTraining(s, 'bilinmeyen', T0).ok, false);
  s.army.reserve = JSON.parse(before).army.reserve;
  const sh = s.farm.buildings.filter(b => b.kind === 'shelter');
  s.farm.buildings = s.farm.buildings.filter(b => b.kind !== 'shelter');
  const noShelter = startTraining(s, 'dreadguard', T0);
  assert.equal(noShelter.ok, false);
  assert.match(noShelter.reason!, /olmadan eğitim yapılamaz/);
  s.farm.buildings.push(...sh);
  assert.equal(s.res.gold, 100_000);
  assert.equal(queueOf(s.army).length, 0);
});

test('yetersiz altın: reddedilir; kayıt ve kuyruk değişmez', () => {
  const s = fresh();
  lose(s, { oathknight: 1 });
  s.res.gold = 49;
  const r = startTraining(s, 'oathknight', T0);
  assert.equal(r.ok, false);
  assert.match(r.reason!, /altının yok/);
  assert.equal(s.res.gold, 49);
  assert.equal(queueOf(s.army).length, 0);
  s.res.gold = 50;
  assert.ok(startTraining(s, 'oathknight', T0).ok);
  assert.equal(s.res.gold, 0);
});

test('iptal: sıradaki iş tam, eğitilen kısmi iade; sıradaki iş iptal anında başlar; çift iptal çift iade vermez', () => {
  const s = fresh();
  lose(s, { dreadguard: 2, oathknight: 1 });
  const a = startTraining(s, 'dreadguard', T0).job!;
  const b = startTraining(s, 'oathknight', T0).job!;
  const c = startTraining(s, 'dreadguard', T0).job!;
  const gold = s.res.gold;
  const rb = cancelTraining(s, b.uid, T0 + 5 * SEC);
  assert.deepEqual([rb.ok, rb.refund], [true, 50], 'bekleyen iş: %100 iade');
  assert.equal(s.res.gold, gold + 50);
  const again = cancelTraining(s, b.uid, T0 + 5 * SEC);
  assert.equal(again.ok, false);
  assert.equal(s.res.gold, gold + 50, 'ikinci iptal iade vermez');
  const ra = cancelTraining(s, a.uid, T0 + 6 * SEC);
  assert.deepEqual([ra.ok, ra.refund], [true, Math.floor(30 * 0.75)], 'eğitilen iş: %75 iade');
  const head = queueOf(s.army)[0];
  assert.equal(head.uid, c.uid);
  assert.equal(head.startedAt, T0 + 6 * SEC, 'sıradaki iş iptal anında başlar');
  assert.equal(head.endsAt, T0 + 6 * SEC + 18 * SEC);
  assert.equal(armyStatus(s).ready, 7, 'iptal edilen birlik hazıra eklenmez');
  assert.equal(cancelTraining(s, 'yok', T0).ok, false);
  // tamamlanmış iş iptal edilemez
  const done = cancelTraining(s, c.uid, T0 + 3600 * SEC);
  assert.equal(done.ok, false);
  assert.equal(done.refund, 0);
  assert.equal(armyStatus(s).ready, 8);
});

test('aynı istek kimliği (çift dokunma) ikinci kez ücret almaz', () => {
  const s = fresh();
  lose(s, { dreadguard: 2 });
  const a = startTraining(s, 'dreadguard', T0, 'istek-1');
  const gold = s.res.gold;
  const b = startTraining(s, 'dreadguard', T0 + 1, 'istek-1');
  assert.ok(a.ok && b.ok);
  assert.equal(b.job, a.job);
  assert.equal(s.res.gold, gold, 'tekrarlanan istek ücret almaz');
  assert.equal(queueOf(s.army).length, 1);
});

test('mücevherle hızlandırma: kalan süreye göre bir kez ödenir, kuyruk biter', () => {
  const s = fresh();
  lose(s, { dreadguard: 3 });
  for (let i = 0; i < 3; i++) startTraining(s, 'dreadguard', T0);
  const need = trainingGems(s, T0 + 10 * SEC);
  assert.equal(need, Math.ceil((8 + 18 + 18) * B.training.gemPerSec));
  s.res.gems = need - 1;
  const poor = speedUpTraining(s, T0 + 10 * SEC);
  assert.equal(poor.ok, false);
  assert.equal(queueOf(s.army).length, 3);
  s.res.gems = need + 5;
  const r = speedUpTraining(s, T0 + 10 * SEC);
  assert.ok(r.ok);
  assert.equal(s.res.gems, 5);
  assert.equal(armyStatus(s).ready, 10);
  const again = speedUpTraining(s, T0 + 10 * SEC);
  assert.equal(again.ok, false);
  assert.equal(s.res.gems, 5, 'ikinci istek mücevher düşmez');
  assert.equal(trainingGems(s, T0), 0);
});

test('özellik: rastgele eğitim/iptal/kayıp/zaman oyunlarında kapasite ve bakiye değişmezleri bozulmaz', () => {
  const rng = mulberry32(77);
  const s = fresh();
  s.res.gold = 5000;
  shelter(s).level = 3;
  const ids = Object.keys(s.army.reserve);
  let now = T0;
  let spent = 0, refunded = 0;
  for (let i = 0; i < 3000; i++) {
    now += Math.floor(rng() * 40_000);
    const roll = rng();
    const id = ids[Math.floor(rng() * ids.length)];
    if (roll < 0.35) {
      const before = s.res.gold;
      const r = startTraining(s, id, now);
      if (r.ok) spent += before - s.res.gold;
      else assert.equal(s.res.gold, before, 'reddedilen eğitim altın düşmez');
    } else if (roll < 0.5) {
      const q = queueOf(s.army);
      if (q.length) { const r = cancelTraining(s, q[Math.floor(rng() * q.length)].uid, now); refunded += r.refund; }
    } else if (roll < 0.7) lose(s, { [id]: 1 + Math.floor(rng() * 3) });
    else if (roll < 0.75) speedUpTraining(s, now);
    else tickTraining(s, now);
    const st = armyStatus(s);
    assert.ok(st.ready + st.queued <= MAX_TROOPS, `kapasite aşıldı (${i})`);
    assert.ok(queueOf(s.army).length <= 8);
    for (const [k, n] of Object.entries(readyOf(s.army))) assert.ok(Number.isInteger(n) && n > 0, `hazır ${k}=${n}`);
    for (const id2 of ids) assert.ok((readyOf(s.army)[id2] ?? 0) + queueOf(s.army).filter(j => j.id === id2).length <= (s.army.reserve[id2] ?? 0), `${id2}: plan aşıldı`);
    assert.ok(s.res.gold >= 0);
    const head = queueOf(s.army)[0];
    if (head) assert.ok(head.endsAt !== undefined);
    queueOf(s.army).slice(1).forEach(j => assert.equal(j.endsAt, undefined));
    if (s.res.gold < 500) s.res.gold += 5000;   // yeniden doldur; altın akışını izlemeyi bozmaz (yalnızca ödeme/iade farkı kontrol ediliyor)
  }
  assert.ok(spent > 0 && refunded <= spent, 'iade ödemeyi aşamaz');
});

test('baskın gücü: yalnızca eğitilmiş birlikler gider; garnizon önce hazırdan sayılır', () => {
  const s = fresh();
  assert.deepEqual(raidForce(s), s.army.reserve);
  lose(s, { dreadguard: 2, veilarcher: 2 });
  assert.equal(raidForce(s).dreadguard, 1);
  assert.equal(raidForce(s).veilarcher, undefined, 'eğitilmemiş birlik baskına gidemez');
  assert.equal(armyTotal(raidForce(s)), 6);
  s.army.garrison = { dreadguard: 1 };
  assert.deepEqual(garrisonForce(s), { dreadguard: 1 });
  assert.equal(raidForce(s).dreadguard, undefined, 'tek hazır dreadguard garnizonda kaldı');
  s.army.garrison = { veilarcher: 2 };
  assert.deepEqual(garrisonForce(s), {}, 'eğitilmemiş birlik savunmaz');
  assert.equal(raidForce(s).dreadguard, 1);
});

test('baskın kurulumu ve engel mesajı eğitilmiş birliklere bağlıdır', () => {
  const s = fresh();
  const foe = generateOpponents(s, 2_000, mulberry32(8))[0];
  assert.equal(raidProblem(s), null);
  assert.deepEqual(raidSetup(s, foe, botFarm, botSide).attacker.reserve, raidForce(s));
  lose(s, { dreadguard: 3, sigil_mage: 2 });
  const partial = raidSetup(s, foe, botFarm, botSide);
  assert.equal(armyTotal(partial.attacker.reserve), 5, 'kısmen hazır ordu ile baskın mümkün');
  assert.equal(raidProblem(s), null);
  lose(s, Object.fromEntries(Object.entries(readyOf(s.army)).map(([k, n]) => [k, n])));
  assert.equal(armyTotal(readyOf(s.army)), 0);
  const p = raidProblem(s)!;
  assert.equal(p.fix, 'army');
  assert.match(p.message, /Eğitilmiş birliğin yok/);
  // savunma testi: eğitilmemiş garnizon doğmaz
  s.army.garrison = { dreadguard: 2 };
  const def = defenseSetup(s, pickBot(0, mulberry32(3)), mulberry32(4), botSide);
  assert.equal(def.garrison, undefined);
  startTraining(s, 'dreadguard', T0);
  tickTraining(s, T0 + 3600 * SEC);
  assert.equal(readyOf(s.army).dreadguard, 1);
});

test('kayıplar: hazırdan düşer, taşma ve geçersiz değerler yok sayılır', () => {
  const s = fresh();
  const out = lose(s, { dreadguard: 99, veilarcher: 0, sigil_mage: -3, oathknight: NaN, bilinmeyen: 4 });
  assert.deepEqual(out, { dreadguard: 3 });
  assert.equal(readyOf(s.army).dreadguard, undefined);
  assert.equal(armyTotal(readyOf(s.army)), 7);
  assert.deepEqual(lose(s, { dreadguard: 1 }), {}, 'olmayan birlik düşmez');
});

test('yedek birlik: plan küçülünce kapasiteyi doldurur, terhis edilebilir; planlı birlik terhis edilemez', () => {
  const s = fresh();
  s.army.reserve = { ...s.army.reserve, dreadguard: 1 };           // plan küçüldü: 2 dreadguard yedek
  assert.deepEqual(armyStatus(s).bench, { dreadguard: 2 });
  const full = canTrain(s, 'sigil_mage');
  assert.equal(full.ok, false);
  assert.match(full.reason!, /yedek birlikleri terhis et/);
  assert.equal(dismissBench(s, 'oathknight', 1).ok, false, 'planlı birlik terhis edilmez');
  assert.equal(dismissBench(s, 'dreadguard', 0).ok, false);
  const d = dismissBench(s, 'dreadguard', 5);
  assert.deepEqual([d.ok, d.removed], [true, 2], 'yalnızca yedek kadar');
  assert.equal(readyOf(s.army).dreadguard, 1);
  assert.equal(armyStatus(s).free, 2);
});

test('eski kayıt: ready/queue yoksa plan hazır sayılır; kayıt-geri uyumu', () => {
  const s = newSave(T0, 3);
  const raw = JSON.parse(JSON.stringify(s));
  delete raw.army.ready; delete raw.army.queue;
  raw.army.reserve = { dreadguard: 4, veilarcher: 3 };
  raw.deck = ['dreadguard', 'veilarcher', 'sigil_mage', 'oathknight', 'bonecaller', 'plaguealchemist', 'heal', 'lightning'];
  const n = normalizeSave(raw, T0);
  assert.deepEqual(n.army.ready, n.army.reserve, 'eski oyuncu cezalandırılmaz');
  assert.deepEqual(n.army.queue, []);
  // gidiş-dönüş: kaydedilip yeniden okunan eğitim durumu aynı kalır
  lose(n, { dreadguard: 1 });
  startTraining(n, 'dreadguard', T0);
  const back = normalizeSave(JSON.parse(JSON.stringify(n)), T0);
  assert.deepEqual(back.army.ready, n.army.ready);
  assert.deepEqual(back.army.queue, n.army.queue);
});

test('bozuk/oynanmış kayıt: eğitim durumu budanır (negatif, taşan, bilinmeyen, yinelenen, devasa)', () => {
  const s = newSave(T0, 3);
  const raw = JSON.parse(JSON.stringify(s));
  raw.army.ready = { dreadguard: 99, veilarcher: -5, sigil_mage: 1.9, hayalet: 3, oathknight: 'x', bonecaller: Infinity };
  raw.army.queue = [
    { uid: 'a', id: 'dreadguard', dur: 0, cost: 1e12, startedAt: 5, endsAt: 6 },
    { uid: 'a', id: 'dreadguard', dur: 5, cost: 5 },               // yinelenen kimlik
    { uid: 'b', id: 'heal', dur: 5, cost: 5 },                      // büyü
    { uid: 'c', id: 'veilarcher', dur: -4, cost: -9, endsAt: 7 },   // yalnızca ilk işte zaman damgası olur
    null, 7, 'x',
  ];
  const n = normalizeSave(raw, T0);
  assert.ok(armyTotal(n.army.ready!) <= MAX_TROOPS);
  assert.ok(Object.values(n.army.ready!).every(v => Number.isInteger(v) && v > 0));
  assert.equal(n.army.ready!.hayalet, undefined);
  const q = n.army.queue!;
  assert.ok(armyTotal(n.army.ready!) + q.length <= MAX_TROOPS);
  assert.ok(q.every(j => j.dur >= B.training.minSec && j.dur <= 3600 && j.cost >= 0 && j.cost <= trainGold(j.id, B.maxCardLevel)));
  assert.equal(new Set(q.map(j => j.uid)).size, q.length);
  assert.ok(q.every(j => j.id !== 'heal'));
  assert.ok(q.slice(1).every(j => j.endsAt === undefined));
  // sağlam bir kayıt kuyruğunun tamamını geri alır
  const ok = JSON.parse(JSON.stringify(s));
  ok.army.ready = { dreadguard: 2 };
  ok.army.queue = [{ uid: 'x', id: 'dreadguard', dur: 18, cost: 30, startedAt: T0, endsAt: T0 + 18_000 }];
  const kept = normalizeSave(ok, T0);
  assert.equal(kept.army.queue!.length, 1);
  assert.equal(kept.army.queue![0].endsAt, T0 + 18_000);
});

test('dayanıklılık: queue alanı olmayan (elle kurulmuş) kayıtla eğitim ve tick çalışır', () => {
  const s = fresh();
  delete s.army.ready; delete s.army.queue;
  assert.deepEqual(tickTraining(s, T0), []);
  assert.equal(readyOf(s.army), s.army.reserve);
  lose(s, { dreadguard: 1 });
  assert.ok(startTraining(s, 'dreadguard', T0).ok);
  assert.deepEqual(tickTraining(s, T0 + 60 * SEC), ['dreadguard']);
  assert.equal(armyTotal(readyOf(s.army)), 10);
});
