// GELİŞTİRME LABORATUVARI (üretim paketine girmez; yalnızca birisi içe aktarırsa çalışır).
// Kullanım: bir sayfada `import { mountLab } from './art/animals/_lab'; mountLab(document.body, location.search)`.
//   ?mode=sheet   (varsayılan) her birlik için kart, portre ve idle/walk/attack/hit/die/cheer kareleri; ?u=dreadguard,hellbrute  ?h=100  ?dpr=2
//   ?mode=sizes   gerçek savaş boyutunda (h=72) iki takım yan yana
//   ?mode=bounds  her parçanın boyanan alanı bildirilen `bb` içine sığıyor mu (kırpılma denetimi); ?lv=1-8 ile evrim kademeleri de denetlenir
//   ?mode=evo     her birlik için seviye 1–8 yan yana: kart, savaş boyutu (idle + saldırı) ve portre (görsel evrim denetimi)
//   ?mode=evosize her birlik için seviye 1–8, GERÇEK savaş boyutunda (h=72): yürüyüş, saldırı, bekleme; ?dpr=2 ile büyütülür
//   ?lv=5         (sheet/sizes) tüm kareleri o kart seviyesinde çizer; evo/evosize/bounds için liste (lv=1,4,8) veya aralık (lv=2-5)
import { animalScale, drawAnimalSprite, getCardArtUrl, getPortraitUrl, TROOP_ART_IDS, EVO_TIER_NAMES, clampVisualLevel, type AnimalAnim, type SpriteOpts } from '../animals';
import { resolveUnit } from './registry';

interface Cell { label: string; o?: Partial<SpriteOpts>; kind?: 'card' | 'portrait' }
const cols: Cell[] = [
  { label: 'kart', kind: 'card' }, { label: 'portre', kind: 'portrait' },
  { label: 'idle', o: { anim: 'idle', t: 0.3 } },
  { label: 'walk 0', o: { anim: 'walk', t: 0 } }, { label: 'walk .15', o: { anim: 'walk', t: 0.15 } }, { label: 'walk .3', o: { anim: 'walk', t: 0.3 } }, { label: 'walk .45', o: { anim: 'walk', t: 0.45 } },
  { label: 'atk .1', o: { anim: 'attack', atk: 0.1 } }, { label: 'atk .3', o: { anim: 'attack', atk: 0.3 } }, { label: 'atk .5', o: { anim: 'attack', atk: 0.5 } }, { label: 'atk .7', o: { anim: 'attack', atk: 0.7 } }, { label: 'atk .9', o: { anim: 'attack', atk: 0.9 } },
  { label: 'hit', o: { anim: 'hit', flash: 0.8 } },
  { label: 'die .2', o: { anim: 'die', die: 0.2 } }, { label: 'die .5', o: { anim: 'die', die: 0.5 } }, { label: 'die .85', o: { anim: 'die', die: 0.85 } },
  { label: 'cheer', o: { anim: 'cheer', t: 0.15 } },
  { label: 'düşman', o: { anim: 'idle', t: 0.3, facing: -1, team: 1 } },
];
const loadImg = (src: string): Promise<HTMLImageElement> => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = src; });
const rnd1 = (n: number): number => Math.round(n * 10) / 10;

