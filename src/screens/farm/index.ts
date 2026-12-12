// ÜS EKRANI — tam ekran izometrik köy + oyun HUD'ı.
// Düzen (portre): sol-üst oyuncu/kupa/inşaatçı, sağ-üst kaynak çubukları, sol-alt SALDIR, sağ-alt MAĞAZA.
// Dokunma: sürükle = kaydır, iki parmak = yakınlaştır, yapıya dokun = seç (üretim baloncuğuna dokun = topla).
// Tüm kural işlemleri `shared/rules/farm` üzerinden yapılır; bu dosya yalnızca görünüm ve girdiyi yönetir.
import { shell } from '../../app/shell';
import { getSave, now, on, subscribe, update } from '../../app/store';
import { onTick } from '../../app/ticker';
import { haptic, sfx } from '../../app/audio';
import {
  applyView, buildStatus, clampView, defaultView, depthKey, fitScale, groundPoint, hudModel, panBy, pickBuilding,
  producerBubble, snapPlacement, zoomAt, type View,
} from '../../app/pure/farmview';
import { BUILDING_MAP } from '../../../shared/rules/data';
import {
  BUILD_MAX, BUILD_MIN, GRID_H, GRID_W, build, canBuild, canPlace, collect, countKind, findFreeSpot, footprint, barnLevel, levelDef, limitFor,
  moveBuilding, placementCells, speedUp, speedUpGems, startUpgrade, stored, upgradeInfo, isProducer,
} from '../../../shared/rules/farm';
import { regionOf } from '../../../shared/rules/cards';
import type { BuildingInst, BuildingKind, ThemeId } from '../../../shared/types';
import { IsoCamera, makeFarmCamera } from '../../iso/camera';
import { groundRect, roundRectPath } from '../../iso/draw';
import { INK } from '../../art/palette';
import {
  buildingHeight, drawBuilding, drawBuildingThumb, drawFarmGround, drawScenery, drawWorldBackdrop, makeFarmDecor, type SceneryItem,
} from '../../art/world';
import { icon as iconSvg, type IconName } from '../../art';
import { bar, btn, icon, setBar } from '../../ui/widgets';
import { fitCanvas, h, loop } from '../../ui/dom';
import { fmtDur, fmtNum } from '../../ui/format';

interface Placement { mode: 'new' | 'move'; kind: BuildingKind; id?: string; x: number; y: number; rot: 0 | 1 }
interface Float { wx: number; wy: number; wz: number; text: string; color: string; born: number }

const TAP_SLOP = 8;
const BUILDABLE: BuildingKind[] = ['shelter', 'camp', 'goldfield', 'storage', 'lab', 'tower', 'fence'];

