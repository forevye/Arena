// Kart koleksiyonu sekmesi ve pencere kayıtları.
// Ekran tamamen veriye dayalıdır: kart adı, rol, açıklama ve sayılar shared'dan gelir; ekranda kart kimliği yazmaz.
import './cards.css';
import { RARITIES, RARITY_ORDER } from '../../../shared/rules/data';
import { shell } from '../../app/shell';
import { getSave, subscribe } from '../../app/store';
import { h, replace } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import {
  DEFAULT_VIEW, SORT_KEYS, collectionRows, deckReport, saveSig, summarize, visibleRows,
  type CardRow, type DeckReport, type KindFilter, type SortKey, type Summary, type ViewState,
} from './model';
import { RARITY_ICON, cell, chipBtn, ctBtn, emptyState, gauge, resPill, setPressed } from './parts';
import { openArmy, openCard, openDeck, openUpgrade } from './windows';

const SORT_LABEL: Record<SortKey, string> = { level: 'Seviye', rarity: 'Nadirlik', name: 'Ad', new: 'Yeni', cost: 'Enerji' };
const KINDS: [KindFilter, string][] = [['all', 'Tümü'], ['troop', 'Birlikler'], ['spell', 'Büyüler']];

/** Sekmeler arası dolaşırken süzgeç ve kaydırma konumu korunur. */
let view: ViewState = { ...DEFAULT_VIEW };
let savedScroll = 0;

const isFiltered = (v: ViewState): boolean => v.kind !== 'all' || v.rarity !== null || v.upgradable || v.query.trim() !== '';

function tile(kind: 'deck' | 'army', title: string, n: number, cap: number, ok: boolean, onOpen: () => void): HTMLButtonElement {
  const b = h('button', { type: 'button', class: `ct-tile ${kind}` + (ok ? '' : ' bad'), 'data-k': 'tile-' + kind, 'aria-label': `${title}: ${n}/${cap}${ok ? '' : ', düzenlenmeli'}` },
    h('span', { class: 'ct-tile-t' }, icon(kind), title),
    h('span', { class: 'ct-tile-n num' }, h('b', null, String(n)), `/${cap}`, icon(ok ? 'check' : 'warning')),
    gauge(n, cap, !ok));
  b.addEventListener('click', onOpen);
  return b;
}

