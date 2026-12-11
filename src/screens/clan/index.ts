import { shell } from '../../app/shell';
import { getSave, now, subscribe, update } from '../../app/store';
import { B } from '../../../shared/rules/data';
import { claimDaily, claimQuest, claimFreeChest, openChest, freeChestReady, chestReady, dailyStatus } from '../../../shared/rules/progress';
import { mulberry32 } from '../../../shared/rng';
import { h } from '../../ui/dom';
import { action, currencyRow, empty, page, panel } from '../common';
import { fmtNum, fmtDur } from '../../ui/format';

export function register(): void {
  shell.register('clan', root => {
    const sc = page(root, 'ÖDÜLLER', 'Görevler', 'Günlük ödülleri al, görevleri tamamla ve sandıkları aç.');
    const render = (): void => {
      const s = getSave(); const t = now();
      sc.replaceChildren(
        currencyRow(),
        panel('Günlük giriş', h('p', null, `Gün ${Math.max(1, s.daily.streak + (s.daily.lastClaimDay ? 0 : 1))} ödülü`), action('Günlük ödülü al', () => {
          const r = update(x => claimDaily(x, now()));
          if (r.ok) shell.toast('Günlük ödül hesabına eklendi.', 'ok'); else shell.toast(r.reason ?? 'Ödül alınamadı.', 'warn');
        }, 'primary', !dailyStatus(s, t).canClaim)),
        panel('Ücretsiz sandık', h('p', null, freeChestReady(s, t) ? 'Sandığın hazır.' : `Tekrar hazır: ${fmtDur(Math.ceil((s.freeChestAt - t) / 1000))}`), action('Sandığı al', () => {
          const r = update(x => claimFreeChest(x, now()));
          if (r.ok) shell.toast('Sandık sandık yuvasına eklendi.', 'ok'); else shell.toast(r.reason ?? 'Sandık alınamadı.', 'warn');
        }, 'primary', !freeChestReady(s, t))),
        panel('Sandıkların', ...s.chests.map((slot, index) => slot ? h('div', { class: 'quest-row' }, h('div', { class: 'quest-info' }, h('b', null, `${slot.type.toLocaleUpperCase('tr-TR')} sandığı`), h('small', null, chestReady(slot, t) ? 'Açılmaya hazır' : fmtDur(Math.ceil((slot.readyAt - t) / 1000)))), action(chestReady(slot, t) ? 'Aç' : 'Bekle', () => {
          const r = update(x => openChest(x, index, mulberry32((Date.now() ^ index) >>> 0), now()));
          if (r.ok && r.loot) shell.reward({ title: 'Sandık açıldı!', lines: [{ icon: 'gold', label: 'Altın', n: r.loot.gold }, { icon: 'gem', label: 'Mücevher', n: r.loot.gems }, { icon: 'essence', label: 'Öz', n: r.loot.essence }], cards: r.loot.cards });
          else shell.toast(r.reason ?? 'Sandık açılamadı.', 'warn');
        }, 'secondary', !chestReady(slot, t))) : h('div', { class: 'quest-row empty-slot' }, 'Boş sandık yuvası'))),
        panel('Günlük görevler', ...s.quests.list.map(q => {
          const def = B.quests.find(x => x.id === q.id); if (!def) return null;
          const done = q.progress >= def.goal;
          return h('div', { class: 'quest-row' }, h('div', { class: 'quest-info' }, h('b', null, def.name), h('small', null, `${def.desc} • ${Math.min(q.progress, def.goal)}/${def.goal}`), h('div', { class: 'quest-progress' }, h('i', { style: `width:${Math.min(100, q.progress / def.goal * 100)}%` }))), q.claimed ? h('span', { class: 'pill pill-green' }, 'Alındı') : action('Ödülü al', () => {
            const r = update(x => claimQuest(x, q.id, now()));
            if (r.ok) shell.toast('Görev ödülü alındı.', 'ok'); else shell.toast(r.reason ?? 'Henüz tamamlanmadı.', 'warn');
          }, 'primary', !done));
        }).filter(Boolean)),
      );
    };
    render(); const off = subscribe(render); return off;
  });
}
