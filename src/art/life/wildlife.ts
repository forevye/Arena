import type { BuildingInst } from '../../../shared/types';
import type { LivestockState } from '../../../shared/contract/v3';
import type { IsoCamera } from '../../iso/camera';
import type { SceneryItem } from '../world/types';
import type { LifeQuality } from './tuning';

type WildlifeKind = 'duck' | 'frog' | 'fish' | 'butterfly' | 'bee' | 'bird' | 'chicken' | 'cow' | 'sheep';

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke?: string): void {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
function project(cam: IsoCamera, x: number, y: number, z = 0): { x: number; y: number } { return cam.project(x, y, z); }
function drawDuck(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, t: number, scale: number): void {
  const p = project(cam, x, y, .18), k = Math.max(.65, cam.scale * .052 * scale);
  ellipse(ctx, p.x, p.y + 4 * k, 8 * k, 2.8 * k, 'rgba(23,65,78,.25)');
  ellipse(ctx, p.x, p.y, 7 * k, 4.7 * k, '#F5F0DF', '#B89E78');
  ellipse(ctx, p.x + 5 * k, p.y - 3.5 * k, 3.7 * k, 3.5 * k, '#F5F0DF', '#B89E78');
  ellipse(ctx, p.x + 8.2 * k, p.y - 2.7 * k, 2.5 * k, 1.1 * k, '#E9983D');
  ellipse(ctx, p.x + 6.1 * k, p.y - 4.6 * k, .8 * k, .8 * k, '#292722');
  ctx.strokeStyle = '#D3A04E'; ctx.lineWidth = 1.2 * k; ctx.beginPath(); ctx.moveTo(p.x - 1 * k, p.y + 3 * k); ctx.lineTo(p.x - 2 * k, p.y + 5.2 * k); ctx.stroke();
  ctx.strokeStyle = 'rgba(225,250,255,.55)'; ctx.lineWidth = 1.2 * k; ctx.beginPath(); ctx.ellipse(p.x, p.y + 5 * k, (10 + Math.sin(t * 2) * 1.2) * k, 2 * k, 0, 0, Math.PI * 2); ctx.stroke();
}
function drawFrog(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, t: number, scale: number): void {
  const hop = Math.max(0, Math.sin(t * 2.4 + x * 2 + y) * .12), p = project(cam, x, y, hop), k = Math.max(.6, cam.scale * .045 * scale);
  ellipse(ctx, p.x, p.y + 2 * k, 5.5 * k, 3.7 * k, '#62AC54', '#3B7D43');
  ellipse(ctx, p.x - 3 * k, p.y - 2 * k, 2.2 * k, 2.2 * k, '#82C964'); ellipse(ctx, p.x + 3 * k, p.y - 2 * k, 2.2 * k, 2.2 * k, '#82C964');
  ellipse(ctx, p.x - 3 * k, p.y - 2 * k, .65 * k, .8 * k, '#263328'); ellipse(ctx, p.x + 3 * k, p.y - 2 * k, .65 * k, .8 * k, '#263328');
}
function drawFish(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, t: number, scale: number): void {
  const p = project(cam, x, y, .045), k = Math.max(.45, cam.scale * .035 * scale), sway = Math.sin(t * 1.6 + x) * 2 * k;
  ctx.globalAlpha = .68; ellipse(ctx, p.x, p.y + sway, 4.8 * k, 2.4 * k, '#D6F4F7');
  ctx.beginPath(); ctx.moveTo(p.x - 4 * k, p.y + sway); ctx.lineTo(p.x - 8 * k, p.y - 3 * k + sway); ctx.lineTo(p.x - 8 * k, p.y + 3 * k + sway); ctx.closePath(); ctx.fillStyle = '#8DD0E0'; ctx.fill();
  ellipse(ctx, p.x + 2 * k, p.y - .6 * k + sway, .45 * k, .45 * k, '#316277'); ctx.globalAlpha = 1;
}
function drawButterfly(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, t: number, scale: number): void {
  const p = project(cam, x, y, .6 + Math.sin(t * 2.2 + x) * .18), k = Math.max(.5, cam.scale * .04 * scale), flap = .55 + Math.abs(Math.sin(t * 8 + y));
  ellipse(ctx, p.x - 2.6 * k, p.y, 2.8 * k * flap, 2 * k, '#F49BC5'); ellipse(ctx, p.x + 2.6 * k, p.y, 2.8 * k * flap, 2 * k, '#9C8DE2');
  ctx.strokeStyle = '#5B4657'; ctx.lineWidth = Math.max(.7, k * .45); ctx.beginPath(); ctx.moveTo(p.x, p.y - 2 * k); ctx.lineTo(p.x, p.y + 3 * k); ctx.stroke();
}
function drawBee(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, t: number, scale: number): void {
  const p = project(cam, x, y, .46 + Math.sin(t * 5 + x) * .12), k = Math.max(.45, cam.scale * .032 * scale);
  ellipse(ctx, p.x, p.y, 2.6 * k, 1.8 * k, '#F5C94C', '#76542D');
  ctx.strokeStyle = '#514231'; ctx.lineWidth = 1.1 * k; ctx.beginPath(); ctx.moveTo(p.x - .6 * k, p.y - 1.6 * k); ctx.lineTo(p.x - .6 * k, p.y + 1.6 * k); ctx.stroke();
  ellipse(ctx, p.x - 1.3 * k, p.y - 2 * k, 1.2 * k, .8 * k, 'rgba(235,250,255,.8)'); ellipse(ctx, p.x + 1.3 * k, p.y - 2 * k, 1.2 * k, .8 * k, 'rgba(235,250,255,.8)');
}
function drawBird(ctx: CanvasRenderingContext2D, cam: IsoCamera, x: number, y: number, t: number, scale: number): void {
  const flap = Math.sin(t * 5 + x) * .08, p = project(cam, x, y, 1.1), k = Math.max(.55, cam.scale * .044 * scale);
  ellipse(ctx, p.x, p.y, 4 * k, 2.7 * k, '#6D8B61');
  ctx.strokeStyle = '#536C4A'; ctx.lineWidth = 1.3 * k; ctx.beginPath(); ctx.moveTo(p.x - 1 * k, p.y); ctx.quadraticCurveTo(p.x - 4 * k, p.y - (3 + flap * 10) * k, p.x - 6 * k, p.y - 2 * k); ctx.moveTo(p.x + 1 * k, p.y); ctx.quadraticCurveTo(p.x + 4 * k, p.y - (3 - flap * 10) * k, p.x + 6 * k, p.y - 2 * k); ctx.stroke();
}
function drawFarmAnimal(ctx: CanvasRenderingContext2D, cam: IsoCamera, kind: 'chicken' | 'cow' | 'sheep', x: number, y: number, t: number, scale: number): void {
  const p = project(cam, x, y, 0), k = Math.max(.65, cam.scale * .06 * scale), bob = Math.sin(t * 2 + x * 4) * 1.2 * k;
  ellipse(ctx, p.x, p.y + 3 * k, (kind === 'cow' ? 8 : 5.5) * k, 2.4 * k, 'rgba(34,38,30,.23)');
  if (kind === 'cow') {
    ellipse(ctx, p.x, p.y - 2 * k + bob, 8 * k, 5 * k, '#F4F0E6', '#927F68'); ellipse(ctx, p.x + 6 * k, p.y - 4 * k + bob, 3.8 * k, 3.6 * k, '#F4F0E6', '#927F68');
    ellipse(ctx, p.x - 2 * k, p.y - 3 * k + bob, 2.4 * k, 2.3 * k, '#65524C'); ellipse(ctx, p.x + 2 * k, p.y + bob, 2.7 * k, 2 * k, '#65524C');
  } else if (kind === 'sheep') {
    for (let i = 0; i < 5; i++) ellipse(ctx, p.x + (i - 2) * 2.5 * k, p.y - 2 * k + bob - (i % 2) * 2 * k, 2.6 * k, 2.6 * k, '#F2EEE4', '#B9B0A1');
    ellipse(ctx, p.x + 5 * k, p.y - 3 * k + bob, 2.4 * k, 2.6 * k, '#564B45');
  } else {
    ellipse(ctx, p.x, p.y - 1.5 * k + bob, 5.3 * k, 4.2 * k, '#F4E5C4', '#AA8C59');
    ellipse(ctx, p.x + 4 * k, p.y - 4 * k + bob, 2.8 * k, 2.6 * k, '#F4E5C4', '#AA8C59');
    ctx.fillStyle = '#C85A48'; ctx.beginPath(); ctx.moveTo(p.x + 3 * k, p.y - 7 * k + bob); ctx.lineTo(p.x + 7 * k, p.y - 7 * k + bob); ctx.lineTo(p.x + 5 * k, p.y - 4 * k + bob); ctx.fill();
  }
}

/** Küçük, görsel-only ekosistem. Üretim kurallarını çalıştırmaz ve kayıt/ekonomi durumuna müdahale etmez. */
export function drawFarmWildlife(
  ctx: CanvasRenderingContext2D, cam: IsoCamera, decor: readonly SceneryItem[], buildings: readonly BuildingInst[], livestock: LivestockState | undefined,
  time: number, reducedMotion: boolean, quality: LifeQuality, livingWorld: boolean,
): void {
  if (!livingWorld) return;
  const t = reducedMotion ? 0 : time;
  const factor = quality === 'low' ? .55 : quality === 'medium' ? .78 : 1;
  const ponds = decor.filter(d => d.kind === 'duck_pond' || d.kind === 'lily_pond' || d.kind === 'river' || d.kind === 'waterfall');
  const flowers = decor.filter(d => d.kind === 'flower_bed' || d.kind === 'lavender_bed');
  const trees = decor.filter(d => ['tree','pine','cherry_tree','apple_tree','peach_tree','pear_tree','orange_tree','plum_tree','oak_tree','willow_tree'].includes(d.kind));
  ponds.forEach((pond, i) => {
    const n = quality === 'low' ? 1 : 2;
    for (let j = 0; j < n; j++) {
      const a = t * .33 + j * Math.PI + i * .8;
      drawDuck(ctx, cam, pond.x + Math.cos(a) * .24, pond.y + Math.sin(a) * .16, t, factor);
      drawFish(ctx, cam, pond.x + Math.sin(t * .65 + j * 2) * .35, pond.y + Math.cos(t * .5 + j) * .18, t, factor);
    }
    if (quality !== 'low') drawFrog(ctx, cam, pond.x + .76, pond.y + .48, t, factor);
  });
  flowers.forEach((flower, i) => {
    const n = quality === 'low' ? 1 : quality === 'medium' ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const a = t * (.4 + j * .05) + j * 2.6 + i;
      const x = flower.x + Math.cos(a) * .62, y = flower.y + Math.sin(a) * .38;
      drawBee(ctx, cam, x, y, t, factor);
      if (j === 0 || quality === 'high') drawButterfly(ctx, cam, x + .2, y - .16, t, factor);
    }
  });
  trees.forEach((tree, i) => { if (quality !== 'low' || i % 3 === 0) drawBird(ctx, cam, tree.x + .22, tree.y - .08, t, factor); });
  const pens = livestock?.pens;
  if (!pens) return;
  const home = buildings.find(b => b.kind === 'barn') ?? buildings.find(b => b.kind === 'shelter');
  if (!home) return;
  for (const kind of ['chicken', 'cow', 'sheep'] as const) {
    const count = pens[kind]?.count ?? 0;
    const visible = Math.min(quality === 'low' ? 1 : quality === 'medium' ? 2 : 4, Math.ceil(count / 2));
    for (let i = 0; i < visible; i++) {
      const a = t * .18 + i * 2.4 + (kind === 'cow' ? 1 : kind === 'sheep' ? 2 : 0);
      const x = home.x + 1.5 + Math.cos(a) * (1.1 + i * .12), y = home.y + 1.6 + Math.sin(a) * .65;
      drawFarmAnimal(ctx, cam, kind, x, y, t, factor);
    }
  }
}
