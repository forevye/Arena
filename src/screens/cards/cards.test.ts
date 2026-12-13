// Kart koleksiyonu ekranının saf mantık testleri (DOM yok). Çalıştırma: `npx tsx src/screens/cards/cards.test.ts`
// tests/run.ts içine tek satır eklenirse `npm test` ile birlikte koşar:  import '../src/screens/cards/cards.test';
// Kart kimlikleri kodda sabit yazılmaz; hepsi shared verisinden okunur (v1 ve v2 verisiyle aynı testler geçer).
// node:test/assert tipleri yalnız tests/tsconfig.json'da (types: ["node"]) vardır; ana tsconfig'te de derlensin diye ts-ignore.
// @ts-ignore
import test from 'node:test';
// @ts-ignore
import assert from 'node:assert/strict';
// @ts-ignore
import { readFileSync, readdirSync } from 'node:fs';
// @ts-ignore
import { fileURLToPath } from 'node:url';
import type { SaveData } from '../../../shared/types';
import { B, CARDS, CARD_MAP, DECK_SIZE, RARITY_ORDER, isSpell } from '../../../shared/rules/data';
import { armyTotal, checkArmy, checkDeck, checkDeckArmy } from '../../../shared/rules/army';
import { grantCard, owns, upgradeCheck } from '../../../shared/rules/cards';
import { newSave } from '../../../shared/save';
import { mulberry32, pick } from '../../../shared/rng';
import { MAX_TROOPS, attackTypeOf, isTroop } from './troop-api';
import {
  DEFAULT_VIEW, armyTotals, collectionRows, deckAdd, deckAuto, deckRemove, deckReplace, deckReport, doUpgrade, filterRows, foldTr,
  raidSpellToggle, reserveAuto, reserveStep, sortRows, summarize, troopCount, upgradeView, visibleRows, type OpResult,
} from './model';

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const troops = CARDS.filter(isTroop);
const spells = CARDS.filter(isSpell);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Her karta sahip, bol altın/özlü kayıt. */
function rich(): SaveData {
  const s = newSave(NOW);
  for (const c of CARDS) grantCard(s, c.id, 60);
  s.res.gold = 1e6; s.res.essence = 1e6;
  return s;
}

/** Her durumda geçerli olması gereken kurallar (düzenleme sırasında deste 8'den az olabilir). */
function invariants(s: SaveData, where = ''): void {
  const own = (id: string): boolean => owns(s, id);
  assert.ok(checkDeck(s.deck, own, false).ok, `deste geçerli olmalı ${where}`);
  assert.ok(s.deck.length <= DECK_SIZE, `deste ≤ ${DECK_SIZE} ${where}`);
  assert.ok(troopCount(s.deck) >= 1, `destede en az bir birlik ${where}`);
  assert.ok(checkArmy(s.army.reserve, own).ok, `ordu geçerli olmalı ${where}`);
  assert.ok(armyTotal(s.army.reserve) <= MAX_TROOPS, `ordu ≤ ${MAX_TROOPS} ${where}`);
  assert.ok(checkDeckArmy(s.deck, s.army.reserve).ok, `deste ve ordu uyumlu olmalı ${where}`);
  assert.equal(new Set(s.raidSpells).size, s.raidSpells.length, `baskın büyüleri tekrarsız ${where}`);
  assert.ok(s.raidSpells.length <= B.raid.spellSlots, `baskın yuvası sınırı ${where}`);
  for (const id of s.raidSpells) assert.ok(owns(s, id) && isSpell(CARD_MAP[id]), `baskın yuvasında sahip olunan büyü ${where}`);
}

test('veri: 10 birlik + 6 büyü beklenir ve saldırı türü iki değerden biridir', () => {
  assert.equal(troops.length + spells.length, CARDS.length);
  assert.ok(troops.length > 0 && spells.length > 0);
  for (const t of troops) assert.ok(attackTypeOf(t) === 'melee' || attackTypeOf(t) === 'ranged');
});

