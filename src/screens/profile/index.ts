import { shell } from '../../app/shell';
import { getSave, subscribe, update, exportSave, importSave, resetSave } from '../../app/store';
import { cloudStatus, onCloudStatus, syncNow } from '../../app/cloud';
import { ANIMALS } from '../../../shared/rules/data';
import { getCardArtUrl } from '../../art';
import { h } from '../../ui/dom';
import { action, currencyRow, page, panel, stat } from '../common';
import { xpForNext } from '../../../shared/rules/progress';

export function register(): void {
  shell.register('profile', root => {
    const sc = page(root, 'OYUNCU', 'Profil', 'İlerleme ve kayıt ayarlarını yönet.');
    const render = (): void => {
      const s = getSave(); const cloud = cloudStatus();
      const name = h('input', { class: 'profile-name-input', value: s.profile.name, maxlength: '16', placeholder: 'Oyuncu adı' }) as HTMLInputElement;
      name.addEventListener('change', () => {
        const value = name.value.trim().slice(0, 16);
        if (!value) { name.value = s.profile.name; return; }
        update(x => { x.profile.name = value; }); shell.toast('Oyuncu adı kaydedildi.', 'ok');
      });
      const status = h('div', { class: `cloud-state ${cloud.state}` }, h('b', null, cloud.state === 'synced' ? 'Bulut bağlı' : cloud.state === 'syncing' ? 'Eşitleniyor' : cloud.state === 'offline' ? 'Çevrimdışı' : 'Yerel kayıt'), h('small', null, cloud.message));
      sc.replaceChildren(
        currencyRow(),
        h('div', { class: 'profile-hero' }, h('div', { class: 'profile-avatar' }, h('img', { src: getCardArtUrl(s.profile.avatar), alt: '' })), h('div', { class: 'profile-hero-info' }, h('span', { class: 'eyebrow' }, `OYUNCU SEVİYE ${s.profile.level}`), name, h('small', null, `#${s.profile.tag}`))),
        h('div', { class: 'stat-grid' }, stat('Kupa', s.res.trophies), stat('En iyi kupa', s.res.bestTrophies), stat('XP', `${s.profile.xp}/${xpForNext(s.profile.level)}`), stat('Maç', s.stats.battles), stat('Zafer', s.stats.wins), stat('Kart kullanımı', s.stats.cardsPlayed)),
        panel('Avatar seç', h('div', { class: 'avatar-picker' }, ...ANIMALS.filter(a => (s.cards[a.id]?.lv ?? 0) > 0).map(a => {
          const b = h('button', { class: `avatar-option ${s.profile.avatar === a.id ? 'on' : ''}`, type: 'button' }, h('img', { src: getCardArtUrl(a.id), alt: a.name }), h('small', null, a.name));
          b.addEventListener('click', () => update(x => { x.profile.avatar = a.id; })); return b;
        }))),
        panel('Cloudflare kayıt eşitlemesi', status, h('small', { class: 'muted-text' }, `Oyuncu cihaz kimliği: ${cloud.playerId.slice(0, 8)}…`), action('Şimdi eşitle', () => { void syncNow().then(ok => shell.toast(ok ? 'Bulut kaydı güncel.' : 'Bulut bağlantısı kurulamadı; yerel kayıt korunuyor.', ok ? 'ok' : 'warn')); }, 'primary')),
        panel('Kayıt yedeği', action('Yedeği indir (JSON)', () => {
          const blob = new Blob([exportSave()], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'arena-kayit-yedegi.json'; a.click(); URL.revokeObjectURL(url);
        }, 'secondary'), (() => {
          const inp = h('input', { type: 'file', accept: 'application/json,.json', class: 'file-input' }) as HTMLInputElement;
          inp.addEventListener('change', () => {
            const f = inp.files?.[0]; if (!f) return;
            const reader = new FileReader(); reader.onload = () => {
              const r = importSave(String(reader.result ?? ''));
              shell.toast(r.ok ? 'Yedek yüklendi.' : r.reason ?? 'Yedek yüklenemedi.', r.ok ? 'ok' : 'err');
            }; reader.readAsText(f);
          });
          return h('label', { class: 'arena-button secondary file-label' }, 'Yedek yükle', inp);
        })()),
        panel('Ayarlar', h('label', { class: 'setting-row' }, h('span', null, 'Ses efektleri'), h('input', { type: 'checkbox', checked: s.settings.sound, onchange: (e: Event) => update(x => { x.settings.sound = (e.target as HTMLInputElement).checked; }) })), h('label', { class: 'setting-row' }, h('span', null, 'Titreşim'), h('input', { type: 'checkbox', checked: s.settings.vibrate, onchange: (e: Event) => update(x => { x.settings.vibrate = (e.target as HTMLInputElement).checked; }) }))),
        panel('Kayıt sıfırlama', h('small', { class: 'warning-text' }, 'Bu işlem bu cihazdaki ilerlemeyi siler. Önce yedek indirmen önerilir.'), action('Oyunu sıfırla', () => {
          void shell.confirm({ title: 'İlerleme sıfırlansın mı?', text: 'Bu cihazdaki Arena ilerlemesi sıfırlanacak.', yes: 'Sıfırla', danger: true }).then(ok => { if (ok) { resetSave(); shell.toast('Yeni oyun başlatıldı.', 'ok'); } });
        }, 'danger')),
      );
    };
    render(); const off1 = subscribe(render); const off2 = onCloudStatus(render); return () => { off1(); off2(); };
  });
}