function pickCols(spec: string | null): Cell[] {
  if (!spec) return cols;
  const out: Cell[] = [];
  for (const part of spec.split(',')) { const [a, b] = part.split('-').map(Number); for (let i = a; i <= (Number.isFinite(b) ? b : a); i++) if (cols[i]) out.push(cols[i]); }
  return out;
}
async function sheet(root: HTMLElement, ids: string[], h: number, dpr: number, only: Cell[], lv = 1): Promise<void> {
  const cw = Math.round(h * 1.62), ch = Math.round(h * 1.55), cols = only;
  for (const id of ids) {
    const cv = document.createElement('canvas');
    cv.width = cols.length * cw * dpr; cv.height = (ch + 14) * dpr; cv.style.width = cols.length * cw + 'px'; cv.style.height = ch + 14 + 'px'; cv.style.display = 'block'; cv.style.marginBottom = '4px';
    const c = cv.getContext('2d')!; c.scale(dpr, dpr);
    for (let i = 0; i < cols.length; i++) {
      const cell = cols[i], x0 = i * cw;
      const g = c.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#463b61'); g.addColorStop(1, '#2d2540');
      c.fillStyle = g; c.fillRect(x0, 0, cw - 2, ch);
      c.fillStyle = 'rgba(255,255,255,.45)'; c.font = '10px sans-serif'; c.fillText(cell.label, x0 + 4, ch + 11);
      c.save(); c.beginPath(); c.rect(x0, 0, cw - 2, ch); c.clip();
      if (cell.kind === 'card') {
        const w = cw - 14, hh = ch - 8, x = x0 + 5, y = 4;
        const bg = c.createRadialGradient(x + w / 2, y + hh * 0.4, 4, x + w / 2, y + hh * 0.4, w * 0.8); bg.addColorStop(0, '#a77be0'); bg.addColorStop(1, '#4a2d7e');
        c.fillStyle = bg; c.fillRect(x, y, w, hh);
        const img = await loadImg(getCardArtUrl(id, lv)); const s = Math.min(w - 8, hh - 34); c.drawImage(img, x + (w - s) / 2, y + 6, s, s);
        c.fillStyle = '#241a36'; c.fillRect(x, y + hh - 26, w, 26); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText(resolveUnit(id).name, x + w / 2, y + hh - 9); c.textAlign = 'left';
      } else if (cell.kind === 'portrait') {
        const img = await loadImg(getPortraitUrl(id, lv)); const s = Math.min(cw - 16, ch * 0.7);
        c.fillStyle = '#6a4aa0'; c.beginPath(); c.arc(x0 + cw / 2, ch / 2, s / 2 + 3, 0, Math.PI * 2); c.fill();
        c.save(); c.beginPath(); c.arc(x0 + cw / 2, ch / 2, s / 2, 0, Math.PI * 2); c.clip(); c.fillStyle = '#3b2a5c'; c.fillRect(x0, 0, cw, ch); c.drawImage(img, x0 + cw / 2 - s / 2, ch / 2 - s / 2, s, s); c.restore();
      } else {
        c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x0, ch * 0.86, cw - 2, 1);
        drawAnimalSprite(c, id, { x: x0 + cw * 0.5, y: ch * 0.86, h: h * animalScale(id), team: 0, visualLevel: lv, ...cell.o });
      }
      c.restore();
    }
    const tag = document.createElement('div'); tag.textContent = id + ' — ' + resolveUnit(id).name + (lv > 1 ? '  (Sv ' + lv + ' · ' + EVO_TIER_NAMES[lv - 1] + ')' : ''); tag.style.cssText = 'font:bold 12px sans-serif;color:#cdb8f5;margin:6px 0 2px'; root.appendChild(tag); root.appendChild(cv);
  }
}

function sizes(root: HTMLElement, ids: string[], dpr: number, lv = 1): void {
  const H = 72, cw = 96, W = ids.length * cw, Hh = 372;
  const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px'; cv.style.display = 'block';
  const c = cv.getContext('2d')!; c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#3a3052'); g.addColorStop(1, '#241c36'); c.fillStyle = g; c.fillRect(0, 0, W, Hh);
  ids.forEach((id, i) => {
    const x = i * cw + cw / 2, s = animalScale(id);
    drawAnimalSprite(c, id, { x, y: 138, h: H * s, anim: 'walk', t: i * 0.13, team: 0, facing: 1, visualLevel: lv });
    drawAnimalSprite(c, id, { x, y: 248, h: H * s, anim: 'attack', atk: 0.5, team: 1, facing: -1, visualLevel: lv });
    drawAnimalSprite(c, id, { x, y: 356, h: H * s, anim: 'idle', t: i * 0.3, team: 0, facing: 1, visualLevel: lv });
  });
  root.appendChild(cv);
}

