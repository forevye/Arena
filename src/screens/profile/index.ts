// PROFİL ekranı (Dark Fantasy). Sekme kimliği 'profile'; ayrıca 'settings' ve 'profileEdit' pencerelerini kaydeder.
// Gösterilenler: avatar + arma, ad, etiket, seviye/XP, kupa, bölge, savaş istatistikleri, başarımlar.
import { shell } from '../../app/shell';
import { getSave, subscribe } from '../../app/store';
import { sfx } from '../../app/audio';
import { h } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { fmtNum, pct } from '../../ui/format';
import { EMBLEM_COUNT, avatarUrl, getEmblemUrl } from '../../art';
import { nextRegion, regionOf } from '../../../shared/rules/cards';
import { achievementRows, emblemIndexFor, levelProgress, resolveAvatarId, statRows } from './model';
import { openProfileEdit } from './edit';
import { openSettings } from './settings';
import { copyText, sxAvatar, sxBar, sxBtn, sxChip, sxHeader, sxPanelWith, sxStatTile, sxTag } from './sx';
import { net } from '../../net';
import type { Neighbor } from '../../../server/api-types';

function hero(): HTMLElement {
  const s = getSave(); const lv = levelProgress(s);
  const avatar = sxAvatar(avatarUrl(resolveAvatarId(s.profile.avatar)), {
    size: 88, level: s.profile.level, emblem: getEmblemUrl(emblemIndexFor(s.profile.tag, EMBLEM_COUNT)), alt: 'Avatar',
  });
  const avatarBtn = h('button', { class: 'sx-avatar-btn', type: 'button', 'aria-label': 'Avatarı ve adı düzenle' }, avatar);
  avatarBtn.addEventListener('click', () => { sfx('tap'); openProfileEdit(); });

  const tag = '#' + s.profile.tag;
  const tagRow = h('div', { class: 'sx-tagrow' }, h('code', { class: 'sx-tagcode' }, tag),
    sxBtn(null, { icon: 'copy', tone: 'ghost', small: true, label: 'Oyuncu etiketini kopyala', onClick: () => { void copyText(s.profile.tag).then(ok => shell.toast(ok ? 'Oyuncu etiketi kopyalandı.' : 'Kopyalanamadı.', ok ? 'ok' : 'warn')); } }));

  const region = regionOf(s.res.trophies);
  const next = nextRegion(s.res.trophies);
  const regionLine = h('div', { class: 'sx-region' }, icon('castle'), h('div', { class: 'sx-grow' }, h('b', null, region.name),
    h('small', null, next ? `Sonraki bölge için ${fmtNum(next.minTrophies - s.res.trophies)} kupa` : 'En yüksek bölgedesin')));

  return h('section', { class: 'sx-hero' },
    h('div', { class: 'sx-hero-top' }, avatarBtn,
      h('div', { class: 'sx-hero-info' }, h('h2', { class: 'sx-hero-name' + (s.profile.name.length > 11 ? ' sx-hero-name--long' : '') }, s.profile.name), tagRow)),
    h('div', { class: 'sx-xp' }, h('span', { class: 'sx-xp-l' }, 'Seviye ' + lv.level), sxBar(lv.frac, lv.max ? 'MAKS' : `XP ${fmtNum(lv.xp)}/${fmtNum(lv.need)}`)),
    h('div', { class: 'sx-chips' }, sxChip('trophy', fmtNum(s.res.trophies), 'Kupa'), sxChip('crown', fmtNum(s.res.bestTrophies), 'En iyi kupa'),
      sxChip('gold', fmtNum(s.res.gold), 'Altın'), sxChip('gem', fmtNum(s.res.gems), 'Mücevher'), sxChip('essence', fmtNum(s.res.essence), 'Öz')),
    regionLine);
}

function statsPanel(): HTMLElement {
  const rows = statRows(getSave());
  const fmt = (r: { value: number; kind?: 'pct' }): string => (r.kind === 'pct' ? pct(r.value) : fmtNum(r.value));
  const top = rows.slice(0, 3); const rest = rows.slice(3);
  return sxPanelWith({ title: 'Savaş İstatistikleri' },
    h('div', { class: 'sx-stat-grid' }, ...top.map(r => sxStatTile(r.icon, r.label, fmt(r)))),
    h('div', { class: 'sx-list sx-list--tight' }, ...rest.map(r => h('div', { class: 'sx-kv' }, h('span', { class: 'sx-kv-l' }, icon(r.icon), r.label), h('b', { class: 'num' }, fmt(r))))));
}