test('koleksiyon: her kart için satır; sahip olunmayan kilitli ve nasıl açılacağı yazılı', () => {
  const s = newSave(NOW);
  const rows = collectionRows(s);
  assert.equal(rows.length, CARDS.length);
  assert.equal(rows.filter(r => r.owned).length, B.starterCards.length);
  for (const r of rows) {
    assert.equal(r.inDeck, s.deck.includes(r.id));
    assert.equal(r.reserve, s.army.reserve[r.id] ?? 0);
    if (r.owned) assert.equal(r.lock, null);
    else assert.match(r.lock ?? '', /Bölge'de açılır|Sandıklardan çıkar/);
  }
  const t = summarize(s, rows);
  assert.equal(t.owned + rows.filter(r => !r.owned).length, t.total);
  assert.equal(t.troopsTotal + t.spellsTotal, t.total);
  assert.equal(t.deckCount, s.deck.length);
  assert.equal(t.armyTotal, armyTotal(s.army.reserve));
});

test('arama: Türkçe/ASCII ve büyük/küçük harf farkını yok sayar', () => {
  assert.equal(foldTr('İĞÜŞÖÇI âî'), 'igusoci ai');
  const rows = collectionRows(rich());
  for (const def of CARDS) {
    assert.equal(foldTr(def.name.toLocaleUpperCase('tr-TR')), foldTr(def.name));
    const found = filterRows(rows, { ...DEFAULT_VIEW, query: foldTr(def.name) });
    assert.ok(found.some(r => r.id === def.id), `${def.id} adıyla bulunmalı`);
  }
  assert.equal(filterRows(rows, { ...DEFAULT_VIEW, query: 'zzzzqqq' }).length, 0);
  // birden çok sözcük: hepsi eşleşmeli (VE)
  const one = CARDS[0];
  assert.equal(filterRows(rows, { ...DEFAULT_VIEW, query: `${one.name} zzzzqqq` }).length, 0);
});

test('filtre: tür, nadirlik, geliştirilebilir ve arama birlikte çalışır', () => {
  const s = rich();
  const rows = collectionRows(s);
  assert.ok(filterRows(rows, { ...DEFAULT_VIEW, kind: 'troop' }).every(r => r.troop));
  assert.ok(filterRows(rows, { ...DEFAULT_VIEW, kind: 'spell' }).every(r => !r.troop));
  assert.equal(filterRows(rows, { ...DEFAULT_VIEW, kind: 'troop' }).length + filterRows(rows, { ...DEFAULT_VIEW, kind: 'spell' }).length, rows.length);
  for (const rarity of RARITY_ORDER) {
    const f = filterRows(rows, { ...DEFAULT_VIEW, rarity });
    assert.equal(f.length, rows.filter(r => r.def.rarity === rarity).length);
    assert.ok(f.every(r => r.def.rarity === rarity));
  }
  const combo = filterRows(rows, { ...DEFAULT_VIEW, kind: 'spell', rarity: spells[0].rarity });
  assert.ok(combo.every(r => !r.troop && r.def.rarity === spells[0].rarity) && combo.some(r => r.id === spells[0].id));

  // geliştirilebilir: yalnızca upgradeCheck.ok olanlar
  const f = newSave(NOW);
  const id = troops[0].id;
  f.cards[id] = { lv: 1, n: 999 }; f.res.gold = 999999;
  const ups = filterRows(collectionRows(f), { ...DEFAULT_VIEW, upgradable: true });
  assert.ok(ups.some(r => r.id === id));
  assert.ok(ups.every(r => upgradeCheck(f, r.id).ok));
});

test('sıralama: sahip olunmayanlar sonda; seviye azalan; ad Türkçe sıralı; enerji artan; yeni = son keşfedilen önce', () => {
  const s = newSave(NOW);
  const owned = troops[0].id;
  s.cards[owned] = { lv: 3, n: 0 };
  const extra = CARDS.find(c => !s.cards[c.id])!;      // başlangıçta olmayan bir kart
  grantCard(s, extra.id, 1);                           // en son keşfedilen
  const rows = collectionRows(s);

  for (const key of ['level', 'rarity', 'name', 'new', 'cost'] as const) {
    const out = sortRows(rows, key);
    assert.equal(out.length, rows.length, `${key}: kayıp yok`);
    const firstLocked = out.findIndex(r => !r.owned);
    assert.ok(out.slice(firstLocked < 0 ? out.length : firstLocked).every(r => !r.owned), `${key}: kilitliler sonda`);
  }
  const byLevel = sortRows(rows, 'level').filter(r => r.owned);
  for (let i = 1; i < byLevel.length; i++) assert.ok(byLevel[i - 1].level >= byLevel[i].level);
  assert.equal(byLevel[0].id, owned);

  const byName = sortRows(rows, 'name').filter(r => r.owned).map(r => r.def.name);
  assert.deepEqual(byName, byName.slice().sort((a, b) => a.localeCompare(b, 'tr')));

  const byCost = sortRows(rows, 'cost').filter(r => r.owned);
  for (let i = 1; i < byCost.length; i++) assert.ok(byCost[i - 1].def.cost <= byCost[i].def.cost);

  assert.equal(sortRows(rows, 'new').filter(r => r.owned)[0].id, extra.id);
  const byRarity = sortRows(rows, 'rarity').filter(r => r.owned);
  for (let i = 1; i < byRarity.length; i++) assert.ok(RARITY_ORDER.indexOf(byRarity[i - 1].def.rarity) >= RARITY_ORDER.indexOf(byRarity[i].def.rarity));

  // visibleRows = filtre + sıralama
  const v = visibleRows(rows, { ...DEFAULT_VIEW, kind: 'troop', sort: 'name' });
  assert.ok(v.every(r => r.troop));
});

test('rapor: başlangıç destesi geçerli; eksik deste neden-açıklamayla bildirilir', () => {
  const s = newSave(NOW);
  const ok = deckReport(s);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.issues, []);
  assert.equal(ok.count, DECK_SIZE);
  assert.equal(ok.troops + ok.spells, ok.count);
  assert.ok(ok.avgCost > 0);

  const spell = s.deck.find(id => isSpell(CARD_MAP[id]))!;
  assert.equal(deckRemove(s, spell).ok, true);
  const rep = deckReport(s);
  assert.equal(rep.deckOk, false);
  assert.equal(rep.ok, false);
  assert.ok(rep.issues.some(i => i.code === 'deck-short' && i.text.includes(`${DECK_SIZE - 1}/${DECK_SIZE}`)));

  // ordu boşta hakkı: 10'dan az birlik = engel değil, ipucu
  const t = newSave(NOW);
  const biggest = Object.keys(t.army.reserve).sort((a, b) => t.army.reserve[b] - t.army.reserve[a])[0];
  t.army.reserve[biggest]--;
  const r2 = deckReport(t);
  assert.equal(r2.ok, true);
  assert.equal(r2.free, 1);
  assert.ok(r2.hints.some(h => h.code === 'army-free'));
});

