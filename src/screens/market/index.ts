// HESAP 04 — PAZAR penceresi (tam ekran): Üretim · Sipariş · Tezgâh · Kervan sekmeleri.
// `shell.open('market')` ile açılır (isteğe bağlı: `{ tab: 'orders' }`). Kuralları yazmaz: shared/trade işlevlerini
// çağırır, dönen `reason` metnini bildirim olarak gösterir.
import { shell } from '../../app/shell';
import { getSave, now, subscribe, update } from '../../app/store';
import { onTick } from '../../app/ticker';
import { haptic, sfx } from '../../app/audio';
import { bar, btn, icon, setBar } from '../../ui/widgets';
import { h, clear, append, type Child } from '../../ui/dom';
import { fmtDur, fmtNum } from '../../ui/format';
import { ensureExt, itemCount, ITEM_NAMES, type FactoryId, type ItemId } from '../../../shared/contract/v3';
import { collectJob, collectStall, fulfillCaravan, fulfillOrder, listOnStall, priceRange, refreshTrade, startJob } from '../../../shared/trade';
import { siloView } from '../garden/model';
import { itemIcon, needChips, openWindow, shake } from '../garden/ui';
import {
  caravanView, clampInt, clampPrice, factoryViews, listingTotal, nextTradeEvent, orderViews, sellableItems, stallViews,
  tradeNeedsRefresh, tradeOf, type CaravanView, type FactoryView, type OrderView, type StallView,
} from './model';

export type MarketTab = 'make' | 'orders' | 'stall' | 'caravan';
const TABS: { id: MarketTab; label: string }[] = [
  { id: 'make', label: 'Üretim' }, { id: 'orders', label: 'Sipariş' }, { id: 'stall', label: 'Tezgâh' }, { id: 'caravan', label: 'Kervan' },
];
const FACTORY_GLYPH: Record<FactoryId, string> = { mill: '⚙️', bakery: '🔥', cauldron: '⚗️' };
/** `refreshTrade` en sık bu aralıkla (ms) kendiliğinden çağrılır; olay anı gelirse hemen. */
const REFRESH_IDLE_MS = 5000, REFRESH_SLOW_MS = 30000;
let tabSel: MarketTab = 'make';
/** Açık pencerenin dışarıya açtığı tek işlev (yeniden açılınca sekmeye geçmek için). */
let live: { show(tab: MarketTab): void } | null = null;

export function register(): void {
  shell.registerOpener('market', (arg?: { tab?: MarketTab }) => { openMarket(arg?.tab); });
}

/** Boş (null) çocukları da kabul eden ekleme. */
const add = (el: HTMLElement, ...c: Child[]): void => append(el, c);

interface Tick { el: HTMLElement; endsAt: number; done: string; flip: boolean }

