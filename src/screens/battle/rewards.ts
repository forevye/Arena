// Savaş Merkezi — günlük ödül, günlük görevler, başarımlar ve sandık listesi pencereleri (ilk kullanımda yüklenir).
// Talep kuralları progress.ts içindedir (claimDaily / claimQuest / claimFreeChest): her biri kendi içinde tek seferliktir;
// buradaki `once` yalnızca hızlı çift dokunuşta ikinci uyarıyı/animasyonu engeller.
import { shell } from '../../app/shell';
import { haptic } from '../../app/audio';
import { getSave, now, update } from '../../app/store';
import { h } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { fmtNum } from '../../ui/format';
import { RARITIES } from '../../../shared/rules/data';
import { claimDaily, claimQuest } from '../../../shared/rules/progress';
import type { Rarity } from '../../../shared/types';
import { achievementViews, chestSlotViews, dailyView, freeChestView, questViews, rewardParts, secondsToDayEnd, type ChestSlotView, type QuestView } from './pure-core';
import { chestInfo, type ChestInfo } from './pure-more';
import { btn, chestImg, liveTimer, progressBar } from './ui';
import { liveSheet, partChip, resChip, showLoot } from './ui-pop';
import { claimFreeChestAction, once } from './actions';

/* ───────────── Günlük ödül ───────────── */
function claimDailyAction(blocked: boolean): void {
  if (blocked) { shell.toast('Sandık yuvaların dolu. Önce bir sandık aç.', 'warn'); return; }
  once('daily', 700, () => {
    const r = update(s => claimDaily(s, now()));
    if (r.ok && r.reward) { haptic(14); showLoot('Günlük Ödül', rewardParts(r.reward)); }
    else shell.toast(r.reason ?? 'Ödül alınamadı.', 'warn');
  });
}

export function openDaily(): void {
  liveSheet('Günlük Ödül', ctx => {
    const t = now(), d = dailyView(getSave(), t);
    const stateText = { claimed: 'alındı', today: 'bugün', upcoming: 'sırada' } as const;
    const days = d.days.map(day => h('div', { class: `bt-day is-${day.state}${day.index === d.days.length - 1 ? ' is-last' : ''}`, role: 'group', 'aria-label': `${day.label}: ${stateText[day.state]}` },
      h('small', null, day.label),
      h('div', { class: 'bt-day-rewards' }, ...day.reward.map(partChip)),
      day.state === 'claimed' ? h('span', { class: 'bt-day-check', 'aria-hidden': 'true' }, icon('check')) : null));
    const left = h('small', { class: 'bt-muted bt-center' });
    let action: HTMLElement;
    if (d.canClaim) {
      action = btn(d.blockedByChestSlots ? 'Yuvalar dolu' : 'ÖDÜLÜ AL', () => claimDailyAction(d.blockedByChestSlots), { kind: 'gold', xl: true, block: true, soft: d.blockedByChestSlots });
    } else {
      const end = t + secondsToDayEnd(t) * 1000;
      ctx.own(liveTimer(left, () => end, { prefix: 'Yeni ödül: ', done: 'Yeni ödül hazır!' }));
      action = btn('Bugünkü ödül alındı', () => undefined, { kind: 'steel', block: true, disabled: true });
    }
    return [
      h('p', { class: 'bt-lead' }, 'Her gün gir, seriyi sürdür. Bir gün kaçırırsan seri baştan başlar.'),
      h('div', { class: 'bt-days' }, ...days),
      h('p', { class: 'bt-streak' }, icon('daily'), h('span', null, d.streak > 0 ? `Seri: ${d.streak} gün` : 'Yeni seri başlıyor')),
      d.blockedByChestSlots ? h('p', { class: 'bt-ready is-warn', role: 'status' }, icon('warning'), h('span', null, 'Bugünkü ödül sandık içeriyor ama yuvaların dolu. Önce bir sandık aç.')) : null,
      action, left,
    ];
  });
}

/* ───────────── Görevler ───────────── */
function claimQuestAction(q: QuestView): void {
  if (q.blockedByChestSlots) { shell.toast('Sandık yuvaların dolu. Önce bir sandık aç.', 'warn'); return; }
  once('quest:' + q.id, 700, () => {
    const r = update(s => claimQuest(s, q.id, now()));
    if (r.ok) { haptic(14); showLoot('Görev Ödülü', q.reward, q.name); }
    else shell.toast(r.reason ?? 'Görev henüz tamamlanmadı.', 'warn');
  });
}
function questRow(q: QuestView): HTMLElement {
  const right = q.claimed
    ? h('span', { class: 'bt-pill bt-pill--ok' }, icon('check'), 'Alındı')
    : btn(q.blockedByChestSlots ? 'Yuvalar dolu' : 'AL', () => claimQuestAction(q), { kind: 'gold', sm: true, disabled: !q.done, soft: q.blockedByChestSlots });
  return h('article', { class: `bt-row bt-row--quest${q.done ? ' is-done' : ''}${q.claimed ? ' is-claimed' : ''}` },
    h('div', { class: 'bt-row-main' },
      h('b', null, q.name), h('small', { class: 'bt-muted' }, q.desc),
      progressBar(q.frac, `${fmtNum(q.progress)}/${fmtNum(q.goal)}`, q.done ? 'gold' : 'arcane'),
      h('div', { class: 'bt-meta' }, ...q.reward.map(partChip))),
    right);
}
export function openQuests(): void {
  liveSheet('Günlük Görevler', ctx => {
    const t = now(), q = questViews(getSave());
    const end = t + secondsToDayEnd(t) * 1000;
    const reset = h('small', { class: 'bt-muted bt-center' });
    ctx.own(liveTimer(reset, () => end, { prefix: 'Görevler gece yarısı yenilenir · ', done: 'Görevler yenileniyor…' }));
    return [
      q.length ? h('div', { class: 'bt-list' }, ...q.map(questRow)) : h('p', { class: 'bt-empty' }, 'Bugün için görev yok.'),
      reset,
    ];
  });
}