function onlinePanel(): HTMLElement {
  const host = h('div', { class: 'sx-online' });
  const status = h('p', { class: 'sx-line-sub' }, net.hasSession() ? 'Oturum açık. Kayıtlı oyuncu komşularını yükleyebilirsin.' : 'Hesabını bağlayarak kayıtlı oyuncu komşularını görebilirsin.');
  const list = h('div', { class: 'sx-list sx-list--tight' });
  const controls = h('div', { class: 'sx-btnrow' });
  const panel = sxPanelWith({ title: 'Çevrimiçi oyuncular', aside: net.hasSession() ? 'BAĞLI' : 'HESAP GEREKLİ' }, host);
  const panelAside = panel.querySelector<HTMLElement>('.sx-panel-aside');
  const paintNeighbors = (rows: Neighbor[]): void => {
    list.replaceChildren();
    if (!rows.length) { list.appendChild(h('p', { class: 'sx-line-sub' }, 'Yakınında kayıtlı oyuncu bulunamadı.')); return; }
    for (const p of rows) {
      list.appendChild(h('div', { class: 'sx-online-player' },
        h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, p.name),
          h('small', { class: 'sx-line-sub' }, `Seviye ${p.level} · ${fmtNum(p.trophies)} kupa · (${p.gx}, ${p.gy}) · ${p.distance} parsel`)),
        p.locked ? sxTag('MEŞGUL', 'soon') : p.protectedLeftMs > 0 ? sxTag('KORUMADA', 'soon') : sxTag('KAYITLI', 'demo')));
    }
  };
  const load = async (): Promise<void> => {
    status.textContent = 'Komşular sunucudan yükleniyor…';
    const result = await net.neighbors(6);
    if (!result.ok) { status.textContent = result.error; shell.toast(result.error, 'warn'); return; }
    status.textContent = `${result.neighbors.length} kayıtlı oyuncu bulundu · Sunucu konumu (${result.me.gx}, ${result.me.gy})`;
    paintNeighbors(result.neighbors);
    void net.reportStats(getSave().profile.level, getSave().res.trophies);
  };
  const openAuth = (mode: 'register' | 'login'): void => {
    const name = h('input', { class: 'sx-online-input', type: 'text', autocomplete: 'username', maxlength: '20', placeholder: 'Oyuncu adı' }) as HTMLInputElement;
    const password = h('input', { class: 'sx-online-input', type: 'password', autocomplete: mode === 'register' ? 'new-password' : 'current-password', maxlength: '128', placeholder: 'Parola (en az 8 karakter)' }) as HTMLInputElement;
    const body = h('div', { class: 'sx-online-form' }, h('label', null, 'Oyuncu adı'), name, h('label', null, 'Parola'), password,
      h('p', { class: 'sx-line-sub' }, mode === 'register' ? 'Bu hesap Cloudflare sunucusunda oluşturulur. Parolanı kimseyle paylaşma.' : 'Mevcut Arena hesabınla giriş yap.'));
    shell.sheet({ title: mode === 'register' ? 'Çevrimiçi hesap oluştur' : 'Oyuncu hesabına giriş', body, cls: 'sx-online-sheet', actions: [{
      label: mode === 'register' ? 'Hesap oluştur' : 'Giriş yap', kind: 'yellow',
      onClick: async () => {
        const n = name.value.trim(), pw = password.value;
        if (!n || !pw) { shell.toast('Oyuncu adı ve parola gerekli.', 'warn'); return; }
        const r = mode === 'register' ? await net.register(n, pw) : await net.login(n, pw);
        if (!r.ok) { shell.toast(r.error, 'warn'); return; }
        void net.reportStats(getSave().profile.level, getSave().res.trophies);
        shell.toast(`Sunucu hesabı hazır: ${r.account.name}`, 'ok');
        showConnected();
        await load();
      },
    }] });
  };
  const showConnected = (): void => {
    if (panelAside) panelAside.textContent = 'BAĞLI';
    controls.replaceChildren(
      sxBtn('Komşuları yükle', { tone: 'gold', icon: 'refresh', small: true, onClick: () => { void load(); } }),
      sxBtn('Çıkış yap', { tone: 'ghost', icon: 'back', small: true, onClick: async () => {
        await net.logout(); status.textContent = 'Oturum kapatıldı.'; list.replaceChildren();
        if (panelAside) panelAside.textContent = 'HESAP GEREKLİ';
        showDisconnected();
      } }),
    );
  };
  const showDisconnected = (): void => {
    controls.replaceChildren(
      sxBtn('Hesap oluştur', { tone: 'gold', icon: 'plus', small: true, onClick: () => openAuth('register') }),
      sxBtn('Giriş yap', { tone: 'ghost', icon: 'friends', small: true, onClick: () => openAuth('login') }),
    );
  };
  if (net.hasSession()) showConnected(); else showDisconnected();
  host.append(status, controls, list);
  return panel;
}

function achievementsPanel(): HTMLElement {
  const rows = achievementRows(getSave());
  const done = rows.filter(r => r.done).length;
  return sxPanelWith({ title: 'Başarımlar', aside: `${done}/${rows.length}` }, h('div', { class: 'sx-list' }, ...rows.map(r =>
    h('div', { class: `sx-ach ${r.done ? 'is-done' : ''}` },
      h('span', { class: 'sx-ach-ic' }, icon(r.done ? 'achievement' : 'lock')),
      h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, r.name), h('small', { class: 'sx-line-sub' }, r.desc),
        r.done ? null : sxBar(r.frac, `${fmtNum(r.value)}/${fmtNum(r.goal)}`, 'violet')),
      r.done ? sxTag('TAMAM', 'ok') : h('span', { class: 'sx-chip sx-chip--sm', title: 'Ödül' }, icon('gem'), h('b', { class: 'num' }, '+' + fmtNum(r.gems)))))));
}

export function register(): void {
  shell.registerOpener('settings', () => openSettings());
  shell.registerOpener('profileEdit', () => openProfileEdit());
  shell.register('profile', root => {
    const sc = h('div', { class: 'sx sx-profile scroll' });
    root.appendChild(sc);
    const render = (): void => {
      sc.classList.toggle('sx--calm', getSave().settings.reducedMotion);
      sc.replaceChildren(
        sxHeader('OYUNCU', 'Profil', sxBtn(null, { icon: 'gear', tone: 'ghost', label: 'Ayarlar', onClick: openSettings })),
        hero(), onlinePanel(), statsPanel(), achievementsPanel(),
        h('div', { class: 'sx-btnrow' }, sxBtn('Profili Düzenle', { tone: 'violet', icon: 'edit', onClick: openProfileEdit }), sxBtn('Ayarlar', { tone: 'ghost', icon: 'gear', onClick: openSettings })),
      );
    };
    render();
    return subscribe(render);
  });
}
