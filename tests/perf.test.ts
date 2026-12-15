// Akıcılık bekçisi ve bulut eşitleme kuralları (saf, DOM'suz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERF, perfTier, reportFrame, resetPerf, resolveQuality } from '../src/app/perf';
import { SYNC, backoffMs, nextDelayMs, payloadSig } from '../src/app/sync-policy';

/** `n` saniye boyunca `ms` süreli kare besler; saati ilerletir. */
function feed(ms: number, seconds: number, t0: number): number {
  let t = t0;
  for (let i = 0, n = Math.round(seconds * 1000 / ms); i < n; i++) { t += ms; reportFrame(ms, t); }
  return t;
}

test('perf: yavaş kareler kaliteyi kademeli düşürür, bekleme süresi titreşimi önler', () => {
  resetPerf('high');
  let t = feed(45, 6, 0);              // ~22 fps
  assert.equal(perfTier(), 'medium', 'üç kötü değerlendirmeden sonra bir kademe');
  t = feed(45, 3, t);
  assert.equal(perfTier(), 'medium', 'bekleme süresi dolmadan ikinci düşüş yok');
  feed(45, 12, t);
  assert.equal(perfTier(), 'low');
});

test('perf: akıcı kareler kaliteyi yükseltir; ayar elle seçiliyse bekçi karışmaz', () => {
  resetPerf('low');
  const t = feed(8, 30, 0);            // ~120 fps
  assert.equal(perfTier(), 'high');
  assert.equal(resolveQuality('low'), 'low');
  assert.equal(resolveQuality('medium'), 'medium');
  assert.equal(resolveQuality('auto'), 'high');
  assert.equal(resolveQuality(undefined), 'high');
  void t;
});

test('perf: uzun kareler (sekme değişimi) ölçüme girmez ve bozuk girdiler yok sayılır', () => {
  resetPerf('medium');
  for (let i = 0; i < 50; i++) reportFrame(PERF.ignoreOverMs + 500, i * 1000);
  reportFrame(NaN, 1); reportFrame(-5, 2); reportFrame(0, 3);
  assert.equal(perfTier(), 'medium');
});

test('sync: parmak izi lastSeen farkını yok sayar, gerçek değişikliği yakalar', () => {
  const a = JSON.stringify({ v: 2, lastSeen: 1000, res: { gold: 5 } });
  const b = JSON.stringify({ v: 2, lastSeen: 99999, res: { gold: 5 } });
  const c = JSON.stringify({ v: 2, lastSeen: 1000, res: { gold: 6 } });
  assert.equal(payloadSig(a), payloadSig(b));
  assert.notEqual(payloadSig(a), payloadSig(c));
});

test('sync: üstel geri çekilme tavanlıdır; gecikme en kısa aralığı ve hata beklemesini birlikte gözetir', () => {
  assert.equal(backoffMs(0), 0);
  assert.equal(backoffMs(1), SYNC.backoffBaseMs);
  assert.equal(backoffMs(2), SYNC.backoffBaseMs * 2);
  assert.equal(backoffMs(50), SYNC.backoffMaxMs);
  assert.equal(nextDelayMs(100_000, 0, 0), SYNC.debounceMs);
  assert.equal(nextDelayMs(100_000, 99_000, 0), 99_000 + SYNC.minGapMs - 100_000);
  assert.equal(nextDelayMs(100_000, 0, 3), backoffMs(3));
});

/* ── loop(): ilk kare zaman damgası erken gelebilir; kare hatası döngüyü öldürmemeli ── */
import { loop } from '../src/ui/dom';
test('loop: eksi dt/t üretmez, fn hata verse de sonraki kareyi planlar, durdurulunca durur', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  const queue = new Map<number, (t: number) => void>(); let id = 0;
  g.requestAnimationFrame = (cb: (t: number) => void) => { queue.set(++id, cb); return id; };
  g.cancelAnimationFrame = (n: number) => { queue.delete(n); };
  const run = (t: number): void => { const [[k, cb]] = [...queue]; queue.delete(k); cb(t); };
  const seen: { dt: number; t: number }[] = [];
  let first = true;
  const origErr = console.error; console.error = () => {};
  try {
    const stop = loop((dt, t) => { seen.push({ dt, t }); if (first) { first = false; throw new Error('tek seferlik'); } });
    run(performance.now() - 50);      // rAF zaman damgası, döngü kurulumundan ÖNCE
    assert.equal(queue.size, 1, 'hata sonrası bile sonraki kare planlı');
    run(performance.now() + 16); run(performance.now() + 5000);
    assert.equal(seen.length, 3);
    for (const s of seen) { assert.ok(s.dt >= 0 && s.dt <= 0.1, `dt=${s.dt}`); assert.ok(s.t >= 0, `t=${s.t}`); }
    stop(); assert.equal(queue.size, 0);
  } finally { console.error = origErr; delete g.requestAnimationFrame; delete g.cancelAnimationFrame; }
});