test('rapor tutarlılığı: ok olmayan her durumda en az bir açıklama, ok olanda hiçbiri', () => {
  const rng = mulberry32(7);
  const ids = CARDS.map(c => c.id);
  for (let i = 0; i < 400; i++) {
    const s = rich();
    s.deck = Array.from({ length: Math.floor(rng() * 11) }, () => pick(rng, ids));
    s.army.reserve = {};
    for (let k = 0; k < Math.floor(rng() * 6); k++) s.army.reserve[pick(rng, ids)] = Math.floor(rng() * 6) - 1;
    const rep = deckReport(s);
    if (rep.ok) assert.deepEqual(rep.issues, [], 'geçerliyse açıklama olmamalı');
    else assert.ok(rep.issues.length > 0, `geçersiz durum açıklanmalı: ${JSON.stringify([s.deck, s.army.reserve])}`);
    for (const it of rep.issues) assert.ok(it.text.length > 0);
  }
});

test('deste: ekle/çıkar/değiştir kuralları ve başarısızlıkta kayıt değişmez', () => {
  const s = rich();
  s.deck = []; s.army.reserve = {};
  const [t1, t2, t3] = troops, [sp1] = spells;
  for (const id of [t1.id, t2.id, sp1.id]) assert.equal(deckAdd(s, id).ok, true);
  invariants(s, 'üç kart');
  assert.equal(s.deck.length, 3);
  assert.ok(s.army.reserve[t1.id] >= 1 && s.army.reserve[t2.id] >= 1);

  const frozen = clone(s);
  for (const [r, code] of [
    [deckAdd(s, t1.id), 'dup'], [deckAdd(s, 'bilinmeyen-kart'), 'unknown'],
    [deckRemove(s, t3.id), 'absent'], [deckReplace(s, t1.id, t1.id), 'noop'], [deckReplace(s, t1.id, t2.id), 'dup'],
  ] as [OpResult, string][]) {
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, code);
  }
  assert.deepEqual(s, frozen, 'başarısız işlemler kaydı değiştirmemeli');

  // sahip olunmayan kart eklenemez
  const poor = newSave(NOW);
  const locked = CARDS.find(c => !owns(poor, c.id))!;
  const pr = deckAdd(poor, locked.id);
  assert.equal(pr.ok, false);
  if (!pr.ok) assert.equal(pr.code, 'unowned');

  // dolu deste
  const full = newSave(NOW);
  const spare = CARDS.find(c => owns(full, c.id) && !full.deck.includes(c.id))!;
  const fr = deckAdd(full, spare.id);
  assert.equal(fr.ok, false);
  if (!fr.ok) { assert.equal(fr.code, 'full'); assert.match(fr.msg, new RegExp(`${DECK_SIZE}/${DECK_SIZE}`)); }
});

