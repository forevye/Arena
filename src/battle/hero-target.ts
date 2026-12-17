// Kahraman yeteneğinin OTOMATİK hedefi: küçük ekranda nişan almak yerine tek dokunuş.
//  - kalkan / hız: dost birliklerin en yoğun olduğu nokta
//  - yıldırım: yarıçapa en çok yapı (ve düşman birlik) sığan nokta
// Saf işlev: aynı sahne → aynı hedef.
import type { RaidSim } from '../sim';

export interface Target { x: number; y: number }

export function heroTarget(sim: Pick<RaidSim, 'hero' | 'units' | 'buildings'>): Target | null {
  const hero = sim.hero;
  if (!hero) return null;
  const r2 = hero.radius * hero.radius;
  const near = (a: Target, b: Target): boolean => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r2;
  const allies = sim.units.filter(u => u.team === 0 && u.hp > 0);
  if (hero.fx === 'lightning') {
    const live = sim.buildings.filter(b => !b.destroyed && b.kind !== 'fence');
    const pool = live.length ? live : sim.buildings.filter(b => !b.destroyed);
    if (!pool.length) return null;
    const foes = sim.units.filter(u => u.team !== 0 && u.hp > 0);
    const center = (b: { x: number; y: number; w: number; d: number }): Target => ({ x: b.x + b.w / 2, y: b.y + b.d / 2 });
    const cx = allies.length ? allies.reduce((n, u) => n + u.x, 0) / allies.length : 0;
    let best: Target | null = null, bestScore = -1, bestDist = Infinity;
    for (const b of pool) {
      const c = center(b);
      const score = pool.filter(o => near(c, center(o))).length + foes.filter(u => near(c, u)).length;
      const dist = Math.abs(c.x - cx);
      if (score > bestScore || (score === bestScore && dist < bestDist)) { best = c; bestScore = score; bestDist = dist; }
    }
    return best;
  }
  if (!allies.length) return null;
  let best: Target | null = null, bestScore = -1;
  for (const u of allies) {
    const score = allies.filter(o => near(u, o)).length;
    if (score > bestScore) { best = { x: u.x, y: u.y }; bestScore = score; }
  }
  return best;
}
