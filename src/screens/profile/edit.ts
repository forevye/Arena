// Profili düzenle penceresi ('profileEdit'): oyuncu adı + avatar (yalnızca kanonik birlik portreleri).
import { shell, type Handle } from '../../app/shell';
import { getSave, update } from '../../app/store';
import { h } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { avatarUrl } from '../../art';
import { NAME_MAX, avatarOptions, resolveAvatarId, sanitizeName } from './model';
import { sxBtn, sxNote, sxSheetHeader } from './sx';

export function openProfileEdit(): void {
  const s0 = getSave();
  let avatar = resolveAvatarId(s0.profile.avatar);
  let handle: Handle | null = null;

  const nameIn = h('input', { class: 'sx-input', type: 'text', maxlength: String(NAME_MAX), value: s0.profile.name, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', 'aria-label': 'Oyuncu adı', 'aria-describedby': 'sx-name-err' }) as HTMLInputElement;
  const err = h('small', { class: 'sx-err', id: 'sx-name-err', role: 'alert' });
  const counter = h('small', { class: 'sx-counter' }, `${nameIn.value.length}/${NAME_MAX}`);
  nameIn.addEventListener('input', () => { counter.textContent = `${nameIn.value.length}/${NAME_MAX}`; err.textContent = ''; });

  const opts = avatarOptions(s0);
  const cells = new Map<string, HTMLButtonElement>();
  const paint = (): void => { for (const [id, b] of cells) { b.classList.toggle('on', id === avatar); b.setAttribute('aria-pressed', String(id === avatar)); } };
  const grid = h('div', { class: 'sx-avatar-grid', role: 'group', 'aria-label': 'Avatar seç' }, ...opts.map(o => {
    const usable = o.state === 'selected' || o.state === 'owned';
    const b = h('button', { class: `sx-avopt ${usable ? '' : 'is-locked'}`, type: 'button', 'aria-label': `${o.name}${usable ? '' : o.state === 'locked' ? ', kilitli' : ', kullanılamıyor'}` },
      h('span', { class: 'sx-avopt-img' }, h('img', { src: avatarUrl(o.id), alt: '', draggable: 'false' }), usable ? null : h('span', { class: 'sx-avopt-lock', 'aria-hidden': 'true' }, icon('lock'))),
      h('small', null, o.name));
    b.addEventListener('click', () => {
      if (o.state === 'locked') { shell.toast('Bu birliği henüz keşfetmedin.', 'warn'); return; }
      if (o.state === 'unavailable') { shell.toast('Bu avatar şu an kullanılamıyor.', 'warn'); return; }
      avatar = o.id; paint();
    });
    cells.set(o.id, b);
    return b;
  }));
  paint();
  const anyUnavailable = opts.some(o => o.state === 'unavailable');

  const save = (): void => {
    const v = sanitizeName(nameIn.value);
    if (!v.ok) { err.textContent = v.reason; nameIn.focus(); return; }
    const cur = getSave();
    const pick = avatarOptions(cur).find(o => o.id === avatar);
    const avatarOk = !!pick && (pick.state === 'selected' || pick.state === 'owned');
    const avatarChanged = avatarOk && cur.profile.avatar !== avatar;
    if (v.value === cur.profile.name && !avatarChanged) { handle?.close(); return; }
    update(x => { x.profile.name = v.value; if (avatarOk) x.profile.avatar = avatar; });
    shell.toast('Profil güncellendi.', 'ok');
    handle?.close();
  };
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } });

  const body = h('div', { class: 'sx-sheet-body' },
    sxSheetHeader('Profili Düzenle', () => handle?.close()),
    h('label', { class: 'sx-field' }, h('span', { class: 'sx-label' }, 'Oyuncu adı'), nameIn, h('div', { class: 'sx-field-foot' }, err, counter)),
    h('div', { class: 'sx-field' }, h('span', { class: 'sx-label' }, 'Avatar'), grid),
    h('p', { class: 'sx-hint' }, 'Avatarlar yalnızca birlik portreleridir. Kilitli birlikler, kartını keşfedince açılır.'),
    anyUnavailable ? sxNote('info', 'Bazı birlik kartları bu sürümde henüz oyun verisinde yok; onlar seçilemez.') : null,
    h('div', { class: 'sx-btnrow' }, sxBtn('Vazgeç', { tone: 'ghost', onClick: () => handle?.close() }), sxBtn('Kaydet', { tone: 'gold', icon: 'check', onClick: save })));
  handle = shell.sheet({ body, cls: 'sx-sheet' });
  setTimeout(() => nameIn.focus({ preventScroll: true }), 120);
}
