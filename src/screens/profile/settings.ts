// Ayarlar penceresi ('settings'): yalnızca bu sürümde GERÇEKTEN desteklenen seçenekler.
//  ses efektleri · titreşim · grafik kalitesi · hareketi azalt · kayıt yedeği (dışa/içe aktarma) · bulut eşitleme · sıfırlama.
// (Müzik ve dil seçimi oyunda yok → gösterilmez; ihtiyaç REPORT.md'de.)
import { shell, type Handle } from '../../app/shell';
import { exportSave, getSave, importSave, isStorageOk, now, resetSave, update } from '../../app/store';
import { cloudStatus, onCloudStatus, syncNow } from '../../app/cloud';
import { haptic } from '../../app/audio';
import { h } from '../../ui/dom';
import { fmtNum } from '../../ui/format';
import { APP_NAME } from '../../app/config';
import type { SaveData } from '../../../shared/types';
import { BACKUP_MAX_CHARS, backupFileName, inspectBackupText } from './model';
import { copyText, downloadText, sxBtn, sxNote, sxPanel, sxSheetHeader, sxSwitch, sxTabs, sxTag } from './sx';

type Quality = SaveData['settings']['quality'];
const FILE_MAX_BYTES = BACKUP_MAX_CHARS * 4; // UTF-8 üst sınırı; asıl doğrulama importSave'dedir