/** Her parçanın gerçekten boyadığı alanı `bb` ile karşılaştırır (bake kırpılmasını yakalar). */
function boundsCheck(ids: string[], lvs: number[] = [1]): unknown[] {
  const out: unknown[] = [], K = 2, X0 = -100, Y0 = -160, W = 220, H = 190;
  const cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  for (const id of ids) for (const lv of lvs) {
    const u = resolveUnit(id, lv);
    for (const slot of u.order) {
      const part = u.parts[slot]; if (!part) continue;
      for (let v = 0; v < (part.vars ?? 1); v++) {
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(K, 0, 0, K, -X0 * K, -Y0 * K);
        part.paint(c, v);
        const d = c.getImageData(0, 0, cv.width, cv.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) { out.push({ u: id, lv, slot, v, empty: true }); continue; }
        const got = [x0 / K + X0, y0 / K + Y0, (x1 + 1) / K + X0, (y1 + 1) / K + Y0];
        const ov = Math.max(part.bb[0] - got[0], part.bb[1] - got[1], got[2] - part.bb[2], got[3] - part.bb[3]);
        const area = (b: readonly number[]): number => (b[2] - b[0]) * (b[3] - b[1]);
        const waste = 1 - area(got) / area(part.bb);
        if (ov > 0.2 || waste > 0.55) out.push({ u: id, lv, slot, v, got: got.map(rnd1), bb: part.bb, overflow: rnd1(ov), waste: rnd1(waste), clipped: ov > 7.8 });
      }
    }
  }
  return out;
}

const BG = (c: CanvasRenderingContext2D, W: number, H: number): void => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#463b61'); g.addColorStop(1, '#2d2540'); c.fillStyle = g; c.fillRect(0, 0, W, H); };

/** Her birlik: seviye 1–8 yan yana → kart, savaş boyutu (idle + saldırı), portre. Görsel evrim denetimi. */
async function evo(root: HTMLElement, ids: string[], dpr: number, lvs: number[]): Promise<void> {
  const cw = 172, rows = [172, 150, 150, 92], H = rows.reduce((a, b) => a + b, 0) + 16, W = cw * lvs.length;
  for (const id of ids) {
    const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.style.display = 'block'; cv.style.marginBottom = '6px';
    const c = cv.getContext('2d')!; c.scale(dpr, dpr); BG(c, W, H);
    for (let i = 0; i < lvs.length; i++) {
      const lv = lvs[i], x0 = i * cw; let y = 0;
      // kart
      const img = await loadImg(getCardArtUrl(id, lv)); const bg = c.createRadialGradient(x0 + cw / 2, 70, 4, x0 + cw / 2, 70, cw * 0.8); bg.addColorStop(0, '#a77be0'); bg.addColorStop(1, '#4a2d7e');
      c.fillStyle = bg; c.fillRect(x0 + 2, 2, cw - 4, rows[0] - 4); c.drawImage(img, x0 + 4, 4, cw - 8, cw - 8);
      c.fillStyle = 'rgba(20,10,34,.82)'; c.fillRect(x0 + 2, rows[0] - 22, cw - 4, 20); c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('Sv ' + lv + ' · ' + EVO_TIER_NAMES[lv - 1], x0 + cw / 2, rows[0] - 8); c.textAlign = 'left';
      y += rows[0];
      // savaş boyutu: idle ve saldırı (büyütülmüş h=96)
      for (const [k, o] of [[0, { anim: 'idle', t: 0.3 }], [1, { anim: 'attack', atk: 0.5 }]] as const) {
        c.save(); c.beginPath(); c.rect(x0 + 2, y + 2, cw - 4, rows[1 + k] - 4); c.clip();
        c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x0, y + rows[1 + k] * 0.86, cw, 1);
        drawAnimalSprite(c, id, { x: x0 + cw * 0.5, y: y + rows[1 + k] * 0.86, h: 96 * animalScale(id), team: 0, visualLevel: lv, ...o });
        c.restore(); y += rows[1 + k];
      }
      // portre
      const pim = await loadImg(getPortraitUrl(id, lv)), s = 84;
      c.fillStyle = '#6a4aa0'; c.beginPath(); c.arc(x0 + cw / 2, y + 46, s / 2 + 3, 0, Math.PI * 2); c.fill();
      c.save(); c.beginPath(); c.arc(x0 + cw / 2, y + 46, s / 2, 0, Math.PI * 2); c.clip(); c.fillStyle = '#3b2a5c'; c.fillRect(x0, y, cw, 92); c.drawImage(pim, x0 + cw / 2 - s / 2, y + 46 - s / 2, s, s); c.restore();
    }
    const tag = document.createElement('div'); tag.textContent = id + ' — ' + resolveUnit(id).name; tag.style.cssText = 'font:bold 12px sans-serif;color:#cdb8f5;margin:6px 0 2px'; root.appendChild(tag); root.appendChild(cv);
  }
}

