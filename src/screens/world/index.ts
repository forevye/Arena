// DÜNYA HARİTASI ekranı — sekme kimliği 'world' (sekmeyi Hesap 10 ekler).
// Sahibi: HESAP 06. Veri: shared/world (Hesap 05). Saf mantık: ./layout, çizim: ./draw.
// Not: bu dosyada geçici `shell.goto('world')` YOKTUR; denemek için konsolda `shell.goto('world')` yeterlidir.
import { shell, type Unmount } from '../../app/shell';
import { haptic, sfx } from '../../app/audio';
import { getSave, now, subscribe, update } from '../../app/store';
import { onTick } from '../../app/ticker';
import { h, loop, fitCanvas, clear } from '../../ui/dom';
import { btn, botTag, icon, setDisabled } from '../../ui/widgets';
import { fmtDur, fmtNum } from '../../ui/format';
import { avatarUrl } from '../../art';
import { raidProblem } from '../../battle/setup';
import { canAttack, canClaimLand, claimLand, developLand, LAND_DEVELOPMENTS, protectionLeftMs, recordAttack, worldPlotsAround } from '../../../shared/world';
import type { LandDevelopment, WorldPlot } from '../../../shared/contract/v3';
import { drawWorld } from './draw';
import {
  SCALE_DEFAULT, TAP_SLOP, ZOOM_STEP, applyView, canShowAttack, centerOn, clampView, createDisposer, hitPlot, makeWorldCamera,
  panBy, pinchOf, pinchStep, placePlots, plotRect, rectCenter, plotBadge, rebuildLeftMs, visiblePlots, wheelFactor, worldCoordToGrid, zoomAt,
  type Bounds, type Disposer, type Placed, type PinchState, type View,
} from './layout';

const PLOT_REFRESH_TICKS = 4;   // harita verisi kaç saniyede bir yeniden okunur (ayrıca kayıt değişince)

