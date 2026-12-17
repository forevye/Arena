// ARSA PANELİ (DOM) — Üs ekranı ve Dünya haritasında AYNI kart. İçerik ve kurallar `plot-model.ts`ten gelir.
// Kaydırma/yakınlaştırma sırasında yeniden çizilmez; yalnızca model değişince (altın, durum, geri sayım) güncellenir.
import type { SaveData } from '../../../shared/types';
import type { WorldPlot } from '../../../shared/contract/v3';
import { avatarUrl } from '../../art';
import { h } from '../../ui/dom';
import { btn, botTag, icon, setDisabled } from '../../ui/widgets';
import { fmtNum } from '../../ui/format';
import { BUY_GUARD_MS, type BuyOutcome } from './plot-actions';
import { plotPanelModel, type PlotAction, type PlotPanelModel } from './plot-model';

export interface PlotPanelHooks {
  close(): void;
  buy(plot: WorldPlot): BuyOutcome;
  develop(plot: WorldPlot): void;
  inspect(plot: WorldPlot): void;
  attack(plot: WorldPlot): void;
  home(plot: WorldPlot): void;
  goBuyable(plot: WorldPlot): void;
}

export interface PlotPanel {
  el: HTMLElement;
  /** Güncel parsel/kayıt/zamanla paneli tazeler. Model değişmediyse DOM'a dokunmaz. */
  refresh(plot: WorldPlot, save: SaveData, now: number): void;
}

const HEAD_ICON: Record<WorldPlot['kind'], 'lock' | 'crown' | 'flag' | 'bot'> = { empty: 'lock', me: 'crown', land: 'flag', bot: 'bot' };

export function createPlotPanel(hooks: PlotPanelHooks, o: { animate?: boolean } = {}): PlotPanel {
  const el = h('section', { class: 'plot-card' + (o.animate === false ? '' : ' plot-card-in'), role: 'region', 'aria-live': 'polite' });
  let lastSig = '', noteEl: HTMLElement | null = null;

  function actionButton(plot: WorldPlot, a: PlotAction): HTMLButtonElement {
    const kind = a.kind === 'primary' ? 'yellow' : a.kind === 'danger' ? 'red' : 'wood';
    const label = a.id === 'attack' ? [icon('sword'), a.label] : a.id === 'buy' ? [icon('gold'), a.label] : a.label;
    const b: HTMLButtonElement = btn(label, {
      kind, class: 'plot-act plot-act-' + a.id + (a.id === 'buy' ? ' plot-buy-button' : ''), disabled: a.disabled,
      onClick: () => {
        if (b.classList.contains('is-disabled')) return;
        if (a.id === 'buy') {
          // İşlem sürerken düğme kilitlenir; çift dokunuş ikinci kez altın düşürmez.
          setDisabled(b, true); b.disabled = true;
          const r = hooks.buy(plot);
          if (!r.ok) setTimeout(() => { if (b.isConnected) { b.disabled = false; setDisabled(b, false); } }, BUY_GUARD_MS);
        } else if (a.id === 'develop') hooks.develop(plot);
        else if (a.id === 'inspect') hooks.inspect(plot);
        else if (a.id === 'attack') hooks.attack(plot);
        else if (a.id === 'home') hooks.home(plot);
        else hooks.goBuyable(plot);
      },
    });
    if (a.disabled) b.disabled = true;
    return b;
  }

  function build(plot: WorldPlot, m: PlotPanelModel): void {
    const head = h('div', { class: 'plot-card-head' },
      plot.kind === 'bot' && plot.farm
        ? h('img', { class: 'plot-card-av', alt: '', draggable: 'false', src: avatarUrl(plot.farm.avatar) })
        : h('span', { class: 'plot-card-av plot-card-av-ph' }, icon(HEAD_ICON[plot.kind])),
      h('div', { class: 'plot-card-who' },
        h('b', { class: 'plot-card-title' }, m.title),
        m.tags.length ? h('div', { class: 'plot-card-tags' }, ...m.tags.map(t => t === 'BOT' ? botTag() : h('span', { class: t === 'SEN' || t === 'SENİN' ? 'plot-tag plot-tag-me' : 'plot-tag' }, t))) : null),
      btn(icon('close'), { kind: 'wood', size: 'sm', round: true, class: 'plot-card-x', onClick: () => hooks.close() }));
    head.querySelector('.plot-card-x')?.setAttribute('aria-label', 'Paneli kapat');

    const price = m.price ? h('div', { class: 'plot-card-price' + (m.price.affordable ? '' : ' poor') }, icon('gold'), h('b', { class: 'num' }, fmtNum(m.price.cost)), h('span', null, 'Altın')) : null;
    noteEl = h('div', { class: 'plot-card-note' });
    const actions = h('div', { class: 'plot-card-actions' + (m.actions.length === 1 ? ' one' : '') }, ...m.actions.map(a => actionButton(plot, a)));
    el.replaceChildren(head, h('p', { class: 'plot-card-description' }, m.description), ...(price ? [price] : []), noteEl, ...(m.actions.length ? [actions] : []));
  }

  function refresh(plot: WorldPlot, save: SaveData, now: number): void {
    const m = plotPanelModel(save, plot, now);
    const { note, ...stable } = m;
    const sig = JSON.stringify([plot.id, plot.kind, plot.development ?? '', plot.farm?.avatar ?? '', stable]);
    if (sig !== lastSig) { lastSig = sig; build(plot, m); }
    if (noteEl) {   // geri sayım gibi yalnızca metni değişen satır yerinde güncellenir (düğmeler yeniden kurulmaz)
      noteEl.textContent = note?.text ?? '';
      noteEl.classList.toggle('bad', !!note?.bad);
      noteEl.classList.toggle('hidden', !note?.text);
    }
  }

  return { el, refresh };
}
