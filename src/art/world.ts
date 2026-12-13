// ÇİFTLİK DÜNYASI SANATI — GOTİK KARANLIK FANTEZİ HİSARI (izometrik: yaw 45°, elev 30°). Dışa açık imzalar SABİTTİR.
import type { BuildingKind, ThemeId } from '../../shared/types';
import { BUILDING_MAP } from '../../shared/rules/data';
import { type IsoCamera, makeFarmCamera } from '../iso/camera';
import { alpha, groundRect, lineWidth, shadow } from '../iso/draw';
import { gothic } from './world/theme';
import { type BCtx, blk, clamp01, pad } from './world/kit';
import { drawBarracks, drawCamp, drawClanhouse, drawKeep, Z0 } from './world/structures-core';
import { drawLab, drawMine, drawVault } from './world/structures-eco';
import { drawBoard, drawFence, drawTower } from './world/structures-def';
import { anatomyOf, drawConstruction, drawDamage, drawRuin, hitOver, hitUnder } from './world/states';
import { heightOf } from './world/heights';
import type { BuildingDrawOpts } from './world/types';

export type { BuildingState, BuildingDrawOpts, SceneryKind, SceneryItem } from './world/types';
export { GOTHIC_BUILDING_NAMES } from './world/theme';
export { drawScenery, makeFarmDecor, sceneryLabel } from './world/scenery';
export { drawFarmGround, drawWorldBackdrop } from './world/terrain';

type Builder = (b: BCtx) => void;
/** Sayısal seçenekleri sonlu değere indirger (NaN/Infinity tuvale sızmasın). */
const fin = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const fallback: Builder = b => { pad(b, b.x, b.y, b.w, b.d); blk(b, b.x + 0.35, b.y + 0.35, b.w - 0.7, b.d - 0.7, 0.9, b.th.stone, { z: Z0 }); };
const BUILDERS: Partial<Record<BuildingKind, Builder>> = { barn: drawKeep, shelter: drawBarracks, camp: drawCamp, clanhouse: drawClanhouse, goldfield: drawMine, storage: drawVault, lab: drawLab, tower: drawTower, fence: drawFence, board: drawBoard };

export function drawBuilding(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: BuildingKind, x: number, y: number, o: BuildingDrawOpts): void {
  const def = BUILDING_MAP[kind];
  const w = o.rot === 1 ? def.d : def.w, d = o.rot === 1 ? def.w : def.d;
  const th = gothic(o.theme), t = fin(o.t, 0);
  const lv = Math.max(1, Math.min(def.maxLevel, Math.floor(o.level) || 1));
  const hp = clamp01(fin(o.hp01, 1));
  const b: BCtx = { ctx, cam, th, t, kind, x, y, w, d, lv, o, dmg: 1 - hp, fill: clamp01(fin(o.fill, 0.5)), seed: ((Math.imul(x + 3, 73856093) ^ Math.imul(y + 5, 19349663)) >>> 0) };
  if (o.selected) {
    const pulse = 0.5 + Math.sin(t * 5) * 0.2;
    groundRect(ctx, cam, x - 0.12, y - 0.12, w + 0.24, d + 0.24, alpha('#FFE27A', 0.28 + pulse * 0.2), '#FFF3C4', Math.max(2, lineWidth(cam, 1.4)));
  }
  const building = o.state === 'constructing' || (o.level ?? 0) < 1;
  if (kind !== 'fence') shadow(ctx, cam, x + w / 2 + 0.2, y + d / 2 + 0.2, w * 0.62, d * 0.62);
  const hit = clamp01(fin(o.hit, 0));
  if (hit) hitUnder(b, hit);
  if (building) drawConstruction(b, clamp01(fin(o.progress, 0)));
  else if (o.state === 'ruined') drawRuin(b);
  else {
    (BUILDERS[kind] ?? fallback)(b);
    if (b.dmg >= 0.12) drawDamage(b, anatomyOf(b));
  }
  if (hit) hitOver(b, hit);
}

/** Yapının yaklaşık yüksekliği (dünya birimi): balon/ikon konumlandırma için. İmza sabit. */
export function buildingHeight(kind: BuildingKind, level: number): number {
  return heightOf(kind, level);
}

export function drawBuildingThumb(ctx: CanvasRenderingContext2D, w: number, h: number, kind: BuildingKind, level = 1, theme: ThemeId = 'meadow'): void {
  const def = BUILDING_MAP[kind];
  const cam = makeFarmCamera(40);
  const ht = buildingHeight(kind, level);
  const pts = [] as { x: number; y: number }[];
  for (const z of [0, ht]) for (const [x, y] of [[0, 0], [def.w, 0], [def.w, def.d], [0, def.d]]) pts.push(cam.project(x, y, z));
  const minX = Math.min(...pts.map(q => q.x)), maxX = Math.max(...pts.map(q => q.x)), minY = Math.min(...pts.map(q => q.y)), maxY = Math.max(...pts.map(q => q.y));
  const k = Math.min((w * 0.9) / (maxX - minX), (h * 0.9) / (maxY - minY)) * 40;
  cam.scale = k;
  const q = cam.project(def.w / 2, def.d / 2, ht / 2);
  cam.ox = w / 2 - q.x; cam.oy = h / 2 - q.y;
  drawBuilding(ctx, cam, kind, 0, 0, { level, theme, t: 0, fill: 0.7, fence: { px: false, nx: false, py: false, ny: false } });
}
