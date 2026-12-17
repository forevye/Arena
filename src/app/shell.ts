// Uygulama kabuğu: üst bar, 5 ana gezinme öğesi (Üs · Birlikler · Savaş · Klan · Mağaza), ekran bağlama, pencere/alt sayfa/bildirim katmanları, tam ekran katmanı.
import { h, clear, type Child } from '../ui/dom';
import { btn, chip, icon, bar, setBar, type BtnKind, type IconName } from '../ui/widgets';
import { avatarUrl } from '../art';
import { getSave, now, subscribe, tick } from './store';
import { onTick, startTicker } from './ticker';
import { sfx, unlock, haptic } from './audio';
import { fmtNum } from '../ui/format';
import { xpForNext, chestReady, freeChestReady, dailyStatus, upgradeCheck, stored, CARDS, owns } from '../../shared/rules';
import { CARD_MAP, B } from '../../shared/rules/data';

export type TabId = 'farm' | 'battle' | 'cards' | 'clan' | 'profile' | 'world';
export type Unmount = () => void;
export type ScreenMount = (root: HTMLElement) => Unmount | void;

/**
 * Alt gezinme: en çok 5 ana öğe. İkincil ekranlar bunların içine alınmıştır:
 *  - Harita ('world') Savaş'ın parçasıdır (Savaş ekranındaki kısayoldan açılır, Savaş sekmesi vurgulu kalır).
 *  - Profil ('profile') üstteki oyuncu rozetine dokunarak açılır.
 *  - Mağaza bir ekran değil bir eylemdir: Üs'te mağaza penceresini açar (`farmShop`).
 */
type NavItem = { kind: 'tab'; id: TabId; label: string; icon: IconName } | { kind: 'action'; opener: string; label: string; icon: IconName };
const NAV: NavItem[] = [
  { kind: 'tab', id: 'farm', label: 'Üs', icon: 'tab-farm' },
  { kind: 'tab', id: 'cards', label: 'Birlikler', icon: 'tab-cards' },
  { kind: 'tab', id: 'battle', label: 'Savaş', icon: 'tab-battle' },
  { kind: 'tab', id: 'clan', label: 'Klan', icon: 'tab-clan' },
  { kind: 'action', opener: 'farmShop', label: 'Mağaza', icon: 'shop' },
];
/** Hangi gezinme öğesinin vurgulanacağı: Harita Savaş'a, Profil hiçbirine bağlıdır. */
export const navTabOf = (tab: TabId): TabId | null => (tab === 'world' ? 'battle' : tab === 'profile' ? null : tab);

const screens = new Map<TabId, ScreenMount>();
const openers = new Map<string, (arg?: any) => unknown>();
let current: TabId | null = null;
let unmount: Unmount | null = null;
let els!: { phone: HTMLElement; top: HTMLElement; stage: HTMLElement; tabs: HTMLElement; full: HTMLElement; over: HTMLElement; toasts: HTMLElement };
let tabBtns = new Map<TabId, HTMLElement>();
/** Ekranın istediği üst/alt çubuk durumu; tam ekran katmanı kapanınca bu duruma dönülür. */
let chromePref = { top: true, tabs: true };
let top!: { avatar: HTMLImageElement; lvl: HTMLElement; name: HTMLElement; xp: HTMLElement; gold: ReturnType<typeof chip>; gems: ReturnType<typeof chip> };
const overlayStack: { close: () => void; closable: boolean }[] = [];

export interface ModalAction { label: string; kind?: BtnKind; sub?: string; onClick?: () => boolean | void | Promise<boolean | void>; }
export interface ModalOpts { title?: string; body: Child; actions?: ModalAction[]; closable?: boolean; onClose?: () => void; cls?: string; }
export interface Handle { close(): void; el: HTMLElement; body: HTMLElement; }

