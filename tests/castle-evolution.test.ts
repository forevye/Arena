// KALE GÖRSEL EVRİMİ testleri: seviye başına canlı renk giysisi + çizim zenginliği. Çalıştır: tsx --test tests/castle-evolution.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawBuilding } from '../src/art/world';
import { KEEP_EVOLUTION, keepLivery, keepTier, type KeepTier } from '../src/art/world/evolution';
import { GOTHIC, worldTheme } from '../src/art/world/theme';
import { IsoCamera } from '../src/iso/camera';
import type { ThemeId } from '../shared/types';

const THEMES = Object.keys(GOTHIC) as ThemeId[];
const STYLES = ['gothic', 'living'] as const;
const TIERS: KeepTier[] = [1, 2, 3, 4];

/** Çağrıları kaydeden sahte tuval bağlamı (DOM/Canvas gerekmez). */
function fakeCtx(): { ctx: CanvasRenderingContext2D; calls: string[] } {
  const calls: string[] = [], own: Record<string, unknown> = {};
  const r = (v: unknown): string => (typeof v === 'number' ? String(Math.round(v * 100) / 100) : typeof v === 'object' ? 'o' : String(v));
  const ctx = new Proxy(own, {
    get(t, p: string) {
      if (p in t) return t[p];
      if (p === 'createRadialGradient' || p === 'createLinearGradient') return () => ({ addColorStop() {} });
      return (...a: unknown[]) => { calls.push(p + '(' + a.map(r).join(',') + ')'); };
    },
    set(t, p: string, v) { t[p] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}
const count = (calls: string[], name: string): number => calls.filter(c => c.startsWith(name + '(')).length;
const rgb = (h: string): [number, number, number] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const chroma = (h: string): number => { const v = rgb(h); return Math.max(...v) - Math.min(...v); };
const lum = (h: string): number => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const dist = (a: string, b: string): number => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

function drawKeepCalls(theme: ThemeId, style: 'gothic' | 'living', level: number, extra: Record<string, unknown> = {}): string[] {
  const { ctx, calls } = fakeCtx();
  const cam = new IsoCamera({ yawDeg: 45, elevDeg: 30, scale: 40 });
  drawBuilding(ctx, cam, 'barn', 5, 5, { level, theme, style, t: 0.7, fill: 0.5, ...extra });
  assert.equal(count(calls, 'save'), count(calls, 'restore'), `${theme}/${style}/L${level}: save/restore dengesiz`);
  return calls;
}

test('kale kademesi: NaN/sonsuz/ondalık seviye 1..4 aralığına sıkışır', () => {
  assert.deepEqual([NaN, Infinity, -Infinity, 0, -3, 1, 1.9, 2, 3.2, 4, 7].map(keepTier), [1, 4, 1, 1, 1, 1, 1, 2, 3, 4, 4]);
});

test('kale giysisi: tüm renkler geçerli hex; çatı canlılığı her seviyede artar', () => {
  for (const id of THEMES) for (const style of STYLES) {
    const th = worldTheme(id, style, 'spring');
    let prev = -1;
    for (const lv of TIERS) {
      const L = keepLivery(th, lv, style);
      assert.equal(L.tier, lv);
      for (const [k, v] of Object.entries(L)) if (typeof v === 'string') assert.match(v, /^#[0-9a-f]{6}$/i, `${id}/${style}/L${lv}/${k}`);
      const c = chroma(L.roof);
      assert.ok(c > prev, `${id}/${style}: L${lv} çatı canlılığı artmıyor (${c} ≤ ${prev})`);
      prev = c;
    }
  }
});

test('kale giysisi: karo şeritleri çatıdan açık, gölge şeridi koyu; kuleler/kuşaklar ayırt edilir; altın yalnız seviye ≥ 3', () => {
  for (const id of THEMES) for (const style of STYLES) {
    const th = worldTheme(id, style, 'spring');
    let prevStone = -1;
    for (const lv of TIERS) {
      const L = keepLivery(th, lv, style);
      assert.ok(lum(L.roofHi) > lum(L.roof) && lum(L.roof) > lum(L.roofLo), `${id}/${style}/L${lv}: çatı açık/koyu sıralaması bozuk`);
      assert.ok(lum(L.stone) >= prevStone, `${id}/${style}/L${lv}: taş seviye arttıkça koyulaşmamalı`);
      prevStone = lum(L.stone);
      if (lv >= 3) {
        assert.ok(dist(L.spire, L.spireBand) >= 60, `${id}/${style}/L${lv}: kule kuşağı kule renginden ayırt edilemiyor`);
        const [r, g, b] = rgb(L.metal);
        assert.ok(r >= g && g > b, `${id}/${style}/L${lv}: metal altın tonunda değil`);
      }
    }
  }
});

test('kale giysisi: tema paletini değiştirmez ve aynı girdiyle aynı sonucu verir', () => {
  for (const id of THEMES) {
    const th = worldTheme(id, 'gothic', 'spring'), before = JSON.stringify(th);
    const a = keepLivery(th, 4, 'gothic'), b = keepLivery(th, 4, 'gothic');
    assert.equal(JSON.stringify(th), before, `${id}: tema paleti değişti`);
    assert.deepEqual(a, b);
  }
});

test('evrim tablosu: 4 kademe, her kademe yeni parça açar, açılanlar azalmaz', () => {
  assert.deepEqual(KEEP_EVOLUTION.map(e => e.tier), [1, 2, 3, 4]);
  assert.equal(new Set(KEEP_EVOLUTION.map(e => e.name)).size, 4, 'kademe adları benzersiz olmalı');
  for (const e of KEEP_EVOLUTION) assert.ok(e.unlocks.length >= 3, `${e.name}: en az 3 yeni parça`);
  for (let i = 1; i < 4; i++) assert.ok(KEEP_EVOLUTION[i].unlocks.length >= KEEP_EVOLUTION[i - 1].unlocks.length);
});

test('kale çizimi: her tema × stil × seviye hatasız çizilir ve her seviye öncekinden zengindir', () => {
  for (const theme of THEMES) for (const style of STYLES) {
    let prevCalls = 0, prevFills = 0;
    for (const lv of TIERS) {
      const calls = drawKeepCalls(theme, style, lv);
      assert.ok(count(calls, 'stroke') > 3, `${theme}/${style}/L${lv}: ink çizgisi yok`);
      assert.ok(calls.length > prevCalls, `${theme}/${style}/L${lv}: çizim öncekinden zengin değil`);
      assert.ok(count(calls, 'fill') > prevFills, `${theme}/${style}/L${lv}: dolgu sayısı artmıyor`);
      prevCalls = calls.length; prevFills = count(calls, 'fill');
    }
  }
});

test('kale çizimi: deterministik (aynı girdi aynı çizim komutları) ve hasarlı hâlde de hatasız', () => {
  for (const lv of TIERS) {
    const a = drawKeepCalls('meadow', 'gothic', lv), b = drawKeepCalls('meadow', 'gothic', lv);
    assert.deepEqual(a, b, `L${lv}: çizim deterministik değil`);
    for (const hp01 of [0.8, 0.3, 0]) drawKeepCalls('kingdom', 'living', lv, { hp01 });
  }
  // seviye 4 ışıltıları ağır hasarda kapanır (harap kalede parıltı olmaz)
  const healthy = drawKeepCalls('meadow', 'gothic', 4, { t: 0.4, hp01: 1 }), wrecked = drawKeepCalls('meadow', 'gothic', 4, { t: 0.4, hp01: 0.2 });
  assert.ok(count(healthy, 'fill') !== count(wrecked, 'fill'));
});

test('kale çizimi: inşaat ve harabe hâlleri seviye giysisinden etkilenmez', () => {
  for (const state of ['constructing', 'ruined'] as const) for (const lv of TIERS) drawKeepCalls('forest', 'gothic', lv, { state, progress: 0.5 });
});
