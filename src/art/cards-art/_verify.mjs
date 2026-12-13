// Hesap 5 — kart sanatı / büyü etkisi doğrulaması (tarayıcısız, sahte canvas ile).
// Çalıştırma (proje kökünde):  npx tsx src/art/cards-art/_verify.mjs
// Denetler: API yüzeyi, geçersiz sayı/renk/negatif yarıçap yok, drawSpellFx bütçesi (≤ 60 fill/stroke), save/restore dengesi,
// geçersiz girdide sessiz dönüş, determinizm, Math.random/Date.now kullanılmaması, hayvan/çiftlik sembolü olmaması.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
let passed = 0;
const ok = async (name, fn) => { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.error('  ✗', name, '\n    ', e.message); process.exitCode = 1; } };

/* ───────────── sahte 2B bağlam: her çağrıyı doğrular ve sayar ───────────── */
const COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+|\d(\.\d+)?(e-\d+)?)\s*)?\))$/;
function makeCtx() {
  const calls = []; const n = { fill: 0, stroke: 0, save: 0, restore: 0, fillRect: 0, segs: 0, grads: 0 };
  const state = { globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, fillStyle: '#000', strokeStyle: '#000' };
  const finite = (m, a) => a.forEach((v, i) => { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${m}: ${i}. argüman sonlu değil (${v})`); });
  const colorOk = (where, c) => { if (typeof c === 'string' && !COLOR.test(c)) throw new Error(`${where}: geçersiz renk "${c}"`); };
  const grad = (m) => { n.grads++; return { addColorStop(o, c) { if (!(o >= 0 && o <= 1)) throw new Error(m + ': renk durağı aralık dışı ' + o); colorOk(m, c); } }; };
  const SEG = new Set(['moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'rect']);
  const target = {};
  const ctx = new Proxy(target, {
    get(_, p) {
      if (p in state) return state[p];
      if (p === 'createLinearGradient') return (...a) => { finite(p, a); return grad(p); };
      if (p === 'createRadialGradient') return (...a) => { finite(p, a); if (a[2] < 0 || a[5] < 0) throw new Error('createRadialGradient: negatif yarıçap'); return grad(p); };
      return (...a) => {
        finite(String(p), a);
        if ((p === 'arc' && a[2] < 0) || (p === 'arcTo' && a[4] < 0)) throw new Error(`${String(p)}: negatif yarıçap`);
        if (p === 'ellipse' && (a[2] < 0 || a[3] < 0)) throw new Error('ellipse: negatif yarıçap');
        if (p in n) n[p]++;
        if (SEG.has(p)) n.segs++;
        calls.push(p + '(' + a.map(v => (typeof v === 'number' ? v.toFixed(3) : String(v))).join(',') + ')');
      };
    },
    set(_, p, v) {
      if ((p === 'fillStyle' || p === 'strokeStyle')) colorOk(String(p), v);
      if (p === 'globalAlpha' && !(v >= 0 && v <= 1)) throw new Error('globalAlpha aralık dışı: ' + v);
      if (p === 'lineWidth' && !(v > 0)) { /* tarayıcı geçersiz değeri yok sayar; yine de uyar */ throw new Error('lineWidth ≤ 0: ' + v); }
      state[p] = v; calls.push(String(p) + '=' + (typeof v === 'number' ? v.toFixed(3) : String(v))); return true;
    },
  });
  return { ctx, n, calls };
}

/* ───────────── içe aktarmalar ───────────── */
const art = await import('../cards-art.ts');
const { drawSpell } = await import('./spells.ts');
const { drawChestArt } = await import('./chests.ts');
const { drawEmblem, EMBLEM_TOTAL } = await import('./emblems.ts');
const { drawRarityFrame } = await import('./frames.ts');
const { drawSpellFx } = await import('./fx.ts');

const FX_IDS = ['heal', 'lightning', 'haste', 'shield', 'poison', 'freeze'];
const CHESTS = ['wood', 'silver', 'gold', 'magic', 'legend'];
const RARS = ['normal', 'ender', 'destansi', 'efsanevi', 'ozel'];

console.log('API yüzeyi');
await ok('dışa açık imzalar korunmuş (getSpellArtUrl, getChestUrl, getEmblemUrl, EMBLEM_COUNT, drawSpellFx)', () => {
  for (const k of ['getSpellArtUrl', 'getChestUrl', 'getEmblemUrl', 'drawSpellFx', 'getRarityFrameUrl']) assert.equal(typeof art[k], 'function', k);
  assert.equal(art.EMBLEM_COUNT, 12); assert.equal(EMBLEM_TOTAL, 12);
  assert.equal(art.getSpellArtUrl.length, 1); assert.equal(art.getChestUrl.length, 1); assert.equal(art.getEmblemUrl.length, 1);
  assert.equal(art.drawSpellFx.length, 8);
});
await ok('tuvalsiz ortamda (Node) tüm URL işlevleri şeffaf yedek görsel döner, hata atmaz', () => {
  for (const id of [...FX_IDS, 'nope']) assert.match(art.getSpellArtUrl(id), /^data:image\//);
  for (const t of [...CHESTS, 'xx']) { assert.match(art.getChestUrl(t), /^data:image\//); assert.match(art.getChestUrl(t, true), /^data:image\//); }
  for (const i of [0, 11, 12, -1, 1.5, NaN, Infinity]) assert.match(art.getEmblemUrl(i), /^data:image\//);
  for (const r of [...RARS, 'zz']) assert.match(art.getRarityFrameUrl(r), /^data:image\//);
});

console.log('Önbellek ve normalleştirme (sahte document ile)');
await ok('aynı girdi aynı URL; amblem indeksi döngüsel; bilinmeyen kimlikler tek önbellek girdisine iner', async () => {
  let bakes = 0;
  globalThis.document = { createElement: () => { const m = makeCtx(); return { width: 0, height: 0, getContext: () => m.ctx, toDataURL: () => 'data:image/png;base64,X' + (++bakes) }; } };
  try {
    // önbellek modül belleğinde yaşar; yeni içe aktarma ile temiz başla
    await import('../cards-art.ts?fresh=1').then(a => {
      const u0 = a.getEmblemUrl(0); assert.equal(a.getEmblemUrl(12), u0); assert.equal(a.getEmblemUrl(-12), u0); assert.equal(a.getEmblemUrl(0.9), u0); assert.equal(a.getEmblemUrl(NaN), u0);
      assert.notEqual(a.getEmblemUrl(1), u0);
      const before = bakes; a.getSpellArtUrl('zzz1'); a.getSpellArtUrl('zzz2'); assert.equal(bakes - before, 1, 'bilinmeyen büyü kimlikleri tek girdi paylaşmalı');
      assert.equal(a.getChestUrl('wood', false), a.getChestUrl('wood')); assert.notEqual(a.getChestUrl('wood', true), a.getChestUrl('wood', false));
      assert.equal(a.getChestUrl('???', false), a.getChestUrl('wood', false));
      assert.equal(a.getRarityFrameUrl('bilinmeyen'), a.getRarityFrameUrl('normal'));
    });
  } finally { delete globalThis.document; }
});

console.log('Çizim doğruluğu (sahte bağlam: sonlu sayılar, pozitif yarıçap, geçerli renk, renk durağı aralığı)');
for (const id of [...FX_IDS, 'bilinmeyen']) await ok(`büyü sanatı "${id}" çizilir`, () => { const m = makeCtx(); drawSpell(m.ctx, id); assert.ok(m.n.fill + m.n.stroke > 5); });
for (const t of CHESTS) for (const open of [false, true]) await ok(`sandık ${t}${open ? ' (açık)' : ''} çizilir`, () => { const m = makeCtx(); drawChestArt(m.ctx, t, open); assert.ok(m.n.fill + m.n.stroke > 10); });
for (let i = 0; i < EMBLEM_TOTAL; i++) await ok(`amblem ${i} çizilir`, () => { const m = makeCtx(); drawEmblem(m.ctx, i); assert.ok(m.n.fill + m.n.stroke > 5); });
for (const r of RARS) await ok(`nadirlik çerçevesi "${r}" çizilir`, () => { const m = makeCtx(); drawRarityFrame(m.ctx, r); assert.ok(m.n.fill + m.n.stroke > 5); });
await ok('çizim yığını dengeli (save == restore) tüm statik sanatta', () => {
  const all = [];
  for (const id of FX_IDS) all.push(c => drawSpell(c, id));
  for (const t of CHESTS) for (const o of [false, true]) all.push(c => drawChestArt(c, t, o));
  for (let i = 0; i < 12; i++) all.push(c => drawEmblem(c, i));
  for (const r of RARS) all.push(c => drawRarityFrame(c, r));
  for (const f of all) { const m = makeCtx(); f(m.ctx); assert.equal(m.n.save, m.n.restore); }
});

console.log('Savaş etkisi: drawSpellFx');
const TS = [0, 0.016, 0.05, 0.1, 0.2, 0.34, 0.5, 0.9, 1.5, 2.6, 3.7, 5.9, 12.3];
const SIZES = [[40, 20], [84, 42], [120, 60], [260, 130]];
const stats = {};
await ok('her etki × zaman × boyut: hata yok, geçerli sayı/renk, save==restore, bütçe ≤ 60 fill+stroke', () => {
  for (const fx of FX_IDS) {
    let max = 0, maxSeg = 0, maxT = 0;
    for (const [rx, ry] of SIZES) for (const t of TS) for (const life of [0, 0.03, 0.2, 0.5, 0.8, 0.95, 1]) {
      const m = makeCtx(); drawSpellFx(m.ctx, fx, 200.5, 140.25, rx, ry, t, life);
      assert.equal(m.n.save, m.n.restore, `${fx} save/restore dengesiz`);
      const ops = m.n.fill + m.n.stroke; if (ops > max) { max = ops; maxT = t; } if (m.n.segs > maxSeg) maxSeg = m.n.segs;
      assert.ok(ops <= 60, `${fx} t=${t} life=${life} rx=${rx}: ${ops} fill+stroke (> 60)`);
    }
    stats[fx] = { maxOps: max, maxSegs: maxSeg, atT: maxT };
  }
});
console.log('    en yüksek fill+stroke / yol parçası:', JSON.stringify(stats));
await ok('geçersiz girdide sessizce hiçbir şey çizmez (NaN, ±Infinity, rx/ry < 1, bilinmeyen etki)', () => {
  const bad = [[NaN, 0, 40, 20, 1, 0.5], [0, NaN, 40, 20, 1, 0.5], [0, 0, NaN, 20, 1, 0.5], [0, 0, 40, Infinity, 1, 0.5], [0, 0, 0, 20, 1, 0.5], [0, 0, 40, 0.2, 1, 0.5], [0, 0, -40, 20, 1, 0.5], [0, 0, 40, 20, NaN, 0.5], [0, 0, 40, 20, 1, NaN], [0, 0, 40, 20, -Infinity, 0.5]];
  for (const fx of FX_IDS) for (const a of bad) { const m = makeCtx(); drawSpellFx(m.ctx, fx, ...a); assert.equal(m.calls.length, 0, `${fx} ${JSON.stringify(a)} çizim yaptı`); }
  for (const fx of ['nope', 'constructor', '__proto__', 'toString']) { const m = makeCtx(); drawSpellFx(m.ctx, fx, 100, 100, 50, 25, 1, 0.5); assert.equal(m.calls.length, 0, fx); }
});
await ok('negatif t ve life aralık dışı değerler kenetlenir (hata yok, geçerli çizim)', () => {
  for (const fx of FX_IDS) for (const [t, l] of [[-1, -0.5], [-3, 2], [0.4, 7], [1e6, 0.5]]) { const m = makeCtx(); drawSpellFx(m.ctx, fx, 50, 50, 60, 30, t, l); assert.equal(m.n.save, m.n.restore); }
});
await ok('belirlenimci: aynı girdi → birebir aynı çağrı dizisi (titreme yok)', () => {
  for (const fx of FX_IDS) for (const t of [0.07, 1.3, 4.4]) { const a = makeCtx(), b = makeCtx(); drawSpellFx(a.ctx, fx, 90, 70, 80, 40, t, 0.4); drawSpellFx(b.ctx, fx, 90, 70, 80, 40, t, 0.4); assert.deepEqual(a.calls, b.calls, fx); }
});
await ok('zamanla gerçekten değişir (animasyon var) ve ömrün sonunda söner', () => {
  for (const fx of FX_IDS) {
    const a = makeCtx(), b = makeCtx(); drawSpellFx(a.ctx, fx, 90, 70, 80, 40, 1.0, 0.3); drawSpellFx(b.ctx, fx, 90, 70, 80, 40, 1.2, 0.35);
    assert.notDeepEqual(a.calls, b.calls, fx + ' kareler arasında değişmiyor');
    const e = makeCtx(); drawSpellFx(e.ctx, fx, 90, 70, 80, 40, 5.99, 1); const ga = e.calls.find(c => c.startsWith('globalAlpha='));
    assert.ok(e.calls.length === 0 || (ga && Number(ga.split('=')[1]) < 0.02) || fx === 'lightning', fx + ' ömrün sonunda hâlâ görünür');
  }
});
await ok('çizim durumunu sızdırmaz: globalAlpha ve bileşik işlem save/restore ile sınırlı', () => {
  for (const fx of FX_IDS) { const m = makeCtx(); m.ctx.globalAlpha = 0.5; drawSpellFx(m.ctx, fx, 90, 70, 80, 40, 1, 0.3); assert.equal(m.n.save >= 1, true); assert.equal(m.n.save, m.n.restore); }
});
await ok('tüm etkiler/sanatlar Math.random çağrılırsa HATA verecek şekilde çizilir (tohumlu RNG kullanımı kanıtı)', () => {
  const orig = Math.random; Math.random = () => { throw new Error('Math.random kullanıldı'); };
  try {
    for (const fx of FX_IDS) { drawSpellFx(makeCtx().ctx, fx, 90, 70, 80, 40, 0.7, 0.3); drawSpell(makeCtx().ctx, fx); }
    for (const t of CHESTS) { drawChestArt(makeCtx().ctx, t, false); drawChestArt(makeCtx().ctx, t, true); }
    for (let i = 0; i < 12; i++) drawEmblem(makeCtx().ctx, i);
    for (const r of RARS) drawRarityFrame(makeCtx().ctx, r);
  } finally { Math.random = orig; }
});

console.log('Kaynak taraması (yorum satırları ayıklanır)');
const files = readdirSync(here).filter(f => f.endsWith('.ts') && !f.startsWith('_')).map(f => join(here, f)).concat(join(here, '..', 'cards-art.ts'));
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const code = Object.fromEntries(files.map(f => [f.slice(here.length - 9), strip(readFileSync(f, 'utf8'))]));
await ok('Math.random / Date.now / performance.now kullanılmıyor', () => { for (const [f, s] of Object.entries(code)) assert.ok(!/Math\.random|Date\.now|performance\.now|new Date\(/.test(s), f); });
await ok('hayvan / çiftlik sembolü adı geçmiyor', () => { const bad = /\b(paw|claw|horn|wheat|hay|barn|cow|pig|sheep|goat|chicken|duck|animal|hayvan|pençe|boynuz|buğday|inek|domuz|koyun|keçi|tavuk|ördek)\b/i; for (const [f, s] of Object.entries(code)) assert.ok(!bad.test(s), f + ': ' + (s.match(bad) || [])[0]); });
await ok('sahip olunan dosyalar dışına yazma yok (yalnız shared/types, rng, rules/data, palette içe aktarılır)', () => {
  for (const [f, s] of Object.entries(code)) for (const m of s.matchAll(/from\s+'([^']+)'/g)) assert.ok(/^(\.\/|\.\.\/palette|\.\.\/\.\.\/shared\/(types|rng)|\.\.\/\.\.\/\.\.\/shared\/(types|rng|rules\/data)|\.\/cards-art\/|\.\.\/cards-art)/.test(m[1]) || m[1].startsWith('../../shared/types'), f + ' → ' + m[1]);
});

console.log(`\n${passed} denetim geçti` + (process.exitCode ? ' — BAŞARISIZLIK VAR' : ' — hepsi yeşil'));
