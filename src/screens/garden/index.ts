// HESAP 04 — TARLA penceresi (tam ekran). `shell.open('garden')` ile açılır; Üs ekranından (Hesap 08) çağrılır.
// Kuralları yazmaz: shared/garden işlevlerini çağırır, dönen `reason` metnini bildirim olarak gösterir.
// Dokunma: bir hücreye dokun = ek/biç; parmağı hücreler üzerinde sürükle = toplu ek/biç.
import { shell } from '../../app/shell';
import { getSave, now, subscribe, update } from '../../app/store';
import { onTick } from '../../app/ticker';
import { haptic, sfx } from '../../app/audio';
import { bar, btn, icon, setBar } from '../../ui/widgets';
import { h, clear } from '../../ui/dom';
import { fmtDur, fmtNum } from '../../ui/format';
import { drawCrop } from '../../art/garden';
import { roundRectPath } from '../../iso/draw';
import { ensureExt, itemCount, ITEM_NAMES, type CropId } from '../../../shared/contract/v3';
import { harvest, plant, unlockField, upgradeSilo } from '../../../shared/garden';
import {
  canUnlockMoreFields, cellIndexOf, createStroke, cropOptions, fieldViews, inventoryList, pickDefaultCrop, remainingLabel,
  siloView, strokeSummary, type FieldView, type Stroke, type ToolMode,
} from './model';
import { floatText, itemIcon, openWindow, shake } from './ui';

const CELL_PX = 128;
/** Oturum boyunca hatırlanan seçimler. */
const pick: { mode: ToolMode; crop: CropId | null } = { mode: 'plant', crop: null };

export function register(): void {
  shell.registerOpener('garden', () => { openGarden(); });
}

