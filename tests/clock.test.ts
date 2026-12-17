// Güvenilir oyun saati: geri sarma, ileri sıçrama, çevrimdışı tavan, sunucu kalibrasyonu ve tarayıcı bağlantısı.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../shared/rng';
import { CLOCK_TOLERANCE_MS, OFFLINE_CREDIT_MS, SERVER_TOLERANCE_MS, cleanClock, freshClock, readClock, type ClockState } from '../shared/rules/clock';
import { clockNow, initClock, lastClockEvent, noteServerTime, pulseClock, resetClockForTests, resumeClock, serverEstimate } from '../src/app/clock';
import { handle, type Env } from '../server/index';
import { createNetClient } from '../src/net/client';

const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const H = 3_600_000;
const prev: ClockState = { t: T0, w: T0 };

test('ilk okuma: kayıt yoksa cihaz saatiyle, sunucu saati varsa onunla başlar', () => {
  assert.deepEqual(readClock(null, { wall: T0, mono: null }).state, { t: T0, w: T0 });
  assert.deepEqual(readClock(null, { wall: T0, mono: null, server: T0 - 5 * H }).state, { t: T0 - 5 * H, w: T0 });
  assert.deepEqual(freshClock(T0), { t: T0, w: T0 });
});

test('aynı oturum: oyun zamanı yalnızca monoton saatle ilerler; cihaz saatinin ileri sıçraması sayılmaz', () => {
  const r = readClock(prev, { wall: T0 + 5 * H, mono: 1000 });
  assert.equal(r.state.t, T0 + 1000);
  assert.equal(r.state.w, T0 + 5 * H);
  assert.equal(r.event, 'jump');
  assert.equal(r.ignoredMs, 5 * H - 1000);
});

test('aynı oturum: cihaz saati geri alınırsa zaman geri gitmez, monoton saatle devam eder', () => {
  const r = readClock(prev, { wall: T0 - 2 * H, mono: 1000 });
  assert.equal(r.state.t, T0 + 1000);
  assert.equal(r.event, 'rewind');
  const r2 = readClock(r.state, { wall: T0 - 2 * H + 1000, mono: 1000 });
  assert.equal(r2.state.t, T0 + 2000);
  assert.equal(r2.event, 'ok');
});

test('aynı oturum: tolerans içindeki sapma olay üretmez ve yine de yalnızca monoton saat sayılır', () => {
  const r = readClock(prev, { wall: T0 + 1000 + CLOCK_TOLERANCE_MS - 1, mono: 1000 });
  assert.equal(r.event, 'ok');
  assert.equal(r.state.t, T0 + 1000, 'küçük ileri sıçramalarla zaman hızlandırılamaz');
});

test('yeni oturum: çevrimdışı süre sayılır; tavanı aşan kısım sayılmaz', () => {
  const a = readClock(prev, { wall: T0 + 5 * H, mono: null });
  assert.equal(a.state.t, T0 + 5 * H);
  assert.equal(a.event, 'ok');
  const b = readClock(prev, { wall: T0 + 200 * H, mono: null });
  assert.equal(b.state.t, T0 + OFFLINE_CREDIT_MS);
  assert.equal(b.event, 'offline-cap');
  assert.equal(b.ignoredMs, 200 * H - OFFLINE_CREDIT_MS);
  assert.equal(OFFLINE_CREDIT_MS, 72 * H);
});

test('yeni oturum: cihaz saati geride ise ilerleme yok ama kayıp da yok', () => {
  const a = readClock(prev, { wall: T0 - 3 * H, mono: null });
  assert.equal(a.state.t, T0);
  assert.equal(a.event, 'rewind');
  const b = readClock(a.state, { wall: T0 - 3 * H + H, mono: null });
  assert.equal(b.state.t, T0 + H, 'saat düzelince gerçek geçen süre sayılır');
});

