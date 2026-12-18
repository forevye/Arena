// Kart bileşeni (GDD §11): nadirlik çerçevesi, enerji bedeli, illüstrasyon, ad bandı, seviye etiketi.
// Aynı dış ölçü ve bilgi hiyerarşisi her yerde korunur; yalnızca renkler (nadirlik) değişir.
import { h } from './dom';
import { getCardArtUrl } from '../art';
import { CARD_MAP, RARITIES } from '../../shared/rules/data';
import { bar } from './widgets';

export interface CardOpts {
  /** Kart genişliği (px). Varsayılan 92. Yazı ve süsler buna göre ölçeklenir. */
  width?: number;
  level?: number;
  /** Yalnızca illüstrasyonun görsel evrim seviyesi ("Sv" rozeti göstermeden); verilmezse `level` kullanılır. */
  artLevel?: number;
  /** Yükseltme için toplanan kopya: gösterilirse çubuk çıkar */
  copies?: { have: number; need: number | null };
  locked?: boolean;
  selected?: boolean;
  dim?: boolean;
  mini?: boolean;
  hideCost?: boolean;
  hideName?: boolean;
  /** Sol-alt köşede küçük etiket (örn. "×3") */
  tag?: string;
  onClick?: (e: Event) => void;
}

export function cardEl(id: string, o: CardOpts = {}): HTMLDivElement {
  const def = CARD_MAP[id];
  if (!def) throw new Error('Bilinmeyen kart: ' + id);
  const cls = ['card', 'r-' + def.rarity, def.kind === 'spell' ? 'spell' : '', o.locked ? 'locked' : '', o.selected ? 'sel' : '', o.dim ? 'dim' : '', o.mini ? 'card-mini' : ''].filter(Boolean).join(' ');
  const el = h('div', { class: cls, role: o.onClick ? 'button' : 'img', 'aria-label': `${def.name}, ${RARITIES[def.rarity].name}`, dataset: { card: id } });
  if (o.width) el.style.setProperty('--cw', o.width + 'px');
  el.appendChild(h('div', { class: 'art' }, h('img', { src: getCardArtUrl(id, o.artLevel ?? o.level), alt: '', draggable: 'false', loading: 'eager' })));
  if (!o.hideCost) el.appendChild(h('div', { class: 'cost' }, String(def.cost)));
  if (o.level != null && !o.locked) el.appendChild(h('div', { class: 'lvl' }, 'Sv ' + o.level));
  if (o.copies && !o.locked) {
    const { have, need } = o.copies;
    el.appendChild(h('div', { class: 'copies' }, need == null ? bar(1, 'MAKS', 'gold') : bar(Math.min(1, have / need), `${have}/${need}`, have >= need ? 'gold' : 'blue')));
  }
  if (!o.hideName) el.appendChild(h('div', { class: 'nameband' }, h('span', { class: 'ellipsis', style: 'max-width:94%' }, def.name)));
  if (o.tag) el.appendChild(h('div', { class: 'tag pill' }, o.tag));
  if (o.onClick) el.addEventListener('click', o.onClick);
  return el;
}

/** Güncelleme: seçili/soluk durumlarını yeniden çizmeden değiştirmek için */
export function setCardState(el: HTMLElement, st: { selected?: boolean; dim?: boolean; locked?: boolean }): void {
  if (st.selected != null) el.classList.toggle('sel', st.selected);
  if (st.dim != null) el.classList.toggle('dim', st.dim);
  if (st.locked != null) el.classList.toggle('locked', st.locked);
}