function pushOverlay(backdrop: HTMLElement, closable: boolean, onClose?: () => void): Handle & { backdrop: HTMLElement } {
  els.over.appendChild(backdrop);
  let closed = false;
  const entry = {
    closable,
    close: () => {
      if (closed) return; closed = true;
      const i = overlayStack.indexOf(entry); if (i >= 0) overlayStack.splice(i, 1);
      backdrop.remove(); onClose?.();
    },
  };
  overlayStack.push(entry);
  if (closable) backdrop.addEventListener('pointerdown', e => { if (e.target === backdrop) entry.close(); });
  return { close: entry.close, el: backdrop, body: backdrop, backdrop };
}

function buildActions(actions: ModalAction[] | undefined, close: () => void): HTMLElement | null {
  if (!actions?.length) return null;
  return h('div', { class: 'modal-actions' }, ...actions.map(a => btn(a.label, {
    kind: a.kind ?? 'green', sub: a.sub,
    onClick: async () => { const r = await a.onClick?.(); if (r !== false) close(); },
  })));
}

export const shell = {
  get el() { return els; },
  get current(): TabId | null { return current; },

  register(tab: TabId, mount: ScreenMount): void { screens.set(tab, mount); tabBtns.get(tab)?.classList.remove('hidden'); },
  /** Diğer modüllerin açacağı pencereler (ad → işlev). Kayıtsız ad sessizce uyarı verir. */
  registerOpener(name: string, fn: (arg?: any) => unknown): void { openers.set(name, fn); },
  open(name: string, arg?: unknown): unknown {
    const fn = openers.get(name);
    if (!fn) { console.warn('Kayıtsız pencere:', name); shell.toast('Bu bölüm yakında!', 'warn'); return undefined; }
    return fn(arg);
  },
  hasOpener: (name: string): boolean => openers.has(name),

  goto(tab: TabId): void {
    if (current === tab) return;
    unmount?.(); unmount = null;
    clear(els.stage);
    current = tab;
    chromePref = { top: true, tabs: true };      // her ekran varsayılan çubuklarla başlar; gerekirse kendisi gizler
    applyChrome();
    const root = h('div', { class: 'screen', dataset: { screen: tab } });
    els.stage.appendChild(root);
    const m = screens.get(tab);
    if (m) { try { unmount = m(root) ?? null; } catch (e) { console.error(e); root.appendChild(h('div', { class: 'center', style: 'padding:30px;color:#fff' }, 'Bu ekran yüklenemedi.')); } }
    const lit = navTabOf(tab);
    for (const [id, b] of tabBtns) b.classList.toggle('on', id === lit);
    refreshBadges();
  },

  setChrome(v: { top?: boolean; tabs?: boolean }): void {
    if (v.top != null) chromePref.top = v.top;
    if (v.tabs != null) chromePref.tabs = v.tabs;
    applyChrome();
  },

  toast(text: string, kind: 'info' | 'ok' | 'warn' | 'err' = 'info', ms = 2200): void {
    const t = h('div', { class: 'toast ' + (kind === 'info' ? '' : kind) }, text);
    els.toasts.appendChild(t);
    while (els.toasts.children.length > 3) els.toasts.firstElementChild?.remove();
    if (kind === 'err') sfx('error');
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, ms);
  },

  modal(o: ModalOpts): Handle {
    const body = h('div', { class: 'panel-body' }, o.body, null);
    const panelEl = h('div', { class: 'panel' }, body);
    const wrap = h('div', { class: 'modal ' + (o.cls ?? '') });
    const bd = h('div', { class: 'backdrop' }, wrap);
    const hd = pushOverlay(bd, o.closable !== false, o.onClose);
    if (o.title) wrap.appendChild(h('div', { class: 'modal-title banner txt-outline-sm' }, o.title));
    wrap.appendChild(panelEl);
    const acts = buildActions(o.actions, hd.close);
    if (acts) body.appendChild(acts);
    if (o.closable !== false) wrap.appendChild(btn(icon('close'), { kind: 'red', size: 'sm', round: true, class: 'close-x', onClick: hd.close }));
    return { close: hd.close, el: wrap, body };
  },

  sheet(o: ModalOpts): Handle {
    const body = h('div', { class: 'panel-body' }, o.body);
    const wrap = h('div', { class: 'sheet ' + (o.cls ?? '') }, h('div', { class: 'panel' },
      o.title ? h('div', { class: 'row', style: 'justify-content:space-between;padding:2px 6px 6px' }, h('b', { class: 'txt-outline', style: 'font-size:1.2rem' }, o.title), btn(icon('close'), { kind: 'red', size: 'sm', round: true, onClick: () => hd.close() })) : null,
      body));
    const bd = h('div', { class: 'backdrop bottom' }, wrap);
    const hd = pushOverlay(bd, o.closable !== false, o.onClose);
    const acts = buildActions(o.actions, hd.close);
    if (acts) body.appendChild(acts);
    return { close: hd.close, el: wrap, body };
  },

  confirm(o: { title?: string; text: string; yes?: string; no?: string; danger?: boolean }): Promise<boolean> {
    return new Promise(res => {
      let answered = false;
      const done = (v: boolean) => () => { answered = true; res(v); };
      shell.modal({
        title: o.title ?? 'Emin misin?', body: h('p', { class: 'center', style: 'margin:6px 0;font-weight:700' }, o.text),
        actions: [{ label: o.no ?? 'Vazgeç', kind: 'wood', onClick: done(false) }, { label: o.yes ?? 'Evet', kind: o.danger ? 'red' : 'green', onClick: done(true) }],
        onClose: () => { if (!answered) res(false); },
      });
    });
  },

  /** Ödül penceresi: kaynak satırları ve yeni kartlar. */
  reward(o: { title?: string; lines: { icon: IconName; label: string; n: number }[]; cards?: { id: string; n: number; isNew?: boolean }[]; button?: string }): Promise<void> {
    return new Promise(res => {
      const grid = h('div', { class: 'col center', style: 'align-items:center;gap:10px' },
        ...o.lines.filter(l => l.n !== 0).map((l, i) => h('div', { class: 'row', style: `font-size:1.3rem;font-weight:800;animation:pop .35s ${i * 0.12}s var(--ease-pop) backwards` }, icon(l.icon, 'icon-lg'), h('span', { class: 'num' }, (l.n > 0 ? '+' : '') + fmtNum(l.n)), h('span', { class: 'small muted' }, l.label))),
        ...(o.cards ?? []).map(c => h('div', { class: 'row', style: 'font-weight:800' }, h('span', null, `${CARD_MAP[c.id].name} ×${c.n}`), c.isNew ? h('span', { class: 'pill pill-green' }, 'YENİ') : null)));
      sfx('gem');
      shell.modal({ title: o.title ?? 'Ödül!', body: grid, closable: false, actions: [{ label: o.button ?? 'Harika!', kind: 'yellow', onClick: () => res() }] });
    });
  },

  /** Tam ekran katmanı (savaş, sonuç): üst bar ve sekmeler gizlenir. */
  fullscreen(content: HTMLElement): { close(): void } {
    els.full.appendChild(content);
    applyChrome();
    return { close: () => { content.remove(); applyChrome(); } };
  },

  closeTopOverlay(): boolean {
    const t = [...overlayStack].reverse().find(o => o.closable);
    if (!t) return false;
    t.close(); return true;
  },
  refreshTop,
  refreshBadges,
};

