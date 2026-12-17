// KLAN ekranı — Karanlık Klan Salonu (Dark Fantasy). Sekme kimliği 'clan'.
// DÜRÜSTLÜK: gerçek klan/üye/sohbet sunucusu YOK. SALON/ÜYELER/SOHBET sekmeleri açıkça "ÖNİZLEME"dir; örnek satırlar "ÖRNEK" etiketlidir.
// Bu cihazda gerçekten çalışanlar: kart isteği (yerel kayıt, bağış gelmez), yerel sohbet notları ve GÖREVLER sekmesi.
import { shell, type Handle } from '../../app/shell';
import { getSave, now, subscribe, update } from '../../app/store';
import { sfx } from '../../app/audio';
import { h } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { fmtAgo, fmtClockTime, fmtNum } from '../../ui/format';
import { avatarUrl, getCardArtUrl, getEmblemUrl } from '../../art';
import { CARD_MAP, RARITIES } from '../../../shared/rules/data';
import { resolveAvatarId } from '../profile/model';
import { sxAvatar, sxBtn, sxChip, sxCountdown, sxEmpty, sxHeader, sxNote, sxPanel, sxPanelWith, sxSheetHeader, sxTabs, sxTag } from '../profile/sx';
import {
  CHAT_MAX_LEN, RANKS, SAMPLE_CLAN, SAMPLE_EVENTS, SAMPLE_MEMBERS, cancelRequest, clearChat, hallStatus, rankDef, requestInfo,
  requestableCards, rewardsPending, sampleClanStats, sendChat, setRequest,
} from './model';
import { rewardsView } from './rewards';

type ClanTab = 'salon' | 'members' | 'chat' | 'tasks';
interface View { el: HTMLElement; refresh(): void }

/** Klan/sohbet bölümleri iptal: kod duruyor, yalnız gizli. */
const CLAN_ENABLED: boolean = false;

/** Oturum boyunca son seçilen sekme (ödül beklemiyorsa buradan devam edilir). */
let lastTab: ClanTab | null = null;

const demoNote = (): HTMLElement => sxNote('demo', h('b', null, 'ÖNİZLEME • '), 'Bu bölüm şimdilik örnek görünümdür. Gerçek klan, üyeler ve sohbet sunucu eklenince gelecek.');

/* ───────────── SALON ───────────── */

function clanCard(): HTMLElement {
  const st = sampleClanStats();
  return h('section', { class: 'sx-clancard' },
    h('div', { class: 'sx-clancard-top' },
      h('div', { class: 'sx-emblem-frame' }, h('img', { src: getEmblemUrl(SAMPLE_CLAN.emblem), alt: 'Klan amblemi', draggable: 'false' })),
      h('div', { class: 'sx-grow' },
        h('div', { class: 'sx-clancard-name' }, h('b', null, SAMPLE_CLAN.name), sxTag('ÖRNEK')),
        h('div', { class: 'sx-chips' }, sxChip('friends', `${st.members}/${st.capacity}`, 'Üye'), sxChip('trophy', fmtNum(st.trophies), 'Klan kupası')))),
    sxBtn('Dostluk Savaşı', { tone: 'ghost', block: true, icon: 'sword', disabled: true, sub: 'Yakında • sunucu gerekir' }));
}

function hallNote(): HTMLElement | null {
  const hs = hallStatus(getSave());
  if (hs.state === 'ready') return null;
  if (hs.state === 'building') return sxNote('info', 'Karanlık Klan Salonu inşa ediliyor. Tamamlanınca klan özellikleri buradan açılacak.');
  return sxNote('info', h('b', null, 'İpucu: '), 'Üssünde ', h('b', null, 'Karanlık Klan Salonu'), ' binasını kur. Klan özellikleri sunucu eklenince bu binadan açılacak.');
}

