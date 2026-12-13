// Savaş Merkezi — savaş sonucu ekranı (ZAFER / YENİLGİ / BERABERLİK) ve ödül özeti (ilk kullanımda yüklenir).
// Sözleşme: savaş başlatıcısı ödülü `applyBattleResult` ile BİR KEZ uygular, ardından `shell.open('result', { result, rewards })` çağırır.
// Bu ekran kayda ASLA ödül işlemez (yalnızca gösterir); aynı sonuç nesnesi ikinci kez gösterilmez.
import { shell } from '../../app/shell';
import { haptic, sfx } from '../../app/audio';
import { getSave } from '../../app/store';
import { h, type Child } from '../../ui/dom';
import { cardEl } from '../../ui/card';
import { icon, type IconName } from '../../ui/widgets';
import { fmtDur, fmtNum } from '../../ui/format';
import type { BattleResult, Rewards } from '../../../shared/types';
import { SeenSet, findOpponentFor, resultView, type ResultLine, type ResultStat, type ResultView } from './pure-more';
import { botBadge, btn, calmClass, chestImg } from './ui';
import { chestName, fmtSigned, resLabel, type ResKind } from './ui-pop';
import { startArena, startDefense } from './actions';

const seen = new SeenSet();
const LINE_KIND: Record<ResultLine['key'], { kind: ResKind; icon: IconName }> = {
  gold: { kind: 'gold', icon: 'gold' }, xp: { kind: 'xp', icon: 'xp' }, trophies: { kind: 'trophy', icon: 'trophy' },
  gems: { kind: 'gems', icon: 'gem' }, essence: { kind: 'essence', icon: 'essence' },
};
const MEDAL: Record<ResultView['tone'], IconName> = { win: 'trophy', lose: 'skull', draw: 'shield' };

const statText = (st: ResultStat): string => (st.unit === 'sec' ? fmtDur(st.value) : st.unit === 'pct' ? `%${fmtNum(st.value)}` : fmtNum(st.value));

function rewardTile(l: ResultLine): HTMLElement {
  const m = LINE_KIND[l.key];
  return h('div', { class: `bt-rw bt-rw--${l.key}${l.n < 0 ? ' is-neg' : ''}`, role: 'group', 'aria-label': `${resLabel(m.kind)} ${fmtSigned(l.n)}` },
    icon(m.icon), h('b', { class: 'num' }, fmtSigned(l.n)), h('small', null, resLabel(m.kind)));
}
function crowns(n: number, side: 'mine' | 'theirs'): HTMLElement {
  return h('div', { class: `bt-crowns is-${side}`, role: 'img', 'aria-label': `${n} taç` },
    ...[0, 1, 2].map(i => h('span', { class: i < n ? 'on' : 'off', style: `--i:${i}` }, icon('crown'))));
}
function xtra(cls: string, lead: Child, title: string, sub?: string): HTMLElement {
  return h('div', { class: `bt-xtra ${cls}` }, lead, h('div', null, h('b', null, title), sub ? h('small', { class: 'bt-muted' }, sub) : null));
}

function tally(v: ResultView): HTMLElement | null {
  if (v.crowns) {
    return h('div', { class: 'bt-tally' },
      h('div', null, h('small', null, 'Sen'), crowns(v.crowns.mine, 'mine')),
      h('span', { class: 'bt-vs', 'aria-hidden': 'true' }, 'VS'),
      h('div', null, h('small', null, 'Rakip'), crowns(v.crowns.theirs, 'theirs')));
  }
  if (v.stars !== null) {
    const n = v.stars;
    return h('div', { class: 'bt-tally bt-tally--stars' },
      h('div', { class: 'bt-stars', role: 'img', 'aria-label': `${n} yıldız` }, ...[0, 1, 2].map(i => h('span', { class: i < n ? 'on' : 'off', style: `--i:${i}` }, icon(i < n ? 'star' : 'star-empty')))),
      h('small', { class: 'bt-muted' }, `%${v.destruction ?? 0} yıkım${v.loot !== null ? ` · ${fmtNum(v.loot)} ganimet` : ''}`));
  }
  return null;
}