/** Çubuklar: tam ekran katmanı doluyken ikisi de gizli; aksi hâlde ekranın tercihi geçerli. */
function applyChrome(): void {
  const covered = els.full.children.length > 0;
  els.top.classList.toggle('hidden', covered || !chromePref.top);
  els.tabs.classList.toggle('hidden', covered || !chromePref.tabs);
}

function refreshTop(): void {
  const s = getSave();
  const url = avatarUrl(s.profile.avatar);
  if (top.avatar.getAttribute('src') !== url) top.avatar.src = url;
  top.lvl.textContent = String(s.profile.level);
  top.name.textContent = s.profile.name;
  const need = xpForNext(s.profile.level);
  setBar(top.xp, s.profile.xp / need);
  top.gold.set(s.res.gold); top.gems.set(s.res.gems);
}

/** Sekme üstündeki kırmızı noktalar */
function refreshBadges(): void {
  const s = getSave(), t = now();
  const b: Record<TabId, boolean> = { farm: false, battle: false, cards: false, clan: false, profile: false, world: false };
  b.farm = s.farm.buildings.some(x => (x.kind === 'goldfield' || x.kind === 'lab') && x.level >= 1 && stored(x, t) >= 40);
  // Günlük/ücretsiz sandık ve görev ödülleri artık Klan > Görevler sekmesinde.
  b.clan = s.chests.some(c => !!c && chestReady(c, t)) || freeChestReady(s, t) || dailyStatus(s, t).canClaim
    || s.quests.list.some(q => !q.claimed && q.progress >= (B.quests.find(d => d.id === q.id)?.goal ?? Infinity));
  b.cards = CARDS.some(c => owns(s, c.id) && upgradeCheck(s, c.id).ok);
  for (const [id, el] of tabBtns) {
    const has = el.querySelector('.dot');
    if (b[id] && !has) el.appendChild(h('span', { class: 'dot' }));
    else if (!b[id] && has) has.remove();
  }
}