function reqCard(id: string, level: number): HTMLElement {
  const def = CARD_MAP[id]; const rar = RARITIES[def.rarity];
  return h('div', { class: 'sx-reqcard', style: `--rar:${rar.color}` },
    h('div', { class: 'sx-reqcard-art' }, h('img', { src: getCardArtUrl(id, level), alt: '', draggable: 'false' })),
    h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, def.name), h('small', { class: 'sx-line-sub' }, `${rar.name} • Sv ${level}`)));
}

function openRequestPicker(): void {
  const s = getSave();
  const ids = requestableCards(s);
  let handle: Handle | null = null;
  const grid = ids.length
    ? h('div', { class: 'sx-pick-grid' }, ...ids.map(id => {
      const def = CARD_MAP[id]; const rar = RARITIES[def.rarity];
      const b = h('button', { class: 'sx-pick', type: 'button', style: `--rar:${rar.color}`, 'aria-label': `${def.name}, ${rar.name}` },
        h('img', { src: getCardArtUrl(id, s.cards[id]?.lv), alt: '', draggable: 'false' }), h('b', null, def.name), h('small', null, `Sv ${s.cards[id]?.lv ?? 1}`));
      b.addEventListener('click', () => {
        sfx('tap');
        const r = update(x => setRequest(x, id, now()));
        if (r.ok) { shell.toast('Kart isteğin kaydedildi.', 'ok'); handle?.close(); } else shell.toast(r.reason ?? 'İstek kaydedilemedi.', 'warn');
      });
      return b;
    }))
    : sxEmpty('İstenebilecek kartın yok. Kart topladıkça burada görünür.');
  const body = h('div', { class: 'sx-sheet-body' }, sxSheetHeader('Kart İste', () => handle?.close()),
    h('p', { class: 'sx-hint' }, 'İstemek istediğin birlik veya büyü kartını seç. İstek şimdilik yalnızca bu cihazda saklanır.'), grid);
  handle = shell.sheet({ body, cls: 'sx-sheet' });
}

function requestPanel(rebuild: () => void): HTMLElement {
  const s = getSave(); const t = now();
  const info = requestInfo(s, t);
  const note = h('p', { class: 'sx-hint' }, 'Şimdilik istek yalnızca bu cihazda saklanır; klan sunucusu olmadığı için kimse bağış yapamaz.');
  if (info.state === 'none') {
    return sxPanelWith({ title: 'Birlik İsteği', aside: sxTag('YEREL', 'soon') },
      h('p', { class: 'sx-text' }, 'Klanından bir birlik ya da büyü kartı iste.'), note,
      sxBtn('Kart İste', { tone: 'gold', block: true, icon: 'send', onClick: openRequestPicker }));
  }
  const level = s.cards[info.id]?.lv ?? 1;
  const left = h('b', { class: 'sx-ok' });
  if (info.state === 'active') sxCountdown(left, info.endsAt, { prefix: 'İstek süresi: ', done: 'Süre doldu', onDone: rebuild });
  else left.textContent = 'İstek süresi doldu';
  return sxPanelWith({ title: 'Birlik İsteği', aside: sxTag('YEREL', 'soon') },
    reqCard(info.id, level), h('div', { class: 'sx-req-time' }, icon('clock'), left), note,
    h('div', { class: 'sx-btnrow' },
      sxBtn('Bağış Yap', { tone: 'ghost', icon: 'chest', disabled: true, sub: 'Yakında' }),
      info.state === 'active'
        ? sxBtn('İsteği İptal Et', { tone: 'danger', icon: 'close', onClick: () => { update(x => cancelRequest(x)); shell.toast('İstek iptal edildi.', 'info'); } })
        : sxBtn('Yeni İstek', { tone: 'gold', icon: 'send', onClick: openRequestPicker })));
}

