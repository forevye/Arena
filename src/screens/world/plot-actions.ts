// ARSA EYLEMLERİ — Üs ekranı ve Dünya haritası aynı kuralları, aynı pencereleri kullanır (ikinci bir sistem yoktur).
// Tüm kural işlemleri `shared/world` üzerinden yapılır; bu dosya yalnızca bildirim/ses/pencere bağlar.
import { shell } from '../../app/shell';
import { haptic, sfx } from '../../app/audio';
import { getSave, now, update } from '../../app/store';
import { raidProblem } from '../../battle/setup';
import { h } from '../../ui/dom';
import { btn, botTag } from '../../ui/widgets';
import { fmtDur, fmtNum } from '../../ui/format';
import { LAND_DEVELOPMENTS, canAttack, claimLand, developLand, recordAttack } from '../../../shared/world';
import type { LandDevelopment, WorldPlot } from '../../../shared/contract/v3';
import { plotBadge, rebuildLeftMs } from './layout';

export interface BuyOutcome { ok: boolean; reason?: string; cost?: number }

/** Aynı arsaya art arda (çift dokunma) gelen satın alma isteklerini yok sayar. */
export const BUY_GUARD_MS = 600;
let lastBuyId = '', lastBuyAt = -Infinity;

/**
 * Arsayı satın alır. Kural, tek bir `update()` içinde `claimLand()` ile çalışır: altın bir kez düşer ve arsa aynı adımda
 * `ownedLand` listesine eklenir; başarısızsa altına dokunulmaz. Fiyatı `canClaimLand()` belirler (arayüz hesaplamaz).
 */
export function buyPlot(id: string): BuyOutcome {
  const t = performance.now();
  if (id === lastBuyId && t - lastBuyAt < BUY_GUARD_MS) return { ok: false, reason: 'İşlem sürüyor.' };
  lastBuyId = id; lastBuyAt = t;
  const result = update(save => claimLand(save, id));
  if (!result.ok) { shell.toast(result.reason ?? 'Arazi satın alınamadı.', 'warn'); sfx('error'); return result; }
  sfx('build'); haptic(14);
  shell.toast(`Arazi satın alındı · ${fmtNum(result.cost ?? 0)} altın`, 'ok');
  return result;
}

/** Satın alınan boş arsaya işlev seçtirir. Her parsel yalnızca bir kez geliştirilebilir. */
export function openLandDevelopment(id: string, onDone: () => void): void {
  const body = h('div', { class: 'wd-inspect wd-development-list' }, h('p', { class: 'wd-hint' }, 'Her parsel yalnızca bir kez geliştirilebilir. Seçimini dikkatli yap; geliştirme ücreti altınla ödenir.'));
  const sheet = shell.sheet({ title: 'Araziyi geliştir', body, cls: 'wd-dev-sheet' });
  for (const def of LAND_DEVELOPMENTS) {
    const button = btn(`${def.icon} ${def.name} · ${fmtNum(def.cost)} altın`, { kind: 'wood', block: true, onClick: () => {
      const result = update(save => developLand(save, id, def.id as LandDevelopment));
      if (!result.ok) { shell.toast(result.reason ?? 'Arazi geliştirilemedi.', 'warn'); return; }
      sheet.close(); sfx('build'); haptic(14); onDone();
      shell.toast(`${def.name} kuruldu · ${fmtNum(result.cost ?? def.cost)} altın`, 'ok');
    } });
    const preview = h('div', { class: `wd-dev-preview wd-dev-preview-${def.id}`, 'aria-hidden': 'true' },
      h('span', { class: 'wd-dev-preview-art' }, def.icon),
      h('b', { class: 'wd-dev-preview-title' }, def.name));
    body.appendChild(h('div', { class: 'wd-dev-option' }, preview, h('p', { class: 'wd-hint' }, def.description), button));
  }
}

/** Parsel bilgi penceresi (Rakibi Görüntüle / İncele). */
export function inspectPlot(pl: WorldPlot): void {
  const t = now(), left = rebuildLeftMs(pl, t);
  const row = (k: string, v: string): HTMLElement => h('div', { class: 'wd-row' }, h('span', { class: 'wd-row-k' }, k), h('b', { class: 'wd-row-v' }, v));
  const rows: HTMLElement[] = pl.kind === 'land'
    ? [row('Durum', 'Senin ülkenin arazisi'), row('Koordinat', `${pl.gx}, ${pl.gy}`), row('Geliştirme', LAND_DEVELOPMENTS.find(x => x.id === pl.development)?.name ?? 'Boş parsel')]
    : [row('Seviye', String(pl.level)), row('Kupa', fmtNum(pl.trophies))];
  if (pl.farm) rows.push(row('Güç', fmtNum(pl.farm.power)));
  const badge = plotBadge(pl, t);
  if (pl.kind !== 'land') rows.push(row('Durum', badge === 'rebuilding' ? `Yeniden inşa: ${fmtDur(left / 1000)}` : badge === 'me' ? 'Senin üssün' : 'Saldırıya açık'));
  shell.modal({
    title: pl.name,
    body: h('div', { class: 'wd-inspect' }, h('div', { class: 'wd-tags', style: 'justify-content:center' }, pl.kind === 'bot' ? botTag() : null), ...rows,
      pl.kind === 'bot' ? h('p', { class: 'wd-hint' }, 'Bu ülke bir BOT\'tur; gerçek oyuncu değildir.') : pl.kind === 'land' ? h('p', { class: 'wd-hint' }, 'Bu parsel senin ülkene ait. Geliştirilmişse etkisi üretim, depolama veya çiftlikte kullanılır. Yeni arazileri bitişik boş alanlardan satın alabilirsin.') : null),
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