export function initShell(root: HTMLElement): void {
  clear(root);
  const g = (cls: string, id: string) => h('div', { class: cls, id });
  const topbar = h('header', { class: 'topbar', id: 'topbar' });
  const avatarImg = h('img', { alt: '', draggable: 'false' });
  const lvl = h('span', { class: 'lvl' }, '1');
  const nameEl = h('b', { class: 'ellipsis' }, '');
  const xp = bar(0, '', 'blue');
  top = { avatar: avatarImg, lvl, name: nameEl, xp, gold: chip('gold', 0), gems: chip('gem', 0) };
  const av = h('div', { class: 'avatar', role: 'button', 'aria-label': 'Profil' }, avatarImg, lvl);
  av.addEventListener('click', () => { sfx('tap'); shell.goto('profile'); });
  topbar.append(av, h('div', { class: 'who' }, nameEl, xp), top.gold, top.gems);

  const stage = h('main', { class: 'stage', id: 'stage' });
  const tabs = h('nav', { class: 'tabbar', id: 'tabbar' });
  tabBtns = new Map();
  for (const t of NAV) {
    const b = h('button', { class: 'tab', type: 'button', 'aria-label': t.label }, icon(t.icon), h('span', null, t.label));
    if (t.kind === 'tab') {
      b.addEventListener('click', () => {
        sfx('tap'); haptic(8);
        // Üs'teyken "Üs"e tekrar dokunmak kamerayı üsse döndürür.
        if (t.id === 'farm' && current === 'farm') { if (shell.hasOpener('farmHome')) shell.open('farmHome'); return; }
        shell.goto(t.id);
      });
      tabBtns.set(t.id, b);
    } else {
      b.addEventListener('click', () => { sfx('tap'); haptic(8); shell.open(t.opener); });
    }
    tabs.appendChild(b);
  }
  const phone = h('div', { class: 'phone', id: 'phone' }, topbar, stage, tabs, g('layer', 'layer-fullscreen'), g('layer', 'layer-overlay'), g('toasts', 'toasts'));
  root.append(h('div', { class: 'app' }, phone), h('div', { class: 'rotate-hint' }, h('div', { style: 'font-size:3rem' }, '📱'), 'Telefonu dikey tut'));
  els = { phone, top: topbar, stage, tabs, full: phone.querySelector('#layer-fullscreen')!, over: phone.querySelector('#layer-overlay')!, toasts: phone.querySelector('#toasts')! };

  subscribe(refreshTop); subscribe(refreshBadges);
  onTick(refreshBadges);
  startTicker(tick);
  refreshTop();
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shell.closeTopOverlay(); });
}
