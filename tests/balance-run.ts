// Denge koşusu (npm test'e dahil değil): npx tsx tests/balance-run.ts
// Başlangıç destesi (otomatik oyuncu = "dengeli" YZ) her bota karşı 3 seviye profilinde oynar.
import { createArenaSim, botSide } from '../src/sim';
import { B, BOTS } from '../shared/rules/data';
import { mulberry32 } from '../shared/rng';

const PROFILES = [{ level: 1, region: 1 }, { level: 3, region: 3 }, { level: 5, region: 4 }];
const N = 14;
let matches = 0;
for (const bot of BOTS) {
  const tally = { win: 0, lose: 0, draw: 0 };
  const perProfile = PROFILES.map(({ level, region }, p) => {
    let wins = 0;
    for (let i = 0; i < N; i++) {
      const seed = 1000 * p + 37 * i + 5;
      const levels = Object.fromEntries(B.starterDeck.map(id => [id, level]));
      const sim = createArenaSim({
        seed, theme: 'meadow', towerLevel: level, autoPlayer: true,
        player: { name: 'Oyuncu', deck: [...B.starterDeck], reserve: { ...B.starterReserve }, levels },
        enemy: botSide(bot.id, region, levels, mulberry32(seed + 1)),
      });
      for (let k = 0; k < 3000 && !sim.result(); k++) { sim.step(0.1); sim.drainEvents(); }
      const r = sim.result()!;
      tally[r.outcome]++; matches++;
      if (r.outcome === 'win') wins++;
    }
    return `sv${level}: %${Math.round(100 * wins / N)}`;
  });
  const total = tally.win + tally.lose + tally.draw, pct = (n: number) => Math.round(100 * n / total);
  console.log(`${bot.id.padEnd(10)} galibiyet %${pct(tally.win)}  mağlubiyet %${pct(tally.lose)}  beraberlik %${pct(tally.draw)}  (${perProfile.join(', ')})`);
}
console.log(`${matches} maç`);
