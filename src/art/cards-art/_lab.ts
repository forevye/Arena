// Görsel laboratuvar (yalnız geliştirme aracı; oyuna/üretim paketine girmez).
// Büyü, sandık, amblem, nadirlik çerçevesi ve CANLI savaş etkilerini tek sayfada gösterir.
// Açmak için: `npm run dev` → /src/art/cards-art/_lab.html
import type { ChestType, Rarity, SpellFx } from '../../../shared/types';
import { RARITIES } from '../../../shared/rules/data';
import { EMBLEM_COUNT, drawSpellFx, getChestUrl, getEmblemUrl, getRarityFrameUrl, getSpellArtUrl } from '../cards-art';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css = '', parent?: HTMLElement, text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; parent?.appendChild(e); return e;
};
const img = (src: string, size: number, parent: HTMLElement, bg = 'radial-gradient(circle at 50% 38%,#8a63b8,#4d3375 78%)'): HTMLImageElement => {
  const i = el('img', `width:${size}px;height:${size}px;border-radius:10px;background:${bg}`, parent); i.src = src; return i;
};
const section = (title: string): HTMLElement => { el('h2', 'margin:18px 12px 6px;font-size:15px;color:#ffd86b', document.body, title); return el('div', 'display:flex;flex-wrap:wrap;gap:10px;padding:0 12px', document.body); };

const SPELLS: SpellFx[] = ['heal', 'lightning', 'haste', 'shield', 'poison', 'freeze'];
const CHESTS: ChestType[] = ['wood', 'silver', 'gold', 'magic', 'legend'];
const RARS: Rarity[] = ['normal', 'ender', 'destansi', 'efsanevi', 'ozel'];

let box = section('Büyü kartı sanatı (256 px)');
for (const id of SPELLS) img(getSpellArtUrl(id), 160, box);

box = section('Sandıklar: kapalı / açık (256 px)');
for (const t of CHESTS) for (const open of [false, true]) img(getChestUrl(t, open), 140, box);

box = section(`Amblemler (${EMBLEM_COUNT} adet, 128 px)`);
for (let i = 0; i < EMBLEM_COUNT; i++) img(getEmblemUrl(i), 96, box);

box = section('Nadirlik çerçeveleri (kartın üstüne bindirilmiş)');
for (const cw of [150, 92, 64]) for (const r of RARS) {
  const card = el('div', `position:relative;width:${cw}px;aspect-ratio:4/5.3;border:3px solid #34222B;border-radius:${cw * 0.14}px;overflow:hidden;box-sizing:content-box;background:radial-gradient(circle at 50% 38%,${RARITIES[r].color},${RARITIES[r].dark} 90%)`, box);
  const a = el('img', 'position:absolute;left:3%;top:12%;width:94%;height:63%;object-fit:contain', card); a.src = getSpellArtUrl(SPELLS[RARS.indexOf(r)]);
  const f = el('img', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none', card); f.src = getRarityFrameUrl(r);
  el('div', `position:absolute;left:0;right:0;bottom:0;height:24%;background:linear-gradient(${RARITIES[r].dark},#2a1f25);border-top:2px solid #34222B;color:#fff;font:800 ${cw / 92 * 11}px sans-serif;display:flex;align-items:center;justify-content:center`, card, RARITIES[r].name);
}

// CANLI savaş etkileri: her biri kendi döngüsünde oynar (t saniye, life = t / süre).
box = section('Savaş etkileri (canlı) — zemin elipsi 84×42 px');
const PERIOD: Record<SpellFx, number> = { heal: 4, lightning: 1.4, haste: 6, shield: 6, poison: 6, freeze: 3 };
const tiles = SPELLS.map(fx => {
  const wrap = el('div', 'text-align:center', box); const cv = el('canvas', 'border-radius:10px;display:block', wrap); cv.width = 260; cv.height = 200;
  el('div', 'font-size:12px;opacity:.8', wrap, fx); return { fx, ctx: cv.getContext('2d')! };
});
let t0 = performance.now(), paused = false;
const btn = el('button', 'margin:10px 12px;padding:6px 14px', document.body, 'Duraklat'); btn.onclick = () => { paused = !paused; btn.textContent = paused ? 'Oynat' : 'Duraklat'; if (!paused) t0 = performance.now() - frozenT * 1000; };
let frozenT = 0;
const frame = (now: number): void => {
  if (!paused) frozenT = (now - t0) / 1000;
  for (const { fx, ctx } of tiles) {
    const t = frozenT % PERIOD[fx];
    const g = ctx.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, '#3a4a3a'); g.addColorStop(1, '#26331f'); ctx.fillStyle = g; ctx.fillRect(0, 0, 260, 200);
    drawSpellFx(ctx, fx, 130, 130, 84, 42, t, t / PERIOD[fx]);
  }
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