function feedPanel(): HTMLElement {
  const st = getSave().stats;
  const mine = h('div', { class: 'sx-feed' }, icon('sword'),
    h('div', { class: 'sx-grow' }, h('b', null, 'Sen'), h('small', null, st.battles > 0 ? `${fmtNum(st.battles)} savaş • ${fmtNum(st.wins)} zafer` : 'Henüz savaşa girmedin.')), sxTag('SEN', 'self'));
  const rows = SAMPLE_EVENTS.map(e => h('div', { class: 'sx-feed' }, icon(e.icon),
    h('div', { class: 'sx-grow' }, h('span', null, e.text), h('small', null, fmtAgo(e.agoMs))), sxTag('ÖRNEK')));
  return sxPanelWith({ title: 'Etkinlik Akışı', aside: sxTag('ÖRNEK') }, h('div', { class: 'sx-list' }, mine, ...rows));
}

function salonView(): View {
  const el = h('div', { class: 'sx-stack' });
  const refresh = (): void => { el.replaceChildren(...[demoNote(), hallNote(), clanCard(), requestPanel(refresh), feedPanel()].filter((x): x is HTMLElement => x !== null)); };
  refresh();
  return { el, refresh };
}

/* ───────────── ÜYELER ───────────── */

function membersView(): View {
  const st = sampleClanStats();
  const ranks = sxPanel('Rütbeler', h('div', { class: 'sx-list' }, ...RANKS.map(r =>
    h('div', { class: `sx-rank-row sx-rank--${r.id}` }, h('span', { class: 'sx-rank-ic' }, icon(r.icon)), h('div', { class: 'sx-grow' }, h('b', null, r.label), h('small', null, r.desc))))));
  const roster = sxPanelWith({ title: 'Üyeler', aside: `${st.members}/${st.capacity}` }, h('div', { class: 'sx-list' }, ...SAMPLE_MEMBERS.map(m => {
    const r = rankDef(m.rank);
    return h('div', { class: 'sx-member' },
      sxAvatar(avatarUrl(m.troop), { size: 44, ring: m.rank === 'leader' ? 'gold' : m.rank === 'deputy' ? 'violet' : 'iron' }),
      h('div', { class: 'sx-grow' },
        h('div', { class: 'sx-member-top' }, h('b', { class: 'sx-member-name ellipsis' }, m.name), h('span', { class: 'sx-member-tr', title: 'Kupa' }, icon('trophy'), fmtNum(m.trophies))),
        h('div', { class: 'sx-member-meta' }, h('small', { class: `sx-rank-pill sx-rank--${m.rank}` }, icon(r.icon), r.label), sxTag('ÖRNEK'))));
  })));
  const el = h('div', { class: 'sx-stack' }, demoNote(), ranks, roster);
  return { el, refresh: () => { /* statik önizleme */ } };
}

/* ───────────── SOHBET (yalnızca yerel notlar) ───────────── */

