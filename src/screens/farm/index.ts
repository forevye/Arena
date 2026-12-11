import { shell } from '../../app/shell';
import { getSave, now, subscribe, update } from '../../app/store';
import { BUILDINGS, B, BUILDING_MAP } from '../../../shared/rules/data';
import { build, canBuild, collect, findFreeSpot, freeBuilders, levelDef, startUpgrade, stored, upgradeInfo, walletCap } from '../../../shared/rules/farm';
import { fmtNum } from '../../ui/format';
import { getCardArtUrl } from '../../art';
import { action, currencyRow, page, panel, stat } from '../common';
import { h } from '../../ui/dom';

export function register(): void {
  shell.register('farm', root => {
    const sc = page(root, 'MERKEZ', 'Üs', 'Kaynaklarını üret, yapılarını geliştir ve savunmanı güçlendir.');
    const render = (): void => {
      const s = getSave(); sc.replaceChildren(
        h('div', { class: 'farm-hero' }, h('div', { class: 'farm-hero-emoji' }, '🏡'), h('div', null, h('b', null, 'Arena Üssü'), h('p', null, `Seviye ${s.profile.level} • ${freeBuilders(s)} boş inşaatçı`))),
        currencyRow(),
        h('div', { class: 'stat-grid' }, stat('Altın kapasitesi', `${fmtNum(s.res.gold)} / ${fmtNum(walletCap(s))}`), stat('Yapı sayısı', s.farm.buildings.length), stat('Boş inşaatçı', freeBuilders(s))),
        panel('Yapıların', ...s.farm.buildings.map(b => {
          const def = BUILDING_MAP[b.kind];
          const producing = b.kind === 'goldfield' || b.kind === 'lab';
          const amount = producing ? Math.floor(stored(b, now())) : 0;
          const up = b.upgrading ? ` • ${Math.max(0, Math.ceil((b.upgrading.endsAt - now()) / 60000))} dk` : '';
          return h('div', { class: 'building-row' },
            h('div', { class: 'building-icon' }, b.kind === 'barn' ? '🏠' : b.kind === 'goldfield' ? '🌾' : b.kind === 'lab' ? '🔮' : b.kind === 'tower' ? '🗼' : b.kind === 'storage' ? '📦' : '🪵'),
            h('div', { class: 'building-info' }, h('b', null, def.name), h('span', null, b.level < 1 ? 'İnşa ediliyor' : `Seviye ${b.level}${up}`), producing ? h('small', null, `Biriken: ${fmtNum(amount)}`) : null),
            h('div', { class: 'building-actions' },
              producing ? action('Topla', () => {
                const r = update(x => collect(x, b.id, now()));
                if (r.ok) shell.toast(`+${fmtNum(r.gold + r.essence)} kaynak toplandı.`, 'ok'); else shell.toast(r.reason ?? 'Toplanamadı.', 'warn');
              }, 'secondary', amount < 1) : null,
              b.level >= 1 && !b.upgrading ? action('Geliştir', () => {
                const r = update(x => startUpgrade(x, b.id, now()));
                if (r.ok) shell.toast(`${def.name} geliştiriliyor.`, 'ok'); else shell.toast(r.reason ?? 'Geliştirilemedi.', 'warn');
              }, 'primary', !upgradeInfo(s, b.id).ok) : null,
            ),
          );
        })),
        action('＋ Yeni yapı kur', () => openBuild(), 'primary'),
        panel('Üs bilgisi', h('p', { class: 'muted-text' }, 'Yapı üretimi bu cihazda ve sunucu kaydında saklanır. Üretim süresi dolduğunda kaynaklarını toplayabilirsin.')),
      );
    };
    function openBuild(): void {
      const items = BUILDINGS.filter(x => x.id !== 'barn' && x.id !== 'board' && x.id !== 'clanhouse').map(def => {
        const l = levelDef(def.id, 1); const can = canBuild(getSave(), def.id);
        return h('div', { class: 'build-choice' }, h('div', null, h('b', null, def.name), h('small', null, `${l.cost} altın • ${l.time ? Math.ceil(l.time / 60) + ' dk' : 'anında'}`)), action('Kur', () => {
          const s = getSave(); const spot = findFreeSpot(s.farm.buildings, def.id);
          if (!spot) { shell.toast('Üste boş alan kalmadı.', 'warn'); return; }
          const r = update(x => build(x, def.id, spot.x, spot.y, 0, now()));
          if (r.ok) { shell.toast(`${def.name} kuruldu.`, 'ok'); shell.closeTopOverlay(); }
          else shell.toast(r.reason ?? 'Kurulamadı.', 'warn');
        }, 'primary', !can.ok));
      });
      shell.sheet({ title: 'Yapı seç', body: items });
    }
    render(); const off = subscribe(render); return off;
  });
}
