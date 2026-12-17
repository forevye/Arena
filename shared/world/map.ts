// Dünya haritası: ilk mahalleler eski kayıtlarla aynı kalır; dış halkalar koordinata göre deterministik üretilir.
import type { BotFarmSave } from '../types';
import type { WorldPlot } from '../contract/v3';
import { hashStr, mulberry32, rngInt, shuffle } from '../rng';
import cfg from '../balance/world.json' with { type: 'json' };
import { plotId } from './plots';

interface BotDef { key: string; name: string; botId: string; avatar: string; power: number; trophies: number }
interface WorldCfg {
  grid: { min: number; max: number }; blockSize: number; trophyJitter: number;
  ringBots: number[]; emptyName: string; bots: BotDef[];
}
const C = cfg as WorldCfg;

export const WORLD_MIN = C.grid.min;
export const WORLD_MAX = C.grid.max;
export const BLOCK_SIZE = C.blockSize;
export const EMPTY_PLOT_NAME = C.emptyName;

/** Sabit düzendeki bir parsel (oyuncuya özgü alanlar yok). */
export interface BasePlot { id: string; gx: number; gy: number; kind: 'me' | 'land' | 'bot' | 'empty'; ring: number; name: string; level: number; trophies: number; farm?: BotFarmSave }

export { plotId };   // tanım shared/world/plots.ts'te (kural katmanı ve arayüz aynı kimliği kullanır)
export const blockOf = (g: number): number => Math.floor(g / BLOCK_SIZE);
export const ringOf = (gx: number, gy: number): number => Math.max(Math.abs(blockOf(gx)), Math.abs(blockOf(gy)));

export interface Layout { plots: BasePlot[]; byId: Map<string, BasePlot> }
const cache = new Map<number, Layout>();

/** Aynı tohum her zaman aynı düzeni verir; sonuç önbelleğe alınır, DIŞARIDA DEĞİŞTİRİLMEMELİDİR. */
export function layoutFor(seed: number): Layout {
  const sd = seed >>> 0;
  const hit = cache.get(sd);
  if (hit) return hit;
  const rng = mulberry32((sd ^ 0x5eed0a11) >>> 0);
  const plots: BasePlot[] = [];
  const rings: BasePlot[][] = C.ringBots.map(() => []);
  for (let gy = WORLD_MIN; gy <= WORLD_MAX; gy++) {
    for (let gx = WORLD_MIN; gx <= WORLD_MAX; gx++) {
      const me = gx === 0 && gy === 0;
      const p: BasePlot = { id: plotId(gx, gy), gx, gy, kind: me ? 'me' : 'empty', ring: ringOf(gx, gy), name: me ? '' : C.emptyName, level: 0, trophies: 0 };
      plots.push(p);
      if (!me) (rings[Math.min(p.ring, rings.length - 1)]).push(p);
    }
  }
  // Botlar zorluk sırasıyla (JSON sırası) halkalara bölünür; halka içinde yerleri ve sırası tohumla karışır.
  let next = 0;
  C.ringBots.forEach((count, r) => {
    const take = r === C.ringBots.length - 1 ? C.bots.length - next : count;
    const group = shuffle(rng, C.bots.slice(next, next + take));
    next += take;
    const spots = shuffle(rng, rings[r]).slice(0, group.length);
    spots.forEach((p, i) => {
      const b = group[i];
      const trophies = Math.max(0, b.trophies + rngInt(rng, -C.trophyJitter, C.trophyJitter));
      p.kind = 'bot'; p.name = b.name; p.level = b.power; p.trophies = trophies;
      p.farm = { id: p.id, botId: b.botId, name: b.name, avatar: b.avatar, seed: Math.imul(sd ^ hashStr(b.key), 2654435761) >>> 0, power: b.power, trophies };
    });
  });
  const layout: Layout = { plots, byId: new Map(plots.map(p => [p.id, p])) };
  if (cache.size >= 8) cache.clear();
  cache.set(sd, layout);
  return layout;
}

/** Sabit haritanın dışı: koordinat ve dünya tohumu aynıysa aynı ülke/parsel çıkar. */
export function generatedPlot(seed: number, gx: number, gy: number): BasePlot {
  const id = plotId(gx, gy), sd = seed >>> 0;
  if (gx === 0 && gy === 0) return { id, gx, gy, kind: 'me', ring: 0, name: '', level: 1, trophies: 0 };
  const ring = Math.max(Math.abs(gx), Math.abs(gy), ringOf(gx, gy));
  const h = hashStr(`${sd}:${gx}:${gy}:country`);
  const r = h / 4294967296;
  // Dış bölgelerdeki her parselin yaklaşık üçte biri NPC ülkesi; geri kalanı keşfedilebilir boş arazi.
  if (r >= 0.34) return { id, gx, gy, kind: 'empty', ring, name: C.emptyName, level: 0, trophies: 0 };
  const pick = C.bots[(hashStr(`${sd}:${gx}:${gy}:ruler`) >>> 0) % C.bots.length];
  const power = Math.min(5, pick.power + Math.floor(ring / 7));
  const trophies = Math.max(0, pick.trophies + ring * 65 + ((hashStr(`${gx}:${gy}:cups`) % 61) - 30));
  const suffix = (hashStr(`${gx}:${gy}:name`) % 900) + 100;
  const name = `${pick.name.split(' ')[0]} ${suffix}`.slice(0, 24);
  const farm: BotFarmSave = {
    id, botId: pick.botId, name, avatar: pick.avatar,
    seed: Math.imul(sd ^ hashStr(`${gx},${gy},${pick.key}`), 2654435761) >>> 0,
    power, trophies,
  };
  return { id, gx, gy, kind: 'bot', ring, name, level: power, trophies, farm };
}

export const toWorldPlot = (p: BasePlot): WorldPlot => ({
  id: p.id, gx: p.gx, gy: p.gy, kind: p.kind, name: p.name, level: p.level, trophies: p.trophies,
  ...(p.farm ? { farm: { ...p.farm } } : {}),
});