function openMarket(tab?: MarketTab): void {
  if (tab && TABS.some(t => t.id === tab)) tabSel = tab;
  if (live) { live.show(tabSel); return; }   // zaten açık: yalnızca sekmeye geç
  update(s => { ensureExt(s); refreshTrade(s, now()); });
  const win = openWindow({ id: 'market', title: 'Pazar', cls: 'gd-market' });
  const { scope } = win;

  const goGarden = btn('Tarla', { kind: 'wood', size: 'sm', icon: 'b-goldfield', onClick: () => { win.close(); shell.open('garden'); } });
  win.tools.appendChild(goGarden);

  const siloBar = bar(0, 'Ambar', 'gold');
  const siloRow = h('div', { class: 'gd-panel gd-silo row' }, h('div', { class: 'grow' }, siloBar));
  const tabBtns = new Map<MarketTab, HTMLButtonElement>();
  const tabRow = h('div', { class: 'gd-tabs', role: 'tablist' });
  for (const t of TABS) {
    const b = h('button', { type: 'button', class: 'gd-tab', role: 'tab' }, t.label, h('i', { class: 'gd-tab-dot hidden' }));
    b.addEventListener('click', () => { sfx('tap'); tabSel = t.id; refreshNow(); renderAll(true); });
    tabBtns.set(t.id, b); tabRow.appendChild(b);
  }
  const content = h('div', { class: 'gd-content' });
  win.body.append(h('div', { class: 'gd-wrap' }, siloRow, tabRow, content));

  let ticks: Tick[] = [];
  let lastSig = '';
  let lastRefresh = now();

  const sigOf = (): string => {
    const s = getSave();
    return JSON.stringify([tabSel, tradeOf(s), s.ext?.garden.inventory, s.ext?.garden.siloLevel, s.profile.level]);
  };

  function refreshNow(): void { lastRefresh = now(); update(s => { refreshTrade(s, now()); }); }

  /* ───── yardımcı çizimler ───── */
  const secTitle = (t: string): HTMLElement => h('div', { class: 'gd-sec' }, t);
  const empty = (t: string): HTMLElement => h('p', { class: 'gd-empty' }, t);
  const reward = (gold: number, xp: number): HTMLElement => h('div', { class: 'gd-reward row' },
    h('span', { class: 'row gap-4' }, icon('gold'), h('b', { class: 'num' }, `+${fmtNum(gold)}`)),
    h('span', { class: 'row gap-4' }, icon('xp'), h('b', { class: 'num' }, `+${fmtNum(xp)} XP`)));
  function timer(endsAt: number, o: { done?: string; flip?: boolean; prefix?: string } = {}): HTMLElement {
    const el = h('span', { class: 'gd-time num' });
    ticks.push({ el, endsAt, done: o.done ?? 'Hazır', flip: o.flip ?? true });
    const left = endsAt - now();
    el.textContent = left <= 0 ? (o.done ?? 'Hazır') : (o.prefix ?? '') + fmtDur(left / 1000);
    return el;
  }
  const fail = (card: HTMLElement, reason: string | undefined, fallback: string): void => { sfx('error'); shake(card); shell.toast(reason ?? fallback, 'warn'); };

  /* ───── sekme: üretim ───── */
  function factoryCard(v: FactoryView): HTMLElement {
    const card = h('div', { class: 'gd-card' + (v.locked ? ' locked' : '') });
    const t = now();
    add(card, 
      h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph', 'aria-hidden': 'true' }, FACTORY_GLYPH[v.info.id]), h('b', { class: 'gd-card-title grow' }, v.info.name),
        v.locked ? h('span', { class: 'gd-lockpill' }, icon('lock'), `Seviye ${v.info.unlockLevel}`) : null),
      h('div', { class: 'gd-recipe row' }, needChips(v.lines), h('span', { class: 'gd-arrow', 'aria-hidden': 'true' }, '→'), h('span', { class: 'gd-need ok' }, itemIcon(v.info.output, 'sm'), h('span', { class: 'gd-need-name' }, ITEM_NAMES[v.info.output])),
        h('span', { class: 'gd-dur row gap-4' }, icon('clock'), fmtDur(v.info.ms / 1000))));
    for (const j of v.jobs) {
      const ready = j.job.readyAt <= t;
      const row = h('div', { class: 'gd-job row' + (ready ? ' ready' : '') }, itemIcon(j.job.output, 'sm'), h('span', { class: 'grow' }, ready ? `${ITEM_NAMES[j.job.output]} hazır` : `${ITEM_NAMES[j.job.output]} hazırlanıyor`),
        ready ? null : timer(j.job.readyAt, { done: 'Hazır' }),
        ready ? btn('Topla', { kind: 'yellow', size: 'sm', icon: 'collect', onClick: () => {
          const before = itemCount(getSave(), j.job.output);
          const r = update(s => collectJob(s, j.job.id, now()));
          if (r.ok) { sfx('collect'); haptic(10); const g = itemCount(getSave(), j.job.output) - before; shell.toast(g > 0 ? `+${g} ${ITEM_NAMES[j.job.output]}` : `${ITEM_NAMES[j.job.output]} toplandı`, 'ok'); }
          else fail(row, r.reason, 'Toplanamadı.');
        } }) : null);
      card.appendChild(row);
    }
    const hint = v.locked ? `Seviye ${v.info.unlockLevel} gerekir.` : !v.canStart ? 'Malzeme eksik.' : '';
    const start = btn('Başlat', { kind: 'green', block: true, icon: 'play', disabled: !v.canStart, onClick: () => {
      const r = update(s => startJob(s, v.info.id, now()));
      if (r.ok) { sfx('build'); haptic(10); } else fail(card, r.reason, 'Başlatılamadı.');
    } });
    add(card, start, hint ? h('p', { class: 'gd-hint' }, hint) : null);
    return card;
  }
  function tabMake(): HTMLElement {
    const views = factoryViews(getSave(), now());
    const box = h('div', { class: 'gd-list' });
    if (!views.length) box.appendChild(empty('Henüz üretim yeri yok.'));
    for (const v of views) box.appendChild(factoryCard(v));
    return box;
  }

  /* ───── sekme: sipariş panosu ───── */
  function orderCard(v: OrderView): HTMLElement {
    const card = h('div', { class: 'gd-card' + (v.canFulfill ? ' ready' : '') });
    add(card, h('div', { class: 'gd-card-head row' }, h('b', { class: 'gd-card-title grow' }, 'Sipariş'), v.canFulfill ? h('span', { class: 'pill pill-green' }, 'Hazır') : null),
      needChips(v.lines), reward(v.order.gold, v.order.xp),
      btn('Teslim et', { kind: 'yellow', block: true, icon: 'check', disabled: !v.canFulfill, onClick: () => {
        const r = update(s => fulfillOrder(s, v.order.id, now()));
        if (r.ok) { sfx('coin'); haptic(12); shell.toast(`Teslim edildi! +${fmtNum(v.order.gold)} altın, +${fmtNum(v.order.xp)} XP`, 'ok'); }
        else fail(card, r.reason, 'Teslim edilemedi.');
      } }),
      v.canFulfill ? null : h('p', { class: 'gd-hint' }, 'Eksik ürünleri üret ya da hasat et.'));
    return card;
  }
  function tabOrders(): HTMLElement {
    const views = orderViews(getSave());
    const box = h('div', { class: 'gd-list' });
    if (!views.length) box.appendChild(empty('Pano şimdilik boş. Yeni siparişler birazdan gelir.'));
    for (const v of views) box.appendChild(orderCard(v));
    return box;
  }

  /* ───── sekme: tezgâh ───── */
  function stallCard(v: StallView): HTMLElement {
    const card = h('div', { class: 'gd-card gd-stall ' + v.state });
    const head = h('div', { class: 'gd-card-head row' }, h('b', { class: 'gd-card-title grow' }, `Tezgâh ${v.index + 1}`));
    card.appendChild(head);
    if (!v.slot) {
      add(card, h('p', { class: 'gd-empty' }, 'Boş tezgâh'),
        btn('Ürün koy', { kind: 'wood', block: true, icon: 'plus', onClick: () => openListSheet(v.index) }));
      return card;
    }
    const sl = v.slot;
    add(card, 
      h('div', { class: 'gd-need ok big' }, itemIcon(sl.item), h('b', null, `${ITEM_NAMES[sl.item]} ×${sl.qty}`)),
      h('div', { class: 'gd-price row gap-4' }, icon('gold'), h('b', { class: 'num' }, `${fmtNum(sl.price)} × ${sl.qty} = ${fmtNum(v.total)}`)));
    if (v.state === 'sold') {
      head.appendChild(h('span', { class: 'pill pill-green' }, 'Satıldı'));
      card.appendChild(btn('Altını al', { kind: 'yellow', block: true, icon: 'collect', onClick: () => {
        const before = getSave().res.gold;
        const r = update(s => collectStall(s, v.index, now()));
        if (r.ok) { sfx('coin'); haptic(12); const g = getSave().res.gold - before; shell.toast(g > 0 ? `+${fmtNum(g)} altın` : 'Tezgâh boşaldı.', 'ok'); }
        else fail(card, r.reason, 'Alınamadı.');
      } }));
    } else {
      head.appendChild(h('span', { class: 'pill' }, 'Satışta'));
      card.appendChild(h('p', { class: 'gd-hint' }, v.remainingMs != null ? ['Tahmini satış: ', timer(sl.soldAt)] : 'Alıcı bekleniyor…'));
    }
    return card;
  }
  function tabStall(): HTMLElement {
    const box = h('div', { class: 'gd-list' });
    for (const v of stallViews(getSave(), now())) box.appendChild(stallCard(v));
    return box;
  }

  /** Tezgâha ürün koyma alt sayfası: ürün · adet · fiyat. */
  function openListSheet(slot: number): void {
    const items = sellableItems(getSave());
    if (!items.length) { sfx('error'); shell.toast('Tezgâha koyacak ürün yok. Önce hasat et ya da üret.', 'warn'); return; }
    let item: ItemId = items[0]!.id, qty = 1, price = clampPrice(item, (priceRange(item).min + priceRange(item).max) / 2);
    const maxQty = (): number => Math.max(1, itemCount(getSave(), item));
    const itemRow = h('div', { class: 'gd-pick row wrap' });
    const qtyVal = h('b', { class: 'gd-stepval num' }), priceVal = h('b', { class: 'gd-stepval num' });
    const rangeTxt = h('p', { class: 'gd-hint' }), totalTxt = h('b', { class: 'num' });
    const itemBtns = new Map<ItemId, HTMLButtonElement>();
    const step = (): number => { const r = priceRange(item); return Math.max(1, Math.round((r.max - r.min) / 10)); };
    const paint = (): void => {
      qty = clampInt(qty, 1, maxQty()); price = clampPrice(item, price);
      const r = priceRange(item);
      qtyVal.textContent = String(qty); priceVal.textContent = fmtNum(price);
      rangeTxt.textContent = `Fiyat aralığı: ${fmtNum(r.min)}–${fmtNum(r.max)} altın (tanesi)`;
      totalTxt.textContent = `${fmtNum(listingTotal(qty, price))} altın`;
      for (const [id, b] of itemBtns) b.classList.toggle('on', id === item);
    };
    for (const it of items) {
      const b = h('button', { type: 'button', class: 'gd-pickbtn' }, itemIcon(it.id, 'sm'), h('span', null, `${it.name} ×${it.n}`));
      b.addEventListener('click', () => { sfx('tap'); item = it.id; qty = 1; price = clampPrice(item, (priceRange(item).min + priceRange(item).max) / 2); paint(); });
      itemBtns.set(it.id, b); itemRow.appendChild(b);
    }
    const stepper = (label: string, val: HTMLElement, minus: () => void, plus: () => void, extra?: HTMLElement): HTMLElement =>
      h('div', { class: 'gd-stepper row' }, h('span', { class: 'gd-steplabel' }, label), h('div', { class: 'grow' }),
        btn('−', { kind: 'wood', size: 'sm', round: true, onClick: () => { minus(); paint(); } }), val,
        btn('+', { kind: 'wood', size: 'sm', round: true, onClick: () => { plus(); paint(); } }), extra ?? h('span', { class: 'gd-step-gap' }));
    const body = h('div', { class: 'gd-sheet col' },
      h('div', { class: 'gd-sec' }, 'Ürün'), itemRow,
      stepper('Adet', qtyVal, () => { qty--; }, () => { qty++; }, btn('Hepsi', { kind: 'wood', size: 'sm', onClick: () => { qty = maxQty(); paint(); } })),
      stepper('Fiyat', priceVal, () => { price -= step(); }, () => { price += step(); }),
      rangeTxt, h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', { class: 'gd-steplabel' }, 'Toplam'), totalTxt));
    paint();
    const sheet = shell.sheet({ title: 'Tezgâha koy', body, cls: 'gd-sheetwrap', actions: [{
      label: 'Tezgâha koy', kind: 'yellow',
      onClick: () => {
        const r = update(s => listOnStall(s, slot, item, qty, price, now()));
        if (r.ok) { sfx('coin'); shell.toast('Ürün tezgâha konuldu.', 'ok'); return true; }
        sfx('error'); shell.toast(r.reason ?? 'Tezgâha konulamadı.', 'warn'); return false;   // false: sayfa açık kalır
      },
    }] });
    void sheet;
  }

  /* ───── sekme: kervan ───── */
  function tabCaravan(): HTMLElement {
    const v: CaravanView | null = caravanView(getSave(), now());
    const box = h('div', { class: 'gd-list' });
    if (!v) { box.appendChild(empty('Kervan yolda. Birazdan yeni bir istekle gelecek.')); return box; }
    const card = h('div', { class: 'gd-card gd-caravan' + (v.canFulfill ? ' ready' : '') });
    add(card, 
      h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph', 'aria-hidden': 'true' }, '🐪'), h('b', { class: 'gd-card-title grow' }, 'Gezgin kervan'),
        h('span', { class: 'gd-dur row gap-4' }, icon('hourglass'), v.expired ? 'Ayrıldı' : timer(v.caravan.endsAt, { done: 'Ayrıldı' }))),
      needChips(v.lines), reward(v.caravan.order.gold, v.caravan.order.xp),
      btn('Kervana yükle', { kind: 'yellow', block: true, icon: 'check', disabled: !v.canFulfill, onClick: () => {
        const r = update(s => fulfillCaravan(s, now()));
        if (r.ok) { sfx('coin'); haptic(12); shell.toast(`Kervan yüklendi! +${fmtNum(v.caravan.order.gold)} altın, +${fmtNum(v.caravan.order.xp)} XP`, 'ok'); }
        else fail(card, r.reason, 'Yüklenemedi.');
      } }),
      v.canFulfill ? null : h('p', { class: 'gd-hint' }, v.expired ? 'Kervan yoluna devam etti.' : 'Eksik ürünleri tamamla; kervan süresi dolmadan yetiş.'));
    box.appendChild(card);
    return box;
  }

  /* ───── çizim döngüsü ───── */
  function renderAll(force = false): void {
    const sig = sigOf();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    const s = getSave(), t = now();
    ticks = [];
    clear(content);
    content.appendChild(tabSel === 'make' ? tabMake() : tabSel === 'orders' ? tabOrders() : tabSel === 'stall' ? tabStall() : tabCaravan());
    const silo = siloView(s);
    setBar(siloBar, silo.frac, `Ambar ${fmtNum(silo.used)}/${fmtNum(silo.cap)}`);
    siloRow.classList.toggle('full', silo.full);
    const dots: Record<MarketTab, boolean> = {
      make: factoryViews(s, t).some(f => f.jobs.some(j => j.ready)),
      orders: orderViews(s).some(o => o.canFulfill),
      stall: stallViews(s, t).some(x => x.state === 'sold'),
      caravan: !!caravanView(s, t)?.canFulfill,
    };
    for (const [id, b] of tabBtns) {
      b.classList.toggle('on', id === tabSel); b.setAttribute('aria-selected', String(id === tabSel));
      b.querySelector('.gd-tab-dot')!.classList.toggle('hidden', !dots[id]);
    }
  }
  /** Her saniye: yalnızca geri sayım yazıları; bir süre dolduysa kaydı tazele ve yeniden çiz. */
  function onSecond(): void {
    const t = now();
    let flipped = false;
    for (const k of ticks) {
      const left = k.endsAt - t;
      if (left <= 0) { if (k.el.textContent !== k.done) { k.el.textContent = k.done; if (k.flip) flipped = true; } }
      else k.el.textContent = fmtDur(left / 1000);
    }
    const trade = tradeOf(getSave());
    const next = nextTradeEvent(trade, lastRefresh);   // lastRefresh'ten sonra gelen ilk olay
    const due = (next != null && next <= t) || (tradeNeedsRefresh(trade, t) && t - lastRefresh >= REFRESH_IDLE_MS) || t - lastRefresh >= REFRESH_SLOW_MS;
    if (due) refreshNow();
    if (flipped) renderAll(true);   // (kayıt değiştiyse abonelik zaten çizdi)
  }

  live = { show(t) { tabSel = t; refreshNow(); renderAll(true); } };
  scope.add(() => { live = null; });
  renderAll(true);
  scope.add(subscribe(() => renderAll()));
  scope.add(onTick(onSecond));
}
