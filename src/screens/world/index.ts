// DÜNYA HARİTASI ekranı — sekme kimliği 'world' (sekmeyi Hesap 10 ekler).
// Sahibi: HESAP 06. Veri: shared/world (Hesap 05). Saf mantık: ./layout, çizim: ./draw.
// Not: bu dosyada geçici `shell.goto('world')` YOKTUR; denemek için konsolda `shell.goto('world')` yeterlidir.
import { shell, type Unmount } from '../../app/shell';
import { getSave, now, subscribe } from '../../app/store';
import { onTick } from '../../app/ticker';
import { h, loop, fitCanvas, clear } from '../../ui/dom';
import { btn, icon } from '../../ui/widgets';
import { fmtDur } from '../../ui/format';
import { nearestBuyableLand, plotCoord, protectionLeftMs, worldPlotsAround } from '../../../shared/world';
import { drawWorld } from './draw';
import {
  SCALE_DEFAULT, TAP_SLOP, ZOOM_STEP, applyView, centerOn, clampView, createDisposer, hitPlot, makeWorldCamera,
  panBy, pinchOf, pinchStep, placePlots, plotRect, rectCenter, visiblePlots, wheelFactor, worldCoordToGrid, zoomAt,
  type Bounds, type Disposer, type Placed, type PinchState, type View,
} from './layout';
import { attackPlot, buyPlot, inspectPlot, openLandDevelopment } from './plot-actions';
import { buyableMap } from './plot-model';
import { createPlotPanel } from './plot-panel';

const PLOT_REFRESH_TICKS = 4;   // harita verisi kaç saniyede bir yeniden okunur (ayrıca kayıt değişince)

export function register(): void {
  shell.register('world', mount);
  // Harita, Savaş'ın parçasıdır: Savaş ekranındaki kısayol bu pencereyi açar (alt gezinmede Savaş vurgulu kalır).
  shell.registerOpener('worldMap', () => shell.goto('world'));
}