export function openResult(arg?: unknown): void {
  const a = (typeof arg === 'object' && arg !== null ? arg : {}) as { result?: BattleResult; rewards?: Rewards };
  const result = a.result;
  if (!result || typeof result !== 'object' || typeof result.mode !== 'string') return;
  if (!seen.first(result)) return;                              // aynı sonuç ikinci kez gösterilmez
  const s = getSave();
  const v = resultView(result, a.rewards, s.res.trophies);
  const reduce = s.settings.reducedMotion;

  const extras: Child[] = [];
  if (v.chest) extras.push(xtra('bt-xtra--chest', chestImg(v.chest, false, 'bt-xtra-img'), `Sandık kazandın: ${chestName(v.chest)}`, 'Yuvana eklendi. Savaş Merkezi\'nden açabilirsin.'));
  if (v.chestLost) extras.push(xtra('bt-xtra--warn', icon('warning'), 'Sandık kaybedildi', 'Sandık yuvaların doluydu. Savaşa girmeden önce bir yuva boşalt.'));
  if (v.levelUp) extras.push(xtra('bt-xtra--level', icon('xp'), 'Seviye atladın!', `Yeni seviye: ${v.levelUp}`));
  if (v.regionChange) {
    const r = v.regionChange;
    extras.push(xtra(r.up ? 'bt-xtra--level' : 'bt-xtra--warn', icon(r.up ? 'crown' : 'warning'), r.up ? `Yeni bölge: ${r.toName}` : `Bölge değişti: ${r.toName}`, `${r.fromName} → ${r.toName}`));
  }
  if (v.cards.length) {
    extras.push(h('div', { class: 'bt-xtra bt-xtra--cards' }, h('b', null, 'Kazanılan kartlar'),
      h('div', { class: 'bt-units' }, ...v.cards.map(c => { try { return cardEl(c.id, { width: 60, tag: `×${c.n}` }); } catch { return h('b', null, `×${c.n}`); } }))));
  }
  if (v.note) extras.push(h('p', { class: 'bt-note-line' }, icon('info'), h('span', null, v.note)));
  if (v.rewardsMissing && v.mode !== 'defense') extras.push(h('p', { class: 'bt-muted bt-center' }, 'Ödül bilgisi alınamadı.'));

  const timers: number[] = [];
  let closed = false;
  const closeAll = (): void => { if (closed) return; closed = true; timers.forEach(clearTimeout); full.close(); };
  const again = (): void => {
    closeAll();
    if (result.mode === 'arena') startArena(result.opponent.botId);
    else if (result.mode === 'defense') startDefense();
    else {
      const opp = findOpponentFor(getSave(), result.opponent);
      if (opp) shell.open('raidPrep', { opponent: opp }); else shell.open('raidList');
    }
  };
  const next = (): void => { closeAll(); shell.goto('battle'); };

  const medalIcon: IconName = v.mode === 'defense' ? 'm-test' : MEDAL[v.tone];
  const view = h('div', { class: `bt-full bt-scope bt-result is-${v.tone} mode-${v.mode}${calmClass()}` },
    h('div', { class: 'bt-result-scroll scroll' },
      h('header', { class: 'bt-result-head' },
        h('div', { class: 'bt-medal', 'aria-hidden': 'true' }, icon(medalIcon)),
        h('h1', { class: 'bt-result-title' }, v.title),
        h('p', { class: 'bt-result-reason' }, v.reason)),
      tally(v),
      h('div', { class: 'bt-opp-line' }, icon('bot'), h('b', null, v.opponent.name), v.opponent.isBot ? botBadge() : null,
        h('small', { class: 'bt-muted' }, `Sv ${v.opponent.level} · ${fmtNum(v.opponent.trophies)} kupa`)),
      v.lines.length ? h('div', { class: 'bt-rws' }, ...v.lines.map(rewardTile)) : null,
      ...extras,
      h('div', { class: 'bt-resstats' }, ...v.stats.map(st => h('div', { class: 'bt-stat' }, h('small', null, st.label), h('b', { class: 'num' }, statText(st)))))),
    h('div', { class: 'bt-result-bar' },
      btn('Tekrar', again, { kind: 'steel', icon: 'refresh' }),
      btn('Devam', next, { kind: 'gold' })));
  const full = shell.fullscreen(view);

  sfx(v.tone === 'win' ? 'win' : v.tone === 'lose' ? 'lose' : 'ok');
  haptic(v.tone === 'win' ? [20, 40, 20] : 15);
  if (!reduce) {
    for (let i = 0; i < (v.stars ?? 0); i++) timers.push(window.setTimeout(() => sfx('star'), 600 + i * 260));
    if (v.levelUp) timers.push(window.setTimeout(() => sfx('levelup'), 1100));
  }
}
