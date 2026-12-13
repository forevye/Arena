// Savaş Merkezi — Hisar Baskını: bot rakip listesi ve rakip hisar önizlemesi (ilk kullanımda yüklenir).
// Rakipler `save.raid.opponents` içindedir; üretim ve hisar yerleşimi savaş simülasyonundan gelir (TROOP_API §7: generateOpponents / botFarm).
// Simülasyon projede yoksa SAHTE rakip/hisar üretilmez: liste/önizleme boş durumu açıkça gösterilir.
import { shell } from '../../app/shell';
import { sfx } from '../../app/audio';
import { getSave, now, rng, update } from '../../app/store';
import { fitCanvas, h, type Child } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { fmtDur, fmtNum } from '../../ui/format';
import { B, BUILDING_MAP } from '../../../shared/rules/data';
import { regionOf } from '../../../shared/rules/cards';
import { BUILD_MAX, BUILD_MIN, GRID_H, GRID_W, footprint } from '../../../shared/rules/farm';
import type { BotFarmSave, BuildingInst, BuildingKind, SaveData, ThemeId } from '../../../shared/types';
import { makeFarmCamera, type IsoCamera } from '../../iso/camera';
import { drawBuilding, drawFarmGround } from '../../art/world';
import { ARMY_CAP, raidReadiness } from './pure-core';
import { MAX_OPPONENTS, opponentView, opponentViews, type OpponentView } from './pure-more';
import { botBadge, btn, miniCard } from './ui';
import { liveSheet, powerPips } from './ui-pop';
import { once, openCardsFlow, startRaid } from './actions';
import { loadSim, type SimApi } from './sim-link';

type Phase = 'loading' | 'ready' | 'missing' | 'error';
let listClose: (() => void) | null = null;

/* ───────────── Rakip listesi ───────────── */
function ensureOpponents(api: SimApi): void {
  if (getSave().raid.opponents.length > 0) return;
  try {
    update(s => { if (s.raid.opponents.length === 0) s.raid.opponents = api.generateOpponents(s, now(), rng).slice(0, MAX_OPPONENTS); });
  } catch (e) { console.error('Rakipler üretilemedi', e); shell.toast('Rakipler üretilemedi.', 'err'); }
}

/** Yenileme: altın düşümü ile yeni liste TEK `update` içinde yapılır (liste üretilemezse altın düşmez). */
function reroll(api: SimApi | null): void {
  if (!api) { shell.toast('Rakip üreticisi henüz bağlı değil.', 'warn'); return; }
  once('reroll', 700, () => {
    const cost = B.raid.rerollGold;
    try {
      const res = update(s => {
        if (s.res.gold < cost) return 'poor' as const;
        const list = api.generateOpponents(s, now(), rng).slice(0, MAX_OPPONENTS);
        if (list.length === 0) return 'empty' as const;
        s.res.gold -= cost; s.raid.opponents = list;
        return 'ok' as const;
      });
      if (res === 'ok') sfx('coin');
      else shell.toast(res === 'poor' ? 'Yeterli altının yok.' : 'Yeni rakip bulunamadı.', 'warn');
    } catch (e) { console.error(e); shell.toast('Rakipler yenilenemedi.', 'err'); }
  });
}

function oppRow(v: OpponentView): HTMLElement {
  return h('article', { class: 'bt-opp' },
    h('div', { class: 'bt-opp-head' },
      h('span', { class: 'bt-opp-avatar', 'aria-hidden': 'true' }, icon('bot')),
      h('div', { class: 'bt-opp-name' }, h('b', null, v.name), botBadge()),
      powerPips(v.power)),
    h('div', { class: 'bt-meta' },
      h('span', { class: 'bt-pill' }, icon('trophy'), fmtNum(v.trophies)),
      h('span', { class: 'bt-pill bt-pill--loot' }, icon('gold'), `en çok ~${fmtNum(v.lootMax)}`)),
    v.penalty ? h('p', { class: 'bt-ready is-warn', role: 'status' }, icon('warning'),
      h('span', null, `Yakın zamanda saldırdın: ganimet %${Math.round((1 - B.raid.repeatPenalty) * 100)} azalır (${fmtDur(v.penaltyLeftSec)}).`)) : null,
    btn('İNCELE', () => openRaidPrep({ opponent: v.source }), { kind: 'gold', block: true, icon: 'm-raid' }));
}