const imgCache = new Map<IconName, HTMLImageElement>();
/** Tuval üstüne çizilecek ikon görseli (yüklenene kadar null). */
function iconImg(name: IconName): HTMLImageElement | null {
  let im = imgCache.get(name);
  if (!im) {
    im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(name).replace('<svg ', '<svg width="96" height="96" '));
    imgCache.set(name, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

export function register(): void {
  shell.register('farm', mountFarm);
}

function mountFarm(root: HTMLElement): () => void {
  shell.setChrome({ top: false, tabs: false });

  /* ───── DOM ───── */
  const canvas = h('canvas', { class: 'farm-canvas', 'aria-label': 'Üs haritası' });
  const ctx = canvas.getContext('2d')!;

  const lvl = h('span', { class: 'fh-lvl-n txt-outline-sm' }, '1');
  const nameEl = h('b', { class: 'ellipsis' }, '');
  const xp = bar(0, '', 'blue');
  const player = h('button', { class: 'fh-player', type: 'button', 'aria-label': 'Profil' },
    h('span', { class: 'fh-lvl' }, icon('xp', 'fh-lvl-star'), lvl), h('span', { class: 'fh-plate' }, nameEl, xp));
  player.addEventListener('click', () => { sfx('tap'); shell.goto('profile'); });

  const trophyN = h('span', { class: 'num' }, '0');
  const builderN = h('span', { class: 'num' }, '0/0');
  const chips = h('div', { class: 'fh-chips' },
    h('div', { class: 'chip fh-chip' }, icon('trophy'), trophyN),
    h('div', { class: 'chip fh-chip', title: 'Boştaki inşaatçı' }, icon('hammer'), builderN));

  const mkRes = (name: IconName, cls: string): { el: HTMLElement; set(v: number, frac: number, cap?: number): void } => {
    const fill = h('i'), val = h('span', { class: 'num' }, '0');
    const el = h('div', { class: 'fh-res ' + cls }, fill, val, icon(name, 'fh-res-ico'));
    return { el, set(v, frac, cap) { val.textContent = fmtNum(v); fill.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%'; el.title = cap ? `${fmtNum(v)} / ${fmtNum(cap)}` : ''; } };
  };
  const rGold = mkRes('gold', 'gold'), rEss = mkRes('essence', 'essence'), rGem = mkRes('gem', 'gem');
  const resBox = h('div', { class: 'fh-resbox' }, rGold.el, rEss.el, rGem.el);

  const questBtn = h('button', { class: 'fh-rbtn', type: 'button', 'aria-label': 'Görevler ve ödüller' }, icon('quest'), h('small', null, 'Görev'));
  questBtn.addEventListener('click', () => { sfx('tap'); shell.goto('clan'); });
  const cardsBtn = h('button', { class: 'fh-rbtn', type: 'button', 'aria-label': 'Kartlar' }, icon('tab-cards'), h('small', null, 'Kart'));
  cardsBtn.addEventListener('click', () => { sfx('tap'); shell.goto('cards'); });
  const rail = h('div', { class: 'fh-rail' }, questBtn, cardsBtn);

  const bigBtn = (cls: string, ico: IconName, label: string, on: () => void): HTMLButtonElement => {
    const b = h('button', { class: 'fh-big ' + cls, type: 'button' }, icon(ico, 'fh-big-ico'), h('span', { class: 'txt-outline-sm' }, label));
    b.addEventListener('click', () => { sfx('tap'); haptic(10); on(); });
    return b;
  };
  const attackBtn = bigBtn('attack', 'sword', 'SALDIR!', () => shell.goto('battle'));
  const shopBtn = bigBtn('shop', 'shop', 'MAĞAZA', () => openShop());
  const bottom = h('div', { class: 'fh-bottom' }, attackBtn, shopBtn);

  const selBar = h('div', { class: 'fh-sel hidden' });
  const placeBar = h('div', { class: 'fh-place hidden' });
  const hud = h('div', { class: 'fh' },
    h('div', { class: 'fh-tl' }, player, chips), resBox, rail, bottom, selBar, placeBar);
  root.append(h('div', { class: 'farm' }, canvas, hud));

  /* ───── Durum ───── */
  const cam: IsoCamera = makeFarmCamera();
  let W = 1, Hh = 1, dpr = 1;
  let view: View = defaultView(cam, 390);
  let viewInit = false;
  let sel: string | null = null;
  let place: Placement | null = null;
  let t = 0;
  const floats: Float[] = [];
  let theme: ThemeId = 'meadow';
  let decor: SceneryItem[] = [];
  let decorKey = '';
  let backdrop: HTMLCanvasElement | null = null, backdropKey = '';
  let groundC: HTMLCanvasElement | null = null, groundKey = '';

  const heightOf = (b: BuildingInst): number => buildingHeight(b.kind, b.level);
  const buildingOf = (id: string | null): BuildingInst | undefined => id ? getSave().farm.buildings.find(b => b.id === id) : undefined;

  /* ───── Yerleşim ve görünüm ───── */
  function layout(): void {
    const r = fitCanvas(canvas, getSave().settings.quality === 'low' ? 1 : 2);
    W = r.w; Hh = r.h; dpr = r.dpr;
    if (!viewInit && W > 10) {
      view = defaultView(cam, W); viewInit = true;
      const barn = getSave().farm.buildings.find(b => b.kind === 'barn');
      if (barn) { const f = footprint(barn); view.cx = f.x + f.w / 2; view.cy = f.y + f.d / 2; }
    }
    view = clampView(view, cam, W);
  }
  const ro = new ResizeObserver(layout);
  ro.observe(canvas);
  layout();

  function setView(v: View): void { view = clampView(v, cam, W); }

  /* ───── Seçim ───── */
  function select(id: string | null): void {
    if (sel === id) return;
    sel = id; refreshSel();
    if (id) { sfx('tap'); haptic(8); }
  }

  function float(wx: number, wy: number, wz: number, text: string, color = '#FFE27A'): void { floats.push({ wx, wy, wz, text, color, born: t }); }
  const centerOf = (b: BuildingInst): { x: number; y: number } => { const f = footprint(b); return { x: f.x + f.w / 2, y: f.y + f.d / 2 }; };

  /* ───── Eylemler ───── */
  function doCollect(b: BuildingInst): void {
    const r = update(s => collect(s, b.id, now()));
    const c = centerOf(b);
    if (r.ok) {
      const n = r.gold + r.essence;
      float(c.x, c.y, buildingHeight(b.kind, b.level) + 0.4, '+' + fmtNum(n), r.gold ? '#FFE27A' : '#E4CFFF');
      sfx('coin'); haptic(12);
    } else { shell.toast(r.reason ?? 'Toplanamadı.', 'warn'); sfx('error'); }
  }
  function doUpgrade(b: BuildingInst): void {
    const r = update(s => startUpgrade(s, b.id, now()));
    const c = centerOf(b);
    if (r.ok) { sfx('upgrade'); haptic(14); float(c.x, c.y, buildingHeight(b.kind, b.level) + 0.4, r.time > 0 ? 'Geliştiriliyor' : 'Seviye ' + r.toLevel, '#BFF2A8'); }
    else { shell.toast(r.reason ?? 'Geliştirilemedi.', 'warn'); sfx('error'); }
  }
  async function doSpeedUp(b: BuildingInst): Promise<void> {
    if (!b.upgrading) return;
    const gems = speedUpGems(b.upgrading.endsAt, now());
    const ok = await shell.confirm({ title: 'Hızlandır', text: `${b.level < 1 ? 'İnşaatı' : 'Geliştirmeyi'} ${fmtNum(gems)} mücevherle hemen bitir?`, yes: `${fmtNum(gems)} 💎`, no: 'Vazgeç' });
    if (!ok) return;
    const r = update(s => speedUp(s, b.id, now()));
    if (r.ok) { sfx('gem'); haptic(16); } else { shell.toast(r.reason ?? 'Hızlandırılamadı.', 'warn'); sfx('error'); }
  }
  function openInfo(b: BuildingInst): void {
    const def = BUILDING_MAP[b.kind];
    const lv = Math.max(1, b.level), l = levelDef(b.kind, lv), n = lv < def.maxLevel ? levelDef(b.kind, lv + 1) : null;
    const row = (label: string, cur: number | undefined, next: number | undefined, unit = ''): HTMLElement | null =>
      cur == null ? null : h('div', { class: 'info-row' }, h('span', null, label), h('b', null, `${fmtNum(cur)}${unit}`), n && next != null && next !== cur ? h('em', null, `→ ${fmtNum(next)}${unit}`) : null);
    shell.modal({
      title: `${def.name} · Sv ${lv}`,
      body: h('div', { class: 'info' },
        h('p', null, def.desc),
        h('div', { class: 'info-grid' },
          row('Can', l.hp, n?.hp), row('Üretim / sa', l.perHour, n?.perHour), row('Kapasite', l.capacity, n?.capacity),
          row('Koruma', l.protectPct, n?.protectPct, '%'), row('Hasar', l.dmg, n?.dmg), row('Menzil', l.range, n?.range)),
        n ? h('small', { class: 'muted-text' }, `Sonraki seviye: ${fmtNum(n.cost)} altın • ${n.time ? fmtDur(n.time) : 'anında'}`) : h('small', { class: 'muted-text' }, 'En yüksek seviyede.')),
      actions: [{ label: 'Tamam', kind: 'green' }],
    });
  }

  /* ───── Yerleştirme ───── */
  function startPlacement(p: Omit<Placement, 'x' | 'y'> & Partial<Pick<Placement, 'x' | 'y'>>): void {
    const s = getSave();
    let x = p.x, y = p.y;
    if (x == null || y == null) {
      const spot = findFreeSpot(s.farm.buildings, p.kind, p.rot, { x: view.cx, y: view.cy });
      if (!spot) { shell.toast('Üste boş alan kalmadı.', 'warn'); return; }
      x = spot.x; y = spot.y;
    }
    place = { mode: p.mode, kind: p.kind, id: p.id, x, y, rot: p.rot };
    sel = null; refreshSel(); refreshPlace();
  }
  function placementCheck(): { ok: boolean; reason?: string } {
    if (!place) return { ok: false };
    const s = getSave();
    return canPlace(s.farm.buildings, place.kind, place.x, place.y, place.rot, place.id);
  }
  function movePlacementTo(sx: number, sy: number): void {
    if (!place) return;
    const g = groundPoint(cam, sx, sy);
    const p = snapPlacement(place.kind, g.x, g.y, place.rot);
    if (p.x !== place.x || p.y !== place.y) { place.x = p.x; place.y = p.y; refreshPlace(); }
  }
  function confirmPlacement(): void {
    if (!place) return;
    const p = place, ok = placementCheck();
    if (!ok.ok) { shell.toast(ok.reason ?? 'Buraya yerleştirilemez.', 'warn'); sfx('error'); return; }
    if (p.mode === 'move') {
      const r = update(s => moveBuilding(s, p.id!, p.x, p.y, p.rot));
      if (r.ok) { sfx('build'); haptic(12); place = null; sel = p.id ?? null; refreshPlace(); refreshSel(); } else shell.toast(r.reason ?? 'Taşınamadı.', 'warn');
      return;
    }
    const r = update(s => build(s, p.kind, p.x, p.y, p.rot, now()));
    if (!r.ok) { shell.toast(r.reason ?? 'Kurulamadı.', 'warn'); sfx('error'); place = null; refreshPlace(); return; }
    sfx('build'); haptic(16);
    const b = r.building!;
    // Çit sürekli döşenir: bir sonraki çit yanına gelir (altın yettiği sürece).
    if (p.kind === 'fence' && canBuild(getSave(), 'fence').ok) {
      const next = findFreeSpot(getSave().farm.buildings, 'fence', 0, { x: p.x + 1, y: p.y });
      if (next) { place = { ...p, x: next.x, y: next.y }; refreshPlace(); return; }
    }
    place = null; sel = b.id; refreshPlace(); refreshSel();
  }
  function cancelPlacement(): void {
    const id = place?.id ?? null;
    place = null; refreshPlace();
    if (id) { sel = id; refreshSel(); }
  }

  function refreshPlace(): void {
    placeBar.classList.toggle('hidden', !place);
    bottom.classList.toggle('hidden', !!place || !!sel);
    if (!place) { placeBar.replaceChildren(); return; }
    const def = BUILDING_MAP[place.kind], chk = placementCheck(), l = levelDef(place.kind, 1);
    const sq = def.w === def.d;
    const info = h('div', { class: 'fh-pinfo' },
      h('b', null, place.mode === 'move' ? `${def.name} · taşı` : def.name),
      h('small', { class: chk.ok ? '' : 'bad' }, chk.ok ? (place.mode === 'move' ? 'Parmağınla sürükle' : `${fmtNum(l.cost)} altın • ${l.time ? fmtDur(l.time) : 'anında'}`) : (chk.reason ?? '')));
    const cancel = btn(icon('cross'), { kind: 'red', size: 'sm', round: true, onClick: cancelPlacement });
    cancel.setAttribute('aria-label', 'Vazgeç');
    const ok = btn(icon('check'), { kind: 'green', size: 'sm', round: true, disabled: !chk.ok, onClick: confirmPlacement });
    ok.setAttribute('aria-label', 'Onayla');
    const rot = sq ? null : btn(icon('rotate'), { kind: 'blue', size: 'sm', round: true, onClick: () => {
      if (!place) return;
      const nr: 0 | 1 = place.rot === 1 ? 0 : 1;
      const p = snapPlacement(place.kind, place.x + footprint({ kind: place.kind, x: 0, y: 0, rot: place.rot }).w / 2, place.y + footprint({ kind: place.kind, x: 0, y: 0, rot: place.rot }).d / 2, nr);
      place.rot = nr; place.x = p.x; place.y = p.y; refreshPlace();
    } });
    rot?.setAttribute('aria-label', 'Döndür');
    const nodes: HTMLElement[] = [cancel, info]; if (rot) nodes.push(rot); nodes.push(ok);
    placeBar.replaceChildren(...nodes);
  }

  /* ───── Seçim çubuğu ───── */
  const lbl = (ico: IconName, text: string): HTMLElement => h('span', { class: 'fh-lbl' }, icon(ico), text);
  function refreshSel(): void {
    const b = buildingOf(sel);
    if (sel && !b) sel = null;
    selBar.classList.toggle('hidden', !b);
    bottom.classList.toggle('hidden', !!place || !!b);
    if (!b) { selBar.replaceChildren(); return; }
    const s = getSave(), tms = now(), def = BUILDING_MAP[b.kind], st = buildStatus(b, tms);
    const title = h('div', { class: 'fh-stitle' },
      h('b', null, def.name), h('span', { class: 'pill pill-blue' }, b.level < 1 ? 'İnşaat' : `Sv ${b.level}`),
      btn(icon('info'), { kind: 'wood', size: 'sm', round: true, class: 'fh-info', onClick: () => openInfo(b) }),
      btn(icon('close'), { kind: 'red', size: 'sm', round: true, class: 'fh-sclose', onClick: () => select(null) }));
    const acts = h('div', { class: 'fh-sacts' });
    if (st.phase !== 'idle') {
      const gems = speedUpGems(b.upgrading!.endsAt, tms);
      const pb = bar(st.frac, fmtDur(st.leftSec), 'blue'); pb.classList.add('fh-sprog');
      acts.append(pb, btn(lbl('speed', 'Hızlandır'), { kind: 'yellow', size: 'sm', sub: `${fmtNum(gems)} 💎`, onClick: () => { void doSpeedUp(b); } }));
    } else {
      const u = upgradeInfo(s, b.id);
      if (isProducer(b.kind)) {
        const amt = Math.floor(stored(b, tms));
        acts.append(btn(lbl('collect', 'Topla'), { kind: amt >= 1 ? 'yellow' : 'wood', size: 'sm', sub: fmtNum(amt), onClick: () => doCollect(b) }));
      }
      if (u.maxed) acts.append(h('span', { class: 'pill pill-gold' }, 'En yüksek seviye'));
      else acts.append(btn(lbl('upgrade', 'Geliştir'), { kind: u.ok ? 'green' : 'wood', size: 'sm', sub: u.cost ? `${fmtNum(u.cost)} • ${u.time ? fmtDur(u.time) : 'anında'}` : undefined, onClick: () => doUpgrade(b) }));
      acts.append(btn(lbl('move', 'Taşı'), { kind: 'blue', size: 'sm', onClick: () => startPlacement({ mode: 'move', kind: b.kind, id: b.id, x: b.x, y: b.y, rot: b.rot ?? 0 }) }));
    }
    selBar.replaceChildren(title, acts);
  }

  /* ───── Mağaza ───── */
  function openShop(): void {
    const s = getSave();
    const barn = barnLevel(s.farm.buildings);
    const cards = BUILDABLE.map(kind => {
      const def = BUILDING_MAP[kind], l = levelDef(kind, 1), lim = limitFor(kind, barn), have = countKind(s.farm.buildings, kind), can = canBuild(s, kind);
      const cv = h('canvas', { class: 'shop-thumb', width: '176', height: '136' });
      drawBuildingThumb(cv.getContext('2d')!, 176, 136, kind, 1, theme);
      const locked = lim <= 0;
      const card = h('button', { class: 'shop-card' + (can.ok ? '' : ' off'), type: 'button' },
        cv, h('b', null, def.name),
        h('span', { class: 'shop-cost' }, icon('gold'), h('span', { class: 'num' }, fmtNum(l.cost)), l.time ? h('small', null, fmtDur(l.time)) : h('small', null, 'anında')),
        h('small', { class: can.ok ? 'muted-text' : 'bad' }, locked ? `Ahır Sv ${Math.max(2, (BUILDING_MAP.barn.limits?.[kind] ?? []).findIndex(n => n > 0) + 1)} gerekir` : can.ok ? `${have}/${lim} kurulu` : (can.reason ?? '')),
        locked ? h('span', { class: 'shop-lock' }, icon('lock')) : null);
      card.addEventListener('click', () => {
        if (!can.ok) { shell.toast(can.reason ?? 'Şimdi kurulamaz.', 'warn'); sfx('error'); return; }
        sfx('tap'); shell.closeTopOverlay(); startPlacement({ mode: 'new', kind, rot: 0 });
      });
      return card;
    });
    shell.sheet({ title: 'Mağaza', body: h('div', { class: 'shop-grid' }, ...cards) });
  }

  /* ───── Girdi (dokunma / fare) ───── */
  const pts = new Map<number, { x: number; y: number }>();
  let gesture: { moved: boolean; mode: 'pan' | 'ghost'; sx: number; sy: number; lx: number; ly: number } | null = null;
  let pinch: { d0: number; s0: number } | null = null;
  const local = (e: PointerEvent): { x: number; y: number } => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const dist = (): number => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = (): { x: number; y: number } => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    const p = local(e); pts.set(e.pointerId, p);
    if (pts.size === 2) { pinch = { d0: dist(), s0: view.scale }; gesture = null; return; }
    let mode: 'pan' | 'ghost' = 'pan';
    if (place) {
      const g = groundPoint(cam, p.x, p.y), f = footprint({ kind: place.kind, x: place.x, y: place.y, rot: place.rot });
      if (g.x >= f.x - 0.8 && g.x <= f.x + f.w + 0.8 && g.y >= f.y - 0.8 && g.y <= f.y + f.d + 0.8) mode = 'ghost';
    }
    gesture = { moved: false, mode, sx: p.x, sy: p.y, lx: p.x, ly: p.y };
  });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = local(e); pts.set(e.pointerId, p);
    if (pinch && pts.size >= 2) {
      const m = mid();
      setView(zoomAt(view, cam, pinch.s0 * (dist() / Math.max(1, pinch.d0)), m.x, m.y, W, Hh));
      return;
    }
    if (!gesture) return;
    if (!gesture.moved && Math.hypot(p.x - gesture.sx, p.y - gesture.sy) > TAP_SLOP) gesture.moved = true;
    if (!gesture.moved) return;
    if (gesture.mode === 'ghost') movePlacementTo(p.x, p.y);
    else setView(panBy(view, cam, p.x - gesture.lx, p.y - gesture.ly, W, Hh));
    gesture.lx = p.x; gesture.ly = p.y;
  });
  const endPointer = (e: PointerEvent): void => {
    const p = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!gesture || !p) return;
    const g = gesture; gesture = null;
    if (!g.moved && e.type === 'pointerup') handleTap(p.x, p.y);
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', e => { gesture = null; endPointer(e); });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const p = local(e as unknown as PointerEvent);
    setView(zoomAt(view, cam, view.scale * Math.exp(-e.deltaY * 0.0015), p.x, p.y, W, Hh));
  }, { passive: false });

  function handleTap(sx: number, sy: number): void {
    if (place) { movePlacementTo(sx, sy); return; }
    const s = getSave(), tms = now();
    const b = pickBuilding(cam, s.farm.buildings, sx, sy, heightOf);
    if (!b) { select(null); return; }
    if (producerBubble(b, tms).show) { doCollect(b); return; }
    select(b.id);
  }

  /* ───── HUD yenileme ───── */
  function refreshHud(): void {
    const s = getSave(), m = hudModel(s, now());
    lvl.textContent = String(m.level); nameEl.textContent = m.name; setBar(xp, m.xpFrac);
    trophyN.textContent = fmtNum(m.trophies);
    builderN.textContent = `${m.builders.free}/${m.builders.total}`;
    rGold.set(m.gold.value, m.gold.frac, m.gold.cap);
    rEss.set(m.essence, Math.min(1, m.essence / 300));
    rGem.set(m.gems, Math.min(1, m.gems / 100));
    questBtn.classList.toggle('has-dot', m.rewardsReady);
    const r = regionOf(s.res.bestTrophies > s.res.trophies ? s.res.bestTrophies : s.res.trophies);
    if (r && r.theme !== theme) { theme = r.theme; }
  }
  const offStore = subscribe(() => { refreshHud(); refreshSel(); if (place) refreshPlace(); });
  const offTick = onTick(() => { refreshHud(); if (sel) refreshSel(); });
  const offDone = on<string[]>('buildingDone', ids => {
    const s = getSave();
    for (const id of ids ?? []) { const b = s.farm.buildings.find(x => x.id === id); if (b) { const c = centerOf(b); float(c.x, c.y, buildingHeight(b.kind, b.level) + 0.4, 'Hazır!', '#BFF2A8'); sfx('ok'); } }
  });
  refreshHud(); refreshSel(); refreshPlace();

  /* ───── Çizim ───── */
  function ensureCaches(): void {
    const s = getSave();
    const dk = theme + ':' + s.raid.seed;
    if (dk !== decorKey) { decor = makeFarmDecor(theme, s.raid.seed); decorKey = dk; }
    const bk = `${theme}|${W}x${Hh}|${dpr}`;
    if (!backdrop || bk !== backdropKey) {
      backdrop = document.createElement('canvas'); backdrop.width = Math.round(W * dpr); backdrop.height = Math.round(Hh * dpr);
      const c = backdrop.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWorldBackdrop(c, W, Hh, theme); backdropKey = bk;
    }
    const gk = `${bk}|${cam.scale.toFixed(3)}|${cam.ox.toFixed(1)}|${cam.oy.toFixed(1)}`;
    if (!groundC || gk !== groundKey) {
      groundC = document.createElement('canvas'); groundC.width = Math.round(W * dpr); groundC.height = Math.round(Hh * dpr);
      const c = groundC.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFarmGround(c, cam, theme, GRID_W, GRID_H, 0); groundKey = gk;
    }
  }

  function label(text: string, x: number, y: number, fg = '#fff', size = 13): void {
    ctx.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
    ctx.fillStyle = fg; ctx.fillText(text, x, y);
  }

  function drawOverlays(buildings: readonly BuildingInst[], tms: number, anim: number): void {
    for (const b of buildings) {
      if (place?.mode === 'move' && place.id === b.id) continue;
      const c = centerOf(b), top = cam.project(c.x, c.y, buildingHeight(b.kind, b.level));
      const st = buildStatus(b, tms);
      if (st.phase !== 'idle') {
        const w = 74, hh = 20, x = top.x - w / 2, y = top.y - 26;
        roundRectPath(ctx, x, y, w, hh, 10); ctx.fillStyle = 'rgba(30,22,28,.88)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
        roundRectPath(ctx, x + 2, y + 2, Math.max(6, (w - 4) * st.frac), hh - 4, 8); ctx.fillStyle = '#4FB4EC'; ctx.fill();
        label(fmtDur(st.leftSec), top.x, y + hh / 2 + 0.5, '#fff', 11);
        const ic = iconImg('hammer'); if (ic) ctx.drawImage(ic, x - 12, y - 6, 26, 26);
        continue;
      }
      const bub = producerBubble(b, tms);
      if (bub.show) {
        const bob = Math.sin(anim * 3 + c.x) * 3, r = 17, x = top.x, y = top.y - 24 + bob;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = bub.full ? '#FFF3C4' : '#FFF3D6'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 5, y + r - 2); ctx.lineTo(x, y + r + 6); ctx.lineTo(x + 5, y + r - 2); ctx.fillStyle = '#FFF3D6'; ctx.fill();
        const ic = iconImg(b.kind === 'lab' ? 'essence' : 'gold'); if (ic) ctx.drawImage(ic, x - 12, y - 12, 24, 24);
        if (bub.full) { ctx.beginPath(); ctx.arc(x, y, r + 3 + Math.sin(anim * 6) * 1.5, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,226,122,.9)'; ctx.lineWidth = 2; ctx.stroke(); }
      }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i], age = anim - f.born;
      if (age > 1.3) { floats.splice(i, 1); continue; }
      const p = cam.project(f.wx, f.wy, f.wz + age * 0.9);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 0.7) / 0.6);
      label(f.text, p.x, p.y, f.color, 16);
      ctx.globalAlpha = 1;
    }
  }

  function drawPlacement(buildings: readonly BuildingInst[], anim: number): void {
    if (!place) return;
    // ızgara
    ctx.save(); ctx.lineWidth = 1;
    for (let j = BUILD_MIN; j < BUILD_MAX; j++) for (let i = BUILD_MIN; i < BUILD_MAX; i++) groundRect(ctx, cam, i, j, 1, 1, null, 'rgba(255,255,255,.22)', 1);
    ctx.restore();
    const cells = placementCells(buildings, place.kind, place.x, place.y, place.rot, place.id);
    for (const c of cells) groundRect(ctx, cam, c.x, c.y, 1, 1, c.ok ? 'rgba(88,185,90,.55)' : 'rgba(217,101,82,.6)', 'rgba(255,255,255,.55)', 1.5);
    ctx.save(); ctx.globalAlpha = 0.82;
    drawBuilding(ctx, cam, place.kind, place.x, place.y, { level: place.mode === 'move' ? Math.max(1, buildingOf(place.id ?? null)?.level ?? 1) : 1, rot: place.rot, t: anim, theme, fill: 0.5 });
    ctx.restore();
  }

  function frame(dt: number): void {
    const reduced = getSave().settings.reducedMotion;
    t += reduced ? 0 : dt;
    const anim = t, tms = now(), s = getSave();
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(Hh * dpr)) layout();
    applyView(cam, view, W, Hh);
    ensureCaches();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, Hh);
    ctx.drawImage(backdrop!, 0, 0, W, Hh);
    ctx.drawImage(groundC!, 0, 0, W, Hh);

    // sahne: dekor + yapılar, arkadan öne
    type Item = { key: number; draw: () => void };
    const items: Item[] = [];
    for (const d of decor) items.push({ key: cam.depth(d.x, d.y), draw: () => drawScenery(ctx, cam, d, theme, anim) });
    const fences = new Set(s.farm.buildings.filter(b => b.kind === 'fence').map(b => b.x + ',' + b.y));
    for (const b of s.farm.buildings) {
      if (place?.mode === 'move' && place.id === b.id) continue;
      const stt = buildStatus(b, tms), prod = isProducer(b.kind) && b.level >= 1;
      const cap = prod ? (levelDef(b.kind, b.level).capacity ?? 1) : 1;
      items.push({
        key: depthKey(cam, b),
        draw: () => drawBuilding(ctx, cam, b.kind, b.x, b.y, {
          level: b.level, rot: b.rot, t: anim, theme, selected: b.id === sel, state: b.level < 1 ? 'constructing' : 'normal', progress: stt.phase === 'building' ? stt.frac : 1,
          fill: prod ? Math.min(1, stored(b, tms) / cap) : undefined,
          fence: b.kind === 'fence' ? { px: fences.has(b.x + 1 + ',' + b.y), nx: fences.has(b.x - 1 + ',' + b.y), py: fences.has(b.x + ',' + (b.y + 1)), ny: fences.has(b.x + ',' + (b.y - 1)) } : undefined,
        }),
      });
    }
    items.sort((a, b) => a.key - b.key);
    for (const it of items) it.draw();
    drawPlacement(s.farm.buildings, anim);
    drawOverlays(s.farm.buildings, tms, anim);
  }
  const stop = loop(dt => frame(dt));

  // Hata ayıklama: ?debug=1 ile dışarıdan kamera okunabilir (ekran görüntüsü testleri için).
  if (/[?&]debug=1/.test(location.search)) {
    (window as unknown as Record<string, unknown>).__farm = {
      select: (id: string | null) => select(id), shop: openShop, setView: (v: Partial<View>) => setView({ ...view, ...v }), view: () => view,
      place: (kind: BuildingKind) => startPlacement({ mode: 'new', kind, rot: 0 }), cam: () => cam, W: () => W, fit: () => fitScale(cam, W),
    };
  }

  return () => {
    stop(); ro.disconnect(); offStore(); offTick(); offDone();
    shell.setChrome({ top: true, tabs: true });
  };
}
