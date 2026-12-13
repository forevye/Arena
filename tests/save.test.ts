import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEGACY_CARD_IDS, SaveBlockedError, inspectSave, migrateContentIds, newSave, normalizeSave, parseSave } from '../shared/save';
import { CARD_MAP, TROOPS } from '../shared/rules/data';

const OLD = Object.keys(LEGACY_CARD_IDS);
function oldSave(): any {
  const s: any = newSave(1000);
  delete s.contentRev;
  s.cards = Object.fromEntries(OLD.map((id, i) => [id, { lv: 1 + (i % 5), n: i }]));
  s.cards.heal = { lv: 2, n: 4 };
  s.cards.lightning = { lv: 1, n: 0 };
  s.army = { reserve: { goat: 3, pig: 2, cow: 1, chicken: 2, sheep: 1, duck: 1 } };
  s.deck = ['goat', 'pig', 'cow', 'chicken', 'sheep', 'duck', 'heal', 'lightning'];
  s.raidSpells = ['lightning', 'heal'];
  s.profile.avatar = 'bear';
  s.clan.requestCard = 'fox';
  s.raid.opponents = [{ id: 'f1', botId: 'usta', name: 'B', avatar: 'bear', seed: 1, power: 2, trophies: 5 }];
  s.res = { gold: 999, gems: 77, essence: 33, trophies: 210, bestTrophies: 300 };
  s.stats.wins = 12;
  return s;
}

test('eski kayıt: 10 kimlik, varlık ve ilerleme kayıpsız taşınır', () => {
  const raw = oldSave(), before = JSON.stringify(raw);
  assert.equal(inspectSave(raw), 'ok');
  const s = normalizeSave(raw, 2000);
  assert.equal(JSON.stringify(raw), before, 'girdi değişmemeli');
  assert.equal(s.contentRev, 2);
  assert.equal(TROOPS.length, OLD.length);
  OLD.forEach((id, i) => assert.deepEqual(s.cards[LEGACY_CARD_IDS[id]], { lv: 1 + (i % 5), n: i }, id));
  assert.deepEqual(s.res, { gold: 999, gems: 77, essence: 33, trophies: 210, bestTrophies: 300 });
  assert.equal(s.stats.wins, 12);
  assert.deepEqual(s.deck, ['dreadguard', 'sigil_mage', 'oathknight', 'veilarcher', 'bonecaller', 'plaguealchemist', 'heal', 'lightning']);
  assert.deepEqual(s.army.reserve, { dreadguard: 3, sigil_mage: 2, oathknight: 1, veilarcher: 2, bonecaller: 1, plaguealchemist: 1 });
  assert.equal(s.profile.avatar, 'obsidiangolem');
  assert.equal(s.clan.requestCard, 'shadeassassin');
  assert.equal(s.raid.opponents[0].avatar, 'obsidiangolem');
  assert.ok(!OLD.some(id => Object.hasOwn(s.cards, id) || s.deck.includes(id)));
});

test('karma kayıt birleşir; göç idempotenttir', () => {
  const raw = oldSave();
  raw.cards.dreadguard = { lv: 6, n: 5 };
  raw.army.reserve.dreadguard = 9;
  const once = migrateContentIds(raw) as any;
  assert.deepEqual(once.cards.dreadguard, { lv: 6, n: 5 });
  assert.equal(once.army.reserve.dreadguard, 10);
  assert.deepEqual(migrateContentIds(once), once);
});

test('tanınmayan kartlar legacyCards içinde saklanır, tanınınca geri döner', () => {
  const raw: any = newSave(1);
  raw.cards.mystery = { lv: 3, n: 9 };
  raw.cards.__proto__x = { lv: 1, n: 1 };
  raw.deck[0] = 'mystery';
  raw.profile.avatar = 'mystery';
  const s = normalizeSave(raw, 2);
  assert.deepEqual(s.legacyCards?.mystery, { lv: 3, n: 9 });
  assert.ok(!s.deck.includes('mystery') && s.profile.avatar === 'dreadguard');
  const again = normalizeSave(JSON.parse(JSON.stringify(s)), 2);
  assert.deepEqual(again.legacyCards, s.legacyCards);
  // Sonraki sürümde eşlemesi olan kimlik geri kazanılır, iki kez sayılmaz.
  const later: any = { ...JSON.parse(JSON.stringify(s)), legacyCards: { goat: { lv: 7, n: 4 } } };
  later.cards.dreadguard = { lv: 2, n: 1 };
  const back = normalizeSave(later, 3);
  assert.deepEqual(back.cards.dreadguard, { lv: 7, n: 5 });
  assert.equal(back.legacyCards, undefined);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(back)), 4).cards.dreadguard, { lv: 7, n: 5 });
});

test('v0.1 kaydı göç eder; bozuk ve gelecek sürüm reddedilir', () => {
  const s = normalizeSave({ gold: 5000, army: { goat: 4, bear: 2 } }, 1);
  assert.equal(s.res.gold, 5000);
  assert.ok(s.cards.dreadguard && s.cards.obsidiangolem);
  assert.equal(s.army.reserve.dreadguard > 0, true);
  assert.ok(Object.keys(s.army.reserve).every(id => Object.hasOwn(CARD_MAP, id)));
  assert.equal(inspectSave({ ...newSave(1), v: 3 }), 'future');
  assert.equal(inspectSave({ ...newSave(1), farm: { buildings: [] } }), 'corrupt');
  assert.equal(inspectSave({ foo: 1 }), 'corrupt');
  assert.throws(() => normalizeSave({ ...newSave(1), contentRev: 3 }, 2), SaveBlockedError);
  assert.equal(parseSave('{bozuk', 1), null);
  assert.equal(parseSave(JSON.stringify({ ...newSave(1), v: 9 }), 1), null);
});

test('yükle → kaydet → yükle eşitliği', () => {
  const first = normalizeSave(oldSave(), 2000);
  const second = normalizeSave(JSON.parse(JSON.stringify(first)), 2000);
  assert.deepEqual(second, first);
});
