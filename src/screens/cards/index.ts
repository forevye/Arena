import { shell } from '../../app/shell';
import { getSave, subscribe, update } from '../../app/store';
import { CARDS, CARD_MAP, B, RARITIES, isAnimal, isSpell } from '../../../shared/rules/data';
import { addToReserve, removeFromReserve, armyTotal, checkDeck } from '../../../shared/rules/army';
import { grantCard, upgradeCard, upgradeCheck } from '../../../shared/rules/cards';
import { getCardArtUrl } from '../../art';
import { h } from '../../ui/dom';
import { action, currencyRow, empty, page, panel, stat } from '../common';
import { fmtNum } from '../../ui/format';

export function register(): void {
  shell.register('cards', root => {
    const sc = page(root, 'KOLEKSİYON', 'Kartlar', 'Deste ve savaş ordunu buradan düzenle. Toplam hayvan sınırı 10.');
    let filter: 'all' | 'animal' | 'spell' = 'all';
    const render = (): void => {
      const s = getSave();
      const owned = CARDS.filter(c => (s.cards[c.id]?.lv ?? 0) > 0);
      const deckCheck = checkDeck(s.deck, id => (s.cards[id]?.lv ?? 0) > 0, true);
      const cards = CARDS.filter(c => filter === 'all' || (filter === 'animal' ? isAnimal(c) : isSpell(c)));
      sc.replaceChildren(
        currencyRow(),
        h('div', { class: 'stat-grid' }, stat('Deste', `${s.deck.length}/${B.arenaDeckSize}`), stat('Ordu', `${armyTotal(s.army.reserve)}/${B.maxAnimalsPerBattle}`), stat('Kart', owned.length)),
        panel('Aktif deste', h('div', { class: 'deck-strip' }, ...s.deck.map(id => h('div', { class: 'deck-chip' }, h('img', { src: getCardArtUrl(id), alt: '' }), h('b', null, CARD_MAP[id].name)))),
          !deckCheck.ok ? h('small', { class: 'warning-text' }, deckCheck.errors[0]) : h('small', { class: 'muted-text' }, 'Deste hazır. Bir karta dokunarak desteye ekleyip çıkarabilirsin.')),
        panel('Savaş ordusu', h('div', { class: 'army-strip' }, ...Object.entries(s.army.reserve).filter(([, n]) => n > 0).map(([id, n]) => h('div', { class: 'army-chip' }, `${CARD_MAP[id]?.name ?? id}: ${n}`))),
          h('small', { class: 'muted-text' }, 'Ordu toplamı her zaman 10 veya altında olmalı.')),
        h('div', { class: 'filter-row' }, ...([['all', 'Tümü'], ['animal', 'Hayvan'], ['spell', 'Büyü']] as const).map(([id, label]) => action(label, () => { filter = id; render(); }, filter === id ? 'primary' : 'secondary'))),
        cards.length ? h('div', { class: 'card-grid' }, ...cards.map(c => {
          const st = s.cards[c.id]; const level = st?.lv ?? 0; const inDeck = s.deck.includes(c.id); const reserve = s.army.reserve[c.id] ?? 0; const rarity = RARITIES[c.rarity];
          return h('article', { class: 'collection-card', style: `--rarity:${rarity.color}` },
            h('div', { class: 'collection-art' }, h('img', { src: getCardArtUrl(c.id), alt: c.name })),
            h('div', { class: 'collection-meta' }, h('b', null, c.name), h('span', null, `${rarity.name} • ${c.cost} enerji`), h('small', null, c.role), level ? h('small', null, `Seviye ${level} • ${st.n} kopya`) : null),
            action(!level ? 'Kilitli' : inDeck ? 'Desteden çıkar' : 'Desteye ekle', () => {
              update(x => {
                if (x.deck.includes(c.id)) {
                  if (x.deck.length <= 1) return;
                  x.deck = x.deck.filter(id => id !== c.id);
                  if (isAnimal(c)) delete x.army.reserve[c.id];
                } else if (x.deck.length < B.arenaDeckSize) {
                  x.deck.push(c.id);
                  if (isAnimal(c)) {
                    const room = Math.max(0, B.maxAnimalsPerBattle - armyTotal(x.army.reserve));
                    if (room > 0) x.army.reserve[c.id] = 1;
                  }
                }
              });
            }, inDeck ? 'secondary' : 'primary', (!level || (!inDeck && s.deck.length >= B.arenaDeckSize))),
            isAnimal(c) && inDeck ? h('div', { class: 'reserve-controls' },
              action('−', () => update(x => removeFromReserve(x.army.reserve, c.id)), 'secondary', reserve <= 1),
              h('b', null, `${reserve}/10`),
              action('+', () => {
                const r = update(x => addToReserve(x.army.reserve, c.id, id => (x.cards[id]?.lv ?? 0) > 0));
                if (!r.ok) shell.toast(r.reason ?? 'Ordu değiştirilemedi.', 'warn');
              }, 'secondary', armyTotal(s.army.reserve) >= B.maxAnimalsPerBattle),
            ) : null,
            st && upgradeCheck(s, c.id).ok ? action('Yükselt', () => {
              const r = update(x => upgradeCard(x, c.id));
              if (r.ok) shell.toast(`${c.name} seviye ${r.toLevel} oldu.`, 'ok'); else shell.toast(r.reason ?? 'Yükseltilemedi.', 'warn');
            }, 'secondary') : null,
            !level ? h('small', { class: 'locked-note' }, `Bölge ${c.unlockRegion} • Henüz keşfedilmedi`) : null,
          );
        })) : empty('Bu filtrede kart yok.'),
      );
    };
    render(); const off = subscribe(render); return off;
  });
}