function listView(phase: Phase, api: SimApi | null): Child[] {
  const s = getSave(), t = now();
  const opps = opponentViews(s, t), rd = raidReadiness(s), cost = B.raid.rerollGold;
  const out: Child[] = [h('p', { class: 'bt-lead' }, 'Rakipler BOT\'tur: yapay zekâ komutanlı hisarlar. Savunmalarını incele, sonra saldır.')];
  if (!rd.ok) {
    out.push(h('div', { class: 'bt-ready is-warn', role: 'status' }, icon('warning'), h('span', null, rd.errors[0] ?? 'Ordunu hazırla.')),
      btn('Ordu hazırla', () => openCardsFlow('army'), { kind: 'steel', sm: true, icon: 'army' }));
  }
  if (opps.length === 0) {
    out.push(h('div', { class: 'bt-empty' },
      h('b', null, phase === 'loading' ? 'Gözcüler rakip hisarları arıyor…' : 'Gözcüler henüz rakip hisar bulamadı.'),
      phase === 'missing' ? h('small', { class: 'bt-muted' }, 'Teknik not: rakip üretici (src/sim) projeye bağlı değil.') : null,
      phase === 'error' ? h('small', { class: 'bt-muted' }, 'Teknik not: rakip üretici yüklenemedi.') : null));
  } else out.push(h('div', { class: 'bt-list' }, ...opps.map(oppRow)));
  out.push(btn('Rakipleri yenile', () => reroll(api), { kind: 'steel', block: true, icon: 'refresh', sub: `${cost} altın`, soft: !api || s.res.gold < cost }));
  return out;
}

export function openRaidList(): void {
  let phase: Phase = 'loading', api: SimApi | null = null;
  const sheet = liveSheet('Hisar Baskını', ctx => { listClose = ctx.close; return listView(phase, api); }, '', () => { listClose = null; });
  void loadSim().then(a => {
    api = a; phase = a ? 'ready' : 'missing';
    if (a) ensureOpponents(a);          // liste boşsa ücretsiz ilk üretim (update bildirimi ekranı yeniler)
    sheet.refresh();
  });
}

/* ───────────── Rakip hisar önizlemesi ───────────── */
function parseOpponent(arg: unknown): BotFarmSave | null {
  const o = typeof arg === 'object' && arg !== null ? (arg as { opponent?: unknown }).opponent : null;
  if (typeof o !== 'object' || o === null) return null;
  const f = o as Partial<BotFarmSave>;
  if (typeof f.id !== 'string' || typeof f.botId !== 'string' || typeof f.name !== 'string' || typeof f.power !== 'number' || typeof f.trophies !== 'number' || typeof f.seed !== 'number') return null;
  return f as BotFarmSave;
}

function fitCamera(cam: IsoCamera, w: number, hh: number): void {
  cam.scale = 10; cam.ox = 0; cam.oy = 0;
  const zMax = 3.4;
  const pts = ([[0, 0, 0], [GRID_W, 0, 0], [GRID_W, GRID_H, 0], [0, GRID_H, 0], [0, 0, zMax], [GRID_W, 0, zMax], [GRID_W, GRID_H, zMax], [0, GRID_H, zMax], [GRID_W, GRID_H, -0.7], [0, GRID_H, -0.7]] as const)
    .map(([x, y, z]) => cam.project(x, y, z));
  const minX = Math.min(...pts.map(p => p.x)), maxX = Math.max(...pts.map(p => p.x));
  const minY = Math.min(...pts.map(p => p.y)), maxY = Math.max(...pts.map(p => p.y));
  const k = Math.min((w * 0.96) / (maxX - minX), (hh * 0.94) / (maxY - minY));
  cam.scale = 10 * k;
  cam.ox = w / 2 - ((minX + maxX) / 2) * k;
  cam.oy = hh / 2 - ((minY + maxY) / 2) * k;
}