test('deste: yuva sırası korunur; birlik→birlik değişiminde ordu adedi devralınır; birlik→büyü adedi boşa çıkar', () => {
  const s = newSave(NOW);
  const slot = s.deck.findIndex(id => isTroop(CARD_MAP[id]));
  const out = s.deck[slot];
  const n = s.army.reserve[out];
  const inc = troops.find(t => owns(s, t.id) && !s.deck.includes(t.id));
  // başlangıç kartları dışında birlik yoksa elle ver
  const incoming = inc ?? (() => { const x = troops.find(t => !s.deck.includes(t.id))!; grantCard(s, x.id, 1); return x; })();
  const total0 = armyTotal(s.army.reserve);
  assert.equal(deckReplace(s, out, incoming.id).ok, true);
  assert.equal(s.deck[slot], incoming.id, 'aynı yuva');
  assert.equal(s.army.reserve[incoming.id], n, 'adet devralındı');
  assert.equal(s.army.reserve[out], undefined);
  assert.equal(armyTotal(s.army.reserve), total0);
  invariants(s, 'birlik→birlik');

  // birlik → büyü: adet boşa çıkar (toplam azalır) ama kural bozulmaz
  const t2 = newSave(NOW);
  const spellOut = spells.find(sp => owns(t2, sp.id) && !t2.deck.includes(sp.id));
  if (spellOut) {
    const troopOut = t2.deck.find(id => isTroop(CARD_MAP[id]))!;
    const cnt = t2.army.reserve[troopOut];
    assert.equal(deckReplace(t2, troopOut, spellOut.id).ok, true);
    assert.equal(armyTotal(t2.army.reserve), armyTotal(newSave(NOW).army.reserve) - cnt);
    invariants(t2, 'birlik→büyü');
  }

  // büyü → birlik: yeni birlik en az 1 adet alır, tavan aşılmaz
  const t3 = newSave(NOW);
  const spellIn = t3.deck.find(id => isSpell(CARD_MAP[id]))!;
  const troopNew = troops.find(t => !t3.deck.includes(t.id))!;
  grantCard(t3, troopNew.id, 1);
  assert.equal(deckReplace(t3, spellIn, troopNew.id).ok, true);
  assert.ok(t3.army.reserve[troopNew.id] >= 1);
  assert.ok(armyTotal(t3.army.reserve) <= MAX_TROOPS);
  invariants(t3, 'büyü→birlik');
});