function mount(root: HTMLElement): () => void {
  root.classList.add('ct');
  if (getSave().settings.reducedMotion) root.classList.add('ct-calm');
  const sc = h('div', { class: 'ct-main scroll' });
  root.appendChild(sc);

  /* sabit iskelet */
  const strip = h('div', { class: 'ct-strip' });
  const tiles = h('div', { class: 'ct-tiles' });
  const alertSlot = h('div', { class: 'ct-alertslot' });
  const status = h('div', { class: 'ct-status', role: 'status', 'aria-live': 'polite' });
  const grid = h('div', { class: 'ct-grid', role: 'group', 'aria-label': 'Kartlar' });

  const find = h('input', { type: 'search', class: 'ct-find-in', placeholder: 'Kart ara', 'aria-label': 'Kart ara', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', maxlength: '40' });
  find.value = view.query;
  const sort = h('select', { class: 'ct-sort-in', 'aria-label': 'Sıralama' }, ...SORT_KEYS.map(k => h('option', { value: k }, SORT_LABEL[k])));
  sort.value = view.sort;

  const kindChips = KINDS.map(([k, t]) => chipBtn({ label: t, pressed: view.kind === k, key: 'k-' + k, onClick: () => { view.kind = k; refresh(); } }));
  const rarChips = RARITY_ORDER.map(r => chipBtn({ label: RARITIES[r].name, icon: RARITY_ICON[r], rarity: r, pressed: view.rarity === r, key: 'r-' + r, onClick: () => { view.rarity = view.rarity === r ? null : r; refresh(); } }));
  const upChip = chipBtn({ label: 'Geliştirilebilir', icon: 'upgrade', pressed: view.upgradable, key: 'up', onClick: () => { view.upgradable = !view.upgradable; refresh(); } });
  const upN = h('b', { class: 'ct-n num' });
  upChip.append(upN);

  const clear = (): void => { view = { ...DEFAULT_VIEW, sort: view.sort }; find.value = ''; refresh(); };

  sc.append(
    h('header', { class: 'ct-top' }, h('h1', { class: 'ct-h1' }, 'Birlik Koleksiyonu'), strip),
    tiles, alertSlot,
    h('div', { class: 'ct-ctl' },
      h('div', { class: 'ct-bar' },
        h('label', { class: 'ct-find' }, icon('search'), find),
        h('label', { class: 'ct-sort' }, icon('sort'), sort)),
      h('div', { class: 'ct-chips', role: 'toolbar', 'aria-label': 'Süzgeçler' },
        ...kindChips, h('i', { class: 'ct-sep', 'aria-hidden': 'true' }), ...rarChips, h('i', { class: 'ct-sep', 'aria-hidden': 'true' }), upChip)),
    status, grid);

  /* boyama */
  const paintTop = (sum: Summary, rep: DeckReport): void => {
    const s = getSave();
    replace(strip,
      h('span', { class: 'ct-res coll', title: 'Keşfedilen kart', 'aria-label': `Keşfedilen kart: ${sum.owned}/${sum.total}` }, icon('tab-cards'), h('b', { class: 'num' }, `${sum.owned}/${sum.total}`)),
      resPill('gold', s.res.gold, 'Altın'), resPill('gem', s.res.gems, 'Elmas'), resPill('essence', s.res.essence, 'Büyü özü'));
    replace(tiles,
      tile('deck', 'Arena destesi', rep.count, rep.size, rep.deckOk, () => openDeck()),
      tile('army', 'Baskın ordusu', rep.total, rep.cap, rep.armyOk, () => openArmy()));
    const more = rep.issues.length - 1;
    replace(alertSlot, rep.ok ? null : h('div', { class: 'ct-alert', role: 'status' },
      icon('warning'),
      h('p', null, (rep.issues[0]?.text ?? 'Deste ya da ordu geçerli değil.') + (more > 0 ? ` (+${more} uyarı daha)` : '')),
      ctBtn('Düzelt', { tone: 'blood', key: 'fix', onClick: () => { if (rep.deckOk) openArmy(); else openDeck(); } })));
  };

  const paintGrid = (rows: CardRow[]): void => {
    const list = visibleRows(rows, view);
    replace(grid, list.map(r => cell(r, () => openCard(r.id))));
    const filtered = isFiltered(view);
    replace(status,
      h('span', null, filtered ? `${list.length}/${rows.length} kart gösteriliyor` : `${rows.length} kart`),
      filtered ? ctBtn('Süzgeçleri temizle', { tone: 'ghost', key: 'clear', onClick: clear }) : null);
    if (!list.length) grid.appendChild(h('div', { class: 'ct-wide' }, emptyState('Bu süzgece uyan kart yok.', ctBtn('Süzgeçleri temizle', { tone: 'gold', onClick: clear }))));
  };

  const syncChips = (sum: Summary): void => {
    kindChips.forEach((b, i) => setPressed(b, view.kind === KINDS[i][0]));
    rarChips.forEach((b, i) => setPressed(b, view.rarity === RARITY_ORDER[i]));
    setPressed(upChip, view.upgradable);
    upN.textContent = sum.upgradable ? String(sum.upgradable) : '';
    upN.hidden = !sum.upgradable;
  };

  /** Yalnızca süzgeç değişince: üst kısım ve kayıt aynı kalır. */
  const refresh = (): void => {
    const s = getSave();
    const rows = collectionRows(s);
    syncChips(summarize(s, rows));
    paintGrid(rows);
  };

  let last = '';
  const paint = (force = false): void => {
    const s = getSave();
    const sig = saveSig(s);
    if (!force && sig === last) return;
    last = sig;
    const rows = collectionRows(s);
    const sum = summarize(s, rows);
    paintTop(sum, deckReport(s));
    syncChips(sum);
    paintGrid(rows);
  };

  find.addEventListener('input', () => { view.query = find.value; refresh(); });
  sort.addEventListener('change', () => { view.sort = sort.value as SortKey; refresh(); });

  paint(true);
  sc.scrollTop = savedScroll;
  const off = subscribe(() => paint());
  return () => { savedScroll = sc.scrollTop; off(); };
}

/** Pencere açıcıya gelen bağımsız değişken: kart kimliği ya da { id }. */
const idOf = (a: unknown): string | undefined => {
  if (typeof a === 'string') return a;
  const id = (a as { id?: unknown } | null | undefined)?.id;
  return typeof id === 'string' ? id : undefined;
};

export function register(): void {
  shell.register('cards', mount);
  shell.registerOpener('card', a => { const id = idOf(a); if (id) return openCard(id); shell.toast('Kart seçilmedi.', 'warn'); return undefined; });
  shell.registerOpener('upgrade', a => { const id = idOf(a); if (id) return openUpgrade(id); shell.toast('Kart seçilmedi.', 'warn'); return undefined; });
  shell.registerOpener('army', () => openArmy());
  shell.registerOpener('deck', a => openDeck(idOf(a)));
}