test('sunucu saati: geride kalan süre yetiştirilir (tavanı aşan gerçek çevrimdışı süre de sayılır)', () => {
  const r = readClock(prev, { wall: T0 + 200 * H, mono: null, server: T0 + 200 * H });
  assert.equal(r.state.t, T0 + 200 * H);
  assert.equal(r.event, 'ok');
  assert.equal(r.ignoredMs, 0);
});

test('sunucu saati: ileri alınmış zaman, sunucu yetişene kadar bekletilir', () => {
  const ahead: ClockState = { t: T0 + 10 * H, w: T0 + 10 * H };           // daha önce 10 saat ileri sıçratılmış
  const held = readClock(ahead, { wall: T0 + 10 * H + 1000, mono: 1000, server: T0 + H });
  assert.equal(held.state.t, ahead.t, 'oyun saati donar');
  assert.equal(held.event, 'server-hold');
  const caught = readClock(held.state, { wall: T0 + 10 * H + 2000, mono: 1000, server: T0 + 10 * H + 1000 - SERVER_TOLERANCE_MS });
  assert.equal(caught.state.t, ahead.t + 1000, 'sunucu toleransa yetişince normal akar');
  const still = readClock(held.state, { wall: T0 + 10 * H + 2000, mono: 1000, server: T0 + 10 * H - SERVER_TOLERANCE_MS });
  assert.equal(still.state.t, ahead.t, 'tolerans sınırının hemen altında hâlâ beklemede');
  assert.equal(caught.event, 'ok');
});

test('sunucu saati: tolerans içindeki fark beklemeye yol açmaz', () => {
  const r = readClock(prev, { wall: T0 + 1000, mono: 1000, server: T0 - SERVER_TOLERANCE_MS + 1000 });
  assert.equal(r.event, 'ok');
  assert.equal(r.state.t, T0 + 1000);
});

test('bozuk giriş: NaN/Infinity/negatif saat durumu bozmaz', () => {
  for (const wall of [NaN, Infinity, -5, 0]) {
    const r = readClock(prev, { wall, mono: null });
    assert.ok(Number.isFinite(r.state.t) && r.state.t >= prev.t);
  }
  for (const mono of [NaN, Infinity, -9]) {
    const r = readClock(prev, { wall: T0 + 1000, mono });
    assert.ok(Number.isFinite(r.state.t) && r.state.t >= prev.t, `mono=${mono}`);
  }
  assert.equal(cleanClock({ t: 'x', w: 1 }), null);
  assert.equal(cleanClock(null), null);
  assert.deepEqual(cleanClock({ t: 5, w: 6, extra: 1 }), { t: 5, w: 6 });
  assert.ok(Number.isFinite(readClock({ t: NaN, w: 1 }, { wall: T0, mono: null }).state.t));
});

test('özellik: rastgele saat oyunlarında güvenilir zaman asla geri gitmez ve oturum içinde monotonu aşmaz', () => {
  const rng = mulberry32(2026);
  let s: ClockState = prev;
  for (let i = 0; i < 4000; i++) {
    const inSession = rng() < 0.7;
    const mono = inSession ? Math.floor(rng() * 5000) : null;
    const wall = rng() < 0.3 ? T0 + Math.floor((rng() - 0.5) * 4 * 365 * 24 * H) : s.w + Math.floor(rng() * 3000);
    const server = rng() < 0.3 ? T0 + Math.floor(rng() * 400 * H) : null;
    const r = readClock(s, { wall, mono, server });
    assert.ok(Number.isFinite(r.state.t));
    assert.ok(r.state.t >= s.t, `geri gitti: ${i}`);
    if (server === null) {
      const adv = r.state.t - s.t;
      if (mono !== null) assert.equal(adv, mono, 'sunucu yokken oturum içinde yalnızca monoton saat');
      else assert.ok(adv <= OFFLINE_CREDIT_MS, 'tek okumada çevrimdışı tavan');
    }
    s = r.state;
  }
});

