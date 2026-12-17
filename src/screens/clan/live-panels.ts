// GÖREVLER sekmesinin canlı işlem panelleri: sıradaki hedef, haftalık görevler, komutan (kahraman), etkinlikler,
// başarımlar ve savaş geçmişi. Hepsi shared/liveops kurallarından okur; ilerleme yalnızca gerçek oyun olaylarından gelir.
import { shell } from '../../app/shell';
import { now, update } from '../../app/store';
import { sfx } from '../../app/audio';
import { h } from '../../ui/dom';
import { icon } from '../../ui/widgets';
import { fmtNum } from '../../ui/format';
import { getChestUrl } from '../../art';
import { heroPortraitUrl } from '../../art/hero';
import { CHEST_MAP } from '../../../shared/rules/data';
import type { ChestType, SaveData } from '../../../shared/types';
import { HEROES, type LiveReward } from '../../../shared/liveops/defs';
import { HERO_TIER_NAMES, canUnlockHero, heroLevel, heroTexts, heroTier, selectHero, selectedHero, unlockHero, upgradeHero, upgradeInfo } from '../../../shared/liveops/heroes';
import { claimAnyQuest, weeklyQuestViews, weeklyResetIn, type QuestView } from '../../../shared/liveops/quests';
import { achievementLines, claimAchievement } from '../../../shared/liveops/achievements';
import { claimEventReward, eventViews, type EventView } from '../../../shared/liveops/events';
import { historySummary } from '../../../shared/liveops/history';
import { roadmap } from '../../../shared/liveops/roadmap';
import { ensureLive } from '../../../shared/liveops/state';
import { leftText } from '../../../shared/liveops/time';
import { sxBar, sxBtn, sxEmpty, sxPanelWith, sxTag } from '../profile/sx';

const chip = (text: string, ic?: 'gold' | 'gem'): HTMLElement => h('span', { class: 'sx-chip sx-chip--sm' }, ic ? icon(ic) : null, h('b', { class: 'num' }, text));
function chips(r: LiveReward): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (r.gold) out.push(chip('+' + fmtNum(r.gold), 'gold'));
  if (r.gems) out.push(chip('+' + fmtNum(r.gems), 'gem'));
  if (r.essence) out.push(chip('+' + fmtNum(r.essence) + ' öz'));
  if (r.xp) out.push(chip('+' + fmtNum(r.xp) + ' XP'));
  if (r.chest) out.push(h('span', { class: 'sx-chip sx-chip--sm' }, h('img', { class: 'sx-chip-img', src: getChestUrl(r.chest as ChestType, false), alt: '' }), h('b', null, CHEST_MAP[r.chest]?.name ?? 'Sandık')));
  return out;
}
const toastResult = (r: { ok: boolean; reason?: string }, ok: string): void => {
  if (r.ok) { sfx('coin'); shell.toast(ok, 'ok'); } else shell.toast(r.reason ?? 'Şu an yapılamaz.', 'warn');
};