function openGarden(): void {
  update(s => { ensureExt(s); });   // eski kayıtta ext yoksa bir kez oluştur (render sırasında kayıt değişmez)
  const win = openWindow({ id: 'garden', title: 'Tarla', cls: 'gd-garden' });
  if (win.body.childElementCount) return;   // zaten açıktı
  const { scope } = win;
  win.tools.appendChild(btn('Hayvanlar', { kind: 'wood', size: 'sm', icon: 'paw', onClick: () => shell.open('market', { tab: 'animals' }) }));
  pick.crop = pickDefaultCrop(cropOptions(getSave()), pick.crop);

  /* ───── üst: ambar ───── */
  const siloBar = bar(0, 'Ambar', 'gold');
  siloBar.classList.add('gd-silo-bar');
  const upBtn = btn('Genişlet', { kind: 'yellow', size: 'sm', icon: 'upgrade', onClick: () => doSilo() });
  const siloRow = h('div', { class: 'gd-panel gd-silo row' }, h('div', { class: 'grow' }, siloBar), upBtn);

  /* ───── araç: ek / biç ───── */
  const modeBtns = new Map<ToolMode, HTMLButtonElement>();
  const mkMode = (m: ToolMode, label: string, ic: 'plus' | 'collect'): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: 'gd-tool', 'aria-pressed': 'false' }, icon(ic), h('span', null, label));
    b.addEventListener('click', () => { sfx('tap'); pick.mode = m; sync(); });
    modeBtns.set(m, b); return b;
  };
  const toolRow = h('div', { class: 'gd-tools-row' }, mkMode('plant', 'Ek', 'plus'), mkMode('harvest', 'Biç', 'collect'));

  /* ───── tohum seçici ───── */
  const cropBtns = new Map<CropId, HTMLButtonElement>();
  const cropRow = h('div', { class: 'gd-crops scroll', role: 'listbox', 'aria-label': 'Tohum seç' });
  for (const o of cropOptions(getSave())) {
    const b = h('button', { type: 'button', class: 'gd-crop', role: 'option' },
      itemIcon(o.id), h('b', { class: 'gd-crop-name' }, o.name),
      h('span', { class: 'gd-crop-meta num', 'data-meta': o.id }, ''));
    b.addEventListener('click', () => {
      const cur = cropOptions(getSave()).find(c => c.id === o.id)!;
      if (cur.locked) { sfx('error'); shake(b); shell.toast(`${cur.name} için seviye ${cur.unlockLevel} gerekir.`, 'warn'); return; }
      sfx('tap'); pick.crop = o.id; pick.mode = 'plant'; sync();
    });
    cropBtns.set(o.id, b); cropRow.appendChild(b);
  }

  /* ───── tarla ızgarası ───── */
  const grid = h('div', { class: 'gd-grid', role: 'grid', 'aria-label': 'Tarlalar' });
  let cells: { el: HTMLElement; cv: HTMLCanvasElement; label: HTMLElement; sig: string }[] = [];
  let unlockEl: HTMLElement | null = null;

  function buildGrid(count: number): void {
    clear(grid); cells = [];
    for (let i = 0; i < count; i++) {
      const cv = h('canvas', { class: 'gd-cv', width: CELL_PX, height: CELL_PX, 'aria-hidden': 'true' });
      const label = h('span', { class: 'gd-cell-label num' });
      const el = h('div', { class: 'gd-cell', role: 'gridcell', tabindex: '0', dataset: { i: String(i) } }, cv, label, h('i', { class: 'gd-ready-dot' }));
      el.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault(); const st = createStroke(); apply(i, st); finish(st);
      });
      grid.appendChild(el); cells.push({ el, cv, label, sig: '' });
    }
    unlockEl = null;
  }
  function syncUnlockCell(): void {
    const want = canUnlockMoreFields(getSave());
    if (want && !unlockEl) {
      unlockEl = h('button', { type: 'button', class: 'gd-cell gd-cell-lock', 'aria-label': 'Yeni tarla aç' }, icon('lock', 'icon-lg'), h('span', null, 'Tarla aç'));
      unlockEl.addEventListener('click', () => doUnlock(unlockEl!));
      grid.appendChild(unlockEl);
    } else if (!want && unlockEl) { unlockEl.remove(); unlockEl = null; }
  }

  /* ───── çizim ───── */
  function drawField(cv: HTMLCanvasElement, v: FieldView): void {
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const S = CELL_PX;
    ctx.clearRect(0, 0, S, S);
    // Hay Day esintili sıcak tarla toprağı: açık kenar, sürülmüş sıra ve yumuşak ışık.
    roundRectPath(ctx, 6, 6, S - 12, S - 12, 18); ctx.fillStyle = '#9A693F'; ctx.fill();
    ctx.save(); roundRectPath(ctx, 6, 6, S - 12, S - 12, 18); ctx.clip();
    const sh = ctx.createLinearGradient(S * 0.2, S * 0.2, S, S);   // gölge sağ-alta uzar (tek ışık: sol-üst)
    sh.addColorStop(0, 'rgba(255,220,150,.08)'); sh.addColorStop(1, 'rgba(55,34,20,.24)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 3; k++) {                                // 2–3 yuvarlak leke (sabit tohum: hücre sırası)
      const r1 = ((v.index * 37 + k * 71) % 100) / 100, r2 = ((v.index * 53 + k * 29) % 100) / 100;
      ctx.beginPath(); ctx.arc(20 + r1 * (S - 40), 20 + r2 * (S - 40), 9 + (k + v.index) % 3 * 4, 0, Math.PI * 2);
      ctx.fillStyle = k === 1 ? 'rgba(225,174,112,.23)' : 'rgba(83,48,27,.18)'; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(91,53,29,.68)'; ctx.lineWidth = 7; ctx.lineCap = 'round';   // sürülmüş sıra
    for (let k = 0; k < 3; k++) { const y = 40 + k * 30; ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(S - 18, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,221,165,.34)'; ctx.lineWidth = 3;   // güneş alan kenar
    ctx.beginPath(); ctx.moveTo(12, S - 22); ctx.lineTo(12, 22); ctx.lineTo(S - 22, 12); ctx.stroke();
    ctx.restore();
    roundRectPath(ctx, 6, 6, S - 12, S - 12, 18); ctx.strokeStyle = '#5C3828'; ctx.lineWidth = 4; ctx.stroke();
    if (v.crop) drawCrop(ctx, v.crop, v.stage, S / 2, S * 0.84, S * 0.78);
  }

  function updateCell(i: number, v: FieldView, t: number): void {
    const c = cells[i]; if (!c) return;
    if (c.sig !== v.sig) { c.sig = v.sig; drawField(c.cv, v); }
    c.el.classList.toggle('ready', v.state === 'ready');
    c.el.classList.toggle('growing', v.state === 'growing');
    c.el.classList.toggle('empty', v.state === 'empty');
    c.label.textContent = v.state === 'growing' ? remainingLabel(v.endsAt, t) : v.state === 'ready' ? 'Hazır' : '';
    const name = v.crop ? ITEM_NAMES[v.crop] : 'Boş tarla';
    c.el.setAttribute('aria-label', `${i + 1}. tarla: ${name}${v.state === 'ready' ? ', hasada hazır' : v.state === 'growing' ? `, ${remainingLabel(v.endsAt, t)} kaldı` : ''}`);
  }

  /* ───── eylemler ───── */
  function apply(i: number, st: Stroke): boolean {
    if (!st.visit(i)) return true;
    const t = now(), c = cells[i];
    const before = fieldViews(getSave(), t)[i];
    const cropNow = before?.crop ?? null;
    const bag = cropNow ? itemCount(getSave(), cropNow) : 0;
    const r = pick.mode === 'plant'
      ? update(s => plant(s, i, pick.crop!, t))
      : update(s => harvest(s, i, t));
    if (r.ok) {
      st.win(); haptic(8);
      if (c && pick.mode === 'harvest' && cropNow) {
        const gain = itemCount(getSave(), cropNow) - bag;
        floatText(c.el, scope, gain > 0 ? `+${gain}` : '✓');
      } else if (c) floatText(c.el, scope, '🌱', 'seed');
      return true;
    }
    st.fail(r.reason ?? 'Olmadı.');
    if (c) shake(c.el);
    return false;
  }
  function finish(st: Stroke): void {
    const name = pick.crop ? ITEM_NAMES[pick.crop] : '';
    const sum = strokeSummary(pick.mode, name, st.ok, st.reasons);
    if (st.ok > 0) sfx(pick.mode === 'harvest' ? 'collect' : 'tap');
    else if (sum) sfx('error');
    if (sum) shell.toast(sum.text, sum.kind);
  }
  /** Tüm uygun tarlalara uygular; ilk başarısızlıkta durur (aynı sebep tekrar etmesin). */
  function bulk(mode: ToolMode): void {
    pick.mode = mode;
    const views = fieldViews(getSave(), now());
    const todo = views.filter(v => (mode === 'plant' ? v.state === 'empty' : v.state === 'ready'));
    if (!todo.length) { shell.toast(mode === 'plant' ? 'Ekilecek boş tarla yok.' : 'Hasada hazır tarla yok.', 'info'); sync(); return; }
    const st = createStroke();
    for (const v of todo) if (!apply(v.index, st)) break;
    finish(st);
  }
  function doSilo(): void {
    const r = update(s => upgradeSilo(s));
    if (r.ok) { sfx('upgrade'); haptic(14); shell.toast('Ambar genişledi!', 'ok'); }
    else { sfx('error'); shake(siloRow); shell.toast(r.reason ?? 'Ambar genişletilemedi.', 'warn'); }
  }
  function doUnlock(el: HTMLElement): void {
    const r = update(s => unlockField(s));
    if (r.ok) { sfx('build'); haptic(14); shell.toast('Yeni tarla açıldı!', 'ok'); }
    else { sfx('error'); shake(el); shell.toast(r.reason ?? 'Tarla açılamadı.', 'warn'); }
  }

  /* ───── sürükleme ───── */
  let stroke: Stroke | null = null;
  const cellAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.gd-cell[data-i]');
    return el && grid.contains(el) ? cellIndexOf(el.dataset.i) : null;
  };
  grid.addEventListener('pointerdown', e => {
    if (e.button > 0 || stroke) return;
    // "Tarla aç" düğmesi ızgaranın içindedir: ona dokunuş sürükleme sayılmaz (yakalama tıklamayı yutardı).
    if (!(e.target as HTMLElement).closest('.gd-cell[data-i]')) return;
    stroke = createStroke();
    try { grid.setPointerCapture(e.pointerId); } catch { /* yakalama desteklenmiyorsa sorun değil */ }
    const i = cellAt(e.clientX, e.clientY);
    if (i != null) apply(i, stroke);
  });
  grid.addEventListener('pointermove', e => {
    if (!stroke) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i != null) apply(i, stroke);
  });
  const end = (): void => { if (!stroke) return; const st = stroke; stroke = null; finish(st); };
  grid.addEventListener('pointerup', end);
  grid.addEventListener('pointercancel', end);
  grid.addEventListener('lostpointercapture', end);

  /* ───── alt: toplu düğmeler, ambar içeriği, pazar ───── */
  const bulkRow = h('div', { class: 'gd-bulk row' },
    btn('Boşlara ek', { kind: 'wood', icon: 'plus', block: true, onClick: () => bulk('plant') }),
    btn('Hepsini biç', { kind: 'yellow', icon: 'collect', block: true, onClick: () => bulk('harvest') }));
  const invBox = h('div', { class: 'gd-inv' });
  let invSig = '';
  const marketBtn = btn('Pazara git', { kind: 'blue', icon: 'shop', block: true, onClick: () => { win.close(); shell.open('market'); } });

  win.body.append(
    h('div', { class: 'gd-wrap' },
      siloRow, toolRow, cropRow,
      h('p', { class: 'gd-hint' }, 'Tohum seç, tarlaya dokun veya sürükleyerek ek. Ekin olgunlaşınca biçip ambara koy.'),
      h('div', { class: 'gd-landscape' }, h('div', { class: 'gd-landscape-title' }, 'ÇİFTLİĞİN'), grid), bulkRow,
      h('div', { class: 'gd-panel' }, h('div', { class: 'gd-sec' }, 'Ambardakiler'), invBox),
      marketBtn));

  /* ───── eşitleme: kayıt değişince ve her saniye ───── */
  function sync(): void {
    const s = getSave(), t = now();
    const silo = siloView(s);
    setBar(siloBar, silo.frac, `Ambar ${fmtNum(silo.used)}/${fmtNum(silo.cap)}`);
    siloRow.classList.toggle('full', silo.full);
    upBtn.classList.toggle('hidden', silo.maxed);

    for (const [m, b] of modeBtns) { const on = pick.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    for (const o of cropOptions(s)) {
      const b = cropBtns.get(o.id)!;
      b.classList.toggle('on', pick.crop === o.id && pick.mode === 'plant');
      b.classList.toggle('locked', o.locked);
      b.classList.toggle('poor', !o.locked && o.poor);
      b.setAttribute('aria-selected', String(pick.crop === o.id));
      const meta = b.querySelector<HTMLElement>('[data-meta]')!;
      meta.textContent = o.locked ? `Seviye ${o.unlockLevel}` : `${fmtNum(o.seedCost)} altın\n${fmtDur(o.growMs / 1000)}`;
    }
    cropRow.classList.toggle('dim', pick.mode === 'harvest');

    const views = fieldViews(s, t);
    if (views.length !== cells.length) buildGrid(views.length);
    views.forEach((v, i) => updateCell(i, v, t));
    syncUnlockCell();
    grid.classList.toggle('mode-harvest', pick.mode === 'harvest');

    const inv = inventoryList(s);
    const sig = inv.map(l => l.id + l.n).join(',');
    if (sig !== invSig) {
      invSig = sig; clear(invBox);
      if (!inv.length) invBox.appendChild(h('span', { class: 'gd-empty' }, 'Ambar boş. İlk hasadını bekliyoruz!'));
      for (const l of inv) invBox.appendChild(h('span', { class: 'gd-need', title: l.name }, itemIcon(l.id, 'sm'), h('span', { class: 'gd-need-name' }, l.name), h('b', { class: 'num' }, `×${l.n}`)));
    }
  }
  buildGrid(fieldViews(getSave(), now()).length);
  sync();
  scope.add(subscribe(sync));
  scope.add(onTick(sync));
}
