// Savaş başlatıcı: 'startArena' / 'startRaid' / 'startDefense' pencereleri, tam ekran görünüm ve sonuç kaydı.
// Bağlamak için src/app/screens.ts içinde `registerBattle()` çağrılmalıdır.
import { h } from '../ui/dom';
import { fmtNum, signed } from '../ui/format';
import { shell } from './shell';
import { getSave, now, persistNow, rng, update } from './store';
import { raidLoot } from '../../shared/rules/progress';
import type { BattleResult, BotFarmSave, Rewards } from '../../shared/types';
import { ArenaView } from '../battle/ArenaView';
import { RaidView } from '../battle/RaidView';
import { isDebug, type BattleViewOpts } from '../battle/hud';
import { arenaProblem, arenaSetup, defenseSetup, pickBot, raidProblem, raidSetup, type Problem } from '../battle/setup';
import { createSettlement } from '../battle/settle';
import { selectedHero } from '../../shared/liveops/heroes';
import { botFarm, botSide, createArenaSim, createRaidSim, SIM_IS_MOCK } from '../battle/sim-source';

interface Screen { el: HTMLElement; start(): void; destroy(): void }

/** Aynı anda yalnızca bir savaş açılabilir. */
let busy = false;

export function registerBattle(): void {
  shell.registerOpener('startArena', (arg?: { botId?: string }) => startArena(arg?.botId));
  shell.registerOpener('startRaid', (arg?: { opponent?: BotFarmSave }) => startRaid(arg?.opponent));
  shell.registerOpener('startDefense', () => startDefense());
}

function ready(): boolean {
  if (busy) return false;
  // test taklidi oyuncuya gerçek savaş gibi sunulmaz
  if (SIM_IS_MOCK && !isDebug()) { shell.toast('Savaş motoru henüz bağlanmadı.', 'warn'); return false; }
  return true;
}

function sendToFix(p: Problem): void {
  shell.toast(p.message, 'warn', 2800);
  if (shell.hasOpener(p.fix)) shell.open(p.fix); else shell.goto('cards');
}

function viewOpts(): Omit<BattleViewOpts, 'onEnd'> {
  const s = getSave().settings;
  return { quality: s.quality, reducedMotion: s.reducedMotion, mock: SIM_IS_MOCK };
}

function launch(create: (onEnd: (r: BattleResult) => void) => Screen, target?: { id: string; power: number }, hero?: string | null): boolean {
  persistNow(); // savaş öncesi kayıt
  const settle = createSettlement(target, { hero });
  let view: Screen | null = null;
  let layer: { close(): void } | null = null;
  let finished = false;
  const close = (): void => { view?.destroy(); layer?.close(); view = null; layer = null; busy = false; };

  const onEnd = (result: BattleResult): void => {
    if (finished) return;
    finished = true;
    close();
    if (SIM_IS_MOCK) { summary(result, null); return; } // taklit sonucu kayda işlenmez
    const done = update(s => settle(s, result, rng, now()));
    persistNow();
    if (shell.hasOpener('result')) shell.open('result', { result: done.result, rewards: done.rewards });
    else summary(done.result, done.rewards);
  };

  busy = true;
  try {
    view = create(onEnd);
    // açık pencereler (ör. baskın hazırlığı) tam ekranın üstünde kalmasın
    for (let i = 0; i < 8 && shell.closeTopOverlay(); i++);
    layer = shell.fullscreen(view.el);
    view.start();
    return true;
  } catch (err) {
    console.error(err);
    close();
    shell.toast('Savaş başlatılamadı.', 'err');
    return false;
  }
}

function startArena(botId?: string): void {
  if (!ready()) return;
  const s = getSave();
  const problem = arenaProblem(s);
  if (problem) { sendToFix(problem); return; }
  launch(onEnd => {
    const setup = arenaSetup(s, pickBot(s.res.trophies, rng, botId), rng, botSide);
    return new ArenaView(createArenaSim(setup), setup, { ...viewOpts(), onEnd });
  });
}

/** Savaş gerçekten açıldıysa true döner. */
function startRaid(opponent?: BotFarmSave): boolean {
  if (!ready()) return false;
  if (!opponent) { shell.toast('Önce bir rakip seç.', 'warn'); return false; }
  const s = getSave();
  const problem = raidProblem(s);
  if (problem) { sendToFix(problem); return false; }
  return launch(onEnd => {
    const setup = raidSetup(s, opponent, botFarm, botSide);
    return new RaidView(createRaidSim(setup), setup, {
      ...viewOpts(), onEnd,
      lootPreview: destruction => raidLoot(getSave(), opponent, destruction, now()),
      repeat: (s.raid.cooldowns[opponent.id] ?? 0) > now(),
    });
  }, { id: opponent.id, power: opponent.power }, selectedHero(s)?.id ?? null);
}

function startDefense(): void {
  if (!ready()) return;
  const s = getSave();
  launch(onEnd => {
    const setup = defenseSetup(s, pickBot(s.res.trophies, rng), rng, botSide);
    return new RaidView(createRaidSim(setup), setup, { ...viewOpts(), onEnd, areaLevel: s.farm.areaLevel ?? 0 });
  });
}

/** 'result' penceresi (Claude 7) yoksa ya da test taklidi bağlıyken kısa özet. */
function summary(r: BattleResult, rewards: Rewards | null): void {
  const title = r.mode === 'defense' ? 'Savunma testi' : r.outcome === 'win' ? 'Zafer!' : r.outcome === 'draw' ? 'Berabere' : 'Yenilgi';
  const lines = [r.mode === 'arena' ? `Kuleler: ${r.theirTowers} – ${r.yourTowers}` : `Yıkım %${Math.floor(r.destruction)} · ${r.stars} yıldız`];
  if (!rewards) lines.push('Test simülasyonu: ödül verilmedi, kayıt değişmedi.');
  else {
    if (rewards.gold) lines.push(`+${fmtNum(rewards.gold)} altın`);
    if (rewards.xp) lines.push(`+${fmtNum(rewards.xp)} XP`);
    if (rewards.trophies) lines.push(`${signed(rewards.trophies)} kupa`);
    if (rewards.chest) lines.push('Sandık kazandın!');
    if (rewards.chestLost) lines.push('Sandık yuvaları dolu, sandık kaybedildi.');
    if (rewards.note) lines.push(rewards.note);
  }
  shell.modal({ title, body: h('div', { class: 'col center' }, ...lines.map(l => h('b', null, l))), actions: [{ label: 'Devam', kind: 'yellow' }] });
}