/* ───────────── Başarımlar ───────────── */
export function openAchievements(): void {
  liveSheet('Başarımlar', () => {
    const a = achievementViews(getSave());
    return [
      h('p', { class: 'bt-lead' }, 'Başarım ödülleri (mücevher) savaş sonunda otomatik verilir.'),
      h('div', { class: 'bt-list' }, ...a.map(x => h('article', { class: `bt-row bt-row--ach${x.done ? ' is-done' : ''}` },
        h('span', { class: 'bt-ach-icon', 'aria-hidden': 'true' }, icon(x.done ? 'achievement' : 'lock')),
        h('div', { class: 'bt-row-main' },
          h('b', null, x.name), h('small', { class: 'bt-muted' }, x.desc),
          x.done ? null : progressBar(x.frac, `${fmtNum(x.value)}/${fmtNum(x.goal)}`, x.pending ? 'gold' : 'arcane'),
          x.pending ? h('small', { class: 'bt-hint' }, 'Hedefe ulaştın — ödül bir sonraki savaş sonunda verilir.') : null),
        x.done ? h('span', { class: 'bt-pill bt-pill--ok' }, icon('check'), 'Tamam') : resChip('gems', x.gems)))),
    ];
  });
}

/* ───────────── Sandık listesi ───────────── */
const rarityName = (r: string): string => RARITIES[r as Rarity]?.name ?? r;
function infoText(i: ChestInfo): string {
  const parts = [`${i.rolls} kart`, `${fmtNum(i.gold[0])}–${fmtNum(i.gold[1])} altın`];
  if (i.gemChance > 0) parts.push(`%${Math.round(i.gemChance * 100)} ihtimalle ${i.gems[0]}–${i.gems[1]} mücevher`);
  if (i.essence[1] > 0) parts.push(`${i.essence[0]}–${i.essence[1]} öz`);
  parts.push(`büyü ihtimali %${Math.round(i.spellChance * 100)}`);
  return parts.join(' · ');
}
function oddsText(i: ChestInfo): string {
  const odds = i.odds.map(o => `${rarityName(o.rarity)} %${o.pct}`).join(' · ');
  return i.guaranteed ? `${odds} · ilk kart en az ${rarityName(i.guaranteed)}` : odds;
}
export function openChests(): void {
  liveSheet('Sandıklar', ctx => {
    const s = getSave(), t = now();
    const free = freeChestView(s, t);
    const freeTime = h('small', { class: 'bt-muted' });
    if (free.ready) freeTime.textContent = free.slotFree ? 'Hazır!' : 'Hazır — ama yuvaların dolu';
    else ctx.own(liveTimer(freeTime, () => free.readyAt, { prefix: 'Hazır olmasına: ', done: 'Hazır!', onDone: ctx.refresh }));
    const canFree = free.ready && free.slotFree;
    const freeRow = h('article', { class: 'bt-row bt-row--chest is-free' },
      chestImg('wood', canFree, 'bt-row-img'),
      h('div', { class: 'bt-row-main' }, h('b', null, 'Ücretsiz Sandık'), freeTime),
      btn(canFree ? 'AL' : free.ready ? 'Yuvalar dolu' : 'Bekle', canFree ? claimFreeChestAction : () => shell.toast(free.ready ? 'Önce bir sandık aç; yuvaların dolu.' : 'Ücretsiz sandık henüz hazır değil.', 'warn'),
        { kind: 'gold', sm: true, soft: !canFree }));
    const row = (v: ChestSlotView): HTMLElement => {
      if (v.state === 'empty' || !v.type) return h('article', { class: 'bt-row bt-row--chest is-empty' }, h('div', { class: 'bt-row-void', 'aria-hidden': 'true' }, '◇'), h('div', { class: 'bt-row-main' }, h('b', null, `Yuva ${v.index + 1}`), h('small', { class: 'bt-muted' }, 'Boş — savaş kazan, görev tamamla ya da ücretsiz sandığı al.')));
      const status = h('small', { class: 'bt-muted' });
      if (v.state === 'ready') status.textContent = 'Açmaya hazır';
      else ctx.own(liveTimer(status, () => v.readyAt, { prefix: 'Hazır olmasına: ', done: 'Hazır!', onDone: ctx.refresh }));
      const info = chestInfo(v.type);
      return h('article', { class: `bt-row bt-row--chest is-${v.state}` },
        chestImg(v.type, v.state === 'ready', 'bt-row-img'),
        h('div', { class: 'bt-row-main' },
          h('b', null, v.name), status,
          info ? h('small', { class: 'bt-odds' }, infoText(info)) : null,
          info ? h('small', { class: 'bt-odds' }, 'Nadirlik: ' + oddsText(info)) : null),
        btn(v.state === 'ready' ? 'AÇ' : 'Hızlandır', () => { shell.open('chestOpen', { index: v.index }); }, { kind: v.state === 'ready' ? 'gold' : 'steel', sm: true }));
    };
    return [
      h('div', { class: 'bt-list' }, freeRow, ...chestSlotViews(s, t).map(row)),
      h('p', { class: 'bt-lead' }, 'Olasılıklar merkezi denge tablosundan gelir. Kilitli sandık süre dolunca ya da mücevherle açılır; yuvalar doluyken kazanılan sandık kaybolur.'),
    ];
  });
}
