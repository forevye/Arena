// HESAP 07 testleri: bitki/eşya çizimleri ve dünya paleti kuralları. Çalıştır: tsx --test tests/garden-art.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CROP_IDS, ITEM_IDS, type CropId } from '../shared/contract/v3';
import { drawCrop, itemIconUrl, paintItemIcon } from '../src/art/garden';
import { drawBuilding, drawFarmGround, drawWorldBackdrop } from '../src/art/world';
import { GOTHIC } from '../src/art/world/theme';
import { IsoCamera } from '../src/iso/camera';
import type { BuildingKind, ThemeId } from '../shared/types';

/** Çağrıları kaydeden sahte tuval bağlamı (DOM/Canvas gerekmez). */
function fakeCtx(): { ctx: CanvasRenderingContext2D; calls: string[]; sets: string[] } {
  const calls: string[] = [], sets: string[] = [], own: Record<string, unknown> = {};
  const r = (v: unknown): string => (typeof v === 'number' ? String(Math.round(v * 100) / 100) : typeof v === 'object' ? 'o' : String(v));
  const ctx = new Proxy(own, {
    get(t, p: string) {
      if (p in t) return t[p];
      if (p === 'createRadialGradient' || p === 'createLinearGradient') return () => ({ addColorStop() {} });
      return (...a: unknown[]) => { calls.push(p + '(' + a.map(r).join(',') + ')'); };
    },
    set(t, p: string, v) { t[p] = v; sets.push(p + '=' + String(v)); return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, sets };
}
const count = (calls: string[], name: string): number => calls.filter(c => c.startsWith(name + '(')).length;
const lum = (h: string): number => {
  const f = (c: number): number => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map(i => f(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test('drawCrop: 5 bitki × 3 aşama hatasız çizer ve her biri görünür iz bırakır', () => {
  for (const crop of CROP_IDS) for (const stage of [0, 1, 2] as const) {
    const { ctx, calls } = fakeCtx();
    drawCrop(ctx, crop, stage, 100, 120, 64);
    assert.ok(count(calls, 'fill') + count(calls, 'stroke') >= 6, `${crop}/${stage} çok az çizim`);
    assert.equal(count(calls, 'save'), count(calls, 'restore'), `${crop}/${stage} save/restore dengesiz`);
  }
});

test('drawCrop: aşama ilerledikçe çizim zenginleşir (filiz < gelişen < hasat)', () => {
  for (const crop of CROP_IDS) {
    const n = ([0, 1, 2] as const).map(st => { const { ctx, calls } = fakeCtx(); drawCrop(ctx, crop, st, 0, 0, 100); return count(calls, 'fill') + count(calls, 'stroke'); });
    assert.ok(n[0] < n[1] && n[1] < n[2], `${crop}: ${n.join(' < ')}`);
  }
});

test('drawCrop: bitkiler birbirinden farklı çizilir (aynı aşamada aynı çizim yok)', () => {
  for (const stage of [0, 1, 2] as const) {
    const sigs = new Set<string>();
    for (const crop of CROP_IDS) { const { ctx, calls } = fakeCtx(); drawCrop(ctx, crop, stage, 0, 0, 100); sigs.add(calls.join('|')); }
    assert.equal(sigs.size, CROP_IDS.length, `aşama ${stage}`);
  }
});

test('drawCrop: aynı girdi aynı çizimi verir (rastgelelik yok) ve bozuk boyutta çökmez', () => {
  const a = fakeCtx(), b = fakeCtx();
  drawCrop(a.ctx, 'blood_rose', 2, 10, 20, 50); drawCrop(b.ctx, 'blood_rose', 2, 10, 20, 50);
  assert.deepEqual(a.calls, b.calls);
  for (const size of [0, -5, NaN, Infinity]) { const f = fakeCtx(); drawCrop(f.ctx, 'ash_wheat', 1, 0, 0, size); assert.equal(f.calls.length, 0); }
  const bad = fakeCtx(); drawCrop(bad.ctx, 'nope' as CropId, 0, 0, 0, 40); assert.equal(bad.calls.length, 0);
});

test('paintItemIcon: tüm eşyalar 64×64 alanında farklı çizilir', () => {
  assert.ok(ITEM_IDS.length >= 14, 'sözleşmedeki 14 temel eşya eksik olamaz');
  const sigs = new Set<string>();
  for (const id of ITEM_IDS) {
    const { ctx, calls } = fakeCtx();
    paintItemIcon(ctx, id, 64);
    assert.ok(count(calls, 'fill') + count(calls, 'stroke') >= 5, id);
    sigs.add(calls.join('|'));
  }
  assert.equal(sigs.size, ITEM_IDS.length);
});

test('itemIconUrl: DOM yoksa boş döner, DOM varsa PNG adresi verir ve önbellekler', () => {
  const g = globalThis as unknown as { document?: unknown };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    delete g.document;
    assert.equal(itemIconUrl('bread'), '');
    let made = 0;
    Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: {
      createElement: () => { made++; const { ctx } = fakeCtx(); return { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,AAAA' }; },
    } });
    const u = itemIconUrl('potion');
    assert.ok(u.startsWith('data:image/png'));
    assert.equal(itemIconUrl('potion'), u);
    assert.equal(made, 1, 'ikinci çağrı önbellekten gelmeli');
  } finally {
    if (had) Object.defineProperty(globalThis, 'document', had); else delete g.document;
  }
});

const THEMES: ThemeId[] = ['meadow', 'wheat', 'forest', 'snow', 'kingdom'];

test('palet: zemin yapı taşından en az %25 daha koyu; çatılar rehberdeki üç renkten biri', () => {
  const roofs = new Set(['#4F5E73', '#9A4B2A', '#7A1F2B']);
  for (const id of THEMES) {
    const th = GOTHIC[id];
    assert.ok(lum(th.groundA) <= lum(th.stone) * 0.75, `${id}: zemin yeterince koyu değil`);
    assert.ok(lum(th.groundB) <= lum(th.stone) * 0.75, `${id}: zemin lekesi yeterince koyu değil`);
    assert.ok(roofs.has(th.roof.toUpperCase()) && roofs.has(th.roofAlt.toUpperCase()), `${id}: çatı rengi rehber dışı`);
  }
});

test('zemin: her tema hatasız çizilir, karo çizgisi alfa ≤ 0.08, tüm tuvali kaplayan perde yok', () => {
  for (const id of THEMES) {
    const { ctx, calls, sets } = fakeCtx();
    const cam = new IsoCamera({ yawDeg: 45, elevDeg: 30, scale: 30 }); cam.ox = 200; cam.oy = 100;
    drawFarmGround(ctx, cam, id, 16, 16, 0, { min: 2, max: 14 });
    assert.ok(count(calls, 'ellipse') > 100, `${id}: leke yok`);
    assert.equal(count(calls, 'fillRect'), 0, `${id}: tuvali kaplayan dolgu olmamalı`);
    const faint = sets.filter(s => /^strokeStyle=rgba\(.*,0\.08\)$/.test(s));
    assert.ok(faint.length >= 1, `${id}: ince karo çizgisi bulunamadı`);
  }
});

test('bina: her tür hatasız çizilir ve gölge/ink çizgisi bırakır', () => {
  const kinds: BuildingKind[] = ['barn', 'shelter', 'camp', 'goldfield', 'storage', 'lab', 'tower', 'fence', 'board', 'clanhouse'];
  for (const kind of kinds) for (const theme of THEMES) {
    const { ctx, calls } = fakeCtx();
    const cam = new IsoCamera({ yawDeg: 45, elevDeg: 30, scale: 30 });
    drawBuilding(ctx, cam, kind, 5, 5, { level: 1, theme, t: 0, fill: 0.5 });
    assert.ok(count(calls, 'stroke') > 3, `${kind}/${theme}`);
  }
  const { ctx } = fakeCtx(); drawWorldBackdrop(ctx, 300, 600, 'meadow');
});

test('kaynak kuralı: sanat dosyalarında Date.now / Math.random yok', () => {
  const root = fileURLToPath(new URL('..', import.meta.url)), dirs = ['src/art/garden', 'src/art/world'];
  const files: string[] = [];
  for (const d of dirs) for (const f of readdirSync(join(root, d))) if (f.endsWith('.ts')) files.push(join(root, d, f));
  for (const f of files) { const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); assert.ok(!/Date\.now\(|Math\.random\(/.test(src), f); }
});