/** Tek kare, animasyonsuz hisar çizimi (batarya dostu). Çizim art/world.ts API'siyle yapılır. */
function drawFortress(cv: HTMLCanvasElement, buildings: BuildingInst[], theme: ThemeId): void {
  if (!cv.isConnected) return;
  const { w, h: ch, dpr } = fitCanvas(cv, 2);
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, ch);
  const cam = makeFarmCamera(10);
  fitCamera(cam, w, ch);
  drawFarmGround(g, cam, theme, GRID_W, GRID_H, 0, { min: BUILD_MIN, max: BUILD_MAX });
  const fences = new Set(buildings.filter(b => b.kind === 'fence').map(b => `${b.x},${b.y}`));
  const items = buildings.map(b => ({ b, fp: footprint(b) }))
    .sort((a, c) => cam.depth(a.fp.x + a.fp.w / 2, a.fp.y + a.fp.d / 2) - cam.depth(c.fp.x + c.fp.w / 2, c.fp.y + c.fp.d / 2));
  for (const { b } of items) {
    try {
      const fence = b.kind === 'fence'
        ? { px: fences.has(`${b.x + 1},${b.y}`), nx: fences.has(`${b.x - 1},${b.y}`), py: fences.has(`${b.x},${b.y + 1}`), ny: fences.has(`${b.x},${b.y - 1}`) }
        : undefined;
      drawBuilding(g, cam, b.kind, b.x, b.y, { level: b.level, rot: b.rot, theme, t: 0, fence, fill: 0.7 });
    } catch (e) { console.error('Yapı çizilemedi', b.kind, e); }
  }
}

function previewBlock(opp: BotFarmSave, phase: Phase, farm: { buildings: BuildingInst[] } | null): HTMLElement {
  if (phase === 'ready' && farm) {
    const cv = h('canvas', { class: 'bt-preview', role: 'img', 'aria-label': 'Rakip hisar önizlemesi' });
    const theme = regionOf(opp.trophies).theme;
    requestAnimationFrame(() => drawFortress(cv, farm.buildings, theme));
    return cv;
  }
  const msg = phase === 'loading' ? 'Gözcüler hisarı inceliyor…' : phase === 'missing' ? 'Hisar önizlemesi için savaş simülasyonu projeye bağlı değil.' : 'Hisar önizlemesi hazırlanamadı.';
  return h('div', { class: 'bt-preview bt-preview--empty', role: 'status' }, icon('castle'), h('span', null, msg));
}

function defenseSummary(buildings: BuildingInst[]): HTMLElement {
  const count = (k: BuildingKind): number => buildings.filter(b => b.kind === k).length;
  const keep = buildings.find(b => b.kind === 'barn');
  const tip = (k: BuildingKind): string => BUILDING_MAP[k]?.name ?? k;
  return h('div', { class: 'bt-meta', 'aria-label': 'Hisar savunma özeti' },
    h('span', { class: 'bt-pill', title: tip('barn') }, icon('b-barn'), `Sv ${keep?.level ?? '?'}`),
    h('span', { class: 'bt-pill', title: tip('tower') }, icon('b-tower'), `×${count('tower')}`),
    h('span', { class: 'bt-pill', title: tip('fence') }, icon('b-fence'), `×${count('fence')}`));
}

