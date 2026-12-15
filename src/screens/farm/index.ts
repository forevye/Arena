// LANETLİ HİSAR EKRANI — tam ekran izometrik hisar + oyun HUD'ı (klasör adı ve `farm` kayıt alanı iç ad olarak kalır).
// Düzen (portre): sol-üst oyuncu/kupa/inşaatçı, sağ-üst kaynak çubukları, sol-alt SALDIR, sağ-alt MAĞAZA.
// Dokunma: sürükle = kaydır, iki parmak = yakınlaştır, yapıya dokun = seç (üretim baloncuğuna dokun = topla).
// Tüm kural işlemleri `shared/rules/farm` üzerinden yapılır; bu dosya yalnızca görünüm ve girdiyi yönetir.
import { shell } from '../../app/shell';
import { getRev, getSave, now, on, subscribe, update } from '../../app/store';
import { resolveQuality } from '../../app/perf';
import { onTick } from '../../app/ticker';
import { haptic, sfx } from '../../app/audio';
import {
  applyView, buildStatus, clampView, defaultView, depthKey, fitScale, groundPoint, hudModel, panBy,
  producerBubble, resolveTap, snapPlacement, zoomAt, type View,
} from '../../app/pure/farmview';
import { BUILDING_MAP } from '../../../shared/rules/data';
import {
  GRID_H, GRID_W, build, buildFencePath, canBuild, canPlace, clearDecor, collect, countKind, decorReward, expandFarm, expansionInfo, farmBounds, findFreeSpot, footprint, barnLevel, levelDef, limitFor,
  moveBuilding, placementCells, speedUp, speedUpGems, startUpgrade, stored, totalBuilders, upgradeInfo, isProducer,
} from '../../../shared/rules/farm';
import { regionOf } from '../../../shared/rules/cards';
import type { BuildingInst, BuildingKind, ThemeId } from '../../../shared/types';
import { ensureExt, type FarmAssetId, type FarmSeason, type WorldStyle } from '../../../shared/contract/v3';
import { FARM_ASSETS, FARM_ASSET_BY_ID, HARVEST_ICONS, HARVEST_NAMES, harvestFarmAsset, storeFarmAsset, buyFarmAsset, placeFarmAsset, moveFarmAsset, checkFarmAssetPlacement, ensureFarmBiomes, castFishingLine, collectFish, SEASON_ICONS, SEASON_NAMES, seasonAt } from '../../../shared/living-world';
import { IsoCamera, makeFarmCamera } from '../../iso/camera';
import { groundRect, roundRectPath } from '../../iso/draw';
import { INK } from '../../art/palette';
import {
  buildingHeight, drawBuilding, drawBuildingThumb, drawFarmGround, drawScenery, drawWorldBackdrop, makeFarmDecor, type SceneryItem, type SceneryKind,
} from '../../art/world';
import { icon as iconSvg, type IconName } from '../../art';
import { Life, creatureDepth, type Creature } from '../../art/life/sim';
import { drawCreature, drawFireflies, drawRangeRing, drawSparks, animalScale } from '../../art/life/draw';
import { lifeIcon, type LifeIconName } from '../../art/life/icons';
import { drawFarmWildlife } from '../../art/life/wildlife';
import { drawCrop } from '../../art/garden';
import { fieldViews } from '../garden/model';
import { bar, btn, icon, setBar } from '../../ui/widgets';
import { fitCanvas, h, loop } from '../../ui/dom';
import { fmtDur, fmtNum } from '../../ui/format';
import { buildingDesc, buildingName, decorName, hisarText } from './hisar-text';

interface Placement { mode: 'new' | 'move'; kind: BuildingKind; id?: string; x: number; y: number; rot: 0 | 1 }
interface FenceCell { x: number; y: number }
interface DecorPlacement { mode: 'new' | 'move'; kind: FarmAssetId; id?: string; x: number; y: number; rot: 0 | 1 }
interface Float { wx: number; wy: number; wz: number; text: string; color: string; born: number }
/** Sahnedeki dekor: `kind` çizilen dekor türü, `realKind` kural ve sökme ödülü için gerçek türdür (ödül değişmez). */
interface DecorItem extends SceneryItem { realKind: string }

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

let openFarmDecorInventory: (() => void) | null = null;

export function register(): void {
  shell.register('farm', mountFarm);
  shell.registerOpener('farmDecor', () => {
    if (shell.current !== 'farm') shell.goto('farm');
    openFarmDecorInventory?.();
  });
}

