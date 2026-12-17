// Parsel eylemleri: ÜS ekranı ile HARİTA ekranı aynı kod yolunu kullanır (satın alma, geliştirme, inceleme, saldırı).
// Kurallar `shared/world` içindedir; burası yalnızca geri bildirimi (ses, titreşim, bildirim) ve kayıt güvenliğini yönetir.
import { shell } from '../../app/shell';
import { haptic, sfx } from '../../app/audio';
import { getSave, now, persistNow, update } from '../../app/store';
import { raidProblem } from '../../battle/setup';
import { canAttack, claimLand, developLand, LAND_DEVELOPMENTS, recordAttack } from '../../../shared/world';
import type { LandDevelopment, WorldPlot } from '../../../shared/contract/v3';
import { h } from '../../ui/dom';
import { btn, botTag } from '../../ui/widgets';
import { fmtDur, fmtNum } from '../../ui/format';
import { plotBadge, rebuildLeftMs } from './layout';

export const SAVE_FAIL_TEXT = 'Kayıt cihaza yazılamadı! Depolama dolu ya da kapalı olabilir; bu değişiklik yalnızca bu oturumda geçerli. Profil > Ayarlar\'dan yedek al.';

/** Kaydı hemen yazar; yazılamazsa oyuncuyu açıkça uyarır. Dönüş: yazıldı mı. */
export function persistWithWarning(): boolean {
  const ok = persistNow();
  if (!ok) shell.toast(SAVE_FAIL_TEXT, 'err', 5200);
  return ok;
}

export interface BuyResult { ok: boolean; reason?: string; cost?: number; saved?: boolean; busy?: boolean }
let buying = false;
let buyingTimer = 0;

/**
 * Parsel satın alır. Kural katmanı (`claimLand`) fiyatı ve koşulları yeniden doğrular: arayüzden fiyat gelmez.
 * Çift dokunuş: işlem sürerken (ve hemen sonrasında) gelen ikinci çağrı yok sayılır; kural katmanı zaten ikinci ödemeyi reddeder.
 */
export function buyPlot(id: string): BuyResult {
  if (buying) return { ok: false, busy: true, reason: 'İşlem sürüyor.' };
  buying = true;
  window.clearTimeout(buyingTimer);
  buyingTimer = window.setTimeout(() => { buying = false; }, 450);
  const r = update(s => claimLand(s, id));
  if (!r.ok) {
    shell.toast(r.reason ?? 'Arazi satın alınamadı.', 'warn'); sfx('error');
    return { ok: false, reason: r.reason, cost: r.cost };
  }
  const saved = persistWithWarning();
  sfx('build'); haptic(14);
  shell.toast(`Arazi satın alındı · ${fmtNum(r.cost ?? 0)} altın`, 'ok');
  return { ok: true, cost: r.cost, saved };
}

/** Satın alınmış araziyi geliştirme seçenekleri penceresi (parsel başına bir kez). */
export function openLandDevelopment(id: string, onDone?: () => void): void {
  const body = h('div', { class: 'wd-inspect wd-development-list' }, h('p', { class: 'wd-hint' }, 'Her parsel yalnızca bir kez geliştirilebilir. Seçimini dikkatli yap; geliştirme ücreti altınla ödenir.'));
  const sheet = shell.sheet({ title: 'Araziyi geliştir', body, cls: 'wd-dev-sheet' });
  for (const def of LAND_DEVELOPMENTS) {
    const button = btn(`${def.icon} ${def.name} · ${fmtNum(def.cost)} altın`, { kind: 'wood', block: true, onClick: () => {
      let result: { ok: boolean; reason?: string; cost?: number } = { ok: false };
      update(save => { result = developLand(save, id, def.id as LandDevelopment); });
      if (!result.ok) { shell.toast(result.reason ?? 'Arazi geliştirilemedi.', 'warn'); return; }
      sheet.close(); sfx('build'); haptic(14); persistWithWarning(); onDone?.();
      shell.toast(`${def.name} kuruldu · ${fmtNum(result.cost ?? def.cost)} altın`, 'ok');
    } });
    body.appendChild(h('div', { class: 'wd-dev-option' }, h('p', { class: 'wd-hint' }, def.description), button));
  }
}

/** Parsel bilgi penceresi. */
export function inspectPlot(pl: WorldPlot): void {
  const t = now(), left = rebuildLeftMs(pl, t);
  const row = (k: string, v: string): HTMLElement => h('div', { class: 'wd-row' }, h('span', { class: 'wd-row-k' }, k), h('b', { class: 'wd-row-v' }, v));
  const rows: HTMLElement[] = pl.kind === 'land' ? [row('Durum', 'Senin ülkenin arazisi'), row('Koordinat', `${pl.gx}, ${pl.gy}`), row('Geliştirme', LAND_DEVELOPMENTS.find(x => x.id === pl.development)?.name ?? 'Boş parsel')] : [row('Seviye', String(pl.level)), row('Kupa', fmtNum(pl.trophies))];
  if (pl.farm) rows.push(row('Güç', fmtNum(pl.farm.power)));
  const badge = plotBadge(pl, t);
  if (pl.kind !== 'land') rows.push(row('Durum', badge === 'rebuilding' ? `Yeniden inşa: ${fmtDur(left / 1000)}` : badge === 'me' ? 'Senin üssün' : 'Saldırıya açık'));
  shell.modal({
    title: pl.name,
    body: h('div', { class: 'wd-inspect' }, h('div', { class: 'wd-tags', style: 'justify-content:center' }, pl.kind === 'bot' ? botTag() : null), ...rows,
      pl.kind === 'bot' ? h('p', { class: 'wd-hint' }, 'Bu ülke bir BOT\'tur; gerçek oyuncu değildir.') : pl.kind === 'land' ? h('p', { class: 'wd-hint' }, 'Bu parsel senin ülkene ait. Üzerine yapı ve dekor kurabilirsin; geliştirilmişse etkisi üretim, depolama veya çiftlikte kullanılır. Yeni arazileri bitişik boş alanlardan satın alabilirsin.') : null),
    actions: [{ label: 'Kapat', kind: 'wood' }],
  });
}

/** SALDIR: canAttack → raidProblem → startRaid → recordAttack. Hiçbir adım atlanmaz. */
export function attackPlot(p: WorldPlot): void {
  if (!p.farm) { shell.toast('Bu parselde saldırılacak üs yok.', 'warn'); return; }
  const s = getSave(), t = now();
  const can = canAttack(s, p.id, t);
  if (!can.ok) { shell.toast(can.reason ?? 'Şu an saldıramazsın.', 'warn'); return; }
  const problem = raidProblem(s);
  if (problem) {
    shell.toast(problem.message, 'warn', 2800);
    if (shell.hasOpener(problem.fix)) shell.open(problem.fix); else shell.goto('cards');
    return;
  }
  if (!shell.hasOpener('startRaid')) { shell.toast('Baskın ekranı henüz bağlı değil.', 'warn'); return; }
  // Saldırı hakkı yalnızca savaş gerçekten açılırsa düşer.
  if (shell.open('startRaid', { opponent: p.farm }) === true) update(sv => recordAttack(sv, p.id, t));
}