test('deste: son birlik çıkarılamaz / büyüyle değiştirilemez', () => {
  const s = rich();
  s.deck = [troops[0].id, spells[0].id, spells[1].id]; s.army.reserve = { [troops[0].id]: 4 };
  for (const r of [deckRemove(s, troops[0].id), deckReplace(s, troops[0].id, spells[2].id)]) {
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, 'last-troop');
  }
  invariants(s, 'son birlik');
  // büyüyü çıkarmak serbest
  assert.equal(deckRemove(s, spells[0].id).ok, true);
});

test('ordu: + / − sınırları, mesajlar ve otomatik dağıtım', () => {
  const s = newSave(NOW);
  // tavan: başlangıç ordusu 10/10
  const t = s.deck.find(id => isTroop(CARD_MAP[id]))!;
  const cap = reserveStep(s, t, 1);
  assert.equal(armyTotal(s.army.reserve), MAX_TROOPS);
  assert.equal(cap.ok, false);
  if (!cap.ok) { assert.equal(cap.code, 'cap'); assert.match(cap.msg, new RegExp(`${MAX_TROOPS}/${MAX_TROOPS}`)); }

  // alt sınır: destedeki her birlikten ≥1
  const single = Object.keys(s.army.reserve).find(id => s.army.reserve[id] === 1)!;
  const min = reserveStep(s, single, -1);
  assert.equal(min.ok, false);
  if (!min.ok) assert.equal(min.code, 'min');

  // −1 sonra +1 geri alır
  const many = Object.keys(s.army.reserve).find(id => s.army.reserve[id] > 1)!;
  const before = s.army.reserve[many];
  assert.equal(reserveStep(s, many, -1).ok, true);
  assert.equal(s.army.reserve[many], before - 1);
  assert.equal(reserveStep(s, many, 1).ok, true);
  assert.equal(s.army.reserve[many], before);

  // büyü / destede olmayan birlik
  const sp = reserveStep(s, spells[0].id, 1);
  assert.equal(sp.ok, false);
  if (!sp.ok) assert.equal(sp.code, 'not-troop');
  const out = troops.find(x => !s.deck.includes(x.id))!;
  const nd = reserveStep(s, out.id, 1);
  assert.equal(nd.ok, false);
  if (!nd.ok) assert.equal(nd.code, 'not-in-deck');

  // otomatik dağıtım: toplam tavana tamamlanır, her deste birliğinden ≥1
  s.army.reserve = Object.fromEntries(Object.keys(s.army.reserve).map(id => [id, 1]));
  assert.equal(reserveAuto(s).ok, true);
  assert.equal(armyTotal(s.army.reserve), MAX_TROOPS);
  invariants(s, 'otomatik dağıt');
});

test('ordu özeti: toplam can ve saniye başı hasar sıfırdan büyük ve adetle orantılı', () => {
  const s = newSave(NOW);
  const a = armyTotals(s);
  assert.ok(a.hp > 0 && a.dps > 0);
  const id = Object.keys(s.army.reserve)[0];
  const s2 = clone(s); s2.army.reserve[id] += 1;
  assert.ok(armyTotals(s2).hp > a.hp);
});