function mountFarm(root: HTMLElement): () => void {
  shell.setChrome({ top: false, tabs: false });

  /* ───── DOM ───── */
  const canvas = h('canvas', { class: 'farm-canvas', 'aria-label': 'Lanetli Hisar haritası' });
  const ctx = canvas.getContext('2d')!;

  const lvl = h('span', { class: 'fh-lvl-n txt-outline-sm' }, '1');
  const nameEl = h('b', { class: 'ellipsis' }, '');
  const xp = bar(0, '', 'blue');
  const player = h('button', { class: 'fh-player', type: 'button', 'aria-label': 'Profil' },
    h('span', { class: 'fh-lvl' }, icon('xp', 'fh-lvl-star'), lvl), h('span', { class: 'fh-plate' }, nameEl, xp));
  player.addEventListener('click', () => { sfx('tap'); shell.goto('profile'); });

  const trophyN = h('span', { class: 'num' }, '0');
  const builderN = h('span', { class: 'num' }, '0/0');
  const seasonN = h('span', null, '🌸 İlkbahar');
  const chips = h('div', { class: 'fh-chips' },
    h('div', { class: 'chip fh-chip' }, icon('trophy'), trophyN),
    h('div', { class: 'chip fh-chip', title: 'Boştaki inşaatçı' }, icon('hammer'), builderN),
    h('div', { class: 'chip fh-chip fh-season', title: 'Çiftlik mevsimi' }, seasonN));

  const mkRes = (name: IconName, cls: string): { el: HTMLElement; set(v: number, frac: number, cap?: number): void } => {
    const fill = h('i'), val = h('span', { class: 'num' }, '0');
    const el = h('div', { class: 'fh-res ' + cls }, fill, val, icon(name, 'fh-res-ico'));
    return { el, set(v, frac, cap) { val.textContent = fmtNum(v); fill.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%'; el.title = cap ? `${fmtNum(v)} / ${fmtNum(cap)}` : ''; } };
  };
  const rGold = mkRes('gold', 'gold'), rEss = mkRes('essence', 'essence'), rGem = mkRes('gem', 'gem');
  const resBox = h('div', { class: 'fh-resbox' }, rGold.el, rEss.el, rGem.el);

  const questBtn = h('button', { class: 'fh-rbtn', type: 'button', 'aria-label': 'Görevler ve ödüller' }, icon('quest'), h('small', null, 'Görev'));
  questBtn.addEventListener('click', () => { sfx('tap'); shell.open('clanTasks'); });
  const cardsBtn = h('button', { class: 'fh-rbtn', type: 'button', 'aria-label': 'Kartlar' }, icon('tab-cards'), h('small', null, 'Kart'));
  cardsBtn.addEventListener('click', () => { sfx('tap'); shell.goto('cards'); });
  const railBtn = (ico: LifeIconName, text: string, label: string, opener: string): HTMLButtonElement => {
    const b = h('button', { class: 'fh-rbtn fh-rbtn-' + ico, type: 'button', 'aria-label': label }, h('span', { class: 'icon', html: lifeIcon(ico), 'aria-hidden': 'true' }), h('small', null, text));
    b.addEventListener('click', () => { sfx('tap'); haptic(8); shell.open(opener); });
    return b;
  };
  const gardenBtn = railBtn('garden', 'Tarla', 'Tarla', 'garden'), marketBtn = railBtn('market', 'Pazar', 'Pazar', 'market');
  const decorateBtn = h('button', { class: 'fh-rbtn fh-decor-btn', type: 'button', 'aria-label': 'Çiftlik dekorlarını düzenle' }, h('span', { class: 'icon' }, '🪴'), h('small', null, 'Düzenle'));
  const themeBtn = h('button', { class: 'fh-rbtn fh-theme-btn', type: 'button', 'aria-label': 'Dünya temasını değiştir' }, h('span', { class: 'icon' }, '🌿'), h('small', null, 'Yaşayan'));
  decorateBtn.addEventListener('click', () => { sfx('tap'); openDecorInventory(); });
  themeBtn.addEventListener('click', () => {
    update(s => { ensureExt(s).world.style = s.ext!.world.style === 'living' ? 'gothic' : 'living'; });
    sfx('tap'); haptic(10);
    const living = getSave().ext?.world.style !== 'gothic';
    themeBtn.querySelector('span')!.textContent = living ? '🌿' : '🌙';
    themeBtn.querySelector('small')!.textContent = living ? 'Yaşayan' : 'Gotik';
    shell.toast(living ? 'Yaşayan Dünya etkin.' : 'Gotik Dünya etkin.', 'ok');
  });
  const rail = h('div', { class: 'fh-rail' }, questBtn, cardsBtn, gardenBtn, marketBtn, decorateBtn, themeBtn);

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
  let view: View = defaultView(cam, 390, farmBounds(getSave().farm.areaLevel));
  let viewInit = false;
  let sel: string | null = null;
  let selDecor: string | null = null;
  let place: Placement | null = null;
  let decorPlace: DecorPlacement | null = null;
  let fencePath: FenceCell[] = [];
  let t = 0;          // animasyon saati (reducedMotion'da donar)
  let clock = 0;      // gerçek geçen süre: yüzen yazıların ömrü donmuş animasyon saatine bağlı olmasın
  const floats: Float[] = [];
  const save0 = getSave();
  update(s => { ensureExt(s); ensureFarmBiomes(s); });
  const life = new Life({ seed: (save0.raid.seed ^ save0.createdAt) >>> 0, scaleOf: animalScale });
  let theme: ThemeId = 'meadow';
  let worldStyle: WorldStyle = 'living';
  let season: FarmSeason = 'spring';
  let decor: DecorItem[] = [];
  let decorKey = '', decorRevKey = '';
  let lowTier = false;
  let backdrop: HTMLCanvasElement | null = null, backdropKey = '';
  let groundC: HTMLCanvasElement | null = null, groundKey = '';

  const heightOf = (b: BuildingInst): number => buildingHeight(b.kind, b.level);
  const buildingOf = (id: string | null): BuildingInst | undefined => id ? getSave().farm.buildings.find(b => b.id === id) : undefined;

  /* ───── Yerleşim ve görünüm ───── */
  function layout(): void {
    lowTier = resolveQuality(getSave().settings.quality) === 'low';
    const r = fitCanvas(canvas, lowTier ? 1 : 2);
    W = r.w; Hh = r.h; dpr = r.dpr;
    if (!viewInit && W > 10) {
      view = defaultView(cam, W, farmBounds(getSave().farm.areaLevel)); viewInit = true;
      const barn = getSave().farm.buildings.find(b => b.kind === 'barn');
      if (barn) { const f = footprint(barn); view.cx = f.x + f.w / 2; view.cy = f.y + f.d / 2; }
    }
    view = clampView(view, cam, W, farmBounds(getSave().farm.areaLevel));
  }
  const ro = new ResizeObserver(layout);
  ro.observe(canvas);
  layout();

  function setView(v: View): void { view = clampView(v, cam, W, farmBounds(getSave().farm.areaLevel)); }

  /* ───── Seçim ───── */
  function select(id: string | null): void {
    if (sel === id) return;
    sel = id; selDecor = null; refreshSel();
    if (id) { sfx('tap'); haptic(8); }
  }

  function selectDecor(id: string | null): void {
    if (selDecor === id && !sel) return;
    sel = null; selDecor = id; refreshSel();
    if (id) { sfx('tap'); haptic(8); }
  }

  function pickedDecor(sx: number, sy: number): DecorItem | null {
    let best: DecorItem | null = null, bestD = Infinity;
    for (const d of decor) {
      const tall = ['tree', 'pine', 'cherry_tree', 'apple_tree', 'peach_tree', 'pear_tree', 'orange_tree', 'plum_tree', 'oak_tree', 'willow_tree'].includes(d.kind);
      const radius = tall ? 1.05 : ['pond', 'lily_pond', 'duck_pond', 'river', 'waterfall'].includes(d.kind) ? 0.9 : ['stone_path', 'dirt_path', 'gravel_path', 'wood_walkway'].includes(d.kind) ? 0.48 : 0.72;
      // Ağaç tepeleri zeminden yüksekte çizildiği için hem zemin hem taç yüksekliğinde örnekle.
      const topZ = tall ? 1.85 : d.kind === 'lamp' || d.kind === 'banner' ? 0.9 : d.kind === 'sign' ? 0.45 : d.kind === 'snowman' ? 0.55 : d.kind === 'watermill' ? 1.1 : d.kind === 'fountain' ? 0.9 : 0.25;
      const samples = [0, topZ * 0.55, topZ];
      let dist = Infinity;
      for (const z of samples) {
        const g = cam.unproject(sx, sy, z);
        dist = Math.min(dist, Math.hypot(g.x - d.x, g.y - d.y));
      }
      if (dist <= radius && dist < bestD) { best = d; bestD = dist; }
    }
    return best;
  }

  function doClearDecor(d: DecorItem): void {
    if (!d.id) return;
    const r = update(s => clearDecor(s, d.id!, d.realKind));
    if (!r.ok) { shell.toast(hisarText(r.reason, 'Dekor sökülemedi.'), 'warn'); sfx('error'); return; }
    const c = d.kind === 'tree' || d.kind === 'pine' ? 1.2 : 0.45;
    decor = decor.filter(x => x.id !== d.id);
    selDecor = null; refreshSel();
    float(d.x, d.y, c, r.gold > 0 ? `+${fmtNum(r.gold)} altın` : 'Temizlendi', '#FFE27A');
    sfx('clear'); haptic(14);
  }

  function float(wx: number, wy: number, wz: number, text: string, color = '#FFE27A'): void { floats.push({ wx, wy, wz, text, color, born: clock }); }
  const centerOf = (b: BuildingInst): { x: number; y: number } => { const f = footprint(b); return { x: f.x + f.w / 2, y: f.y + f.d / 2 }; };

  function pokeCreature(c: Creature): void {
    const reduced = getSave().settings.reducedMotion;
    const text = life.poke(c, reduced);
    float(c.x, c.y, c.z + life.heightUnits(c) + 0.35, text, c.kind === 'crow' ? '#C9B6E8' : c.kind === 'worker' ? '#FFD9A0' : '#BFF2A8');
    sfx('tap'); haptic(6);
  }

  /* ───── Doğa varlıkları: depodan seçme, taşıma ve serbest yerleştirme ───── */
  function openDecorInventory(): void {
    const s = getSave(); ensureExt(s);
    const cards: HTMLElement[] = [];
    for (const def of FARM_ASSETS) {
      const stored = s.ext!.world.assetInventory[def.id] ?? 0;
      const owned = s.ext!.world.decorations.filter(d => d.kind === def.id).length;
      if (!stored && !owned) continue;
      const row = h('div', { class: 'shop-card' },
        h('div', { class: 'shop-card-title' }, `${def.icon} ${def.name}`),
        h('small', null, `Depoda ${stored} · Kurulu ${owned}`),
        stored ? btn('Yerleştir', { kind: 'green', size: 'sm', onClick: () => { startDecorPlacement({ mode: 'new', kind: def.id, x: view.cx, y: view.cy, rot: 0 }); sheet?.close(); } }) : null);
      cards.push(row);
      for (const asset of s.ext!.world.decorations.filter(d => d.kind === def.id)) {
        const move = h('div', { class: 'shop-card' }, h('div', { class: 'shop-card-title' }, `${def.icon} ${def.name} · Haritada`),
          h('small', null, `Konum ${asset.x.toFixed(1)}, ${asset.y.toFixed(1)}`),
          btn('Taşı / döndür', { kind: 'blue', size: 'sm', onClick: () => { startDecorPlacement({ mode: 'move', kind: asset.kind, id: asset.id, x: asset.x, y: asset.y, rot: asset.rot ?? 0 }); sheet?.close(); } }));
        cards.push(move);
      }
    }
    const body = h('div', { class: 'shop-grid' }, ...(cards.length ? cards : [h('p', { class: 'gd-empty' }, 'Dekor depon boş. Doğa Marketi sekmesinden ağaç, su öğesi ve yol satın alabilirsin.') ]));
    sheet = shell.sheet({ title: 'Çiftlik düzenleme', body });
  }
  openFarmDecorInventory = openDecorInventory;
  let sheet: ReturnType<typeof shell.sheet> | null = null;
  function startDecorPlacement(p: DecorPlacement): void {
    place = null; fencePath = []; decorPlace = { ...p }; sel = null; selDecor = p.id ?? null;
    refreshPlace(); refreshSel();
  }
  function moveDecorPlacementTo(sx: number, sy: number): void {
    if (!decorPlace) return;
    const g = groundPoint(cam, sx, sy);
    decorPlace.x = Math.max(0.35, Math.min(15.65, Math.round(g.x * 2) / 2));
    decorPlace.y = Math.max(0.35, Math.min(15.65, Math.round(g.y * 2) / 2));
    refreshPlace();
  }
  function decorPlacementCheck(): { ok: boolean; reason?: string } {
    if (!decorPlace) return { ok: false, reason: 'Yerleştirme seçilmedi.' };
    return checkFarmAssetPlacement(getSave(), decorPlace.kind, decorPlace.x, decorPlace.y, decorPlace.id);
  }
  function confirmDecorPlacement(): void {
    if (!decorPlace) return;
    const p = { ...decorPlace }, check = decorPlacementCheck();
    if (!check.ok) { shell.toast(check.reason ?? 'Bu konum uygun değil.', 'warn'); sfx('error'); return; }
    const result = update(s => p.mode === 'move' ? moveFarmAsset(s, p.id!, p.x, p.y, p.rot) : placeFarmAsset(s, p.kind, p.x, p.y, now(), p.rot));
    if (!result.ok) { shell.toast(result.reason ?? 'Yerleştirme başarısız.', 'warn'); sfx('error'); return; }
    const id = p.id ?? getSave().ext?.world.decorations.at(-1)?.id;
    decorPlace = null; place = null; decorKey = ''; refreshPlace(); refreshSel();
    if (id) selectDecor(id);
    sfx('build'); haptic(16); shell.toast(`${FARM_ASSET_BY_ID[p.kind].name} ${p.mode === 'move' ? 'taşındı' : 'yerleştirildi'}.`, 'ok');
  }
  function cancelDecorPlacement(): void { decorPlace = null; refreshPlace(); refreshSel(); }

  /* ───── Eylemler ───── */
  function doCollect(b: BuildingInst): void {
    const r = update(s => collect(s, b.id, now()));
    const c = centerOf(b);
    if (r.ok) {
      const n = r.gold + r.essence;
      float(c.x, c.y, buildingHeight(b.kind, b.level) + 0.4, '+' + fmtNum(n), r.gold ? '#FFE27A' : '#E4CFFF');
      sfx('collect'); haptic(12);
    } else { shell.toast(hisarText(r.reason, 'Toplanamadı.'), 'warn'); sfx('error'); }
  }
  function doUpgrade(b: BuildingInst): void {
    const r = update(s => startUpgrade(s, b.id, now()));
    const c = centerOf(b);
    if (r.ok) { sfx('upgrade'); haptic(14); float(c.x, c.y, buildingHeight(b.kind, b.level) + 0.4, r.time > 0 ? 'Geliştiriliyor' : 'Seviye ' + r.toLevel, '#BFF2A8'); }
    else { shell.toast(hisarText(r.reason, 'Geliştirilemedi.'), 'warn'); sfx('error'); }
  }
  async function doSpeedUp(b: BuildingInst): Promise<void> {
    if (!b.upgrading) return;
    const gems = speedUpGems(b.upgrading.endsAt, now());
    const ok = await shell.confirm({ title: 'Hızlandır', text: `${b.level < 1 ? 'İnşaatı' : 'Geliştirmeyi'} ${fmtNum(gems)} mücevherle hemen bitir?`, yes: `${fmtNum(gems)} 💎`, no: 'Vazgeç' });
    if (!ok) return;
    const r = update(s => speedUp(s, b.id, now()));
    if (r.ok) { sfx('gem'); haptic(16); } else { shell.toast(hisarText(r.reason, 'Hızlandırılamadı.'), 'warn'); sfx('error'); }
  }
  function openInfo(b: BuildingInst): void {
    const def = BUILDING_MAP[b.kind];
    const lv = Math.max(1, b.level), l = levelDef(b.kind, lv), n = lv < def.maxLevel ? levelDef(b.kind, lv + 1) : null;
    const row = (label: string, cur: number | undefined, next: number | undefined, unit = ''): HTMLElement | null =>
      cur == null ? null : h('div', { class: 'info-row' }, h('span', null, label), h('b', null, `${fmtNum(cur)}${unit}`), n && next != null && next !== cur ? h('em', null, `→ ${fmtNum(next)}${unit}`) : null);
    shell.modal({
      title: `${buildingName(b.kind)} · Sv ${lv}`,
      body: h('div', { class: 'info' },
        h('p', null, buildingDesc(b.kind)),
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
      const spot = findFreeSpot(s.farm.buildings, p.kind, p.rot, { x: view.cx, y: view.cy }, farmBounds(s.farm.areaLevel));
      if (!spot) { shell.toast('Hisarda boş alan kalmadı.', 'warn'); return; }
      x = spot.x; y = spot.y;
    }
    place = { mode: p.mode, kind: p.kind, id: p.id, x, y, rot: p.rot };
    fencePath = p.kind === 'fence' && p.mode === 'new' ? [{ x, y }] : [];
    sel = null; selDecor = null; refreshSel(); refreshPlace();
  }
  function placementCheck(): { ok: boolean; reason?: string } {
    if (!place) return { ok: false };
    const s = getSave();
    const bounds = farmBounds(s.farm.areaLevel);
    if (place.kind === 'fence' && place.mode === 'new') {
      if (fencePath.length > 0) {
        const limit = limitFor('fence', barnLevel(s.farm.buildings));
        if (countKind(s.farm.buildings, 'fence') + fencePath.length > limit) return { ok: false, reason: `En fazla ${limit} duvar kurabilirsin.` };
        const unitCost = levelDef('fence', 1).cost;
        if (s.res.gold < unitCost * fencePath.length) return { ok: false, reason: `Bu çizgi için ${fmtNum(unitCost * fencePath.length)} altın gerekiyor.` };
        const virtual = [...s.farm.buildings];
        for (let i = 0; i < fencePath.length; i++) {
          const c = fencePath[i], check = canPlace(virtual, 'fence', c.x, c.y, 0, undefined, bounds);
          if (!check.ok) return check;
          virtual.push({ id: `preview_${i}`, kind: 'fence', x: c.x, y: c.y, level: 1, rot: 0 });
        }
        return { ok: true };
      }
    }
    return canPlace(s.farm.buildings, place.kind, place.x, place.y, place.rot, place.id, bounds);
  }
  function movePlacementTo(sx: number, sy: number): void {
    if (!place) return;
    const g = groundPoint(cam, sx, sy);
    const p = snapPlacement(place.kind, g.x, g.y, place.rot, farmBounds(getSave().farm.areaLevel));
    if (place.kind === 'fence' && place.mode === 'new' && fencePath.length) {
      const last = fencePath[fencePath.length - 1];
      const targetKey = `${p.x},${p.y}`;
      const existingIndex = fencePath.findIndex(c => `${c.x},${c.y}` === targetKey);
      if (existingIndex >= 0) fencePath = fencePath.slice(0, existingIndex + 1);
      else {
        let x = last.x, y = last.y;
        while (x !== p.x || y !== p.y) {
          const dx = p.x - x, dy = p.y - y;
          if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) x += Math.sign(dx);
          else if (dy !== 0) y += Math.sign(dy);
          const k = `${x},${y}`;
          if (!fencePath.some(c => `${c.x},${c.y}` === k)) fencePath.push({ x, y });
          if (fencePath.length > 64) break;
        }
      }
      place.x = fencePath[fencePath.length - 1].x; place.y = fencePath[fencePath.length - 1].y; refreshPlace();
    } else if (p.x !== place.x || p.y !== place.y) { place.x = p.x; place.y = p.y; refreshPlace(); }
  }
  function confirmPlacement(): void {
    if (!place) return;
    const p = place, ok = placementCheck();
    if (!ok.ok) { shell.toast(hisarText(ok.reason, 'Buraya yerleştirilemez.'), 'warn'); sfx('error'); return; }
    if (p.kind === 'fence' && p.mode === 'new') {
      const r = update(s => buildFencePath(s, fencePath, now()));
      if (!r.ok) { shell.toast(hisarText(r.reason, 'Duvarlar kurulamadı.'), 'warn'); sfx('error'); return; }
      const last = r.buildings[r.buildings.length - 1];
      sfx('build'); haptic(16); place = null; fencePath = []; sel = last?.id ?? null; refreshPlace(); refreshSel(); return;
    }
    if (p.mode === 'move') {
      const r = update(s => moveBuilding(s, p.id!, p.x, p.y, p.rot));
      if (r.ok) { sfx('build'); haptic(12); place = null; sel = p.id ?? null; refreshPlace(); refreshSel(); } else shell.toast(hisarText(r.reason, 'Taşınamadı.'), 'warn');
      return;
    }
    const r = update(s => build(s, p.kind, p.x, p.y, p.rot, now()));
    if (!r.ok) { shell.toast(hisarText(r.reason, 'Kurulamadı.'), 'warn'); sfx('error'); place = null; refreshPlace(); return; }
    sfx('build'); haptic(16);
    const b = r.building!;
    // Duvar sürekli döşenir: bir sonraki duvar yanına gelir (altın yettiği sürece).
    if (p.kind === 'fence' && canBuild(getSave(), 'fence').ok) {
      const next = findFreeSpot(getSave().farm.buildings, 'fence', 0, { x: p.x + 1, y: p.y }, farmBounds(getSave().farm.areaLevel));
      if (next) { place = { ...p, x: next.x, y: next.y }; refreshPlace(); return; }
    }
    place = null; sel = b.id; refreshPlace(); refreshSel();
  }
  function cancelPlacement(): void {
    if (decorPlace) { cancelDecorPlacement(); return; }
    const id = place?.id ?? null;
    place = null; fencePath = []; refreshPlace();
    if (id) { sel = id; refreshSel(); }
  }

  function refreshPlace(): void {
    placeBar.classList.toggle('hidden', !place && !decorPlace);
    bottom.classList.toggle('hidden', !!place || !!decorPlace || !!sel);
    if (decorPlace) {
      const p = decorPlace, def = FARM_ASSET_BY_ID[p.kind], chk = decorPlacementCheck();
      const info = h('div', { class: 'fh-pinfo' }, h('b', null, `${def.name} · ${p.mode === 'move' ? 'taşı' : 'yerleştir'}`), h('small', { class: chk.ok ? '' : 'bad' }, chk.ok ? 'Haritada sürükle · ızgaraya oturur' : chk.reason ?? 'Konum uygun değil'));
      const cancel = btn(icon('cross'), { kind: 'red', size: 'sm', round: true, onClick: cancelDecorPlacement });
      const rotate = btn(icon('rotate'), { kind: 'blue', size: 'sm', round: true, onClick: () => { if (decorPlace) { decorPlace.rot = decorPlace.rot === 0 ? 1 : 0; refreshPlace(); } } });
      const ok = btn(icon('check'), { kind: 'green', size: 'sm', round: true, disabled: !chk.ok, onClick: confirmDecorPlacement });
      cancel.setAttribute('aria-label', 'Vazgeç'); rotate.setAttribute('aria-label', 'Döndür'); ok.setAttribute('aria-label', 'Onayla');
      placeBar.replaceChildren(cancel, info, rotate, ok); return;
    }
    if (!place) { placeBar.replaceChildren(); return; }
    const def = BUILDING_MAP[place.kind], chk = placementCheck(), l = levelDef(place.kind, 1);
    const sq = def.w === def.d;
    const info = h('div', { class: 'fh-pinfo' },
      h('b', null, place.mode === 'move' ? `${buildingName(place.kind)} · taşı` : buildingName(place.kind)),
      h('small', { class: chk.ok ? '' : 'bad' }, chk.ok ? (place.mode === 'move' ? 'Parmağınla sürükle' : place.kind === 'fence' ? `${fencePath.length} duvar • ${fmtNum(l.cost * fencePath.length)} altın · sürükleyerek uzat` : `${fmtNum(l.cost)} altın • ${l.time ? fmtDur(l.time) : 'anında'}`) : hisarText(chk.reason)));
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
    const d = selDecor ? decor.find(x => x.id === selDecor) : undefined;
    selBar.classList.toggle('hidden', !b && !d);
    bottom.classList.toggle('hidden', !!place || !!b || !!d);
    if (!b && d) {
      const placed = d.id ? getSave().ext?.world.decorations.find(x => x.id === d.id) : undefined;
      if (placed) {
        const def = FARM_ASSET_BY_ID[placed.kind];
        const seasonNow = seasonAt(now(), getSave().createdAt);
        const favored: Partial<Record<keyof typeof HARVEST_ICONS, FarmSeason>> = { cherry: 'spring', peach: 'summer', orange: 'summer', apple: 'autumn', pear: 'autumn', plum: 'autumn', lavender: 'summer' };
        const favoredSeason = def.produces ? favored[def.produces] : undefined;
        const seasonAllowed = !favoredSeason || favoredSeason === seasonNow;
        const ready = !!def.produces && placed.readyAt <= now() && seasonAllowed;
        const title = h('div', { class: 'fh-stitle' }, h('b', null, def.name), h('span', { class: 'pill pill-green' }, def.produces ? (ready ? 'Hasat hazır' : favoredSeason && !seasonAllowed ? 'Mevsim bekliyor' : 'Yetişiyor') : 'Dekor'), btn(icon('close'), { kind: 'red', size: 'sm', round: true, class: 'fh-sclose', onClick: () => selectDecor(null) }));
        const acts = h('div', { class: 'fh-sacts' });
        if (def.produces && ready) acts.appendChild(btn(lbl('collect', `${HARVEST_ICONS[def.produces]} Topla`), { kind: 'yellow', size: 'sm', sub: 'Hasat et', onClick: () => {
          const result = update(s => harvestFarmAsset(s, placed.id, now()));
          if (!result.ok) { shell.toast(result.reason ?? 'Hasat yapılamadı.', 'warn'); return; }
          float(placed.x, placed.y, 1.15, `+${result.amount} ${HARVEST_NAMES[result.product!]}`, '#FFE7A3');
          sfx('collect'); haptic(12); refreshSel();
        } }));
        else if (def.produces) acts.appendChild(h('span', { class: 'fh-lbl' }, icon('clock'), favoredSeason && !seasonAllowed ? `${SEASON_NAMES[favoredSeason]} mevsiminde hasat edilir` : `${fmtDur(Math.max(0, placed.readyAt - now()) / 1000)} sonra ${HARVEST_NAMES[def.produces]}`));
        if (def.produces) acts.appendChild(h('span', { class: 'fh-lbl' }, `${HARVEST_ICONS[def.produces]} Çiftlik ürün stoğuna eklenir`));
        acts.appendChild(btn(lbl('move', 'Taşı / döndür'), { kind: 'blue', size: 'sm', onClick: () => startDecorPlacement({ mode: 'move', kind: placed.kind, id: placed.id, x: placed.x, y: placed.y, rot: placed.rot ?? 0 }) }));
        if (placed.kind === 'fishing_pier') {
          const fishReady = (getSave().ext?.world.fishReadyAt ?? 0) > 0;
          const fishAt = getSave().ext?.world.fishReadyAt ?? 0;
          if (fishReady && fishAt <= now()) acts.appendChild(btn(lbl('collect', 'Balığı topla'), { kind: 'yellow', size: 'sm', onClick: () => {
            const r = update(s => collectFish(s, now()));
            if (r.ok) { float(placed.x, placed.y, 0.8, `+${r.amount} 🐟`, '#BDEFFF'); sfx('collect'); shell.toast(`${r.amount} taze balık ambara eklendi.`, 'ok'); refreshSel(); }
            else shell.toast(r.reason ?? 'Balık toplanamadı.', 'warn');
          } }));
          else if (fishReady) acts.appendChild(h('span', { class: 'fh-lbl' }, icon('clock'), `Balığa ${fmtDur((fishAt - now()) / 1000)} var`));
          else acts.appendChild(btn(lbl('collect', 'Oltayı at'), { kind: 'yellow', size: 'sm', onClick: () => {
            const r = update(s => castFishingLine(s, now()));
            if (r.ok) { shell.toast('Olta atıldı. 45 saniye sonra balığı toplayabilirsin.', 'ok'); refreshSel(); }
            else shell.toast(r.reason ?? 'Olta atılamadı.', 'warn');
          } }));
        }
        acts.appendChild(btn(lbl('chest', 'Depoya kaldır'), { kind: 'wood', size: 'sm', sub: 'Sonra ücretsiz yerleştir', onClick: () => {
          const result = update(s => { ensureExt(s); return storeFarmAsset(s, placed.id); });
          if (!result.ok) { shell.toast(result.reason ?? 'Depoya kaldırılamadı.', 'warn'); return; }
          selDecor = null; decorKey = ''; refreshSel(); shell.toast(`${def.name} çiftlik deposuna kaldırıldı.`, 'ok');
        } }));
        selBar.replaceChildren(title, acts); return;
      }
      const reward = decorReward(d.realKind);
      const title = h('div', { class: 'fh-stitle' }, h('b', null, decorName(d.kind, d.v ?? 0)), h('span', { class: 'pill pill-green' }, 'Sökülebilir'), btn(icon('close'), { kind: 'red', size: 'sm', round: true, class: 'fh-sclose', onClick: () => selectDecor(null) }));
      const acts = h('div', { class: 'fh-sacts' }, btn(lbl('trash', 'Sök'), { kind: 'yellow', size: 'sm', sub: `+${fmtNum(reward)} altın`, onClick: () => doClearDecor(d) }));
      selBar.replaceChildren(title, acts); return;
    }
    if (!b) { selBar.replaceChildren(); return; }
    const s = getSave(), tms = now(), def = BUILDING_MAP[b.kind], st = buildStatus(b, tms);
    const title = h('div', { class: 'fh-stitle' },
      h('b', null, buildingName(b.kind)), h('span', { class: 'pill pill-blue' }, b.level < 1 ? 'İnşaat' : `Sv ${b.level}`),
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
    // Kendi penceremizi tutamakla kapatırız: onay penceresi (`shell.confirm`) açıkken `closeTopOverlay()` üstteki onayı kapatır, mağaza açık kalırdı.
    let sheet: ReturnType<typeof shell.sheet> | null = null;
    const barn = barnLevel(s.farm.buildings);
    const cards = BUILDABLE.map(kind => {
      const def = BUILDING_MAP[kind], l = levelDef(kind, 1), lim = limitFor(kind, barn), have = countKind(s.farm.buildings, kind), can = canBuild(s, kind);
      const cv = h('canvas', { class: 'shop-thumb', width: '176', height: '136' });
      drawBuildingThumb(cv.getContext('2d')!, 176, 136, kind, 1, theme);
      const locked = lim <= 0;
      const card = h('button', { class: 'shop-card' + (can.ok ? '' : ' off'), type: 'button' },
        cv, h('b', null, buildingName(kind)),
        h('span', { class: 'shop-cost' }, icon('gold'), h('span', { class: 'num' }, fmtNum(l.cost)), l.time ? h('small', null, fmtDur(l.time)) : h('small', null, 'anında')),
        h('small', { class: can.ok ? 'muted-text' : 'bad' }, locked ? `${buildingName('barn')} Sv ${Math.max(2, (BUILDING_MAP.barn.limits?.[kind] ?? []).findIndex(n => n > 0) + 1)} gerekir` : can.ok ? `${have}/${lim} kurulu` : hisarText(can.reason)),
        locked ? h('span', { class: 'shop-lock' }, icon('lock')) : null);
      card.addEventListener('click', () => {
        if (!can.ok) { shell.toast(hisarText(can.reason, 'Şimdi kurulamaz.'), 'warn'); sfx('error'); return; }
        sfx('tap'); sheet?.close(); startPlacement({ mode: 'new', kind, rot: 0 });
      });
      return card;
    });
    const exp = expansionInfo(s);
    const currentBounds = farmBounds(s.farm.areaLevel), nextBounds = farmBounds(exp.nextLevel);
    const unclearedForExpansion = decor.filter(d => {
      const x = Math.floor(d.x), y = Math.floor(d.y);
      return x >= nextBounds.min && y >= nextBounds.min && x < nextBounds.max && y < nextBounds.max
        && !(x >= currentBounds.min && y >= currentBounds.min && x < currentBounds.max && y < currentBounds.max);
    });
    const expansionCard = exp.maxed ? null : h('button', { class: 'shop-card shop-expansion', type: 'button' },
      h('div', { class: 'shop-expansion-art' }, '↗'), h('b', null, `Üs alanını genişlet · ${exp.nextLevel}/2`),
      h('span', { class: 'shop-cost' }, icon('gold'), h('span', { class: 'num' }, fmtNum(exp.cost)), h('small', null, 'tek seferlik')),
      h('small', { class: !exp.ok || unclearedForExpansion.length ? 'bad' : 'muted-text' },
        !exp.ok ? hisarText(exp.reason) : unclearedForExpansion.length ? `Önce ${unclearedForExpansion.length} kenar dekorunu sök` : 'Yeni yapı halkasını aç'));
    expansionCard?.addEventListener('click', async () => {
      if (!exp.ok) { shell.toast(hisarText(exp.reason, 'Şimdi genişletilemez.'), 'warn'); return; }
      if (unclearedForExpansion.length) { shell.toast(`Önce yeni açılacak kenardaki ${unclearedForExpansion.length} dekoru sök.`, 'warn'); return; }
      const yes = await shell.confirm({ title: 'Hisar alanını genişlet', text: `${fmtNum(exp.cost)} altın harcayarak ülkenin çevresinde yeni bir yapı halkası açılacak. Bu işlem geri alınamaz.`, yes: 'Genişlet', no: 'Vazgeç' });
      if (!yes) return;
      const result = update(save => expandFarm(save));
      if (!result.ok) { shell.toast(hisarText(result.reason, 'Alan genişletilemedi.'), 'warn'); return; }
      view = clampView(view, cam, W, farmBounds(getSave().farm.areaLevel));
      groundKey = ''; sheet?.close(); sfx('upgrade'); haptic(18); shell.toast(`Yeni toprak halkası açıldı · seviye ${getSave().farm.areaLevel ?? 0}`, 'ok');
    });
    sheet = shell.sheet({ title: 'Mağaza', body: h('div', { class: 'shop-grid' }, expansionCard, ...cards) });
  }

  /* ───── Girdi (dokunma / fare) ───── */
  const pts = new Map<number, { x: number; y: number }>();
  let gesture: { moved: boolean; mode: 'pan' | 'ghost' | 'decorGhost'; sx: number; sy: number; lx: number; ly: number } | null = null;
  let pinch: { d0: number; s0: number } | null = null;
  const local = (e: PointerEvent): { x: number; y: number } => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const dist = (): number => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = (): { x: number; y: number } => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    const p = local(e); pts.set(e.pointerId, p);
    if (pts.size === 2) { pinch = { d0: dist(), s0: view.scale }; gesture = null; return; }
    let mode: 'pan' | 'ghost' | 'decorGhost' = decorPlace ? 'decorGhost' : 'pan';
    if (decorPlace) { /* yerleştirme hareketi */ } else if (place) {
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
    else if (gesture.mode === 'decorGhost') moveDecorPlacementTo(p.x, p.y);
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
    if (decorPlace) { moveDecorPlacementTo(sx, sy); return; }
    if (place) { movePlacementTo(sx, sy); return; }
    const s = getSave(), tms = now();
    if (worldStyle === 'living' && hitUnifiedField(sx, sy)) { shell.open('garden'); sfx('tap'); return; }
    // Canlıya dokunmak yalnızca tepki verir; yapı seçimi/taşıma aynı dokunuşta olduğu gibi çalışır (resolveTap iki sonucu ayrı hesaplar).
    const tap = resolveTap<Creature>(cam, s.farm.buildings, sx, sy, heightOf, (x, y) => life.hit(cam, x, y));
    if (tap.creature) pokeCreature(tap.creature);
    const b = tap.building;
    if (!b) {
      const d = pickedDecor(sx, sy);
      if (d?.id) selectDecor(d.id); else { selectDecor(null); select(null); }
      return;
    }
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
    const ext = ensureExt(s); worldStyle = ext.world.style ?? 'living'; season = seasonAt(now(), s.createdAt);
    seasonN.textContent = `${SEASON_ICONS[season]} ${SEASON_NAMES[season]}`;
    themeBtn.querySelector('span')!.textContent = worldStyle === 'living' ? '🌿' : '🌙';
    themeBtn.querySelector('small')!.textContent = worldStyle === 'living' ? 'Yaşayan' : 'Gotik';
  }
  const offStore = subscribe(() => { refreshHud(); refreshSel(); if (place || decorPlace) refreshPlace(); });
  const offTick = onTick(() => { refreshHud(); if (sel || selDecor) refreshSel(); });
  const offDone = on<string[]>('buildingDone', ids => {
    const s = getSave();
    for (const id of ids ?? []) { const b = s.farm.buildings.find(x => x.id === id); if (b) { const c = centerOf(b); float(c.x, c.y, buildingHeight(b.kind, b.level) + 0.4, 'Hazır!', '#BFF2A8'); sfx('buildComplete'); } }
  });
  refreshHud(); refreshSel(); refreshPlace();

  /* ───── Çizim ───── */
  function ensureCaches(): void {
    const s = getSave();
    // Pahalı anahtar (JSON + sıralama) her karede değil, yalnızca kayıt/tema/mevsim değişince hesaplanır.
    const rk = `${getRev()}|${theme}|${worldStyle}|${season}|${s.ext?.world.seed ?? 0}|${s.ext?.world.decorations.length ?? 0}|${s.farm.buildings.length}`;
    let dk = decorKey;
    if (rk !== decorRevKey) {
      decorRevKey = rk;
      const clearedKey = (s.farm.clearedDecor ?? []).slice().sort().join(',');
      const placedKey = JSON.stringify(s.ext?.world.decorations ?? []);
      dk = theme + ':' + worldStyle + ':' + season + ':' + s.raid.seed + ':' + (s.ext?.world.seed ?? 0) + ':' + JSON.stringify(s.ext?.world.biomes ?? {}) + ':' + clearedKey + ':' + placedKey;
    }
    if (dk !== decorKey) {
      const cleared = new Set(s.farm.clearedDecor ?? []);
      const wildBase = makeFarmDecor(theme, s.raid.seed).filter(d => !d.id || !cleared.has(d.id)).map(d => ({ ...d, realKind: d.kind }));
      const assets = s.ext?.world.decorations ?? [];
      const natural: DecorItem[] = [];
      if (worldStyle === 'living') {
        const biomes = ensureFarmBiomes(s), seed = s.ext!.world.seed >>> 0;
        for (let gy = 1; gy < 15; gy++) for (let gx = 1; gx < 15; gx++) {
          const biome = biomes[`${gx},${gy}`];
          const hash = (seed ^ Math.imul(gx + 1, 0x45d9f3b) ^ Math.imul(gy + 1, 0x119de1f3)) >>> 0;
          const occupied = s.farm.buildings.some(b => Math.hypot(b.x + 1 - gx, b.y + 1 - gy) < 1.65) || assets.some(a => Math.hypot(a.x - (gx + .5), a.y - (gy + .5)) < .95);
          if (occupied) continue;
          if (biome === 'forest' && hash % 4 === 0) natural.push({ kind: hash % 3 ? 'oak_tree' : 'willow_tree', x: gx + .5, y: gy + .5, s: .72 + (hash % 20) / 100, realKind: 'biome' });
          else if (biome === 'flower_glade' && hash % 5 === 0) natural.push({ kind: 'flower_bed', x: gx + .5, y: gy + .5, s: .58, realKind: 'biome' });
          else if (biome === 'hill' && hash % 7 === 0) natural.push({ kind: 'rock', x: gx + .5, y: gy + .5, s: .55, realKind: 'biome' });
        }
      }
      const wild = [...wildBase, ...natural];
      const pathKinds = new Set(['stone_path', 'dirt_path', 'gravel_path', 'wood_walkway']);
      const placed = assets.map(a => {
        const links = { n: false, e: false, s: false, w: false };
        const dirs: [keyof typeof links, number, number][] = [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]];
        if (pathKinds.has(a.kind)) for (const [dir, dx, dy] of dirs) links[dir] = assets.some(o => o.id !== a.id && pathKinds.has(o.kind) && Math.abs(o.x - (a.x + dx)) < 0.35 && Math.abs(o.y - (a.y + dy)) < 0.35);
        if (a.kind === 'river') for (const [dir, dx, dy] of dirs) links[dir] = assets.some(o => o.id !== a.id && o.kind === 'river' && Math.abs(o.x - (a.x + dx)) < 0.65 && Math.abs(o.y - (a.y + dy)) < 0.65);
        return { id: a.id, kind: a.kind as unknown as SceneryKind, x: a.x, y: a.y, s: 1.1, v: a.harvests % 3, rot: a.rot ?? 0, links, realKind: a.kind, assetId: a.kind as FarmAssetId };
      });
      decor = [...wild, ...placed]; decorKey = dk;
    }
    const bk = `${theme}|${worldStyle}|${season}|${W}x${Hh}|${dpr}`;
    if (!backdrop || bk !== backdropKey) {
      backdrop = document.createElement('canvas'); backdrop.width = Math.round(W * dpr); backdrop.height = Math.round(Hh * dpr);
      const c = backdrop.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWorldBackdrop(c, W, Hh, theme, worldStyle, season); backdropKey = bk;
    }
    const gk = `${bk}|${cam.scale.toFixed(3)}|${cam.ox.toFixed(1)}|${cam.oy.toFixed(1)}|area${s.farm.areaLevel ?? 0}`;
    if (!groundC || gk !== groundKey) {
      groundC = document.createElement('canvas'); groundC.width = Math.round(W * dpr); groundC.height = Math.round(Hh * dpr);
      const c = groundC.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFarmGround(c, cam, theme, GRID_W, GRID_H, 0, farmBounds(s.farm.areaLevel), worldStyle, season);
      if (worldStyle === 'living') {
        const biomes = ensureFarmBiomes(s), bounds = farmBounds(s.farm.areaLevel);
        for (let gy = bounds.min; gy < bounds.max; gy++) for (let gx = bounds.min; gx < bounds.max; gx++) {
          const biome = biomes[`${gx},${gy}`];
          const fill = biome === 'river' ? 'rgba(69,166,208,.48)' : biome === 'riverbank' ? 'rgba(195,202,133,.16)' : biome === 'forest' ? 'rgba(36,91,45,.13)' : biome === 'flower_glade' ? 'rgba(239,207,115,.14)' : biome === 'hill' ? 'rgba(255,255,255,.10)' : null;
          if (fill) groundRect(c, cam, gx, gy, 1, 1, fill, biome === 'river' ? 'rgba(179,231,248,.38)' : null, biome === 'river' ? 1 : 0);
        }
      }
      groundKey = gk;
    }
  }

  function label(text: string, x: number, y: number, fg = '#fff', size = 13): void {
    ctx.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
    ctx.fillStyle = fg; ctx.fillText(text, x, y);
  }

  // Tarla hücreleri, aynı izometrik çiftlik haritasında görünür; dokunma mevcut tarla araçlarını açar.
  const fieldPatch = { x: 9.1, y: 10.35, columns: 3 };
  function drawUnifiedFields(anim: number, tms: number): void {
    const views = fieldViews(getSave(), tms).slice(0, 12);
    for (const field of views) {
      const col = field.index % fieldPatch.columns, row = Math.floor(field.index / fieldPatch.columns);
      const x = fieldPatch.x + col, y = fieldPatch.y + row;
      groundRect(ctx, cam, x, y, .92, .92, '#9A7048', '#60472E', Math.max(1, cam.scale * .035));
      groundRect(ctx, cam, x + .08, y + .08, .76, .76, '#65492F', '#C39A60', Math.max(1, cam.scale * .018));
      if (field.crop) {
        const p = cam.project(x + .46, y + .5, .08);
        drawCrop(ctx, field.crop, field.stage, p.x, p.y, Math.max(22, cam.scale * .9));
        if (field.state === 'ready') {
          ctx.beginPath(); ctx.arc(p.x + cam.scale * .18, p.y - cam.scale * .22, Math.max(3, cam.scale * .085), 0, Math.PI * 2);
          ctx.fillStyle = '#FFE276'; ctx.fill(); ctx.strokeStyle = '#6E552C'; ctx.lineWidth = 1.2; ctx.stroke();
        }
      } else {
        const p = cam.project(x + .46, y + .48, .08);
        ctx.save(); ctx.strokeStyle = 'rgba(231,211,167,.65)'; ctx.lineWidth = Math.max(1, cam.scale * .035);
        for (let i = -1; i <= 1; i++) { const q = cam.project(x + .2 + (i + 1) * .24, y + .5, .1); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + cam.scale * .03, q.y - cam.scale * .13); ctx.stroke(); }
        ctx.restore();
      }
    }
    if (views.length) {
      const p = cam.project(fieldPatch.x + 1.45, fieldPatch.y + 2.05, .18);
      ctx.save(); roundRectPath(ctx, p.x - 36, p.y - 12, 72, 22, 8); ctx.fillStyle = 'rgba(43,32,25,.86)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '800 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#FFF5D8'; ctx.fillText('TARLALAR', p.x, p.y - 1); ctx.restore();
    }
  }
  function hitUnifiedField(sx: number, sy: number): boolean {
    const views = fieldViews(getSave(), now()).slice(0, 12);
    for (const field of views) {
      const col = field.index % fieldPatch.columns, row = Math.floor(field.index / fieldPatch.columns);
      const p = cam.project(fieldPatch.x + col + .46, fieldPatch.y + row + .5, .12);
      if (Math.hypot(sx - p.x, sy - p.y) <= Math.max(20, cam.scale * .43)) return true;
    }
    return false;
  }

  let riverKey = '', riverCells: { gx: number; ry: number }[] = [];
  function drawBiomeRiver(anim: number): void {
    const s = getSave();
    const rkey = `${getRev()}|${s.farm.areaLevel ?? 0}|${s.ext?.world.seed ?? 0}`;
    if (rkey !== riverKey) {   // 16×16 sözlük taraması her karede değil, kayıt değişince
      const biomes = ensureFarmBiomes(s), bounds = farmBounds(s.farm.areaLevel);
      riverCells = [];
      for (let gx = bounds.min; gx < bounds.max; gx++) {
        let ry = -1;
        for (let gy = 0; gy < 16; gy++) if (biomes[`${gx},${gy}`] === 'river') { ry = gy; break; }
        if (ry >= 0) riverCells.push({ gx, ry });
      }
      riverKey = rkey;
    }
    const pts: { x: number; y: number }[] = riverCells.map(c => cam.project(c.gx + .5, c.ry + .5, .055));
    if (pts.length < 2) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (color: string, width: number): void => {
      ctx.beginPath(); ctx.moveTo(pts[0]!.x, pts[0]!.y);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (i === 1) ctx.lineTo(mx, my); else ctx.quadraticCurveTo(a.x, a.y, mx, my);
      }
      const last = pts[pts.length - 1]!; ctx.lineTo(last.x, last.y);
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, cam.scale * width); ctx.stroke();
    };
    stroke('rgba(71,105,94,.72)', .96); stroke('#398FB4', .78); stroke('#79D0EA', .48);
    if (!getSave().settings.reducedMotion) for (let i = 0; i < 5; i++) {
      const n = pts.length, k = Math.floor(anim * .7 + i * 2.3), p = pts[((k % n) + n) % n]!, q = pts[(((k + 1) % n) + n) % n]!;   // eksi anim'de bile geçerli indeks
      const x = p.x + (q.x - p.x) * ((anim * .35 + i * .23) % 1), y = p.y + (q.y - p.y) * ((anim * .35 + i * .23) % 1);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1, cam.scale * .04), 0, Math.PI * 2); ctx.fillStyle = 'rgba(235,252,255,.8)'; ctx.fill();
    }
    ctx.restore();
  }

  // "Geliştirilebilir" oku: yapı başına her karede upgradeInfo çalıştırmak yerine kayıt/saniye başına bir kez.
  let upKey = ''; const upMemo = new Map<string, boolean>();
  function upgradeOk(id: string, tms: number): boolean {
    const k = `${getRev()}|${Math.floor(tms / 1000)}`;
    if (k !== upKey) { upKey = k; upMemo.clear(); }
    let v = upMemo.get(id);
    if (v === undefined) { v = upgradeInfo(getSave(), id).ok; upMemo.set(id, v); }
    return v;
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
      if (upgradeOk(b.id, tms) && !sel) {
        const bob = Math.sin(anim * 4 + b.x * 0.7 + b.y) * 2.5;
        const x = top.x, y = top.y - 42 + bob;
        ctx.save();   // shadowBlur mobilde çok pahalı: yarı saydam kalın kontur halo işini görür
        ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 10, y - 1); ctx.lineTo(x + 4, y - 1); ctx.lineTo(x + 4, y + 9); ctx.lineTo(x - 4, y + 9); ctx.lineTo(x - 4, y - 1); ctx.lineTo(x - 10, y - 1); ctx.closePath();
        ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(54,190,72,.35)'; ctx.stroke();
        ctx.fillStyle = '#7EE45F'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
      }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i], age = clock - f.born;
      if (age > 1.3) { floats.splice(i, 1); continue; }
      const p = cam.project(f.wx, f.wy, f.wz + (getSave().settings.reducedMotion ? 0 : age * 0.9));
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 0.7) / 0.6);
      label(f.text, p.x, p.y, f.color, 16);
      ctx.globalAlpha = 1;
    }
  }

  function drawPlacement(buildings: readonly BuildingInst[], anim: number): void {
    if (!place) return;
    // ızgara
    ctx.save(); ctx.lineWidth = 1;
    const bounds = farmBounds(getSave().farm.areaLevel);
    for (let j = bounds.min; j < bounds.max; j++) for (let i = bounds.min; i < bounds.max; i++) groundRect(ctx, cam, i, j, 1, 1, null, 'rgba(255,255,255,.22)', 1);
    ctx.restore();
    if (place.kind === 'fence' && place.mode === 'new') {
      const valid = placementCheck().ok;
      for (const c of fencePath) groundRect(ctx, cam, c.x, c.y, 1, 1, valid ? 'rgba(88,185,90,.52)' : 'rgba(217,101,82,.58)', 'rgba(255,255,255,.65)', 1.5);
      ctx.save(); ctx.globalAlpha = 0.82;
      for (const c of fencePath) drawBuilding(ctx, cam, 'fence', c.x, c.y, { level: 1, t: anim, theme, fill: 0.5 });
      ctx.restore();
    } else {
      const cells = placementCells(buildings, place.kind, place.x, place.y, place.rot, place.id, bounds);
      for (const c of cells) groundRect(ctx, cam, c.x, c.y, 1, 1, c.ok ? 'rgba(88,185,90,.55)' : 'rgba(217,101,82,.6)', 'rgba(255,255,255,.55)', 1.5);
      ctx.save(); ctx.globalAlpha = 0.82;
      drawBuilding(ctx, cam, place.kind, place.x, place.y, { level: place.mode === 'move' ? Math.max(1, buildingOf(place.id ?? null)?.level ?? 1) : 1, rot: place.rot, t: anim, theme, fill: 0.5 });
      ctx.restore();
    }
  }

  /** Seçili (ya da yerleştirilen) kulenin menzil halkası. Menzil ızgara karesi cinsindendir. */
  function drawRanges(anim: number): void {
    const s = getSave();
    if (place?.kind === 'tower') {
      const lvl = place.mode === 'move' ? Math.max(1, buildingOf(place.id ?? null)?.level ?? 1) : 1, r = levelDef('tower', lvl).range;
      const f = footprint({ kind: 'tower', x: place.x, y: place.y, rot: place.rot });
      if (r) drawRangeRing(ctx, cam, f.x + f.w / 2, f.y + f.d / 2, r, anim);
      return;
    }
    const b = buildingOf(sel);
    if (!b || b.kind !== 'tower' || b.level < 1) return;
    const r = levelDef('tower', b.level).range, f = footprint(b);
    if (r) drawRangeRing(ctx, cam, f.x + f.w / 2, f.y + f.d / 2, r, anim);
  }

  function frame(dt: number): void {
    const reduced = getSave().settings.reducedMotion;
    t += reduced ? 0 : dt; clock += dt;
    const anim = t, tms = now(), s = getSave();
    // canlı arazi: önce dünya/ordu/inşaat bilgisi, sonra adım
    life.setWorld(s.farm.buildings, s.farm.areaLevel ?? 0, heightOf);
    life.setArmy(s.army.reserve);
    life.setWorkers(totalBuilders(s));
    life.setSites(s.farm.buildings);
    const quality = resolveQuality(s.settings.quality);
    life.update(dt, { reduced, quality });
    if ((quality === 'low') !== lowTier) layout();   // cihaz yavaşlayınca çözünürlük tavanı 1'e iner
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(Hh * dpr)) layout();
    applyView(cam, view, W, Hh);
    ensureCaches();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, Hh);
    ctx.drawImage(backdrop!, 0, 0, W, Hh);
    ctx.drawImage(groundC!, 0, 0, W, Hh);
    if (worldStyle === 'living') { drawBiomeRiver(anim); drawUnifiedFields(anim, tms); }
    drawRanges(anim);

    // sahne: dekor + yapılar, arkadan öne
    type Item = { key: number; draw: () => void };
    const items: Item[] = [];
    // Ekran dışındaki dekor/canlılar çizilmez (tabanı ekranın dışında kalan yapı görünmez; kenar payı uzun ağaçlar için).
    const mx = cam.scale * 4, onScreen = (x: number, y: number): boolean => { const p = cam.project(x, y, 0); return p.x > -mx && p.x < W + mx && p.y > -mx && p.y < Hh + mx * 0.5; };
    for (const d of decor) { if (onScreen(d.x, d.y)) items.push({ key: cam.depth(d.x, d.y), draw: () => drawScenery(ctx, cam, d, theme, anim, worldStyle, season) }); }
    const fences = new Set(s.farm.buildings.filter(b => b.kind === 'fence').map(b => b.x + ',' + b.y));
    for (const b of s.farm.buildings) {
      if (place?.mode === 'move' && place.id === b.id) continue;
      const stt = buildStatus(b, tms), prod = isProducer(b.kind) && b.level >= 1;
      const cap = prod ? (levelDef(b.kind, b.level).capacity ?? 1) : 1;
      items.push({
        key: depthKey(cam, b),
        draw: () => drawBuilding(ctx, cam, b.kind, b.x, b.y, {
          level: b.level, rot: b.rot, t: anim, theme, style: worldStyle, season, selected: b.id === sel, state: b.level < 1 ? 'constructing' : 'normal', progress: stt.phase === 'building' ? stt.frac : 1,
          fill: prod ? Math.min(1, stored(b, tms) / cap) : undefined,
          fence: b.kind === 'fence' ? { px: fences.has(b.x + 1 + ',' + b.y), nx: fences.has(b.x - 1 + ',' + b.y), py: fences.has(b.x + ',' + (b.y + 1)), ny: fences.has(b.x + ',' + (b.y - 1)) } : undefined,
        }),
      });
    }
    const lifeOpts = { t: anim, reduced };
    for (const c of life.creatures) { if (onScreen(c.x, c.y)) items.push({ key: creatureDepth(cam, c), draw: () => drawCreature(ctx, cam, life, c, lifeOpts) }); }
    items.sort((a, b) => a.key - b.key);
    for (const it of items) it.draw();
    drawFarmWildlife(ctx, cam, decor, s.farm.buildings, s.ext?.livestock, anim, reduced, quality, worldStyle === 'living');
    if (!reduced) { drawSparks(ctx, cam, life.sparks); drawFireflies(ctx, cam, life.fireflies, anim); }
    if (decorPlace) { const q = decorPlace, valid = decorPlacementCheck().ok; groundRect(ctx, cam, q.x - 0.48, q.y - 0.48, 0.96, 0.96, valid ? 'rgba(74,190,103,.32)' : 'rgba(218,70,70,.38)', valid ? 'rgba(145,255,176,.9)' : 'rgba(255,130,130,.95)', 2); drawScenery(ctx, cam, { kind: q.kind as unknown as SceneryKind, x: q.x, y: q.y, s: 1.1, rot: q.rot }, theme, anim, worldStyle, season); }
    drawPlacement(s.farm.buildings, anim);
    drawOverlays(s.farm.buildings, tms, anim);
  }
  const stop = loop(dt => frame(dt));

  // Hata ayıklama: ?debug=1 ile dışarıdan kamera okunabilir (ekran görüntüsü testleri için).
  if (/[?&]debug=1/.test(location.search)) {
    (window as unknown as Record<string, unknown>).__farm = {
      select: (id: string | null) => select(id), shop: openShop, setView: (v: Partial<View>) => setView({ ...view, ...v }), view: () => view,
      place: (kind: BuildingKind) => startPlacement({ mode: 'new', kind, rot: 0 }), cam: () => cam, W: () => W, fit: () => fitScale(cam, W, farmBounds(getSave().farm.areaLevel)),
      life: () => life, save: () => getSave(), tap: (sx: number, sy: number) => handleTap(sx, sy), project: (x: number, y: number, z = 0) => cam.project(x, y, z),
    };
  }

  return () => {
    stop(); ro.disconnect(); offStore(); offTick(); offDone();
    shell.setChrome({ top: true, tabs: true });
  };
}