// ───────────── Tarayıcı bağlantısı (src/app/clock.ts) ─────────────
function withStorage(initial: Record<string, string>, body: (mem: Map<string, string>) => void): void {
  const mem = new Map(Object.entries(initial));
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, writable: true,
    value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } },
  });
  resetClockForTests();
  try { body(mem); } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetClockForTests();
  }
}

test('saat bağlantısı: kapalıyken geçen süre sayılır, kalıcı durum yazılır', () => {
  const wall = Date.now();
  withStorage({ 'cc2.clock': JSON.stringify({ t: wall, w: wall - 5 * H }) }, mem => {
    initClock();
    const t = clockNow();
    assert.ok(Math.abs(t - (wall + 5 * H)) < 2000, 'beş saatlik çevrimdışı süre eklendi');
    assert.ok(JSON.parse(mem.get('cc2.clock')!).t >= wall + 5 * H - 2000);
  });
});

test('saat bağlantısı: cihaz saati geriye alınmışsa oyun saati geri gitmez', () => {
  const wall = Date.now();
  withStorage({ 'cc2.clock': JSON.stringify({ t: wall + 3 * H, w: wall + 3 * H }) }, () => {
    assert.equal(initClock(), 'rewind');
    const a = clockNow();
    assert.ok(a >= wall + 3 * H, 'cihaz saati 3 saat geride olsa da oyun saati ileride kalır');
    pulseClock();
    assert.ok(clockNow() >= a, 'monoton');
  });
});

test('saat bağlantısı: bozuk kayıtlı durum yok sayılır; depolama yoksa da çalışır', () => {
  withStorage({ 'cc2.clock': '{bozuk' }, () => {
    initClock();
    assert.ok(Math.abs(clockNow() - Date.now()) < 2000);
  });
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('quota'); } } });
  try {
    resetClockForTests();
    initClock(); pulseClock();
    assert.ok(Math.abs(clockNow() - Date.now()) < 2000);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetClockForTests();
  }
});

test('saat bağlantısı: sunucu saati ileri alınmış zamanı bekletir, geride kalanı yetiştirir', () => {
  const wall = Date.now();
  withStorage({ 'cc2.clock': JSON.stringify({ t: wall, w: wall }) }, () => {
    initClock();
    noteServerTime(wall - 10 * H, 0);                 // sunucuya göre oyun saati 10 saat ileride
    assert.ok(serverEstimate()! < wall - 9 * H);
    pulseClock();
    assert.equal(lastClockEvent(), 'server-hold');
    const held = clockNow();
    assert.ok(Math.abs(held - wall) < 2000, 'donar, geri sarılmaz');
    noteServerTime(wall + 2 * H, 0);                  // sunucu ileride: yetiştir
    pulseClock();
    assert.ok(clockNow() >= wall + 2 * H);
    resumeClock();                                     // arka plandan dönüş eski sunucu tahminini atar
    assert.equal(serverEstimate(), null);
  });
});

test('/api/time: kimlik ve veritabanı olmadan sunucu saatini verir; /api/health aynen kalır', async () => {
  const env = {} as Env;
  const t = await handle(new Request('https://x.test/api/time'), env, 1_234_567);
  assert.equal(t.status, 200);
  assert.deepEqual(await t.json(), { ok: true, serverNow: 1_234_567 });
  const h = await handle(new Request('https://x.test/api/health'), env, 1);
  assert.deepEqual(await h.json(), { ok: true, service: 'arena-api', database: false });
});

test('ağ istemcisi: time() sunucu saatini döndürür ve sapmayı günceller; ağ hatasında düşer', async () => {
  const ok = createNetClient({ storage: null, clock: () => 1000, fetch: async () => new Response(JSON.stringify({ ok: true, serverNow: 9000 }), { status: 200 }) });
  const r = await ok.time();
  assert.ok(r.ok && r.serverNow === 9000);
  assert.equal(ok.serverNow(), 9000);
  const bad = createNetClient({ storage: null, fetch: async () => { throw new Error('offline'); } });
  const f = await bad.time();
  assert.equal(f.ok, false);
});
