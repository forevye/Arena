import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmNewSave, exportSave, getRawBackup, getSaveBlock, importSave, init, persistNow, resetSave, update } from '../src/app/store';
import { newSave } from '../shared/save';

const mem = new Map<string, string>();
const fail = { backup: false, read: false };
const storage = {
  getItem: (k: string) => { if (fail.read) throw new Error('SecurityError'); return mem.get(k) ?? null; },
  setItem: (k: string, v: string) => { if (fail.backup && k.startsWith('cc2.bak')) throw new Error('quota'); mem.set(k, v); },
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
const define = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define('localStorage', storage);
define('window', { addEventListener() {}, setTimeout: () => 1 });
define('document', { addEventListener() {}, hidden: false });

function open(entries: Record<string, string> = {}) {
  mem.clear(); fail.backup = fail.read = false;
  for (const [k, v] of Object.entries(entries)) mem.set(k, v);
  return init();
}
const backups = () => [...mem.keys()].filter(k => k.startsWith('cc2.bak'));
const needsMigration = () => { const s: any = newSave(1); delete s.contentRev; s.cards = { goat: { lv: 4, n: 2 } }; return JSON.stringify(s); };

test('bozuk ve gelecek sürüm kayıt: cc2 baytları değişmez, dışa aktarım boş', () => {
  for (const [raw, status] of [['{bozuk', 'corrupt'], ['{"v":2}', 'corrupt'], [JSON.stringify({ ...newSave(1), contentRev: 3 }), 'future']]) {
    assert.equal(open({ cc2: raw, cc: '{"gold":1}' }).blocked, status);
    update(s => { s.res.gold += 1; });
    persistNow(); resetSave();
    assert.equal(mem.get('cc2'), raw);
    assert.equal(mem.get('cc2.bak'), raw);
    assert.equal(getRawBackup(), raw);
    assert.equal(exportSave(), '');
    assert.equal(importSave(JSON.stringify(newSave(1))).ok, false);
    init();
    assert.deepEqual(backups(), ['cc2.bak'], 'aynı kayıt ikinci kez yedeklenmez');
  }
});

test('yeni kayıt yalnızca onayla oluşur; mevcut yedek ezilmez', () => {
  assert.equal(open({ cc2: '{bozuk', 'cc2.bak': 'eski yedek' }).blocked, 'corrupt');
  assert.equal(mem.get('cc2'), '{bozuk');
  assert.equal(confirmNewSave().ok, true);
  assert.equal(getSaveBlock(), null);
  assert.equal(JSON.parse(mem.get('cc2')!).contentRev, 2);
  assert.equal(mem.get('cc2.bak'), 'eski yedek');
  assert.ok(backups().some(k => mem.get(k) === '{bozuk'));
  assert.equal(confirmNewSave().ok, false);
});

test('yedek yazılamazsa ya da depo okunamazsa kayda dokunulmaz', () => {
  const raw = needsMigration();
  mem.clear(); mem.set('cc2', raw); fail.backup = true; fail.read = false;
  assert.equal(init().blocked, 'backup-failed');
  persistNow();
  assert.equal(mem.get('cc2'), raw);
  assert.equal(confirmNewSave().ok, false);
  mem.clear(); mem.set('cc2', raw); fail.backup = false; fail.read = true;
  assert.equal(init().blocked, 'unreadable');
  fail.read = false;
  assert.equal(mem.get('cc2'), raw);
});

test('göç öncesi ham kayıt yedeklenir; v0.1 ve ilk açılış', () => {
  const raw = needsMigration();
  assert.equal(open({ cc2: raw }).blocked, null);
  assert.equal(mem.get('cc2.bak'), raw);
  const saved = JSON.parse(mem.get('cc2')!);
  assert.equal(saved.contentRev, 2);
  assert.equal(saved.cards.dreadguard.lv, 4);
  assert.equal(saved.cards.goat, undefined);
  init();
  assert.deepEqual(backups(), ['cc2.bak'], 'göç etmiş kayıt yeniden yedeklenmez');

  assert.equal(open({ cc: '{"gold":900,"army":{"pig":2}}' }).isNew, false);
  assert.equal(mem.get('cc2.bak'), '{"gold":900,"army":{"pig":2}}');
  assert.equal(JSON.parse(mem.get('cc2')!).res.gold, 900);

  const fresh = open();
  assert.deepEqual(fresh, { isNew: true, blocked: null });
  assert.ok(mem.get('cc2'));
});

test('importSave bozuk/gelecek girdiyi reddeder, mevcut kayıt değişmez', () => {
  open();
  const before = mem.get('cc2');
  for (const text of ['{', '{"v":3}', '{"v":2}', JSON.stringify({ ...newSave(1), contentRev: 9 })]) assert.equal(importSave(text).ok, false);
  assert.equal(mem.get('cc2'), before);
  assert.equal(importSave(needsMigration()).ok, true);
  assert.equal(JSON.parse(mem.get('cc2')!).cards.dreadguard.lv, 4);
});