test('baskın büyü yuvaları: tekrarsız, sahip olunan büyü, en çok yuva sayısı', () => {
  const s = rich();
  s.raidSpells = [];
  for (const sp of spells.slice(0, B.raid.spellSlots)) assert.equal(raidSpellToggle(s, sp.id).ok, true);
  assert.equal(s.raidSpells.length, B.raid.spellSlots);
  const over = raidSpellToggle(s, spells[B.raid.spellSlots]?.id ?? spells[0].id);
  if (spells.length > B.raid.spellSlots) { assert.equal(over.ok, false); if (!over.ok) assert.equal(over.code, 'slots'); }
  assert.equal(raidSpellToggle(s, spells[0].id).ok, true);           // çıkarır
  assert.ok(!s.raidSpells.includes(spells[0].id));
  const tr = raidSpellToggle(s, troops[0].id);
  assert.equal(tr.ok, false);
  if (!tr.ok) assert.equal(tr.code, 'not-spell');
  const poor = newSave(NOW); poor.raidSpells = [];
  const lockedSpell = spells.find(sp => !owns(poor, sp.id));
  if (lockedSpell) { const r = raidSpellToggle(poor, lockedSpell.id); assert.equal(r.ok, false); if (!r.ok) assert.equal(r.code, 'unowned'); }
  invariants(s, 'baskın');
});

test('otomatik tamamla: eksik deste shared onarımıyla tamamlanır; dolu deste değişmez', () => {
  const s = newSave(NOW);
  const spell = s.deck.find(id => isSpell(CARD_MAP[id]))!;
  deckRemove(s, spell);
  assert.equal(deckReport(s).deckOk, false);
  assert.equal(deckAuto(s).ok, true);
  assert.equal(deckReport(s).ok, true);
  const again = deckAuto(s);
  assert.equal(again.ok, false);
});

test('yükseltme: görünüm engelleri, başarı, görev olayı; başarısızlıkta kayıt değişmez', () => {
  const t = troops[0], sp = spells.find(x => x.spell.fx !== 'haste')!;
  const s = newSave(NOW);

  // sahip değil
  const unowned = CARDS.find(c => !owns(s, c.id))!;
  const v0 = upgradeView(s, unowned.id);
  assert.equal(v0.owned, false); assert.equal(v0.ready, false); assert.ok(v0.blockers.length === 1);

  // kopya eksik
  s.cards[t.id] = { lv: 1, n: 0 };
  const v1 = upgradeView(s, t.id);
  assert.equal(v1.ready, false); assert.equal(v1.copiesOk, false);
  assert.ok(v1.blockers.some(b => b.includes('kopya')));
  const snap = clone(s);
  const bad = doUpgrade(s, t.id);
  assert.equal(bad.ok, false); assert.deepEqual(s, snap, 'başarısız yükseltme kaydı değiştirmemeli');

  // altın eksik
  s.cards[t.id] = { lv: 1, n: v1.need }; s.res.gold = 0;
  const v2 = upgradeView(s, t.id);
  assert.equal(v2.copiesOk, true); assert.equal(v2.goldOk, false);
  assert.ok(v2.blockers.some(b => b.includes('altın')));

  // hazır → başarı
  s.res.gold = v2.gold + 5;
  const quest = B.quests.find(q => q.event === 'cardUpgrade');
  if (quest) s.quests.list.push({ id: quest.id, progress: 0, claimed: false });
  const v3 = upgradeView(s, t.id);
  assert.equal(v3.ready, true); assert.deepEqual(v3.blockers, []);
  assert.ok(v3.diffs.length === 2 && v3.diffs.every(d => d.to > d.from), 'sonraki seviye daha güçlü');
  const goldBefore = s.res.gold;
  const ok = doUpgrade(s, t.id);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.toLevel, 2);
  assert.equal(s.cards[t.id].lv, 2);
  assert.equal(s.cards[t.id].n, 0);
  assert.equal(s.res.gold, goldBefore - v3.gold);
  if (quest) assert.equal(s.quests.list.find(q => q.id === quest.id)!.progress, 1, 'cardUpgrade görevi ilerlemeli');

  // büyü: öz harcar, altın değil
  s.cards[sp.id] = { lv: 1, n: 999 }; s.res.essence = 99999; const gold1 = s.res.gold;
  const sv = upgradeView(s, sp.id);
  assert.ok(sv.ready && sv.essence > 0 && sv.gold === 0);
  assert.ok(sv.diffs.length === 1 && sv.diffs[0].to > sv.diffs[0].from);
  assert.equal(doUpgrade(s, sp.id).ok, true);
  assert.equal(s.res.gold, gold1);

  // en yüksek seviye
  s.cards[t.id] = { lv: B.maxCardLevel ?? 99, n: 5 };
  const top = upgradeView(s, t.id);
  assert.equal(top.maxed, true); assert.equal(top.ready, false);
});