function armyBlock(s: SaveData): HTMLElement {
  const units = Object.entries(s.army.reserve).filter(([, n]) => n > 0);
  const total = units.reduce((a, [, n]) => a + n, 0);
  return h('div', { class: 'bt-army' },
    h('div', { class: 'bt-army-head' }, h('b', null, 'Ordun'), h('small', { class: 'bt-muted' }, `${total}/${ARMY_CAP} birlik`)),
    units.length
      ? h('div', { class: 'bt-units' }, ...units.map(([id, n]) => h('div', { class: 'bt-unit' }, miniCard(id, 54), h('b', { class: 'num' }, `×${n}`))))
      : h('p', { class: 'bt-empty' }, 'Ordunda birlik yok.'),
    h('div', { class: 'bt-army-head' }, h('b', null, 'Büyüler'), h('small', { class: 'bt-muted' }, `${s.raidSpells.length}/${B.raid.spellSlots} yuva`)),
    h('div', { class: 'bt-units' }, ...Array.from({ length: B.raid.spellSlots }, (_, i) =>
      s.raidSpells[i] ? h('div', { class: 'bt-unit' }, miniCard(s.raidSpells[i], 54)) : h('span', { class: 'bt-deck-empty' }, '+'))),
    btn('Ordu ve büyüleri düzenle', () => openCardsFlow('army'), { kind: 'steel', sm: true, block: true, icon: 'army' }));
}

function prepView(opp: BotFarmSave, phase: Phase, farm: { buildings: BuildingInst[] } | null, close: () => void): Child[] {
  const s = getSave(), t = now();
  const v = opponentView(s, opp, t), rd = raidReadiness(s);
  const launch = (): void => { if (startRaid(opp)) { close(); listClose?.(); } };
  return [
    h('div', { class: 'bt-opp-head' },
      h('span', { class: 'bt-opp-avatar', 'aria-hidden': 'true' }, icon('bot')),
      h('div', { class: 'bt-opp-name' }, h('b', null, v.name), botBadge()),
      powerPips(v.power)),
    previewBlock(opp, phase, farm),
    phase === 'ready' && farm ? defenseSummary(farm.buildings) : null,
    h('div', { class: 'bt-facts' },
      h('div', null, h('small', null, 'Kupa'), h('b', { class: 'num' }, fmtNum(v.trophies))),
      h('div', null, h('small', null, 'Süre'), h('b', { class: 'num' }, fmtDur(B.raid.durationSec))),
      h('div', null, h('small', null, 'Ganimet'), h('b', { class: 'num' }, `~${fmtNum(v.lootMax)}`)),
      h('div', null, h('small', null, `%${B.raid.starPct} yıkımda`), h('b', { class: 'num' }, `~${fmtNum(v.lootHalf)}`))),
    v.penalty ? h('p', { class: 'bt-ready is-warn', role: 'status' }, icon('warning'),
      h('span', null, `Bu hisara yakın zamanda saldırdın: ganimet %${Math.round((1 - B.raid.repeatPenalty) * 100)} azalır (${fmtDur(v.penaltyLeftSec)}).`)) : null,
    armyBlock(s),
    rd.ok ? null : h('p', { class: 'bt-ready is-warn', role: 'status' }, icon('warning'), h('span', null, rd.errors[0] ?? 'Ordunu hazırla.')),
    btn('SALDIR', launch, { kind: 'ember', xl: true, block: true, icon: 'm-raid', soft: !rd.ok }),
  ];
}

export function openRaidPrep(arg?: unknown): void {
  const opp = parseOpponent(arg);
  if (!opp) { shell.toast('Rakip bulunamadı.', 'warn'); return; }
  let phase: Phase = 'loading';
  let farm: { buildings: BuildingInst[] } | null = null;
  const sheet = liveSheet('Rakip Hisar', ctx => prepView(opp, phase, farm, ctx.close));
  void loadSim().then(api => {
    if (!api) phase = 'missing';
    else {
      try { farm = api.botFarm(opp); phase = 'ready'; }
      catch (e) { console.error('Rakip hisar çözülemedi', e); phase = 'error'; }
    }
    sheet.refresh();
  });
}
