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
import { ensureExt, itemCount, ITEM_NAMES, type AnimalId, type FactoryId, type ItemId, type ResearchId, type FarmAssetId, type FarmHarvestId, type WorkerTask } from '../../../shared/contract/v3';
import { FARM_ASSETS, FARM_CRAFTS, HARVEST_ICONS, HARVEST_NAMES, HARVEST_PRICES, buyFarmAsset, craftFarmGood, collectFarmCraft, sellFarmHarvest, seasonAt, SEASON_ICONS, SEASON_NAMES, seasonalFestivalView, claimSeasonalFestival } from '../../../shared/living-world';
import { collectJob, collectStall, fulfillCaravan, fulfillOrder, listOnStall, priceRange, refreshTrade, startJob } from '../../../shared/trade';
import { ANIMALS, buildPen, buyAnimals, collectPen, feedPen, livestockView } from '../../../shared/livestock';
import { RESEARCH, claimEvent, eventView, researchStatus, unlockResearch } from '../../../shared/progression';
import { activeConstruction, buyTraderOffer, collectWorkerTask, hasMine, refreshWanderingTrader, sendWorker, workerSpecialtyName } from '../../../shared/workers';
import { siloView } from '../garden/model';
import { itemIcon, needChips, openWindow, shake } from '../garden/ui';
import {
  caravanView, clampInt, clampPrice, factoryViews, listingTotal, nextTradeEvent, orderViews, sellableItems, stallViews,
  tradeNeedsRefresh, tradeOf, type CaravanView, type FactoryView, type OrderView, type StallView,
} from './model';