function chatView(): View {
  const el = h('div', { class: 'sx-stack' });
  const list = h('div', { class: 'sx-chat-list', role: 'log', 'aria-live': 'polite', 'aria-label': 'Yerel sohbet notları' });
  const input = h('input', { class: 'sx-input', type: 'text', maxlength: String(CHAT_MAX_LEN), placeholder: 'Bir not yaz…', autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Not yaz' }) as HTMLInputElement;
  const counter = h('small', { class: 'sx-counter' }, `0/${CHAT_MAX_LEN}`);
  const syncCounter = (): void => { counter.textContent = `${input.value.length}/${CHAT_MAX_LEN}`; };
  const send = (): void => {
    const r = update(x => sendChat(x, input.value, now()));
    if (!r.ok) { shell.toast(r.reason ?? 'Mesaj gönderilemedi.', 'warn'); return; }
    sfx('ok'); input.value = ''; syncCounter(); input.focus();
  };
  input.addEventListener('input', syncCounter);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });

  let first = true;
  const renderList = (): void => {
    const s = getSave();
    const me = avatarUrl(resolveAvatarId(s.profile.avatar));
    const keep = list.scrollTop; const atEnd = first || list.scrollTop + list.clientHeight >= list.scrollHeight - 8;
    list.replaceChildren(
      h('div', { class: 'sx-chat-sys' }, icon('info'), 'Klan sohbeti sunucu açılınca burada olacak.'),
      ...s.clan.chat.map(m => h('div', { class: 'sx-msg' }, sxAvatar(me, { size: 34 }),
        h('div', { class: 'sx-msg-b' }, h('div', { class: 'sx-msg-h' }, h('b', { class: 'ellipsis' }, s.profile.name), h('small', null, fmtClockTime(m.t))), h('p', { class: 'sx-msg-t' }, m.text)))),
    );
    list.scrollTop = atEnd ? list.scrollHeight : keep;
  };
  const clearBtn = sxBtn('Notları Sil', {
    tone: 'ghost', small: true, icon: 'trash',
    onClick: () => {
      if (!getSave().clan.chat.length) { shell.toast('Silinecek not yok.', 'info'); return; }
      void shell.confirm({ title: 'Notlar silinsin mi?', text: 'Bu cihazdaki yerel sohbet notlarının hepsi silinecek.', yes: 'Sil', danger: true }).then(ok => { if (ok) update(x => clearChat(x)); });
    },
  });
  const panel = sxPanelWith({ title: 'Sohbet', aside: sxTag('YEREL', 'soon') },
    h('p', { class: 'sx-hint' }, h('b', null, 'Şimdilik yalnızca sen görürsün.'), ' Yazdıkların bu cihazda saklanır; klandaki kimseye gitmez.'),
    list,
    h('div', { class: 'sx-composer' }, input, sxBtn(null, { tone: 'gold', icon: 'send', label: 'Gönder', onClick: send })),
    h('div', { class: 'sx-composer-foot' }, h('small', { class: 'sx-muted' }, 'Telefon, adres gibi kişisel bilgi yazma.'), counter, clearBtn));
  el.append(demoNote(), panel);
  renderList(); first = false;
  return { el, refresh: renderList };
}

/* ───────────── Ekran ───────────── */

export function register(): void {
  // Üs ekranındaki eski Görev kısayolu, Klan sekmesini doğrudan GÖREVLER alt görünümünde açar.
  shell.registerOpener('clanTasks', () => { lastTab = 'tasks'; shell.goto('clan'); });
  shell.register('clan', root => {
    const sc = h('div', { class: 'sx sx-clan scroll' });
    root.appendChild(sc);
    // Ödül/görev bekliyorsa (ör. Üs ekranındaki "Görev" kısayolu) doğrudan GÖREVLER sekmesi açılır.
    let tab: ClanTab = !CLAN_ENABLED || rewardsPending(getSave(), now()).total > 0 ? 'tasks' : lastTab ?? 'salon';
    const view = h('div', { class: 'sx-view' });
    let cur: View;
    const show = (): void => {
      cur = tab === 'salon' ? salonView() : tab === 'members' ? membersView() : tab === 'chat' ? chatView() : rewardsView();
      view.replaceChildren(cur.el);
    };
    const tabs = sxTabs<ClanTab>([
      { id: 'salon', label: 'SALON', icon: 'b-clanhouse' }, { id: 'members', label: 'ÜYELER', icon: 'friends' },
      { id: 'chat', label: 'SOHBET', icon: 'chat' }, { id: 'tasks', label: 'GÖREVLER', icon: 'quest' },
    ], tab, id => { tab = id; lastTab = id; show(); sc.scrollTop = 0; });
    const dot = (): void => tabs.setDot('tasks', rewardsPending(getSave(), now()).total > 0);
    sc.append(sxHeader('GÜNLÜK ÖDÜLLER', 'Görevler'), ...(CLAN_ENABLED ? [tabs.el] : []), view);
    show(); dot();
    return subscribe(() => { dot(); cur.refresh(); });
  });
}
