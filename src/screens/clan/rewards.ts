// GÖREVLER sekmesi: günlük giriş, ücretsiz sandık, sandık yuvaları, günlük görevler.
// Bu işlevler önceki 'clan' sekmesinde (ÖDÜLLER) vardı ve Üs ekranındaki "Görev" kısayolu hâlâ bu sekmeye gider;
// bu yüzden kaybolmasın diye aynı kural işlevleriyle (shared/rules/progress) korunur, yalnızca Dark Fantasy'e çevrilmiştir.
// Savaş merkezi (7) bu arayüzü kendi ekranına alırsa bu dosya ve 'tasks' sekmesi kaldırılabilir.
import { shell } from '../../app/shell';
import { getSave, now, rng, update } from '../../app/store';
import { sfx } from '../../app/audio';
import { h } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { fmtNum } from '../../ui/format';
import { getChestUrl } from '../../art';
import type { IconName } from '../../art/icon-names';
import { B, CHEST_MAP } from '../../../shared/rules/data';
import { chestReady, claimDaily, claimFreeChest, claimQuest, dailyStatus, freeChestReady, openChest, type RewardSpec } from '../../../shared/rules/progress';
import type { ChestType, SaveData } from '../../../shared/types';
import { sxBar, sxBtn, sxCountdown, sxEmpty, sxPanelWith, sxTag } from '../profile/sx';
import { dailyQuestViews } from '../../../shared/liveops/quests';
import { livePanels } from './live-panels';

export interface RewardsView { el: HTMLElement; refresh(): void }

const chestImg = (type: string, open = false, cls = 'sx-chest-img'): HTMLElement =>
  h('img', { class: cls, src: getChestUrl(type as ChestType, open), alt: '', draggable: 'false' });
const chestName = (type: string): string => CHEST_MAP[type]?.name ?? 'Sandık';

/** Ödül özeti çipleri: altın / mücevher / sandık. */
function rewardChips(spec: RewardSpec): HTMLElement[] {
  const out: HTMLElement[] = [];
  const chip = (ic: IconName, text: string): HTMLElement => h('span', { class: 'sx-chip sx-chip--sm' }, icon(ic), h('b', { class: 'num' }, text));
  if (spec.gold) out.push(chip('gold', '+' + fmtNum(spec.gold)));
  if (spec.gems) out.push(chip('gem', '+' + fmtNum(spec.gems)));
  const x = spec as { essence?: number; xp?: number };
  if (x.essence) out.push(h('span', { class: 'sx-chip sx-chip--sm' }, h('b', { class: 'num' }, '+' + fmtNum(x.essence) + ' öz')));
  if (x.xp) out.push(h('span', { class: 'sx-chip sx-chip--sm' }, h('b', { class: 'num' }, '+' + fmtNum(x.xp) + ' XP')));
  if (spec.chest) out.push(h('span', { class: 'sx-chip sx-chip--sm' }, chestImg(spec.chest, false, 'sx-chip-img'), h('b', null, chestName(spec.chest))));
  return out;
}