/** Gerçek savaş boyutunda (h=72) seviye 1–8: yürüyüş / saldırı (düşman takımı) / bekleme. */
function evosize(root: HTMLElement, ids: string[], dpr: number, lvs: number[]): void {
  const H = 72, cw = 100, W = lvs.length * cw, Hh = 360;
  for (const id of ids) {
    const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px'; cv.style.display = 'block'; cv.style.marginBottom = '6px';
    const c = cv.getContext('2d')!; c.scale(dpr, dpr); BG(c, W, Hh);
    lvs.forEach((lv, i) => {
      const x = i * cw + cw / 2, s = animalScale(id);
      c.fillStyle = 'rgba(255,255,255,.4)'; c.font = '10px sans-serif'; c.textAlign = 'center'; c.fillText('Sv ' + lv, x, 11); c.textAlign = 'left';
      drawAnimalSprite(c, id, { x, y: 128, h: H * s, anim: 'walk', t: 0.2, team: 0, facing: 1, visualLevel: lv });
      drawAnimalSprite(c, id, { x, y: 240, h: H * s, anim: 'attack', atk: 0.5, team: 1, facing: -1, visualLevel: lv });
      drawAnimalSprite(c, id, { x, y: 350, h: H * s, anim: 'idle', t: 0.3, team: 0, facing: 1, visualLevel: lv });
    });
    const tag = document.createElement('div'); tag.textContent = id + ' — ' + resolveUnit(id).name; tag.style.cssText = 'font:bold 12px sans-serif;color:#cdb8f5;margin:6px 0 2px'; root.appendChild(tag); root.appendChild(cv);
  }
}

export function mountLab(root: HTMLElement, query = ''): void {
  const q = new URLSearchParams(query), mode = q.get('mode') ?? 'sheet';
  const ids = (q.get('u') ?? TROOP_ART_IDS.join(',')).split(',').filter(Boolean);
  const h = +(q.get('h') ?? 100), dpr = +(q.get('dpr') ?? (window.devicePixelRatio || 1));
  const lv = clampVisualLevel(+(q.get('lv') ?? 1));
  const lvSpec = q.get('lv'), allLv = [1, 2, 3, 4, 5, 6, 7, 8];
  const lvList = lvSpec && lvSpec.includes(',') ? lvSpec.split(',').map(x => clampVisualLevel(+x))
    : lvSpec && lvSpec.includes('-') ? allLv.filter(l => { const [a, b] = lvSpec.split('-').map(Number); return l >= a && l <= b; }) : lvSpec ? [lv] : allLv;
  const w = window as unknown as Record<string, unknown>, info: Record<string, unknown> = { mode, ids };
  const done = (): void => { w.__labInfo = info; w.__labDone = true; };
  try {
    if (mode === 'sizes') { sizes(root, ids, dpr, lv); done(); }
    else if (mode === 'evosize') { evosize(root, ids, dpr, lvList); done(); }
    else if (mode === 'evo') evo(root, ids, dpr, lvList).then(done, e => { info.error = String(e); done(); });
    else if (mode === 'bounds') { info.bounds = boundsCheck(ids, lvSpec ? lvList : [1]); done(); }
    else sheet(root, ids, h, dpr, pickCols(q.get('cols')), lv).then(done, e => { info.error = String(e); done(); });
  } catch (e) { info.error = String(e); done(); }
}
export type { AnimalAnim };