export function register(): void {
  shell.register('world', mount);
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

  /* ── Seçili parsel kartı ── */
  let cardRefresh: (() => void) | null = null;
  function renderCard(animate: boolean): void {
    const p = selectedId ? byId.get(selectedId) : undefined;
    cardRefresh = null;
    if (!p) { clear(cardHost); return; }
    const pl = p.plot;
    const head = h('div', { class: 'wd-card-head' },
      pl.kind === 'bot' && pl.farm ? h('img', { class: 'wd-av', alt: '', draggable: 'false', src: avatarUrl(pl.farm.avatar) }) : h('span', { class: 'wd-av wd-av-ph' }, pl.kind === 'me' ? icon('crown') : icon('lock')),
      h('div', { class: 'wd-card-who' },
        h('b', { class: 'wd-name' }, pl.name || (pl.kind === 'empty' ? 'Boş arazi' : 'İsimsiz')),
        h('div', { class: 'wd-tags' }, pl.kind === 'bot' ? botTag() : null, pl.kind === 'me' ? h('span', { class: 'wd-me-tag' }, 'SEN') : null,
          pl.kind !== 'empty' ? h('span', { class: 'wd-stat' }, `Sv ${pl.level}`) : null,
          pl.kind !== 'empty' ? h('span', { class: 'wd-stat' }, icon('trophy'), fmtNum(pl.trophies)) : null)),
      btn(icon('close'), { kind: 'wood', size: 'sm', round: true, class: 'wd-x', onClick: () => { selectedId = null; renderCard(false); dirty = true; } }));
    const note = h('div', { class: 'wd-note' });
    const actions = h('div', { class: 'wd-actions' });
    let attack: HTMLButtonElement | null = null;
    if (pl.kind === 'empty') {
      const claim = canClaimLand(getSave(), pl.id);
      note.textContent = claim.cost !== undefined ? (claim.ok ? `Bu boş araziyi ${fmtNum(claim.cost)} altına satın alabilirsin.` : claim.reason ?? 'Arazi satın alınamıyor.') : 'Bu arazi boş. Satın almak için kendi toprağına bitişik olmalı.';
      if (claim.cost !== undefined) {
        const buy = btn([icon('gold'), 'ARAZİYİ SATIN AL'], { kind: 'yellow', class: 'wd-act', onClick: () => buyLand(pl.id) });
        buy.disabled = !claim.ok; actions.appendChild(buy);
      }
    } else {
      actions.appendChild(btn('İNCELE', { kind: 'wood', class: 'wd-act', onClick: () => inspect(pl) }));
      if (pl.kind === 'me') actions.appendChild(btn('ÜSSÜME GİT', { kind: 'yellow', class: 'wd-act', onClick: () => shell.goto('farm') }));
      if (pl.kind === 'land') {
        const useName = LAND_DEVELOPMENTS.find(x => x.id === pl.development)?.name;
        note.textContent = useName ? `Geliştirme: ${useName}` : 'Satın aldığın bu araziyi tarla, mera, atölye, depo veya kasaba alanına dönüştürebilirsin.';
        if (!pl.development) actions.appendChild(btn('ARAZİYİ GELİŞTİR', { kind: 'yellow', class: 'wd-act', onClick: () => openLandDevelopment(pl.id) }));
      }
      if (canShowAttack(pl)) { attack = btn([icon('sword'), 'SALDIR'], { kind: 'red', class: 'wd-act wd-attack', onClick: () => attackPlot(pl.id) }); actions.appendChild(attack); }
    }
    const card = h('div', { class: 'wd-card' + (animate ? ' wd-in' : '') }, head, note, actions);
    clear(cardHost); cardHost.appendChild(card);
    const refresh = (): void => {
      const cur = byId.get(pl.id)?.plot;
      if (!cur || cur.kind === 'empty' || cur.kind === 'land') return;
      const nowT = now(), left = rebuildLeftMs(cur, nowT);
      let msg = left > 0 ? `Yeniden inşa ediliyor: ${fmtDur(left / 1000)}` : '';
      let bad = false;
      if (attack) {
        const res = canAttack(getSave(), cur.id, nowT);
        setDisabled(attack, !res.ok);
        if (!res.ok) { msg = res.reason ?? msg; bad = true; }
      }
      note.textContent = msg; note.classList.toggle('wd-note-bad', bad);
    };
    refresh(); cardRefresh = refresh;
  }

  function openLandDevelopment(id: string): void {
    const body = h('div', { class: 'wd-inspect wd-development-list' }, h('p', { class: 'wd-hint' }, 'Her parsel yalnızca bir kez geliştirilebilir. Seçimini dikkatli yap; geliştirme ücreti altınla ödenir.'));
    const sheet = shell.sheet({ title: 'Araziyi geliştir', body, cls: 'wd-dev-sheet' });
    for (const def of LAND_DEVELOPMENTS) {
      const button = btn(`${def.icon} ${def.name} · ${fmtNum(def.cost)} altın`, { kind: 'wood', block: true, onClick: () => {
        let result: { ok: boolean; reason?: string; cost?: number } = { ok: false };
        update(save => { result = developLand(save, id, def.id as LandDevelopment); });
        if (!result.ok) { shell.toast(result.reason ?? 'Arazi geliştirilemedi.', 'warn'); return; }
        sheet.close(); sfx('build'); haptic(14); refreshPlots(true);
        shell.toast(`${def.name} kuruldu · ${fmtNum(result.cost ?? def.cost)} altın`, 'ok');
      } });
      body.appendChild(h('div', { class: 'wd-dev-option' }, h('p', { class: 'wd-hint' }, def.description), button));
    }
  }

  function buyLand(id: string): void {
    const result = update(save => claimLand(save, id));
    if (!result.ok) { shell.toast(result.reason ?? 'Arazi satın alınamadı.', 'warn'); return; }
    sfx('build'); haptic(14);
    refreshPlots(true);
    shell.toast(`Arazi satın alındı · ${fmtNum(result.cost ?? 0)} altın`, 'ok');
  }
  function inspect(pl: WorldPlot): void {
    const t = now(), left = rebuildLeftMs(pl, t);
    const row = (k: string, v: string): HTMLElement => h('div', { class: 'wd-row' }, h('span', { class: 'wd-row-k' }, k), h('b', { class: 'wd-row-v' }, v));
    const rows: HTMLElement[] = pl.kind === 'land' ? [row('Durum', 'Senin ülkenin arazisi'), row('Koordinat', `${pl.gx}, ${pl.gy}`), row('Geliştirme', LAND_DEVELOPMENTS.find(x => x.id === pl.development)?.name ?? 'Boş parsel')] : [row('Seviye', String(pl.level)), row('Kupa', fmtNum(pl.trophies))];
    if (pl.farm) rows.push(row('Güç', fmtNum(pl.farm.power)));
    const badge = plotBadge(pl, t);
    if (pl.kind !== 'land') rows.push(row('Durum', badge === 'rebuilding' ? `Yeniden inşa: ${fmtDur(left / 1000)}` : badge === 'me' ? 'Senin üssün' : 'Saldırıya açık'));
    shell.modal({
      title: pl.name,
      body: h('div', { class: 'wd-inspect' }, h('div', { class: 'wd-tags', style: 'justify-content:center' }, pl.kind === 'bot' ? botTag() : null), ...rows,
        pl.kind === 'bot' ? h('p', { class: 'wd-hint' }, 'Bu ülke bir BOT\'tur; gerçek oyuncu değildir.') : pl.kind === 'land' ? h('p', { class: 'wd-hint' }, 'Bu parsel senin ülkene ait. Geliştirilmişse etkisi üretim, depolama veya çiftlikte kullanılır. Yeni arazileri bitişik boş alanlardan satın alabilirsin.') : null),
      actions: [{ label: 'Kapat', kind: 'wood' }],
    });
  }

  /** SALDIR: canAttack → raidProblem → startRaid → recordAttack. Hiçbir adım atlanmaz. */
  function attackPlot(id: string): void {
    const p = byId.get(id)?.plot;
    if (!p || !p.farm) { shell.toast('Bu parselde saldırılacak üs yok.', 'warn'); return; }
    const s = getSave(), t = now();
    const can = canAttack(s, id, t);
    if (!can.ok) { shell.toast(can.reason ?? 'Şu an saldıramazsın.', 'warn'); return; }
    const problem = raidProblem(s);
    if (problem) {
      shell.toast(problem.message, 'warn', 2800);
      if (shell.hasOpener(problem.fix)) shell.open(problem.fix); else shell.goto('cards');
      return;
    }
    if (!shell.hasOpener('startRaid')) { shell.toast('Baskın ekranı henüz bağlı değil.', 'warn'); return; }
    // Saldırı hakkı yalnızca savaş gerçekten açılırsa düşer.
    if (shell.open('startRaid', { opponent: p.farm }) === true) update(sv => recordAttack(sv, id, t));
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
    cardRefresh?.();
    if (++tickN % PLOT_REFRESH_TICKS === 0 || !placed.length) refreshPlots(true);
  }));
  d.add(subscribe(() => { topTick(); refreshPlots(true); }));

  if (ctx) {
    const started = performance.now();
    d.add(loop(() => {
      const reduced = reducedMotion();
      wrap.classList.toggle('wd-reduced', reduced);
      // titreme/dalgalanma yalnızca hareket açıkken sürekli çizdirir; aksi hâlde değişiklik olunca çizilir
      if (!dirty && reduced) return;
      if (!dirty && ++frame % 3) return;
      dirty = false;
      applyView(cam, view, size.w, size.h);
      const vis = visiblePlots(cam, placed, size.w, size.h);
      drawWorld(ctx, cam, vis, { w: size.w, h: size.h, t: (performance.now() - started) / 1000, now: now(), reduced, selectedId, protectedMe: protectionLeftMs(getSave(), now()) > 0 });
    }));
  } else preparing.firstElementChild!.textContent = 'Harita bu cihazda çizilemiyor.';

  resize();
  topTick();
  refreshPlots();

  return () => { pts.clear(); pinch = null; tap = null; cardRefresh = null; d.dispose(); };
}