export function rewardsView(): RewardsView {
  const el = h('div', { class: 'sx-stack' });

  const dailyPanel = (s: SaveData, t: number): HTMLElement => {
    const st = dailyStatus(s, t);
    const cells = B.dailyRewards.map((r, i) => {
      const spec = r as RewardSpec;
      const state = st.canClaim ? (i < st.day ? 'done' : i === st.day ? 'today' : 'next') : (i <= st.day ? 'done' : 'next');
      const art = spec.chest ? chestImg(spec.chest) : icon(spec.gems ? 'gem' : 'gold', 'sx-day-ic');
      const amount = spec.chest ? (spec.gems ? '+' + fmtNum(spec.gems) : '') : fmtNum(spec.gems ?? spec.gold ?? 0);
      return h('div', { class: `sx-day sx-day--${state}`, 'aria-label': `${i + 1}. gün${state === 'done' ? ', alındı' : state === 'today' ? ', bugün' : ''}` },
        h('span', { class: 'sx-day-n' }, String(i + 1)), art, h('b', { class: 'sx-day-v num' }, amount),
        state === 'done' ? h('span', { class: 'sx-day-check', 'aria-hidden': 'true' }, icon('check')) : null);
    });
    const claim = sxBtn(st.canClaim ? 'Günlük Ödülü Al' : 'Bugünkü Ödül Alındı', {
      tone: 'gold', block: true, icon: st.canClaim ? 'daily' : 'check', disabled: !st.canClaim,
      onClick: () => {
        const r = update(x => claimDaily(x, now()));
        if (r.ok) { sfx('coin'); shell.toast('Günlük ödül hazinene eklendi.', 'ok'); } else shell.toast(r.reason ?? 'Ödül alınamadı.', 'warn');
      },
    });
    return sxPanelWith({ title: 'Günlük Giriş', aside: `Gün ${st.day + 1}/${B.dailyRewards.length}` }, h('div', { class: 'sx-days' }, ...cells), claim);
  };

  const freePanel = (s: SaveData, t: number): HTMLElement => {
    const ready = freeChestReady(s, t);
    const type = B.freeChest.type;
    const status = h('span', { class: ready ? 'sx-ok' : 'sx-muted' }, ready ? 'Hazır! Sandığını alabilirsin.' : '');
    if (!ready) sxCountdown(status, s.freeChestAt, { prefix: 'Tekrar hazır: ', done: 'Hazır!', onDone: () => refresh() });
    const row = h('div', { class: 'sx-chest-row' },
      chestImg(type, ready, 'sx-chest-img sx-chest-img--lg'),
      h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, 'Ücretsiz ' + chestName(type)), h('small', { class: 'sx-line-sub' }, status)),
      sxBtn('Al', {
        tone: 'violet', disabled: !ready, icon: 'chest',
        onClick: () => {
          const r = update(x => claimFreeChest(x, now()));
          if (r.ok) { sfx('chest'); shell.toast('Sandık yuvana eklendi.', 'ok'); } else shell.toast(r.reason ?? 'Sandık alınamadı.', 'warn');
        },
      }));
    return sxPanelWith({ title: 'Ücretsiz Sandık' }, row);
  };

  const chestsPanel = (s: SaveData, t: number): HTMLElement => {
    const cards = s.chests.map((slot, index) => {
      if (!slot) return h('div', { class: 'sx-slot sx-slot--empty' }, icon('chest'), h('small', null, 'Boş yuva'));
      const ready = chestReady(slot, t);
      const status = h('small', { class: ready ? 'sx-ok' : 'sx-muted' }, ready ? 'Açılmaya hazır' : '');
      if (!ready) sxCountdown(status, slot.readyAt, { done: 'Açılmaya hazır', onDone: () => refresh() });
      return h('div', { class: `sx-slot ${ready ? 'sx-slot--ready' : ''}` },
        chestImg(slot.type, ready), h('b', { class: 'sx-slot-name' }, chestName(slot.type)), status,
        sxBtn(ready ? 'Aç' : 'Bekle', {
          tone: ready ? 'gold' : 'ghost', small: true, disabled: !ready,
          onClick: () => {
            const r = update(x => openChest(x, index, rng, now()));
            if (r.ok && r.loot) {
              const loot = r.loot; const fresh = r.discovered ?? [];
              shell.reward({ title: 'Sandık açıldı!', lines: [{ icon: 'gold', label: 'Altın', n: loot.gold }, { icon: 'gem', label: 'Mücevher', n: loot.gems }, { icon: 'essence', label: 'Öz', n: loot.essence }], cards: loot.cards.map(c => ({ ...c, isNew: fresh.includes(c.id) })) });
            } else shell.toast(r.reason ?? 'Sandık açılamadı.', 'warn');
          },
        }));
    });
    return sxPanelWith({ title: 'Sandıkların', aside: `${s.chests.filter(Boolean).length}/${s.chests.length}` }, h('div', { class: 'sx-slots' }, ...cards));
  };

  const questsPanel = (s: SaveData): HTMLElement => {
    const rows = dailyQuestViews(s).map(q => {
      const done = q.done;
      const shown = q.progress;
      return h('div', { class: `sx-quest ${q.claimed ? 'is-claimed' : done ? 'is-done' : ''}` },
        h('div', { class: 'sx-grow' },
          h('b', { class: 'sx-line-title' }, q.name),
          h('small', { class: 'sx-line-sub' }, q.desc),
          sxBar(shown / q.goal, `${fmtNum(shown)}/${fmtNum(q.goal)}`, done ? 'gold' : 'violet'),
          h('div', { class: 'sx-chips' }, ...rewardChips(q.reward as RewardSpec))),
        q.claimed ? sxTag('ALINDI', 'ok') : sxBtn('Ödülü Al', {
          tone: 'gold', small: true, disabled: !done,
          onClick: () => {
            const r = update(x => claimQuest(x, q.id, now()));
            if (r.ok) { sfx('coin'); shell.toast('Görev ödülü alındı.', 'ok'); } else shell.toast(r.reason ?? 'Henüz tamamlanmadı.', 'warn');
          },
        }));
    });
    return sxPanelWith({ title: 'Günlük Görevler', aside: 'Her gün yenilenir' }, rows.length ? h('div', { class: 'sx-list' }, ...rows) : sxEmpty('Bugünün görevleri hazırlanıyor.'));
  };

  function refresh(): void {
    const s = getSave(), t = now();
    el.replaceChildren(dailyPanel(s, t), freePanel(s, t), chestsPanel(s, t), questsPanel(s), ...livePanels(s, t, refresh));
  }
  refresh();
  return { el, refresh };
}