function mount(root: HTMLElement): Unmount {
  const d: Disposer = createDisposer();
  const cam = makeWorldCamera();
  const reducedMotion = (): boolean => {
    try { return getSave().settings.reducedMotion || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  };

  let placed: Placed[] = [];
  let byId = new Map<string, Placed>();
  let bounds: Bounds = { minX: -1_000_000_000, minY: -1_000_000_000, maxX: 1_000_000_000, maxY: 1_000_000_000 };
  let loadedGX = Number.NaN, loadedGY = Number.NaN;
  let view: View = { scale: SCALE_DEFAULT, cx: 0, cy: 0 };
  let size = { w: 320, h: 480 };
  let dirty = true, firstLayout = true, selectedId: string | null = null, tickN = 0, frame = 0;
  let buyable = buyableMap(getSave());
  const flashes: { id: string; born: number }[] = [];

  /* ── Arayüz iskeleti ── */
  const canvas = h('canvas', { class: 'wd-canvas', tabindex: '0', 'aria-label': 'Dünya haritası' });
  const shieldText = h('span', { class: 'wd-prot-text' }, '');
  const shield = h('div', { class: 'wd-prot', role: 'status' }, icon('shield'), shieldText);
  const preparing = h('div', { class: 'wd-prep hidden' }, h('b', null, 'Harita hazırlanıyor…'), h('span', null, 'Komşu araziler yüklenince burada görünecek.'));
  const cardHost = h('div', { class: 'wd-card-host' });
  const zoomIn = btn('+', { kind: 'wood', round: true, class: 'wd-zbtn', onClick: () => zoomBy(ZOOM_STEP) });
  const zoomOut = btn('−', { kind: 'wood', round: true, class: 'wd-zbtn', onClick: () => zoomBy(1 / ZOOM_STEP) });
  const home = btn(icon('crown'), { kind: 'yellow', round: true, class: 'wd-zbtn', onClick: () => goHome() });
  zoomIn.setAttribute('aria-label', 'Yakınlaştır'); zoomOut.setAttribute('aria-label', 'Uzaklaştır'); home.setAttribute('aria-label', 'Parselime git');
  const wrap = h('div', { class: 'wd-root' + (reducedMotion() ? ' wd-reduced' : '') }, canvas, h('div', { class: 'wd-top' }, shield), h('div', { class: 'wd-zoom' }, zoomIn, zoomOut, home), preparing, cardHost);
  root.appendChild(wrap);
  d.add(() => { wrap.remove(); });
  const ctx = canvas.getContext('2d');

  /* ── Veri ── */
  function refreshPlots(force = true): void {
    const gx = worldCoordToGrid(view.cx), gy = worldCoordToGrid(view.cy);
    if (!force && Number.isFinite(loadedGX) && Math.abs(gx - loadedGX) < 5 && Math.abs(gy - loadedGY) < 5) return;
    const list = worldPlotsAround(getSave(), now(), gx, gy, 12);
    buyable = buyableMap(getSave());
    placed = placePlots(list);
    byId = new Map(placed.map(p => [p.plot.id, p]));
    loadedGX = gx; loadedGY = gy;
    preparing.classList.toggle('hidden', placed.length > 0);
    if (selectedId && !byId.has(selectedId)) selectedId = null;
    if (firstLayout && placed.length) { firstLayout = false; initView(); }
    renderCard(false);
    dirty = true;
  }
  function initView(): void {
    const me = placed.find(p => p.plot.kind === 'me');
    const center = me ? { x: me.cx, y: me.cy } : rectCenter(plotRect(0, 0));
    view = clampView({ scale: SCALE_DEFAULT, cx: center.x, cy: center.y }, bounds);
    refreshPlots(false);
  }
  function goHome(): void {
    const me = rectCenter(plotRect(0, 0));
    view = centerOn(view, me.x, me.y, bounds);
    refreshPlots(true); dirty = true;
  }
  function zoomBy(f: number): void { view = zoomAt(view, f, size.w / 2, size.h / 2, size.w, size.h, bounds); dirty = true; }

  /* ── Boyut ── */
  function resize(): void {
    if (!ctx) return;
    const s = fitCanvas(canvas, 2);
    size = { w: s.w, h: s.h };
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    if (firstLayout && placed.length) { firstLayout = false; initView(); }
    view = clampView(view, bounds);
    dirty = true;
  }
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resize());
    ro.observe(wrap);
    d.add(() => ro.disconnect());
  } else d.listen(window, 'resize', resize);

  /* ── Parmak / fare ── */
  const pts = new Map<number, { x: number; y: number }>();
  let tap: { x: number; y: number; id: number } | null = null, pinch: PinchState | null = null, last = { x: 0, y: 0 };
  const local = (e: { clientX: number; clientY: number }): { x: number; y: number } => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  d.listen<PointerEvent>(canvas, 'pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = local(e);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* yok say */ }
    pts.set(e.pointerId, p);
    if (pts.size === 1) { tap = { ...p, id: e.pointerId }; last = p; canvas.classList.add('wd-grab'); }
    else { tap = null; const [a, b] = [...pts.values()]; pinch = pinchOf(a, b); }
  });
  d.listen<PointerEvent>(canvas, 'pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = local(e);
    pts.set(e.pointerId, p);
    if (pts.size >= 2) {
      const [a, b] = [...pts.values()], cur = pinchOf(a, b);
      if (pinch) {
        const st = pinchStep(pinch, cur);
        view = panBy(view, cam, st.dx, st.dy, bounds);
        view = zoomAt(view, st.factor, cur.mx, cur.my, size.w, size.h, bounds);
      }
      pinch = cur; dirty = true; return;
    }
    if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > TAP_SLOP) tap = null;
    if (!tap) { view = panBy(view, cam, p.x - last.x, p.y - last.y, bounds); dirty = true; }
    last = p;
    if (!tap) refreshPlots(false);
  });
  const release = (e: PointerEvent, cancelled: boolean): void => {
    if (!pts.has(e.pointerId)) return;
    const p = local(e), wasTap = !cancelled && tap && tap.id === e.pointerId;
    pts.delete(e.pointerId);
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* yok say */ }
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) { const [rest] = [...pts.values()]; last = rest; tap = null; }
    if (!pts.size) { canvas.classList.remove('wd-grab'); tap = null; }
    if (wasTap) onTap(p.x, p.y);
  };
  d.listen<PointerEvent>(canvas, 'pointerup', e => release(e, false));
  d.listen<PointerEvent>(canvas, 'pointercancel', e => release(e, true));
  d.listen<WheelEvent>(canvas, 'wheel', e => {
    e.preventDefault();
    const p = local(e);
    view = zoomAt(view, wheelFactor(e.deltaY, e.deltaMode), p.x, p.y, size.w, size.h, bounds); dirty = true;
  }, { passive: false });
  d.listen<KeyboardEvent>(canvas, 'keydown', e => {
    const step = 60, k = e.key;
    if (k === '+' || k === '=') zoomBy(ZOOM_STEP); else if (k === '-' || k === '_') zoomBy(1 / ZOOM_STEP);
    else if (k === 'ArrowLeft') view = panBy(view, cam, step, 0, bounds); else if (k === 'ArrowRight') view = panBy(view, cam, -step, 0, bounds);
    else if (k === 'ArrowUp') view = panBy(view, cam, 0, step, bounds); else if (k === 'ArrowDown') view = panBy(view, cam, 0, -step, bounds);
    else return;
    e.preventDefault(); dirty = true;
  });

  function onTap(x: number, y: number): void {
    applyView(cam, view, size.w, size.h);
    const hit = hitPlot(cam, placed, x, y);
    selectedId = hit && hit.plot.id !== selectedId ? hit.plot.id : null;
    renderCard(true); dirty = true;
  }

  /* ── Seçili parsel kartı (Üs ekranıyla ORTAK: plot-panel.ts) ── */
  const panel = createPlotPanel({
    close: () => { selectedId = null; renderCard(false); dirty = true; },
    buy: pl => {
      const r = buyPlot(pl.id);
      if (r.ok) { flashes.push({ id: pl.id, born: performance.now() }); refreshPlots(true); }
      return r;
    },
    develop: pl => openLandDevelopment(pl.id, () => refreshPlots(true)),
    inspect: inspectPlot,
    attack: pl => attackPlot(pl),
    home: () => shell.goto('farm'),
    goBuyable: pl => {
      const id = nearestBuyableLand(getSave(), pl.gx, pl.gy), co = id ? plotCoord(id) : null;
      if (!id || !co) { shell.toast('Satın alınabilir arsa bulunamadı.', 'warn'); return; }
      const c = rectCenter(plotRect(co.gx, co.gy));
      view = centerOn(view, c.x, c.y, bounds);
      refreshPlots(true);
      if (byId.has(id)) selectedId = id;
      renderCard(true); dirty = true;
    },
  });
  let cardMounted = false;
  function renderCard(animate: boolean): void {
    const p = selectedId ? byId.get(selectedId) : undefined;
    if (!p) { if (cardMounted) { clear(cardHost); cardMounted = false; } return; }
    if (!cardMounted) { cardHost.appendChild(panel.el); cardMounted = true; animate = true; }
    if (animate) { panel.el.classList.remove('plot-card-in'); void panel.el.offsetWidth; panel.el.classList.add('plot-card-in'); }
    panel.refresh(p.plot, getSave(), now());
  }

  /* ── Döngü ve saatler ── */
  const topTick = (): void => {
    const left = protectionLeftMs(getSave(), now());
    shield.classList.toggle('on', left > 0);
    shield.classList.toggle('off', left <= 0);
    shieldText.textContent = left > 0 ? `Koruma: ${fmtDur(left / 1000)}` : 'Korumasız';
    shield.setAttribute('aria-label', shieldText.textContent);
  };
  d.add(onTick(() => {
    topTick();
    renderCard(false);   // geri sayım ve altın değişimi; model değişmediyse DOM'a dokunmaz
    if (++tickN % PLOT_REFRESH_TICKS === 0 || !placed.length) refreshPlots(true);
  }));
  d.add(subscribe(() => { topTick(); refreshPlots(true); }));

  if (ctx) {
    const started = performance.now();
    d.add(loop(() => {
      const reduced = reducedMotion();
      wrap.classList.toggle('wd-reduced', reduced);
      // titreme/dalgalanma yalnızca hareket açıkken sürekli çizdirir; aksi hâlde değişiklik olunca çizilir
      const clock = performance.now();
      while (flashes.length && clock - flashes[0].born > 900) flashes.shift();
      if (flashes.length) dirty = true;                       // parıltı sürerken her kare çizilir
      if (!dirty && reduced) return;
      if (!dirty && ++frame % 3) return;
      dirty = false;
      applyView(cam, view, size.w, size.h);
      const vis = visiblePlots(cam, placed, size.w, size.h);
      drawWorld(ctx, cam, vis, {
        w: size.w, h: size.h, t: (clock - started) / 1000, now: now(), reduced, selectedId, protectedMe: protectionLeftMs(getSave(), now()) > 0,
        buyable, flashes: reduced ? [] : flashes.map(f => ({ id: f.id, age: (clock - f.born) / 1000 })),
      });
    }));
  } else preparing.firstElementChild!.textContent = 'Harita bu cihazda çizilemiyor.';

  resize();
  topTick();
  refreshPlots();

  return () => { pts.clear(); pinch = null; tap = null; d.dispose(); };
}