export type MarketTab = 'make' | 'orders' | 'stall' | 'caravan' | 'trader' | 'animals' | 'research' | 'event' | 'nature';
const TABS: { id: MarketTab; label: string }[] = [
  { id: 'make', label: 'Üretim' }, { id: 'orders', label: 'Sipariş' }, { id: 'stall', label: 'Tezgâh' }, { id: 'caravan', label: 'Kervan' }, { id: 'trader', label: 'Gezgin' },
  { id: 'animals', label: 'Hayvanlar' }, { id: 'research', label: 'Araştırma' }, { id: 'event', label: 'Etkinlik' }, { id: 'nature', label: 'Doğa Marketi' },
];
const FACTORY_GLYPH: Record<FactoryId, string> = { mill: '⚙️', bakery: '🔥', cauldron: '⚗️', feedmill: '🌽', dairy: '🧀' };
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
  update(s => { ensureExt(s); refreshTrade(s, now()); refreshWanderingTrader(s, now()); });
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
    return JSON.stringify([tabSel, tradeOf(s), s.ext?.garden.inventory, s.ext?.garden.siloLevel, s.profile.level, s.ext?.livestock, s.ext?.progression, s.ext?.world.landUse, s.ext?.world.style, s.ext?.world.decorations, s.ext?.world.assetInventory, s.ext?.world.harvests, s.ext?.world.craftJobs, s.ext?.world.seasonalFestival, s.ext?.garden.inventory, s.ext?.workforce]);
  };

  function refreshNow(): void { lastRefresh = now(); update(s => { refreshTrade(s, now()); refreshWanderingTrader(s, now()); }); }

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
    const mastery = getSave().ext?.trade.mastery?.[v.info.id] ?? 0;
    const masteryStep = mastery % 10;
    const masteryHint = h('div', { class: 'gd-mastery row' },
      h('span', { class: 'grow' }, `Ustalık ${fmtNum(mastery)} · sonraki üretim bonusu`),
      h('b', { class: 'num' }, `${masteryStep}/10`));
    const masteryTrack = h('div', { class: 'gd-mastery-track' }, h('i', { style: `width:${masteryStep * 10}%` }));
    card.append(masteryHint, masteryTrack);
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

  /* ───── sekme: lama kervanlı gezgin tüccar + sözleşmeli işçiler ───── */
  function tabTrader(): HTMLElement {
    const save = getSave(), t = now(), wf = ensureExt(save).workforce;
    const box = h('div', { class: 'gd-list gd-trader-view' });
    const visitor = wf.trader;
    if (!visitor || visitor.leavesAt <= t) {
      box.appendChild(h('div', { class: 'gd-card gd-trader-wait' },
        h('div', { class: 'gd-trader-llama' }, h('img', { src: '/art/llama-caravan.svg', alt: 'Uzakta yaklaşan lama kervanı' })),
        h('b', { class: 'gd-card-title' }, 'Gezgin tüccar yolda'),
        h('p', { class: 'gd-hint' }, 'Lama kervanı belli aralıklarla çiftliğine uğrar. Özel dekorlar ve yeni iş sözleşmeleri getirir.'),
        wf.nextTraderAt > t ? h('p', { class: 'gd-arrival num' }, 'Tahmini geliş: ', timer(wf.nextTraderAt, { done: 'Kapıda!' })) : h('p', { class: 'gd-arrival' }, 'Kervan yaklaşıyor…')));
    } else {
      const hero = h('div', { class: 'gd-card gd-trader-hero' });
      add(hero,
        h('div', { class: 'gd-trader-caravan-art' }, h('img', { src: '/art/llama-caravan.svg', alt: 'Gezgin tüccar ve yük taşıyan lama kervanı' })),
        h('div', { class: 'gd-trader-intro' },
          h('div', { class: 'gd-card-head row' }, h('b', { class: 'gd-card-title grow' }, visitor.name), h('span', { class: 'pill pill-green' }, 'ÇİFTLİKTE')),
          h('p', { class: 'gd-hint' }, 'Lama kervanı mola verdi! Stoklar sınırlı; tüccar ayrılmadan alışverişini tamamla.'),
          h('p', { class: 'gd-arrival num' }, 'Ayrılmasına: ', timer(visitor.leavesAt, { done: 'Kervan ayrıldı' }))));
      box.appendChild(hero);
      box.appendChild(secTitle('🎒 Gezginin değişken tezgâhı'));
      if (!visitor.offers.length) box.appendChild(empty('Bu ziyaretteki tüm ürünler tükendi. Bir sonraki kervanı bekle.'));
      for (const offer of visitor.offers) {
        const card = h('div', { class: 'gd-card gd-trader-offer' });
        if (offer.kind === 'worker') {
          const role = workerSpecialtyName(offer.specialty);
          const glyph = offer.specialty === 'miner' ? '⛏️' : offer.specialty === 'builder' ? '🛠️' : '🌱';
          add(card,
            h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, glyph), h('b', { class: 'gd-card-title grow' }, `${role} işçi sözleşmesi`), h('span', { class: 'pill' }, 'Yeni ekip üyesi')),
            h('p', { class: 'gd-hint' }, 'İşe alındığında madene, şantiyeye veya tarlaya görev verebilirsin. Her görev için küçük bir iş ücreti ödenir.'),
            btn(`Sözleşme yap · ${fmtNum(offer.price)} altın`, { kind: 'yellow', block: true, disabled: save.res.gold < offer.price || wf.workers.length >= 4, onClick: () => {
              const r = update(s => buyTraderOffer(s, offer.id, now()));
              if (r.ok) { sfx('coin'); shell.toast(`${r.worker?.name ?? role} ekibe katıldı.`, 'ok'); renderAll(true); }
              else fail(card, r.reason, 'İş sözleşmesi yapılamadı.');
            } }));
        } else {
          const asset = FARM_ASSETS.find(x => x.id === offer.asset);
          add(card,
            h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, asset?.icon ?? '🎁'), h('b', { class: 'gd-card-title grow' }, asset?.name ?? 'Nadir çiftlik dekoru'), h('span', { class: 'pill pill-green' }, 'Özel stok')),
            h('p', { class: 'gd-hint' }, asset?.description ?? 'Gezgin tüccarın sınırlı dekor ürünü.'),
            btn(`Satın al · ${fmtNum(offer.price)} altın`, { kind: 'yellow', block: true, disabled: save.res.gold < offer.price || (save.ext!.world.assetInventory[offer.asset] ?? 0) >= 100, onClick: () => {
              const r = update(s => buyTraderOffer(s, offer.id, now()));
              if (r.ok) { sfx('coin'); shell.toast(`${asset?.name ?? 'Dekor'} çiftlik deposuna eklendi.`, 'ok'); renderAll(true); }
              else fail(card, r.reason, 'Satın alma başarısız.');
            } }));
        }
        box.appendChild(card);
      }
    }

    box.appendChild(secTitle(`👷 İş ekibi · ${wf.workers.length}/4`));
    if (!wf.workers.length) box.appendChild(empty('Henüz sözleşmeli işçin yok. Gezgin tüccar geldiğinde işçi sözleşmesi bulabilirsin.'));
    const builds = activeConstruction(save);
    const mineReady = hasMine(save);
    for (const worker of wf.workers) {
      const task = worker.assignment;
      const card = h('div', { class: 'gd-card gd-worker-card' + (task ? ' working' : '') });
      const roleIcon = worker.specialty === 'miner' ? '⛏️' : worker.specialty === 'builder' ? '🛠️' : '🌱';
      card.appendChild(h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, roleIcon), h('b', { class: 'gd-card-title grow' }, worker.name), h('span', { class: 'pill' }, workerSpecialtyName(worker.specialty)), h('span', { class: 'gd-worker-count' }, `${worker.missionsDone} görev`)));
      if (task) {
        const done = task.readyAt <= t;
        card.appendChild(h('p', { class: 'gd-hint' }, done ? `${task.task === 'mine' ? 'Maden' : task.task === 'farm' ? 'Tarla' : 'İnşaat'} görevi tamamlandı. Ödülünü toplayabilirsin.` : `${task.task === 'mine' ? 'Madende çalışıyor' : task.task === 'farm' ? 'Tarlada çalışıyor' : 'Şantiyede çalışıyor'} · `, done ? null : timer(task.readyAt, { done: 'Ödül hazır' })));
        if (done) card.appendChild(btn('Görev ödülünü topla', { kind: 'yellow', block: true, onClick: () => {
          const r = update(s => collectWorkerTask(s, worker.id, now()));
          if (r.ok) {
            const q = r.reward ?? {};
            const msg = q.crop ? `+${q.amount} ${ITEM_NAMES[q.crop as ItemId] ?? q.crop}` : `+${q.gold ?? 0} altın · +${q.essence ?? 0} öz`;
            sfx('collect'); shell.toast(`${worker.name}: ${msg}`, 'ok'); renderAll(true);
          } else fail(card, r.reason, 'Görev ödülü alınamadı.');
        } }));
      } else {
        card.appendChild(h('p', { class: 'gd-hint' }, 'Boşta. Bir görev seç; görev ücreti gönderirken alınır.'));
        const actions = h('div', { class: 'gd-worker-actions' });
        actions.appendChild(btn(`⛏️ Madene gönder · 35 altın`, { kind: 'wood', size: 'sm', disabled: !mineReady || save.res.gold < 35, onClick: () => dispatch('mine') }));
        actions.appendChild(btn(`🌾 Tarlaya gönder · 25 altın`, { kind: 'wood', size: 'sm', disabled: save.res.gold < 25, onClick: () => dispatch('farm') }));
        if (builds.length) {
          for (const build of builds) actions.appendChild(btn(`🔨 ${build.name} şantiyesi · 50 altın`, { kind: 'wood', size: 'sm', disabled: save.res.gold < 50, onClick: () => dispatch('construction', build.id) }));
        } else {
          actions.appendChild(btn('🔨 Şantiyeye gönder', { kind: 'wood', size: 'sm', disabled: true, onClick: () => undefined }));
        }
        card.appendChild(actions);
      }
      box.appendChild(card);
      function dispatch(kind: WorkerTask, targetId?: string): void {
        const r = update(s => sendWorker(s, worker.id, kind, now(), targetId));
        if (r.ok) {
          sfx('build');
          shell.toast(kind === 'construction' ? `İnşaat ${r.reward?.speedMinutes ?? 0} dakika hızlandı.` : `${worker.name} ${kind === 'mine' ? 'madene' : 'tarlaya'} gönderildi.`, 'ok');
          renderAll(true);
        } else fail(card, r.reason, 'İşçi göreve gönderilemedi.');
      }
    }
    box.appendChild(h('p', { class: 'gd-hint gd-worker-footnote' }, 'Madenci öz ve altın toplar; usta seçilen yapının inşaat süresini kısaltır; çiftçi ambara ürün getirir. İşçiler satın alınmaz veya satılmaz: tüccarla ücretli sözleşme yaparak ekibe katılırlar.'));
    return box;
  }

  /* ───── sekme: hayvancılık ───── */
  function tabAnimals(): HTMLElement {
    const box = h('div', { class: 'gd-list' });
    const views = livestockView(getSave(), now());
    const hasPasture = Object.values(getSave().ext?.world.landUse ?? {}).includes('pasture');
    box.appendChild(h('p', { class: 'gd-hint' }, 'Hayvan alanları için dünya haritasında satın aldığın bir araziyi önce Mera olarak geliştir. Yem Değirmeni ile yem üret, hayvanlarını besle ve ürünlerini topla.'));
    for (const v of views) {
      const card = h('div', { class: 'gd-card' + (v.locked ? ' locked' : '') });
      const head = h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, v.def.icon), h('b', { class: 'gd-card-title grow' }, v.def.name), v.locked ? h('span', { class: 'gd-lockpill' }, `Seviye ${v.def.unlockLevel}`) : null);
      card.appendChild(head);
      if (!v.pen) {
        card.appendChild(h('p', { class: 'gd-hint' }, hasPasture ? `Kurulum: ${fmtNum(v.def.penCost)} altın · Başlangıçta 2 hayvan` : 'Önce dünya haritasında bir araziyi Mera olarak geliştir.'));
        card.appendChild(btn('Alanı kur', { kind: 'yellow', block: true, icon: 'plus', disabled: v.locked || !hasPasture || getSave().res.gold < v.def.penCost, onClick: () => {
          const r = update(s => { const out = buildPen(s, v.def.id); if (out.ok) refreshTrade(s, now()); return out; });
          if (r.ok) { sfx('build'); shell.toast(`${v.def.name} kuruldu.`, 'ok'); } else fail(card, r.reason, 'Hayvan alanı kurulamadı.');
        } }));
      } else {
        const pen = v.pen;
        add(card,
          h('div', { class: 'gd-meta row' }, h('span', null, `Hayvan: ${pen.count}/${v.def.maxCount}`), h('span', null, `Seviye ${pen.level}`)),
          h('div', { class: 'gd-meta row' }, h('span', null, `Ürün: ${v.def.productName}`), h('span', null, `Hazır: ${pen.pendingQty}`)));
        if (pen.readyAt > 0) {
          card.appendChild(h('div', { class: 'gd-job row' }, icon('clock'), h('span', { class: 'grow' }, v.leftMs > 0 ? 'Ürün hazırlanıyor' : 'Ürün hazır'), v.leftMs > 0 ? timer(pen.readyAt, { done: 'Hazır' }) : null));
          card.appendChild(btn('Ürünleri topla', { kind: 'yellow', block: true, icon: 'collect', disabled: !v.canCollect, onClick: () => {
            const r = update(s => collectPen(s, v.def.id, now()));
            if (r.ok) { sfx('collect'); shell.toast(`+${r.amount} ${ITEM_NAMES[v.def.product]}`, 'ok'); } else fail(card, r.reason, 'Ürün toplanamadı.');
          } }));
        } else {
          card.appendChild(h('p', { class: 'gd-hint' }, `Besleme maliyeti: ${v.feedCost} yem · Üretim süresi: ${fmtDur(v.def.growMs / 1000)}`));
          card.appendChild(btn('Yemle ve üret', { kind: 'green', block: true, icon: 'play', disabled: !v.canFeed, onClick: () => {
            const r = update(s => feedPen(s, v.def.id, now()));
            if (r.ok) { sfx('build'); shell.toast(`${v.def.name} üretime başladı.`, 'ok'); } else fail(card, r.reason, 'Besleme başarısız.');
          } }));
        }
        card.appendChild(btn('1 hayvan satın al', { kind: 'wood', block: true, icon: 'plus', disabled: pen.count >= v.def.maxCount || getSave().res.gold < v.def.animalCost, onClick: () => {
          const r = update(s => buyAnimals(s, v.def.id, 1));
          if (r.ok) shell.toast('Hayvan alındı.', 'ok'); else fail(card, r.reason, 'Hayvan alınamadı.');
        } }));
      }
      box.appendChild(card);
    }
    return box;
  }

  /* ───── sekme: araştırma ───── */
  function tabResearch(): HTMLElement {
    const box = h('div', { class: 'gd-list' });
    box.appendChild(h('p', { class: 'gd-hint' }, 'Araştırmalar kalıcıdır. Altın ve öz harcayarak çiftliğine, ticaretine ve savunmana kalıcı bonuslar aç.'));
    for (const def of RESEARCH) {
      const state = researchStatus(getSave(), def.id);
      const card = h('div', { class: 'gd-card' + (state.owned ? ' ready' : '') });
      add(card, h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, def.icon), h('b', { class: 'gd-card-title grow' }, def.name), state.owned ? h('span', { class: 'pill pill-green' }, 'Tamamlandı') : h('span', { class: 'gd-lockpill' }, `Sv ${def.level}`)),
        h('p', { class: 'gd-hint' }, def.description),
        h('div', { class: 'gd-meta row' }, h('span', null, `${fmtNum(def.gold)} altın`), h('span', null, `${fmtNum(def.essence)} öz`)),
        state.owned ? null : btn('Araştırmayı tamamla', { kind: 'yellow', block: true, disabled: !state.ok, onClick: () => {
          const r = update(s => unlockResearch(s, def.id));
          if (r.ok) { sfx('build'); shell.toast(`${def.name} araştırması tamamlandı.`, 'ok'); } else fail(card, r.reason, 'Araştırma açılamadı.');
        } }),
        !state.ok && !state.owned ? h('p', { class: 'gd-hint' }, state.reason ?? '') : null);
      box.appendChild(card);
    }
    return box;
  }

  /* ───── sekme: doğa marketi / yaşayan dünya ───── */
  function tabNature(): HTMLElement {
    const box = h('div', { class: 'gd-list' });
    const s = getSave(); ensureExt(s);
    const season = seasonAt(now(), s.createdAt);
    const festival = seasonalFestivalView(s, now());
    const seasonMs = 7 * 24 * 60 * 60 * 1000;
    const seasonStart = s.createdAt + Math.floor(Math.max(0, now() - s.createdAt) / seasonMs) * seasonMs;
    const seasonEnd = seasonStart + seasonMs;
    const formatSeasonDate = (stamp: number): string => new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short' }).format(new Date(stamp));
    const remainingSeason = Math.max(0, seasonEnd - now());
    const festivalCard = h('div', { class: 'gd-card gd-event' });
    add(festivalCard,
      h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, festival.icon), h('b', { class: 'gd-card-title grow' }, festival.name), h('span', { class: 'pill' }, `${festival.progress}/${festival.goal}`)),
      h('p', { class: 'gd-hint' }, `${festival.task} Ödül: ${fmtNum(festival.reward)} altın, 45 XP ve 1 çiçek bahçesi.`),
      h('p', { class: 'gd-hint' }, `Festival dönemi: ${formatSeasonDate(seasonStart)} – ${formatSeasonDate(seasonEnd)} · ${fmtDur(remainingSeason / 1000)} kaldı. Mevsimler 7 gerçek günde bir değişir.`),
      h('div', { class: 'gd-progress' }, h('i', { style: `width:${Math.min(100, festival.progress / festival.goal * 100)}%` })),
      btn(festival.claimed ? 'Festival ödülü alındı' : 'Festival ödülünü al', { kind: 'yellow', block: true, disabled: !festival.complete || festival.claimed, onClick: () => {
        const r = update(save => claimSeasonalFestival(save, now()));
        if (r.ok) { sfx('chest'); shell.toast('Mevsim festivali ödülü alındı!', 'ok'); renderAll(true); }
        else fail(festivalCard, r.reason, 'Ödül alınamadı.');
      } }));
    box.appendChild(festivalCard);
    box.appendChild(h('div', { class: 'gd-card gd-event' },
      h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, SEASON_ICONS[season]), h('b', { class: 'gd-card-title grow' }, `${SEASON_NAMES[season]} çiftliği`), h('span', { class: 'pill pill-green' }, s.ext!.world.style === 'living' ? 'Yaşayan Dünya' : 'Gotik Dünya')),
      h('p', { class: 'gd-hint' }, 'Satın aldığın varlıklar önce çiftlik deposuna gider. Haritadaki “Düzenle” düğmesiyle seçip sürükleyerek yerleştir; mevcut kayıtların ve Gotik görünümün korunur.')));

    const assetGroups: { title: string; category: 'tree' | 'garden' | 'water' | 'path' | 'seasonal' }[] = [
      { title: '🌳 Ağaçlar', category: 'tree' }, { title: '🌼 Bahçeler', category: 'garden' },
      { title: '💧 Su ve kıyı yapıları', category: 'water' }, { title: '🪨 Yollar ve patikalar', category: 'path' }, { title: '🎉 Mevsimsel dekorlar', category: 'seasonal' },
    ];
    for (const group of assetGroups) {
      box.appendChild(secTitle(group.title));
      for (const def of FARM_ASSETS.filter(x => x.category === group.category)) {
        const owned = s.ext!.world.decorations.filter(x => x.kind === def.id).length;
        const stored = s.ext!.world.assetInventory[def.id] ?? 0;
        const card = h('div', { class: 'gd-card' });
        add(card,
          h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, def.icon), h('b', { class: 'gd-card-title grow' }, def.name), owned || stored ? h('span', { class: 'pill pill-green' }, `Kurulu ${owned} · Depoda ${stored}`) : null),
          h('p', { class: 'gd-hint' }, def.description),
          h('div', { class: 'gd-meta row' }, h('span', null, def.produces ? `Ürün: ${HARVEST_NAMES[def.produces]}` : 'Çiftlik yerleşimi'), h('span', null, def.growMs ? `Döngü: ${fmtDur(def.growMs / 1000)}` : 'Kalıcı varlık')),
          btn(stored > 0 ? `${def.icon} Çiftlikte düzenle · ${stored} depoda` : `${def.icon} Satın al · ${fmtNum(def.price)} altın`, { kind: 'yellow', block: true, disabled: (stored <= 0 && s.res.gold < def.price) || (stored <= 0 && s.ext!.world.decorations.length >= 64), onClick: () => {
            if (stored > 0) { win.close(); shell.open('farmDecor'); return; }
            const result = update(save => { ensureExt(save); return buyFarmAsset(save, def.id as FarmAssetId, now()); });
            if (result.ok) { sfx('coin'); haptic(10); shell.toast(`${def.name} depoya eklendi. Çiftlikte Düzenle bölümünden yerleştirebilirsin.`, 'ok'); renderAll(true); }
            else fail(card, result.reason, 'Dekor satın alınamadı.');
          } }));
        box.appendChild(card);
      }
    }

    box.appendChild(secTitle('🧺 Çiftlik ürünleri · ortak ambar'));
    const harvestIds: FarmHarvestId[] = ['cherry', 'apple', 'peach', 'pear', 'orange', 'plum', 'lavender', 'fruit_juice', 'fruit_jam', 'lavender_sachet', 'fresh_fish'];
    let anyStock = false;
    for (const id of harvestIds) {
      const qty = itemCount(s, id);
      if (!qty) continue;
      anyStock = true;
      const card = h('div', { class: 'gd-card' });
      add(card, h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, HARVEST_ICONS[id]), h('b', { class: 'gd-card-title grow' }, HARVEST_NAMES[id]), h('span', { class: 'pill pill-green' }, `Stok: ${qty}`)),
        h('p', { class: 'gd-hint' }, `Birim satış değeri: ${fmtNum(HARVEST_PRICES[id])} altın · Ana ambar ve siparişlerde kullanılabilir.`),
        btn(`1 adet sat · +${fmtNum(HARVEST_PRICES[id])} altın`, { kind: 'yellow', block: true, onClick: () => {
          const result = update(save => { ensureExt(save); return sellFarmHarvest(save, id, 1); });
          if (result.ok) { sfx('coin'); shell.toast(`+${fmtNum(result.gold!)} altın`, 'ok'); renderAll(true); } else fail(card, result.reason, 'Satış başarısız.');
        } }));
      box.appendChild(card);
    }
    if (!anyStock) box.appendChild(empty('Henüz doğa ürünü yok. Hasat yapmak için çiftlikte meyve ağaçları veya lavanta bahçeleri kur.'));

    box.appendChild(secTitle('🏺 Zamanlı çiftlik atölyesi'));
    for (const recipe of FARM_CRAFTS) {
      const have = Object.entries(recipe.inputs).map(([id, n]) => `${itemCount(s, id as FarmHarvestId)}/${n} ${HARVEST_NAMES[id as FarmHarvestId]}`).join(' · ');
      const ready = Object.entries(recipe.inputs).every(([id, n]) => itemCount(s, id as FarmHarvestId) >= (n ?? 0));
      const card = h('div', { class: 'gd-card' });
      add(card, h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, recipe.icon), h('b', { class: 'gd-card-title grow' }, recipe.name), h('span', { class: 'pill' }, fmtDur(recipe.durationMs / 1000))),
        h('p', { class: 'gd-hint' }, `Girdi: ${have}`),
        btn('Atölyede üret', { kind: 'green', block: true, disabled: !ready || (s.ext!.world.craftJobs?.length ?? 0) >= 3, onClick: () => {
          const result = update(save => { ensureExt(save); return craftFarmGood(save, recipe.id, now()); });
          if (result.ok) { sfx('build'); shell.toast(`${recipe.name} üretime alındı.`, 'ok'); renderAll(true); }
          else fail(card, result.reason, 'Üretim başlatılamadı.');
        } }));
      box.appendChild(card);
    }
    for (const job of s.ext!.world.craftJobs ?? []) {
      const recipe = FARM_CRAFTS.find(x => x.id === job.recipe)!;
      const ready = job.readyAt <= now();
      const row = h('div', { class: 'gd-card row gd-job' + (ready ? ' ready' : '') }, h('span', { class: 'gd-fglyph' }, recipe.icon), h('span', { class: 'grow' }, ready ? `${recipe.name} hazır` : `${recipe.name} hazırlanıyor`), ready ? null : timer(job.readyAt, { done: 'Hazır' }),
        ready ? btn('Topla', { kind: 'yellow', size: 'sm', onClick: () => {
          const r = update(save => collectFarmCraft(save, job.id, now()));
          if (r.ok) { sfx('collect'); shell.toast(`${recipe.name} ambara eklendi.`, 'ok'); renderAll(true); } else fail(row, r.reason, 'Ürün toplanamadı.');
        } }) : null);
      box.appendChild(row);
    }
    box.appendChild(h('p', { class: 'gd-hint' }, 'Meyve ve lavanta hasadı tek envantere eklenir. Ürünler standart tezgâh, sipariş ve kervan akışında da kullanılabilir. Çiçek ve lavanta bahçeleri arıların üretimine görsel/oynanış bonusu sağlar.'));
    return box;
  }

  /* ───── sekme: haftalık etkinlik ───── */
  function tabEvent(): HTMLElement {
    const box = h('div', { class: 'gd-list' });
    const view = eventView(getSave(), now());
    const card = h('div', { class: 'gd-card gd-event' });
    add(card, h('div', { class: 'gd-card-head row' }, h('span', { class: 'gd-fglyph' }, '🎉'), h('b', { class: 'gd-card-title grow' }, view.event.name), h('span', { class: 'pill' }, `Hafta ${view.week}`)),
      h('p', { class: 'gd-hint' }, view.event.description));
    for (const obj of view.event.objectives) {
      const n = Math.min(obj.goal, view.progress[obj.key]);
      const row = h('div', { class: 'gd-objective' }, h('div', { class: 'row' }, h('span', { class: 'grow' }, `${obj.icon} ${obj.name}`), h('b', { class: 'num' }, `${n}/${obj.goal}`)),
        h('div', { class: 'gd-progress' }, h('i', { style: `width:${Math.round(n / obj.goal * 100)}%` })));
      card.appendChild(row);
    }
    card.appendChild(h('p', { class: 'gd-hint' }, `Ödül: ${fmtNum(view.event.reward.gold)} altın · ${view.event.reward.essence} öz · ${view.event.reward.xp} XP`));
    card.appendChild(btn(view.claimed ? 'Ödül alındı' : 'Etkinlik ödülünü al', { kind: 'yellow', block: true, disabled: !view.complete || view.claimed, icon: 'collect', onClick: () => {
      const r = update(s => claimEvent(s, now()));
      if (r.ok) { sfx('chest'); shell.toast('Haftalık etkinlik ödülü alındı!', 'ok'); } else fail(card, r.reason, 'Ödül alınamadı.');
    } }));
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
    content.appendChild(tabSel === 'make' ? tabMake() : tabSel === 'orders' ? tabOrders() : tabSel === 'stall' ? tabStall() : tabSel === 'caravan' ? tabCaravan() : tabSel === 'trader' ? tabTrader() : tabSel === 'animals' ? tabAnimals() : tabSel === 'research' ? tabResearch() : tabSel === 'nature' ? tabNature() : tabEvent());
    const silo = siloView(s);
    setBar(siloBar, silo.frac, `Ambar ${fmtNum(silo.used)}/${fmtNum(silo.cap)}`);
    siloRow.classList.toggle('full', silo.full);
    const dots: Record<MarketTab, boolean> = {
      make: factoryViews(s, t).some(f => f.jobs.some(j => j.ready)),
      orders: orderViews(s).some(o => o.canFulfill),
      stall: stallViews(s, t).some(x => x.state === 'sold'),
      caravan: !!caravanView(s, t)?.canFulfill,
      trader: !!s.ext?.workforce.trader && s.ext.workforce.trader.leavesAt > t,
      animals: livestockView(s, t).some(x => x.canCollect),
      research: RESEARCH.some(x => researchStatus(s, x.id).ok),
      event: eventView(s, t).complete && !eventView(s, t).claimed,
      nature: false,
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
    const current = getSave();
    const trade = tradeOf(current);
    const next = nextTradeEvent(trade, lastRefresh);   // lastRefresh'ten sonra gelen ilk olay
    const workforce = current.ext?.workforce;
    // Tüccar geliş/ayrılış anında da kayıt güncellensin; yalnızca sayaç metni değişmesin.
    const traderDue = !!workforce && ((workforce.nextTraderAt > 0 && workforce.nextTraderAt <= t) || (!!workforce.trader && workforce.trader.leavesAt <= t));
    const due = traderDue || (next != null && next <= t) || (tradeNeedsRefresh(trade, t) && t - lastRefresh >= REFRESH_IDLE_MS) || t - lastRefresh >= REFRESH_SLOW_MS;
    if (due) refreshNow();
    if (flipped) renderAll(true);   // (kayıt değiştiyse abonelik zaten çizdi)
  }

  live = { show(t) { tabSel = t; refreshNow(); renderAll(true); } };
  scope.add(() => { live = null; });
  renderAll(true);
  scope.add(subscribe(() => renderAll()));
  scope.add(onTick(onSecond));
}