export function livePanels(s: SaveData, t: number, refresh: () => void): HTMLElement[] {
  const out: HTMLElement[] = [];

  // ── Sıradaki hedef ──
  const road = roadmap(s);
  if (road.next) {
    const n = road.next;
    out.push(sxPanelWith({ title: 'Sıradaki Hedef', aside: `Sv. ${road.level}` },
      h('div', { class: 'sx-quest' }, h('div', { class: 'sx-grow' },
        h('b', { class: 'sx-line-title' }, n.name), h('small', { class: 'sx-line-sub' }, `${n.need} gerekir · ${n.desc}`),
        sxBar(Math.min(1, n.have / Math.max(1, n.goal)), `${fmtNum(Math.min(n.have, n.goal))}/${fmtNum(n.goal)}`, 'violet')))));
  }

  // ── Haftalık görevler ──
  const questRow = (q: QuestView): HTMLElement => h('div', { class: `sx-quest ${q.claimed ? 'is-claimed' : q.done ? 'is-done' : ''}` },
    h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, q.name), h('small', { class: 'sx-line-sub' }, q.desc),
      sxBar(q.progress / q.goal, `${fmtNum(q.progress)}/${fmtNum(q.goal)}`, q.done ? 'gold' : 'violet'), h('div', { class: 'sx-chips' }, ...chips(q.reward))),
    q.claimed ? sxTag('ALINDI', 'ok') : sxBtn('Ödülü Al', { tone: 'gold', small: true, disabled: !q.done, onClick: () => { toastResult(update(x => claimAnyQuest(x, 'weekly', q.id, now())), 'Haftalık görev ödülü alındı.'); refresh(); } }));
  const weekly = weeklyQuestViews(s, t);
  out.push(sxPanelWith({ title: 'Haftalık Görevler', aside: `Yenilenmesine ${leftText(weeklyResetIn(t))}` }, weekly.length ? h('div', { class: 'sx-list' }, ...weekly.map(questRow)) : sxEmpty('Haftalık görevler hazırlanıyor.')));

  // ── Komutan (kahraman) ──
  const sel = selectedHero(s);
  const heroRows = HEROES.map(def => {
    const lv = heroLevel(s, def.id), owned = lv > 0, tx = heroTexts(def, Math.max(1, lv));
    const up = upgradeInfo(s, def.id), can = canUnlockHero(s, def.id);
    const actions: HTMLElement[] = [];
    if (!owned) actions.push(sxBtn(`Aç · ${fmtNum(def.unlock.gold)} altın, ${def.unlock.essence} öz`, { tone: 'gold', small: true, disabled: !can.ok, onClick: () => { toastResult(update(x => unlockHero(x, def.id)), `${def.name} artık seninle.`); refresh(); } }));
    else {
      actions.push(sel?.id === def.id ? sxTag('SEÇİLİ', 'ok') : sxBtn('Savaşa Götür', { tone: 'violet', small: true, onClick: () => { update(x => selectHero(x, def.id)); refresh(); } }));
      if (lv < 10) actions.push(sxBtn(up.cost ? `Yükselt · ${fmtNum(up.cost.gold)} altın, ${up.cost.essence} öz` : 'Yükselt', { tone: 'gold', small: true, disabled: !up.ok, onClick: () => { toastResult(update(x => upgradeHero(x, def.id)), `${def.name} yükseldi.`); refresh(); } }));
    }
    return h('div', { class: `sx-quest ${owned ? '' : 'is-locked'}` },
      h('img', { class: 'sx-hero-img', src: heroPortraitUrl(def.id, Math.max(1, lv)), alt: '', width: '56', height: '56' }),
      h('div', { class: 'sx-grow' },
        h('b', { class: 'sx-line-title' }, `${def.name} · ${def.title}`),
        h('small', { class: 'sx-line-sub' }, owned ? `Seviye ${lv} · ${HERO_TIER_NAMES[heroTier(lv)]}` : `Oyuncu seviyesi ${def.unlock.level} gerekir`),
        h('small', { class: 'sx-line-sub' }, tx.passive), h('small', { class: 'sx-line-sub' }, tx.active),
        !owned && !can.ok && can.reason && !/seviyede açılır/.test(can.reason) ? h('small', { class: 'sx-line-sub' }, can.reason) : owned && !up.ok && up.reason && lv < 10 ? h('small', { class: 'sx-line-sub' }, up.reason) : null,
        h('div', { class: 'sx-chips' }, ...actions)));
  });
  out.push(sxPanelWith({ title: 'Komutan', aside: sel ? 'Baskına katılır' : 'Kahramansız' }, h('div', { class: 'sx-list' }, ...heroRows)));

  // ── Etkinlikler ──
  const eventRow = (e: EventView): HTMLElement => {
    const tag = e.status === 'active' ? sxTag('AKTİF', 'ok') : e.status === 'grace' ? sxTag('ÖDÜL SÜRESİ', 'ok') : e.status === 'locked' ? sxTag(`SV. ${e.minLevel}`, 'soon') : sxTag('YAKINDA', 'soon');
    const when = e.status === 'active' ? `Bitişe ${leftText(e.leftMs)}` : e.status === 'grace' ? `Ödül için ${leftText(e.leftMs)} kaldı` : e.status === 'locked' ? `${e.minLevel}. seviyede açılır` : `Başlamasına ${leftText(e.leftMs)}`;
    return h('div', { class: `sx-quest ${e.claimed ? 'is-claimed' : e.complete ? 'is-done' : ''}` },
      h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, e.name, ' ', tag), h('small', { class: 'sx-line-sub' }, `${e.desc} · ${when}`),
        ...e.objectives.map(o => h('div', null, h('small', { class: 'sx-line-sub' }, o.name), sxBar(o.value / o.goal, `${fmtNum(o.value)}/${fmtNum(o.goal)}`, o.done ? 'gold' : 'violet'))),
        h('div', { class: 'sx-chips' }, ...chips(e.reward))),
      e.claimed ? sxTag('ALINDI', 'ok') : sxBtn('Ödülü Al', { tone: 'gold', small: true, disabled: !e.claimable, onClick: () => { toastResult(update(x => claimEventReward(x, e.id, now())), 'Etkinlik ödülü alındı.'); refresh(); } }));
  };
  out.push(sxPanelWith({ title: 'Etkinlikler', aside: 'UTC takvimi' }, h('div', { class: 'sx-list' }, ...eventViews(s, t).map(eventRow))));

  // ── Başarımlar ──
  const lines = achievementLines(s).filter(l => !l.complete || l.ready);
  const achRow = (l: ReturnType<typeof achievementLines>[number]): HTMLElement => {
    const next = l.next;
    return h('div', { class: `sx-quest ${l.ready ? 'is-done' : ''}` },
      h('div', { class: 'sx-grow' }, h('b', { class: 'sx-line-title' }, l.name, ` · ${l.claimed}/${l.tiers.length}`), h('small', { class: 'sx-line-sub' }, l.desc),
        next ? sxBar(Math.min(1, l.value / next.goal), `${fmtNum(Math.min(l.value, next.goal))}/${fmtNum(next.goal)}`, l.ready ? 'gold' : 'violet') : null,
        next ? h('div', { class: 'sx-chips' }, ...chips(next.reward)) : null),
      l.ready ? sxBtn('Al', { tone: 'gold', small: true, onClick: () => { toastResult(update(x => claimAchievement(x, l.id, now())), 'Başarım ödülü alındı.'); refresh(); } }) : null);
  };
  out.push(sxPanelWith({ title: 'Başarımlar', aside: `${lines.filter(l => l.ready).length} ödül hazır` }, lines.length ? h('div', { class: 'sx-list' }, ...lines.map(achRow)) : sxEmpty('Tüm kademeler tamamlandı.')));

  // ── Savaş geçmişi ──
  const hist = ensureLive(s).history.slice(0, 10), sum = historySummary(s);
  const histRow = (r: (typeof hist)[number]): HTMLElement => h('div', { class: 'sx-quest' },
    h('div', { class: 'sx-grow' },
      h('b', { class: 'sx-line-title' }, `${r.mode === 'defense' ? 'Savunma testi' : r.mode === 'raid' ? 'Baskın' : 'Arena'} · ${r.opponent}`, ' ', r.mode === 'defense' ? sxTag('TEST', 'soon') : r.outcome === 'win' ? sxTag('ZAFER', 'ok') : r.outcome === 'lose' ? sxTag('YENİLGİ', 'soon') : sxTag('BERABERLİK', 'soon')),
      h('small', { class: 'sx-line-sub' }, [new Date(r.t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
        r.mode === 'raid' ? `${r.stars}★ · %${r.destruction} yıkım` : r.mode === 'arena' ? `${r.towers}-${r.lostTowers} kule` : '',
        r.mode === 'defense' ? '' : `${r.trophies >= 0 ? '+' : ''}${r.trophies} kupa · +${fmtNum(r.gold)} altın`, r.hero ? 'kahramanlı' : ''].filter(Boolean).join(' · '))));
  out.push(sxPanelWith({ title: 'Savaş Geçmişi', aside: sum.total ? `${sum.wins}Z ${sum.losses}Y` : '' }, hist.length ? h('div', { class: 'sx-list' }, ...hist.map(histRow)) : sxEmpty('Henüz kayıtlı savaş yok.')));
  return out;
}