test('rastgele işlem yürüyüşü: değişmezler korunur, başarısız işlem kaydı değiştirmez, mesaj hep dolu', () => {
  const rng = mulberry32(20261212);
  const s = rich();
  const ids = CARDS.map(c => c.id);
  const seen = { ok: 0, fail: 0 };
  for (let i = 0; i < 4000; i++) {
    const before = JSON.stringify(s);
    const a = pick(rng, ids), b = pick(rng, ids), op = Math.floor(rng() * 9);
    let r: OpResult;
    switch (op) {
      case 0: r = deckAdd(s, a); break;
      case 1: r = deckRemove(s, a); break;
      case 2: r = deckReplace(s, pick(rng, s.deck), b); break;
      case 3: r = reserveStep(s, a, 1); break;
      case 4: r = reserveStep(s, a, -1); break;
      case 5: r = reserveAuto(s); break;
      case 6: r = raidSpellToggle(s, a); break;
      case 7: r = deckAuto(s); break;
      default: r = deckRemove(s, pick(rng, s.deck)); break;
    }
    assert.ok(r.msg.length > 3, 'her işlem Türkçe bir mesaj döndürmeli');
    if (r.ok) seen.ok++; else { seen.fail++; assert.equal(JSON.stringify(s), before, `başarısız işlem (${op}) kaydı değiştirmemeli: ${r.msg}`); }
    invariants(s, `adım ${i} işlem ${op}`);
    const rep = deckReport(s);
    assert.equal(rep.ok, s.deck.length === DECK_SIZE, 'tam deste + uyumlu ordu = hazır');
  }
  assert.ok(seen.ok > 500 && seen.fail > 500, `iki yol da denenmeli ${JSON.stringify(seen)}`);
});

test('ekran kaynağı temiz: hayvan/çiftlik terimi, eski kimlik, Math.random ve innerHTML yok', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  const files = (readdirSync(dir) as string[]).filter(f => /\.(ts|css)$/.test(f) && f !== 'cards.test.ts');
  assert.ok(files.length >= 5, 'ekran dosyaları bulunmalı');
  const bad = /\b(goat|pig|cow|chicken|sheep|duck|zebra|horse|fox|bear)\b|hayvan|çiftlik|ciftlik|çiftçi|tarla|ahır|\b(keçi|domuz|inek|tavuk|koyun|ördek|tilki)|farm|animal/i;
  for (const f of files) {
    const src = readFileSync(dir + f, 'utf8') as string;
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
    if (f === 'troop-api.ts') {
      // geçici köprü: yalnızca import satırlarında eski KOD adları (isAnimal…) bulunabilir; dize değerlerinde asla
      const strings = code.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? [];
      for (const lit of strings) assert.doesNotMatch(lit, bad, `${f}: ${lit}`);
      continue;
    }
    const text = f.endsWith('.css') ? code : (code.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? []).join('\n');
    assert.doesNotMatch(text, bad, `${f}: yasak terim`);
    assert.doesNotMatch(code, /Math\.random|innerHTML|outerHTML|insertAdjacentHTML|document\.write/, `${f}: güvensiz/rastgele çağrı`);
  }
});