export function openSettings(): void {
  const s = getSave();
  let handle: Handle | null = null;
  const close = (): void => handle?.close();
  const offs: (() => void)[] = [];

  /* ── Yedekten yükleme (dosya ya da yapıştırma): doğrula → onay → importSave ── */
  async function confirmImport(text: string, onError: (msg: string) => void): Promise<void> {
    const chk = inspectBackupText(text);
    if (!chk.ok) { onError(chk.reason); return; }
    const sm = chk.summary;
    const ok = await shell.confirm({
      title: 'Yedek yüklensin mi?', yes: 'Yükle', no: 'Vazgeç', danger: true,
      text: `${sm.name} • Seviye ${sm.level} • ${fmtNum(sm.trophies)} kupa. Mevcut ilerlemen bu yedekle DEĞİŞTİRİLECEK. Önce mevcut kaydını indirmen önerilir.`,
    });
    if (!ok) return;
    const r = importSave(text);
    if (!r.ok) { onError(r.reason ?? 'Yedek yüklenemedi.'); shell.toast(r.reason ?? 'Yedek yüklenemedi.', 'err'); return; }
    shell.toast('Yedek yüklendi.', 'ok'); close();
  }

  /* ── Ses ve titreşim ── */
  const sound = sxPanel('Ses ve Titreşim', h('div', { class: 'sx-list' },
    sxSwitch({ label: 'Ses efektleri', desc: 'Düğme, ödül ve savaş sesleri.', checked: s.settings.sound, onChange: v => { update(x => { x.settings.sound = v; }); } }),
    sxSwitch({ label: 'Titreşim', desc: 'Destekleyen cihazlarda dokunma geri bildirimi.', checked: s.settings.vibrate, onChange: v => { update(x => { x.settings.vibrate = v; }); if (v) haptic(20); } })));

  /* ── Görünüm ── */
  const quality = sxTabs<Quality>([
    { id: 'auto', label: 'Otomatik' }, { id: 'low', label: 'Düşük' }, { id: 'medium', label: 'Orta' }, { id: 'high', label: 'Yüksek' },
  ], s.settings.quality, id => { update(x => { x.settings.quality = id; }); }, 'sx-seg');
  const graphics = sxPanel('Görünüm', h('div', { class: 'sx-field' }, h('span', { class: 'sx-label' }, 'Grafik kalitesi'), quality.el,
    h('small', { class: 'sx-hint' }, 'Şu an yalnızca Düşük seçeneği Üs ekranını daha düşük çözünürlükle çizip pil tasarrufu sağlar; diğer seçenekler aynı çalışır.')),
  sxSwitch({ label: 'Hareketi azalt', desc: 'Animasyonları ve parlayan efektleri durdurur.', checked: s.settings.reducedMotion, onChange: v => { update(x => { x.settings.reducedMotion = v; }); } }));

  /* ── Bulut eşitleme ── */
  const cloudBox = h('div', { class: 'sx-cloud' });
  const renderCloud = (): void => {
    const c = cloudStatus();
    const label = c.state === 'synced' ? 'Bulut bağlı' : c.state === 'syncing' ? 'Eşitleniyor' : c.state === 'offline' ? 'Çevrimdışı' : c.state === 'error' ? 'Hata' : 'Yerel kayıt';
    cloudBox.className = 'sx-cloud sx-cloud--' + c.state;
    cloudBox.replaceChildren(h('b', null, label), h('small', null, c.message), h('small', { class: 'sx-muted' }, `Cihaz kimliği: ${c.playerId.slice(0, 8)}…`),
      sxBtn('Şimdi Eşitle', { tone: 'violet', small: true, icon: 'refresh', disabled: c.state === 'syncing', onClick: () => { void syncNow().then(ok => shell.toast(ok ? 'Bulut kaydı güncel.' : 'Bulut bağlantısı kurulamadı; yerel kayıt korunuyor.', ok ? 'ok' : 'warn')); } }));
  };
  renderCloud(); offs.push(onCloudStatus(renderCloud));

  /* ── Kayıt ve yedek ── */
  const pasteErr = h('small', { class: 'sx-err', role: 'alert' });
  const pasteArea = h('textarea', { class: 'sx-input sx-textarea', rows: '5', placeholder: 'Yedek JSON metnini buraya yapıştır…', spellcheck: 'false', 'aria-label': 'Yedek metni' }) as HTMLTextAreaElement;
  pasteArea.addEventListener('input', () => { pasteErr.textContent = ''; });
  const pasteBox = h('div', { class: 'sx-paste hidden' }, pasteArea, pasteErr,
    sxBtn('Doğrula ve Yükle', { tone: 'gold', block: true, icon: 'upload', onClick: () => { void confirmImport(pasteArea.value, m => { pasteErr.textContent = m; }); } }));
  const fileErr = h('small', { class: 'sx-err', role: 'alert' });
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', class: 'sx-file', tabindex: '-1' }) as HTMLInputElement;
  fileIn.addEventListener('change', () => {
    const f = fileIn.files?.[0]; fileIn.value = '';
    fileErr.textContent = '';
    if (!f) return;
    if (f.size > FILE_MAX_BYTES) { fileErr.textContent = 'Kayıt çok büyük.'; return; }
    const reader = new FileReader();
    reader.onerror = () => { fileErr.textContent = 'Dosya okunamadı.'; };
    reader.onload = () => { void confirmImport(String(reader.result ?? ''), m => { fileErr.textContent = m; }); };
    reader.readAsText(f);
  });
  const fileLabel = h('label', { class: 'sx-btn sx-btn--ghost sx-btn--block' }, h('span', { class: 'sx-btn-t' }, 'Dosyadan Yükle'), fileIn);
  const exportText = (): string | null => {
    const text = exportSave();
    if (!text) { shell.toast('Dışa aktarılacak kayıt yok.', 'warn'); return null; }
    return text;
  };
  const data = sxPanel('Kayıt ve Yedek',
    !isStorageOk() ? sxNote('bad', h('b', null, 'Dikkat: '), 'Bu tarayıcı kayıt yazmaya izin vermiyor. İlerlemen bu oturum kapanınca kaybolabilir. Hemen yedek indir!') : null,
    sxNote('warn', 'Kayıt bu cihaza kaydedilir; tarayıcı verisi silinirse kaybolur. Düzenli olarak yedek al.'),
    h('div', { class: 'sx-field' }, h('span', { class: 'sx-label' }, 'Bulut eşitleme'), cloudBox),
    h('div', { class: 'sx-btngrid' },
      sxBtn('Yedeği İndir', { tone: 'gold', icon: 'download', onClick: () => { const t = exportText(); if (t) { downloadText(backupFileName(now()), t); shell.toast('Yedek indirildi.', 'ok'); } } }),
      sxBtn('Panoya Kopyala', { tone: 'ghost', icon: 'copy', onClick: () => { const t = exportText(); if (t) void copyText(t).then(ok => shell.toast(ok ? 'Yedek panoya kopyalandı.' : 'Kopyalanamadı; dosya olarak indir.', ok ? 'ok' : 'warn')); } }),
      fileLabel,
      sxBtn('Metin Yapıştır', { tone: 'ghost', icon: 'upload', onClick: () => { pasteBox.classList.toggle('hidden'); if (!pasteBox.classList.contains('hidden')) pasteArea.focus(); } })),
    fileErr, pasteBox);

  /* ── Sıfırlama (iki aşamalı onay) ── */
  const reset = sxPanel('Tehlikeli Bölge',
    h('p', { class: 'sx-hint' }, 'Bu cihazdaki tüm ilerlemeyi siler. Önce yedek indirmen önerilir.'),
    sxBtn('Oyunu Sıfırla', {
      tone: 'danger', block: true, icon: 'trash',
      onClick: () => {
        void (async () => {
          if (!await shell.confirm({ title: 'İlerleme sıfırlansın mı?', text: 'Bu cihazdaki tüm Arena ilerlemen silinecek.', yes: 'Devam', no: 'Vazgeç', danger: true })) return;
          if (!await shell.confirm({ title: 'Son uyarı', text: 'Bu işlem GERİ ALINAMAZ. Gerçekten sıfırlansın mı?', yes: 'Evet, sıfırla', no: 'Vazgeç', danger: true })) return;
          const before = getSave();
          resetSave();
          if (getSave() === before) { shell.toast('Sıfırlama yapılamadı; kayıt korundu.', 'warn'); return; }
          shell.toast('Yeni oyun başlatıldı.', 'ok'); close();
        })();
      },
    }));

  /* ── Hakkında ── */
  const about = sxPanel('Hakkında', h('div', { class: 'sx-list' },
    h('div', { class: 'sx-kv' }, h('span', null, 'Oyun'), h('b', null, APP_NAME + ' — Dark Fantasy strateji')),
    h('div', { class: 'sx-kv' }, h('span', null, 'Dil'), h('b', null, 'Türkçe')),
    h('div', { class: 'sx-kv' }, h('span', null, 'Kayıt sürümü'), h('b', null, 'v' + s.v))),
  h('p', { class: 'sx-hint' }, h('b', null, 'Botlar: '), 'Arena rakipleri BOT’tur ve her yerde BOT etiketiyle gösterilir; gerçek oyuncu gibi sunulmaz. Gerçek oyunculu eşleştirme, klan ve sohbet bu sürümde yok.'),
  h('p', { class: 'sx-hint' }, sxTag('YAKINDA', 'soon'), ' Hesap ve çevrimiçi özellikler sunucu eklenince gelecek.'),
  h('p', { class: 'sx-hint' }, 'Görseller ve sesler kodla üretilir. Özgün marka kuralı: başka oyunların isim, karakter ve çizimleri kullanılmaz.'));

  const body = h('div', { class: 'sx-sheet-body sx-settings' }, sxSheetHeader('Ayarlar', close), sound, graphics, data, reset, about);
  body.classList.toggle('sx--calm', s.settings.reducedMotion);
  handle = shell.sheet({ body, cls: 'sx-sheet', onClose: () => { for (const f of offs) f(); } });
}
