// Gotik sahne süsleri: aynı 14 SceneryKind, Karanlık Fantezi kılığında (ölü ağaç, kara çam, dikenli çalı, obsidyen/mezar taşı,
// hayalet çiçek, kemik yığını, lanetli havuz, parlayan mantar, kapüşonlu heykel, kafatası direği, demir fener, tabut/sandık,
// yanık kütük, yırtık sancak). Türler ve `makeFarmDecor` çıktısı eskisiyle BİREBİR aynıdır (kayıtlardaki kimlikler/ödüller bozulmasın).
import type { ThemeId } from '../../../shared/types';
import { hashStr, mulberry32 } from '../../../shared/rng';
import type { IsoCamera } from '../../iso/camera';
import { cone, groundCircle, poly, shadow } from '../../iso/draw';
import {
  type Gfx, type V3, LW, alpha, blk, crystal, cyl, darken, disc, embers, faceArch, faceLines, flame, glow, lighten, lines3, mix, orb, seedOf, skull3, slab,
} from './kit';
import { worldTheme, INK_G } from './theme';
import { TREE_KINDS, drawLivingTree } from './trees';
import type { FarmSeason, WorldStyle } from '../../../shared/contract/v3';
import type { SceneryItem, SceneryKind } from './types';

export type { SceneryItem, SceneryKind } from './types';

/** Arayüz için Gotik görünen ad (oyun verisi/ödül anahtarları değişmez). */
export function sceneryLabel(kind: SceneryKind, v = 0): string {
  switch (kind) {
    case 'tree': return v % 3 === 2 ? 'Perili Ağaç' : 'Kurumuş Ağaç';
    case 'pine': return 'Kara Çam';
    case 'bush': return 'Dikenli Çalı';
    case 'rock': return (['Obsidyen Kristal', 'Mezar Taşı', 'Kırık Sütun'] as const)[v % 3];
    case 'flowers': return 'Hayalet Çiçekler';
    case 'haystack': return 'Kemik Yığını';
    case 'pond': return 'Lanetli Havuz';
    case 'mushroom': return 'Parlayan Mantar';
    case 'snowman': return 'Kapüşonlu Heykel';
    case 'sign': return 'Kafatası Direği';
    case 'lamp': return 'Demir Fener';
    case 'crate': return v % 2 ? 'Mühürlü Sandık' : 'Lanetli Tabut';
    case 'stump': return 'Yanık Kütük';
    case 'banner': return 'Yırtık Savaş Sancağı';
    case 'cherry_tree': return 'Kiraz Ağacı'; case 'apple_tree': return 'Elma Ağacı'; case 'peach_tree': return 'Şeftali Ağacı';
    case 'pear_tree': return 'Armut Ağacı'; case 'orange_tree': return 'Portakal Ağacı'; case 'plum_tree': return 'Erik Ağacı';
    case 'oak_tree': return 'Meşe Ağacı'; case 'willow_tree': return 'Söğüt Ağacı'; case 'flower_bed': return 'Renkli Çiçek Bahçesi';
    case 'lavender_bed': return 'Lavanta Bahçesi'; case 'river': return 'Kıvrımlı Dere'; case 'waterfall': return 'Küçük Şelale';
    case 'wood_bridge': return 'Tahta Köprü'; case 'stone_bridge': return 'Taş Köprü'; case 'watermill': return 'Su Değirmeni';
    case 'lily_pond': return 'Nilüferli Gölet'; case 'duck_pond': return 'Ördekli Gölet'; case 'fountain': return 'Taş Çeşme'; case 'fishing_pier': return 'Balıkçı İskelesi';
    case 'stone_path': return 'Taş Yol'; case 'dirt_path': return 'Toprak Patika'; case 'gravel_path': return 'Çakıl Yol'; case 'wood_walkway': return 'Ahşap Yürüyüş Yolu';
    case 'spring_arch': return 'Bahar Çiçek Kemeri'; case 'summer_lantern': return 'Yaz Feneri'; case 'autumn_bale': return 'Sonbahar Hasat Süsü'; case 'winter_lights': return 'Kış Işıkları';
  }
}

/** Küçük daireleri TEK yolda çizer (solgun yapraklar, tomurcuklar…). */
function dots(g: Gfx, pts: readonly V3[], r: number, fill: string): void {
  const { ctx, cam } = g, rr = Math.max(1.2, r * cam.scale);
  ctx.beginPath();
  for (const [px, py, pz] of pts) { const p = cam.project(px, py, pz); ctx.moveTo(p.x + rr, p.y); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); }
  ctx.fillStyle = fill; ctx.fill();
}

/** Tırtıklı kara çam katmanı: tepe + zikzaklı etek (yalnız kameraya bakan yarım). Sağ yarı gölgelidir. */
function firTier(g: Gfx, x: number, y: number, r: number, z: number, h: number, c: string, shade = 0.24): void {
  const { ctx, cam } = g, phi = Math.atan2(cam.cosYaw, cam.sinYaw), apex = cam.project(x, y, z + h), mid = cam.project(x, y, z);
  const pts = [apex];
  for (let i = 0; i <= 8; i++) {
    const a = phi + (i / 4 - 1) * Math.PI / 2, odd = i % 2 === 1, rr = r * (odd ? 0.82 : 1);
    pts.push(cam.project(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + (odd ? 0.11 * h : 0)));
  }
  const lw = LW(g, 0.8);
  poly(ctx, pts, c, null, 0);
  poly(ctx, [apex, ...pts.slice(1).filter(p => p.x >= mid.x - 0.01).sort((a, b) => a.x - b.x)], darken(c, shade), null, 0);
  poly(ctx, pts, null, INK_G, lw);
}

export function drawScenery(ctx: CanvasRenderingContext2D, cam: IsoCamera, item: SceneryItem, theme: ThemeId, t: number, style: WorldStyle = 'gothic', season: FarmSeason = 'spring'): void {
  const living = style === 'living', th = worldTheme(theme, style, season), s = item.s ?? 1, v = item.v ?? 0, { x, y } = item, vv = v % 3;
  const g: Gfx = { ctx, cam, th, t }, lw = LW(g, 0.85), k = cam.scale, seed = seedOf(x, y, v);
  const bw = Math.max(1.6, k * 0.045 * s);
  const sh = (rx: number, ry: number, a?: number): void => shadow(ctx, cam, x, y, rx * s, ry * s, a);
  // Yaşayan Dünya ağaçları: tek parça, önbellekli sprite (Gotik dünya aşağıdaki özgün çizimleri kullanır)
  if (living && TREE_KINDS.has(item.kind) && drawLivingTree(ctx, cam, item.kind, x, y, s, v, season, t)) return;
  switch (item.kind) {
    case 'cherry_tree': case 'apple_tree': case 'peach_tree': case 'pear_tree': case 'orange_tree': case 'plum_tree': case 'oak_tree': case 'willow_tree': {
      sh(0.62, 0.58);
      const willow = item.kind === 'willow_tree', oak = item.kind === 'oak_tree';
      cyl(g, x, y, 0.14 * s, 0.72 * s, th.trunk, { rTop: 0.105 * s, lw });
      const seasonalCanopy = season === 'autumn' ? ['#C97838', '#D99A3C', '#A94F36'] : season === 'spring' ? ['#75B85C', '#8CCB69', '#F0B2CB'] : ['#5FAD54', '#76BD5B', '#4D994A'];
      const canopy = season === 'autumn' ? seasonalCanopy[vv % seasonalCanopy.length]! : willow ? '#78B66E' : oak ? '#4F9D4C' : seasonalCanopy[vv % seasonalCanopy.length]!;
      const winterBare = season === 'winter';
      const blobs: [number, number, number][] = willow
        ? [[0, -0.08, 0.78], [-0.33, -0.02, 0.65], [0.32, 0.02, 0.68], [-0.18, 0.24, 0.55], [0.2, 0.25, 0.58]]
        : [[0, 0, 0.72], [-0.35, 0.02, 0.55], [0.34, 0.04, 0.58], [-0.18, 0.25, 0.55], [0.2, 0.25, 0.55], [0, -0.27, 0.5]];
      if (winterBare) {
        const branches: [number, number, number, number][] = [[0, 0, -0.48, -0.32], [0, 0, 0.45, -0.38], [0, 0, -0.2, 0.52], [0, 0, 0.2, 0.46], [-0.2, -0.1, -0.43, -0.12], [0.2, -0.12, 0.46, -0.1]];
        for (const [ax, ay, bx, by] of branches) lines3(g, [[[x + ax * s, y + ay * s, 0.75 * s], [x + bx * s, y + by * s, 1.45 * s]]], '#76543B', Math.max(1.6, lw * 0.8));
        for (let i = 0; i < 5; i++) { const qx = x + Math.cos(i * 2.4) * 0.48 * s, qy = y + Math.sin(i * 2.4) * 0.32 * s; disc(g, qx, qy, 1.38 * s, 0.045 * s, '#F5FAFF', null); }
      } else {
        for (let i = 0; i < blobs.length; i++) {
          const [dx, dy, r] = blobs[i]; orb(g, x + dx * s, y + dy * s, r * s, r * 0.72 * s, i % 2 ? seasonalCanopy[(vv + 1) % seasonalCanopy.length]! : canopy, { z: (0.68 + (i % 3) * 0.12) * s, lw: lw * 0.65 });
        }
        if (season === 'spring') for (let i = 0; i < 9; i++) {
          const a = i * 2.18, fx = x + Math.cos(a) * 0.43 * s, fy = y + Math.sin(a) * 0.3 * s;
          disc(g, fx, fy, 1.07 * s, 0.034 * s, item.kind === 'cherry_tree' ? '#FFD1E0' : '#F7F4D4', null);
        }
      }
      if (willow) {
        for (let i = 0; i < 8; i++) {
          const dx = (i - 3.5) * 0.13 * s, sway = Math.sin(t * 1.6 + i) * 0.025 * s;
          lines3(g, [[[x + dx, y, 1.12 * s], [x + dx + sway, y + 0.04 * s, 0.62 * s]]], th.leafDark, Math.max(1.6, lw * 0.75));
        }
      }
      const fruitColors: Partial<Record<SceneryKind, string>> = { cherry_tree: '#D92F55', apple_tree: '#E53D3D', peach_tree: '#FFB18C', pear_tree: '#B4C94E', orange_tree: '#F59B32', plum_tree: '#76509B' };
      const fruit = fruitColors[item.kind];
      const fruitSeason = item.kind === 'cherry_tree' ? 'summer' : ['apple_tree', 'pear_tree', 'plum_tree'].includes(item.kind) ? 'autumn' : 'summer';
      if (fruit && season === fruitSeason) for (let i = 0; i < 7; i++) {
        const a = i * 2.37 + v, fx = x + Math.cos(a) * (0.25 + (i % 3) * 0.1) * s, fy = y + Math.sin(a) * 0.2 * s;
        disc(g, fx, fy, (0.84 + Math.sin(t * 1.3 + i) * 0.015) * s, 0.07 * s, fruit, '#FFFFFF');
        lines3(g, [[[fx, fy, 0.93 * s], [fx + 0.025 * s, fy, 1.03 * s]]], '#557B36', Math.max(1, lw * 0.4));
      }
      if (item.kind === 'cherry_tree') for (let i = 0; i < 6; i++) disc(g, x + Math.cos(i * 2.4) * 0.27 * s, y + Math.sin(i * 2.4) * 0.2 * s, 1.06 * s, 0.045 * s, '#E83B61', null);
      if (item.kind === 'cherry_tree' && season === 'spring') for (let i = 0; i < 12; i++) {
        const a = i * 2.1, fx = x + Math.cos(a) * 0.48 * s, fy = y + Math.sin(a) * 0.34 * s;
        disc(g, fx, fy, 0.98 * s, 0.035 * s, '#FFD5E5', null);
      }
      break;
    }
    case 'flower_bed': case 'lavender_bed': {
      sh(0.55, 0.38, 0.18);
      groundCircle(ctx, cam, x, y, 0.68 * s, mix(th.dirt, th.groundA, 0.26), alpha(th.edge, 0.5), lw * 0.65);
      for (let i = 0; i < 11; i++) {
        const a = i * 2.399, fx = x + Math.cos(a) * (0.14 + (i % 3) * 0.13) * s, fy = y + Math.sin(a) * (0.11 + (i % 2) * 0.1) * s;
        const head = item.kind === 'lavender_bed' ? (i % 2 ? '#9B75CE' : '#B39AD9') : (['#F48EB8', '#FFE36A', '#FFFFFF', '#F28C48'][i % 4]);
        lines3(g, [[[fx, fy, 0], [fx, fy, (item.kind === 'lavender_bed' ? 0.42 : 0.27) * s]]], '#4F9B4E', Math.max(1.3, lw * 0.6));
        for (let j = 0; j < (item.kind === 'lavender_bed' ? 4 : 5); j++) {
          const dy = (j - 2) * 0.055 * s;
          disc(g, fx + (j % 2 ? 0.025 : -0.02) * s, fy + dy, (item.kind === 'lavender_bed' ? 0.28 : 0.3) * s, 0.035 * s, head, null);
        }
      }
      if (item.kind === 'flower_bed') for (let i = 0; i < 3; i++) {
        const bx = x + Math.sin(t * 1.8 + i * 2.1) * 0.46 * s, by = y + Math.cos(t * 1.3 + i * 2.6) * 0.28 * s;
        orb(g, bx, by, 0.055 * s, 0.035 * s, '#F4C84B', { z: 0.42 * s, lw: lw * 0.35 });
        disc(g, bx - 0.018 * s, by, 0.48 * s, 0.018 * s, '#FFFFFF', null);
      }
      break;
    }
    case 'river': {
      const links = item.links ?? { n: false, e: true, s: false, w: true };
      const vertical = item.rot === 1;
      const p0 = (u: number, v0: number): V3 => vertical ? [x + v0 * s, y + u * s, 0.025 * s] : [x + u * s, y + v0 * s, 0.025 * s];
      const path: V3[] = [p0(-1.12, -0.08), p0(-0.62, 0.12), p0(-0.12, -0.1), p0(0.42, 0.1), p0(1.12, -0.06)];
      const projected = path.map(([px, py, pz]) => cam.project(px, py, pz));
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const drawWaterLine = (color: string, width: number): void => { ctx.beginPath(); ctx.moveTo(projected[0]!.x, projected[0]!.y); for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i]!.x, projected[i]!.y); ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, cam.scale * width * s); ctx.stroke(); };
      drawWaterLine('#D3C5A1', 0.92); drawWaterLine('#4BAFDA', 0.78); drawWaterLine('#80D5F1', 0.52);
      if (links.w || links.e || links.n || links.s) {
        const a = vertical ? [[x, y - 1.25], [x, y + 1.25]] : [[x - 1.25, y], [x + 1.25, y]];
        ctx.beginPath(); for (const [px, py] of a) { const q = cam.project(px!, py!, 0.03); ctx.moveTo(q.x - 1, q.y); ctx.lineTo(q.x + 1, q.y); }
        ctx.strokeStyle = 'rgba(132,223,246,.55)'; ctx.lineWidth = Math.max(1, cam.scale * 0.13); ctx.stroke();
      }
      for (let i = 0; i < 3; i++) { const q = projected[(i + Math.floor(t * 2) % 3)]!; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, cam.scale * 0.045), 0, Math.PI * 2); ctx.fillStyle = '#E6FBFF'; ctx.fill(); }
      ctx.restore(); break;
    }
    case 'waterfall': case 'lily_pond': case 'duck_pond': {
      const water = item.kind === 'waterfall' ? 0.76 : 0.9;
      {
        groundCircle(ctx, cam, x, y, water * s, '#4BAFDA', '#D8F5FF', lw * 0.65);
        groundCircle(ctx, cam, x + 0.08 * s, y - 0.04 * s, water * 0.72 * s, '#65C5E9', null);
      }
      for (let i = 0; i < 4; i++) {
        const phase = (t * 0.45 + i * 0.25) % 1, rx = (0.16 + phase * 0.46) * s;
        groundCircle(ctx, cam, x + (i - 1.5) * 0.17 * s, y + (i % 2 ? 0.12 : -0.1) * s, rx, null, alpha('#E8FBFF', 0.62 - phase * 0.45), Math.max(1, lw * 0.5));
      }
      if (item.kind === 'lily_pond' || item.kind === 'duck_pond') {
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1, px = x + Math.cos(a) * 0.4 * s, py = y + Math.sin(a) * 0.27 * s;
          disc(g, px, py, 0.04 * s, 0.075 * s, '#53A95B', '#D4F0B9');
          if (item.kind === 'lily_pond') disc(g, px, py, 0.02 * s, 0.018 * s, '#F6A6C8', null);
        }
      }
      if (item.kind === 'duck_pond') for (let i = 0; i < 2; i++) {
        const px = x + Math.sin(t * 0.7 + i * 3) * 0.26 * s + (i ? 0.1 : -0.18) * s, py = y + (i ? 0.15 : -0.14) * s;
        orb(g, px, py, 0.15 * s, 0.095 * s, '#FFF8E6', { z: 0.12 * s, lw: lw * 0.45 });
        disc(g, px + 0.11 * s, py, 0.14 * s, 0.045 * s, '#FFF8E6', null);
        disc(g, px + 0.16 * s, py + 0.025 * s, 0.14 * s, 0.018 * s, '#F39A32', null);
        disc(g, px + 0.13 * s, py - 0.02 * s, 0.19 * s, 0.012 * s, '#302B2A', null);
      }
      if (item.kind === 'waterfall') {
        lines3(g, [[[x, y, 0.15 * s], [x + 0.02 * s, y - 0.02 * s, 1.1 * s]], [[x + 0.13 * s, y, 0.13 * s], [x + 0.12 * s, y, 0.82 * s]]], '#C7F3FF', Math.max(2.2, lw * 1.1));
      }
      break;
    }
    case 'wood_bridge': case 'stone_bridge': {
      sh(0.68, 0.36, 0.16);
      const wood = item.kind === 'wood_bridge', base = wood ? '#B9814D' : '#9FAAA9';
      const vertical = item.rot === 1;
      const pos = (dx: number, dy: number): [number, number] => vertical ? [x - dy * s, y + dx * s] : [x + dx * s, y + dy * s];
      const bw = vertical ? .34 : 1.24, bh = vertical ? 1.24 : .34;
      blk(g, x - bw * s / 2, y - bh * s / 2, bw * s, bh * s, 0.12 * s, wood ? '#86582F' : '#697B80', { lw: lw * 0.65 });
      for (let i = 0; i < 6; i++) {
        const [px, py] = pos((i - 2.5) * .2, 0);
        blk(g, px - (vertical ? .18 : .08) * s, py - (vertical ? .08 : .18) * s, (vertical ? .36 : .16) * s, (vertical ? .16 : .36) * s, 0.16 * s, base, { z: 0.12 * s, lw: lw * 0.45 });
      }
      for (const side of [-1, 1]) {
        const a = pos(-.58, side * .2), b = pos(.58, side * .2);
        lines3(g, [[[a[0], a[1], 0.25 * s], [b[0], b[1], 0.25 * s]]], wood ? '#6E482A' : '#697B80', Math.max(2, lw * 0.8));
      }
      break;
    }
    case 'watermill': {
      sh(0.65, 0.45, 0.16);
      blk(g, x - 0.28 * s, y - 0.24 * s, 0.56 * s, 0.48 * s, 0.72 * s, '#D9C18F', { top: '#EBD6A9', lw });
      const a = t * 1.5, cx = x + 0.38 * s, cy = y + 0.04 * s;
      disc(g, cx, cy, 0.42 * s, 0.06 * s, '#8B613B', '#60452F');
      for (let i = 0; i < 8; i++) {
        const q = a + i * Math.PI / 4, x2 = cx + Math.cos(q) * 0.38 * s, y2 = cy + Math.sin(q) * 0.38 * s;
        lines3(g, [[[cx, cy, 0.34 * s], [x2, y2, 0.34 * s]]], '#D6A56A', Math.max(2, lw * 0.9));
      }
      disc(g, cx, cy, 0.34 * s, 0.045 * s, '#D6A56A', null);
      break;
    }
    case 'fountain': {
      sh(0.45, 0.34, 0.16);
      groundCircle(ctx, cam, x, y, 0.48 * s, '#9EAAAD', '#6F878A', lw * 0.6);
      cyl(g, x, y, 0.21 * s, 0.24 * s, '#AEBDBA', { top: '#E6E7D8', lw: lw * 0.7 });
      cyl(g, x, y, 0.08 * s, 0.42 * s, '#C9D8D2', { top: '#F3F5E9', z: 0.24 * s, lw: lw * 0.55 });
      lines3(g, [[[x, y, 0.66 * s], [x - 0.12 * s, y, 0.92 * s]], [[x, y, 0.66 * s], [x + 0.12 * s, y + 0.02 * s, 0.9 * s]]], '#A8E8F8', Math.max(1.6, lw * 0.7));
      break;
    }
    case 'fishing_pier': {
      sh(0.6, 0.33, 0.15);
      const vertical = item.rot === 1;
      const pos = (dx: number, dy: number): [number, number] => vertical ? [x - dy * s, y + dx * s] : [x + dx * s, y + dy * s];
      for (let i = 0; i < 5; i++) {
        const [px, py] = pos(-.42 + i * .2, 0);
        blk(g, px - (vertical ? .22 : .09) * s, py - (vertical ? .09 : .22) * s, (vertical ? .44 : .18) * s, (vertical ? .18 : .44) * s, 0.1 * s, '#A97848', { lw: lw * 0.55 });
      }
      for (const dx of [-.38, .38]) { const [px, py] = pos(dx, 0); cyl(g, px, py, 0.035 * s, 0.52 * s, '#81552F', { lw: lw * 0.6 }); }
      const a = pos(.34, 0), b = pos(.63, .22), c = pos(.68, .26);
      lines3(g, [[[a[0], a[1], 0.52 * s], [b[0], b[1], 0.95 * s]], [[b[0], b[1], 0.95 * s], [c[0], c[1], 0.12 * s]]], '#785A3E', Math.max(1.5, lw * 0.6));
      break;
    }

    case 'stone_path': case 'dirt_path': case 'gravel_path': case 'wood_walkway': {
      const col = item.kind === 'stone_path' ? '#B7B6A5' : item.kind === 'dirt_path' ? '#9B704B' : item.kind === 'gravel_path' ? '#C5C5B8' : '#A97849';
      const edge = item.kind === 'wood_walkway' ? '#6A482F' : '#695B4A';
      const links = item.links ?? { n: true, e: true, s: true, w: true };
      const ends: [number, number, boolean][] = [[0, -0.52, links.n], [0.52, 0, links.e], [0, 0.52, links.s], [-0.52, 0, links.w]];
      sh(0.43, 0.34, 0.12);
      const c = cam.project(x, y, 0.035 * s);
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const paint = (color: string, width: number): void => {
        ctx.beginPath(); ctx.moveTo(c.x, c.y);
        for (const [dx, dy, on] of ends) if (on) { const q = cam.project(x + dx * s, y + dy * s, 0.035 * s); ctx.moveTo(c.x, c.y); ctx.lineTo(q.x, q.y); }
        ctx.strokeStyle = color; ctx.lineWidth = Math.max(width, cam.scale * 0.3 * s); ctx.stroke();
      };
      paint(edge, cam.scale * 0.43 * s); paint(col, cam.scale * 0.34 * s);
      ctx.restore();
      if (item.kind === 'stone_path' || item.kind === 'gravel_path') {
        for (let i = 0; i < 5; i++) { const dx = (i - 2) * 0.12 * s, q = cam.project(x + dx, y + ((i % 2) - 0.5) * 0.12 * s, 0.055 * s); ctx.beginPath(); ctx.ellipse(q.x, q.y, Math.max(1.2, cam.scale * 0.055), Math.max(0.8, cam.scale * 0.027), 0, 0, Math.PI * 2); ctx.fillStyle = item.kind === 'gravel_path' ? '#E7E4D5' : '#D6D2C0'; ctx.fill(); }
      } else if (item.kind === 'wood_walkway') {
        for (let i = 0; i < 5; i++) { const q = cam.project(x + (i - 2) * 0.15 * s, y, 0.08 * s); ctx.beginPath(); ctx.ellipse(q.x, q.y, Math.max(1.3, cam.scale * 0.08), Math.max(0.8, cam.scale * 0.03), 0, 0, Math.PI * 2); ctx.fillStyle = '#D6A36D'; ctx.fill(); }
      }
      break;
    }
    case 'spring_arch': {
      sh(.56, .38, .18);
      const wood = '#8A633F';
      for (const dx of [-.43, .43]) cyl(g, x + dx * s, y, .07 * s, .95 * s, wood, { lw: lw * .7 });
      lines3(g, [[[x - .43 * s, y, .94 * s], [x - .34 * s, y - .2 * s, 1.2 * s]], [[x - .34 * s, y - .2 * s, 1.2 * s], [x, y - .28 * s, 1.34 * s]], [[x, y - .28 * s, 1.34 * s], [x + .34 * s, y - .2 * s, 1.2 * s]], [[x + .34 * s, y - .2 * s, 1.2 * s], [x + .43 * s, y, .94 * s]]], '#6D9651', Math.max(2.5, lw * 1.2));
      for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8); const fx = x + Math.cos(a + Math.PI) * .43 * s, fy = y - Math.sin(a) * .26 * s; disc(g, fx, fy, 1.2 * s, .045 * s, i % 2 ? '#F6A9C8' : '#FFF0A5', '#FFFFFF'); }
      break;
    }
    case 'summer_lantern': {
      sh(.35, .28, .16);
      cyl(g, x, y, .035 * s, .8 * s, '#74502F', { lw: lw * .65 });
      blk(g, x - .22 * s, y - .1 * s, .44 * s, .28 * s, .36 * s, '#BE6D34', { top: '#F1B85A', lw });
      cyl(g, x, y, .19 * s, .08 * s, '#744628', { z: .35 * s, lw: lw * .55 });
      glow(g, x, y, .66 * s, .34 * s, '#FFC86A', .5);
      disc(g, x, y, 0, .08 * s, '#FFF2B0', null); break;
    }
    case 'autumn_bale': {
      sh(.52, .36, .17);
      cyl(g, x - .12 * s, y, .27 * s, .54 * s, '#C99A42', { rTop: .28 * s, lw: lw * .7 });
      lines3(g, [[[x - .36 * s, y, .2 * s], [x + .14 * s, y, .2 * s]], [[x - .34 * s, y, .38 * s], [x + .16 * s, y, .38 * s]]], '#8C682E', Math.max(1.5, lw * .55));
      orb(g, x + .3 * s, y - .05 * s, .22 * s, .16 * s, '#F18B35', { z: .16 * s, lw: lw * .55 });
      lines3(g, [[[x + .3 * s, y - .05 * s, .31 * s], [x + .34 * s, y - .06 * s, .39 * s]]], '#4C8B43', Math.max(1.4, lw * .5)); break;
    }
    case 'winter_lights': {
      sh(.55, .3, .12);
      const pts: V3[] = [];
      for (let i = 0; i < 7; i++) pts.push([x + (i - 3) * .16 * s, y + Math.sin(i * .8) * .07 * s, .75 * s - Math.abs(i - 3) * .055 * s]);
      lines3(g, pts.slice(1).map((p, i) => [pts[i]!, p] as const), '#567D50', Math.max(2, lw * .85));
      const lights = ['#F5C95B', '#E47D7D', '#8ACDEB', '#E9E5C8'];
      for (let i = 0; i < 7; i++) { const [px, py, pz] = pts[i]!; disc(g, px, py, pz, .055 * s, lights[i % lights.length]!, '#FFF5CF'); }
      break;
    }
    case 'tree': {
      if (living) {
        sh(0.58, 0.52); cyl(g, x, y, 0.13 * s, 0.62 * s, th.trunk, { rTop: 0.09 * s, lw });
        for (const [dx, dy, r] of [[0, 0, 0.6], [-0.32, 0.02, 0.46], [0.31, 0.04, 0.48], [-0.14, 0.24, 0.43], [0.18, 0.24, 0.42]] as const) orb(g, x + dx * s, y + dy * s, r * s, r * 0.72 * s, vv === 1 ? '#6EAD4E' : th.leaf, { z: (0.68 + (vv % 2) * 0.12) * s, lw: lw * 0.55 });
        if (season === 'spring') for (let i = 0; i < 8; i++) disc(g, x + Math.cos(i * 2.2) * 0.38 * s, y + Math.sin(i * 2.2) * 0.25 * s, 0.95 * s, 0.03 * s, '#F8B7D0', null);
        break;
      }
      sh(0.55, 0.55);
      cyl(g, x, y, 0.13 * s, 0.55 * s, th.trunk, { rTop: 0.09 * s, lw });
      const rg = mulberry32(seed), topZ = 0.52 * s, nb = vv === 1 ? 5 : 4;
      const br: [V3, V3][] = [], tw: [V3, V3][] = [], tips: V3[] = [];
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2 + rg() * 0.8, L = (0.45 + rg() * 0.3) * s, lift = (0.35 + rg() * 0.3) * s;
        const b0: V3 = [x, y, topZ - 0.05 * s], m: V3 = [x + Math.cos(a + 0.3) * L * 0.5, y + Math.sin(a + 0.3) * L * 0.5, topZ + lift * 0.45], e: V3 = [x + Math.cos(a) * L, y + Math.sin(a) * L, topZ + lift];
        br.push([b0, m], [m, e]);
        tw.push([m, [m[0] + Math.cos(a - 0.7) * L * 0.35, m[1] + Math.sin(a - 0.7) * L * 0.35, m[2] + lift * 0.45]], [e, [e[0] + Math.cos(a + 0.5) * L * 0.25, e[1] + Math.sin(a + 0.5) * L * 0.25, e[2] + lift * 0.25]]);
        tips.push(e);
      }
      lines3(g, br, INK_G, bw + 2.2); lines3(g, br, th.trunk, bw);
      lines3(g, tw, INK_G, bw * 0.6 + 2); lines3(g, tw, th.trunkDark, bw * 0.6);
      if (vv === 0) {
        const lf: V3[] = [];
        for (let i = 0; i < tips.length; i++) { lf.push([tips[i][0], tips[i][1], tips[i][2] - 0.02 * s], [tips[i][0] * 0.8 + x * 0.2 + 0.05 * s, tips[i][1] * 0.8 + y * 0.2, tips[i][2] - 0.12 * s]); }
        dots(g, lf, 0.052 * s, th.leafDark); dots(g, lf.filter((_, i) => i % 2 === 0), 0.034 * s, th.leaf);
      } else if (vv === 1) {
        const hang: [V3, V3][] = [];
        for (let i = 0; i < br.length; i += 2) { const m = br[i][1]; hang.push([m, [m[0], m[1], m[2] - (0.2 + (i % 3) * 0.06) * s]]); }
        lines3(g, hang, mix(th.leaf, th.leafDark, 0.3), Math.max(1.3, bw * 0.55));
      }
      if (vv === 2) {
        const fx = cam.sinYaw, fy = cam.cosYaw, tx = -fy * 0.04 * s, ty = fx * 0.04 * s;
        glow(g, x + fx * 0.1 * s, y + fy * 0.1 * s, 0.3 * s, 0.3 * s, th.windowGlow, 0.3 + Math.sin(t * 2 + x) * 0.08);
        disc(g, x + fx * 0.1 * s + tx, y + fy * 0.1 * s + ty, 0.31 * s, 0.025 * s + 0.01, th.windowGlow, null);
        disc(g, x + fx * 0.1 * s - tx, y + fy * 0.1 * s - ty, 0.31 * s, 0.025 * s + 0.01, th.windowGlow, null);
      }
      break;
    }
    case 'pine': {
      sh(0.5, 0.5);
      cyl(g, x, y, 0.08 * s, 0.35 * s, th.trunkDark, { lw });
      const c = [th.leafDark, mix(th.leafDark, th.obsidian, 0.4), mix(th.leafDark, th.leaf, 0.35)][vv];
      const L: [number, number, number, number][] = [[0.6, 0.74, 0.26, 0], [0.46, 0.7, 0.66, 0.05], [0.31, 0.64, 1.06, 0.1]];
      for (const [r, h, z, lt] of L) firTier(g, x, y, r * s, z * s, h * s, lighten(c, lt));
      if (th.snow) for (const [r, h, z] of L) firTier(g, x, y, r * 0.55 * s, (z + h * 0.45) * s, h * 0.55 * s, th.snow, 0.12);
      else disc(g, x, y, 1.72 * s, 0.035, th.accent, null);
      break;
    }
    case 'bush': {
      sh(0.45, 0.4, 0.22);
      orb(g, x, y, 0.4 * s, 0.32 * s, th.leafDark, { lw });
      orb(g, x + 0.22 * s, y + 0.1 * s, 0.26 * s, 0.22 * s, mix(th.leafDark, th.leaf, 0.4), { lw });
      const rg = mulberry32(seed), sp: [V3, V3][] = [];
      for (let i = 0; i < 9; i++) {
        const a = rg() * 6.28, r0 = (0.18 + rg() * 0.2) * s, z0 = (0.12 + rg() * 0.14) * s;
        sp.push([[x + Math.cos(a) * r0, y + Math.sin(a) * r0, z0], [x + Math.cos(a) * (r0 + 0.17 * s), y + Math.sin(a) * (r0 + 0.17 * s), z0 + (0.1 + rg() * 0.14) * s]]);
      }
      lines3(g, sp, INK_G, Math.max(2.2, bw * 0.9)); lines3(g, sp, mix(th.bone, th.leafDark, 0.45), Math.max(1.1, bw * 0.45));
      if (v % 2) { disc(g, x - 0.1 * s, y + 0.25 * s, 0.3 * s, 0.045, th.flowerA, null); disc(g, x + 0.15 * s, y + 0.3 * s, 0.22 * s, 0.04, th.flowerB, null); }
      break;
    }
    case 'rock': {
      sh(0.5, 0.4, 0.25);
      if (vv === 0) {
        crystal(g, x - 0.12 * s, y, 0, 0.66 * s, 0.16 * s, th.accent, 0.4);
        crystal(g, x + 0.17 * s, y + 0.1 * s, 0, 0.44 * s, 0.11 * s, mix(th.accent, th.obsidian, 0.5), 0.22);
        crystal(g, x - 0.13 * s, y + 0.2 * s, 0, 0.3 * s, 0.09 * s, mix(th.accent, th.obsidian, 0.65), 0.18);
      } else if (vv === 1) {
        orb(g, x, y + 0.02 * s, 0.34 * s, 0.1 * s, th.dirtDark, { lw: lw * 0.7 });
        const fy = y + 0.05 * s;
        faceArch(g, 'x', x + 0.14 * s, fy - 0.04 * s, fy + 0.04 * s, 0.05 * s, 0.5 * s, darken(th.stone, 0.3), INK_G, 0.8);
        faceArch(g, 'y', fy + 0.04 * s, x - 0.15 * s, x + 0.15 * s, 0.05 * s, 0.52 * s, th.stoneLight, INK_G, 0.8);
        faceLines(g, 'y', fy + 0.046 * s, [[[x, 0.17 * s], [x, 0.4 * s]], [[x - 0.07 * s, 0.33 * s], [x + 0.07 * s, 0.33 * s]]], th.stoneDark, Math.max(1.2, lw));
        orb(g, x + 0.28 * s, y + 0.2 * s, 0.1 * s, 0.07 * s, th.stone, { lw: lw * 0.6 });
      } else {
        cyl(g, x, y, 0.17 * s, 0.38 * s, th.stoneLight, { rTop: 0.16 * s, lw });
        blk(g, x - 0.09 * s, y - 0.12 * s, 0.14 * s, 0.14 * s, 0.14 * s, darken(th.stoneLight, 0.1), { z: 0.38 * s, lw: lw * 0.7 });
        blk(g, x + 0.02 * s, y + 0.02 * s, 0.11 * s, 0.1 * s, 0.07 * s, darken(th.stoneLight, 0.18), { z: 0.38 * s, lw: lw * 0.7 });
        cyl(g, x + 0.3 * s, y + 0.2 * s, 0.14 * s, 0.13 * s, th.stone, { lw: lw * 0.8 });
      }
      break;
    }
    case 'flowers': {
      glow(g, x, y, 0.2 * s, 0.6 * s, th.flowerA, 0.16 + Math.sin(t * 2 + x) * 0.05);
      const st: [V3, V3][] = [], hd: [number, number, number, number][] = [];
      for (let i = 0; i < 5; i++) {
        const fx = x + Math.cos(i * 1.9 + v) * 0.28 * s, fy = y + Math.sin(i * 1.9 + v) * 0.22 * s, sway = Math.sin(t * 2 + i) * 0.02;
        st.push([[fx, fy, 0], [fx + sway, fy, 0.22 * s]]); hd.push([fx + sway, fy, 0.24 * s, i]);
      }
      lines3(g, st, th.leafDark, Math.max(1.2, lw));
      for (const [hx, hy, hz, i] of hd) disc(g, hx, hy, hz, 0.075 * s, i % 2 ? th.flowerA : th.flowerB);
      break;
    }
    case 'haystack': {
      sh(0.5, 0.45, 0.24);
      const bone = th.bone;
      orb(g, x, y, 0.42 * s, 0.2 * s, mix(th.dirtDark, th.obsidian, 0.35), { lw });
      const bn: [V3, V3][] = [[[x - 0.36 * s, y + 0.06 * s, 0.12 * s], [x + 0.32 * s, y - 0.1 * s, 0.24 * s]], [[x - 0.26 * s, y - 0.22 * s, 0.12 * s], [x + 0.24 * s, y + 0.28 * s, 0.26 * s]], [[x + 0.32 * s, y + 0.1 * s, 0.08 * s], [x - 0.12 * s, y + 0.34 * s, 0.2 * s]], [[x - 0.3 * s, y + 0.22 * s, 0.1 * s], [x + 0.1 * s, y - 0.28 * s, 0.2 * s]]];
      lines3(g, bn, INK_G, Math.max(3.8, bw * 1.5)); lines3(g, bn, bone, Math.max(2.2, bw * 0.9));
      skull3(g, x + 0.03 * s, y + 0.04 * s, 0.2 * s, 1.35 * s);
      skull3(g, x - 0.24 * s, y + 0.2 * s, 0.1 * s, 0.85 * s);
      break;
    }
    case 'pond': {
      const lava = theme === 'wheat', blood = theme === 'kingdom', ice = theme === 'snow';
      groundCircle(ctx, cam, x, y, 0.95 * s, mix(th.stoneDark, th.obsidian, 0.3), INK_G, lw);
      groundCircle(ctx, cam, x, y, 0.82 * s, ice ? mix(th.pool, '#FFFFFF', 0.3) : th.pool, null);
      groundCircle(ctx, cam, x + 0.1 * s, y - 0.05 * s, 0.52 * s, th.poolDeep, null);
      const ph = (t * 0.3) % 1, r = 0.5 + ph * 0.3;
      groundCircle(ctx, cam, x - 0.2 * s, y + 0.1 * s, r * s * 0.5, null, alpha(th.poolGlow, 0.85 - ph * 0.75), 1.6);
      if (lava || blood) glow(g, x, y, 0.1, 1.2 * s, th.poolGlow, 0.22 + Math.sin(t * 2.5 + x) * 0.06);
      else glow(g, x, y, 0.08, 0.9 * s, th.poolGlow, 0.12);
      const rg = mulberry32(seed), rk: number[][] = [];
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + rg() * 0.5; rk.push([x + Math.cos(a) * 0.9 * s, y + Math.sin(a) * 0.9 * s, (0.05 + rg() * 0.05) * s]); }
      for (const [rx, ry, rr] of rk) orb(g, rx, ry, rr * 1.6, rr * 1.3, th.stone, { lw: lw * 0.6 });
      for (let i = 0; i < 3; i++) { const bp = (((t * 0.35 + i / 3) % 1) + 1) % 1; disc(g, x + (i - 1) * 0.3 * s, y + (i % 2 ? 0.15 : -0.12) * s, 0.02 + bp * 0.35 * s * (lava ? 1 : 0.4), 0.03 * s * (1 - bp * 0.4), th.poolGlow, null); }
      embers(g, x, y, 0.1, 0.5 * s, lava || blood ? 4 : 3, seed, th.poolGlow, lava || blood ? 1.2 : 0.9);
      break;
    }
    case 'mushroom': {
      const cap = [th.accent, th.flowerB, th.flowerA][vv];
      sh(0.3, 0.26, 0.2);
      glow(g, x, y, 0.15 * s, 0.55 * s, cap, 0.2 + Math.sin(t * 2.2 + y) * 0.05);
      for (const [dx, dy, sc] of [[0, 0, 1], [0.2, 0.08, 0.65], [-0.14, 0.17, 0.5]] as const) {
        cyl(g, x + dx * s, y + dy * s, 0.06 * s * sc, 0.2 * s * sc, th.bone, { lw: lw * 0.8 });
        orb(g, x + dx * s, y + dy * s, 0.2 * s * sc, 0.18 * s * sc, cap, { z: 0.16 * s * sc, lw: lw * 0.8 });
        disc(g, x + dx * s - 0.05 * s * sc, y + dy * s, 0.31 * s * sc, 0.025, '#FFFFFF', null);
      }
      break;
    }
    case 'snowman': {
      sh(0.4, 0.35, 0.2);
      const body = th.snow ? mix(th.snow, th.poolGlow, 0.25) : th.stone, dark = th.snow ? mix(th.stone, th.poolGlow, 0.35) : th.stoneDark;
      blk(g, x - 0.2 * s, y - 0.2 * s, 0.4 * s, 0.4 * s, 0.1 * s, th.stoneDark, { lw: lw * 0.8 });
      cone(ctx, cam, x, y, 0.27 * s, 0.62 * s, body, { z: 0.1 * s, lw });
      orb(g, x, y, 0.14 * s, 0.16 * s, lighten(body, 0.08), { z: 0.62 * s, lw: lw * 0.9 });
      cone(ctx, cam, x, y, 0.19 * s, 0.3 * s, dark, { z: 0.68 * s, lw });
      const fx = cam.sinYaw, fy = cam.cosYaw, ex = -fy * 0.04 * s, ey = fx * 0.04 * s;
      disc(g, x + fx * 0.13 * s + ex, y + fy * 0.13 * s + ey, 0.74 * s, 0.022, th.accent, null);
      disc(g, x + fx * 0.13 * s - ex, y + fy * 0.13 * s - ey, 0.74 * s, 0.022, th.accent, null);
      break;
    }
    case 'sign': {
      sh(0.34, 0.3, 0.22);
      cyl(g, x, y, 0.065 * s, 0.98 * s, th.woodDark, { lw });
      blk(g, x - 0.32 * s, y - 0.045 * s, 0.64 * s, 0.09 * s, 0.075 * s, th.wood, { z: 0.64 * s, lw: lw * 0.8 });
      const ch: [V3, V3][] = [[[x - 0.28 * s, y, 0.64 * s], [x - 0.28 * s, y, 0.4 * s]], [[x + 0.28 * s, y, 0.64 * s], [x + 0.28 * s, y, 0.3 * s]]];
      lines3(g, ch, th.ironLight, Math.max(1.3, lw));
      disc(g, x - 0.28 * s, y, 0.38 * s, 0.045 * s, th.bone); disc(g, x + 0.28 * s, y, 0.28 * s, 0.055 * s, th.bone);
      skull3(g, x, y, 0.95 * s, 1.55 * s);
      break;
    }
    case 'lamp': {
      const fl = 0.85 + Math.sin(t * 6 + x) * 0.15;
      cyl(g, x, y, 0.045 * s, 1.0 * s, th.iron, { lw });
      blk(g, x - 0.1 * s, y - 0.1 * s, 0.2 * s, 0.2 * s, 0.07 * s, th.ironLight, { lw: lw * 0.7 });
      glow(g, x, y, 1.1 * s, 0.9 * s, th.flame, 0.28 * fl);
      blk(g, x - 0.1 * s, y - 0.1 * s, 0.2 * s, 0.2 * s, 0.26 * s, mix(th.iron, th.flameCore, 0.3), { z: 0.98 * s, top: th.ironLight, lw: lw * 0.8 });
      flame(g, x, y, 1.0 * s, 0.5 * s, seed, th.flame, th.flameCore, false);
      cone(ctx, cam, x, y, 0.15 * s, 0.14 * s, th.iron, { z: 1.24 * s, lw: lw * 0.8 });
      break;
    }
    case 'crate': {
      sh(0.4, 0.38, 0.22);
      if (v % 2 === 0) {
        const a = (v % 4) * 0.35, ca = Math.cos(a), sa = Math.sin(a);
        const pts = ([[-0.42, 0], [-0.3, -0.17], [0.3, -0.17], [0.42, 0], [0.3, 0.17], [-0.3, 0.17]] as const).map(([px, py]): [number, number] => [x + (px * ca - py * sa) * s, y + (px * sa + py * ca) * s]);
        slab(g, pts, 0.2 * s, th.woodDark, { top: mix(th.wood, th.woodDark, 0.4), lw });
        lines3(g, [[[x - 0.3 * ca * s, y - 0.3 * sa * s, 0.21 * s], [x + 0.3 * ca * s, y + 0.3 * sa * s, 0.21 * s]]], th.ironLight, Math.max(1.4, lw * 1.2));
        disc(g, x, y, 0.21 * s, 0.045 * s, th.bone, INK_G);
      } else {
        blk(g, x - 0.24 * s, y - 0.17 * s, 0.48 * s, 0.34 * s, 0.2 * s, th.woodDark, { lw });
        blk(g, x - 0.25 * s, y - 0.18 * s, 0.5 * s, 0.36 * s, 0.1 * s, mix(th.wood, th.woodDark, 0.3), { z: 0.2 * s, lw });
        blk(g, x - 0.17 * s, y - 0.19 * s, 0.05 * s, 0.38 * s, 0.3 * s, th.iron, { lw: lw * 0.6 });
        blk(g, x + 0.12 * s, y - 0.19 * s, 0.05 * s, 0.38 * s, 0.3 * s, th.iron, { lw: lw * 0.6 });
        disc(g, x, y + 0.18 * s, 0.22 * s, 0.035 * s, th.gold, INK_G);
      }
      break;
    }
    case 'stump': {
      sh(0.3, 0.28, 0.2);
      cyl(g, x, y, 0.22 * s, 0.26 * s, mix(th.trunkDark, th.obsidian, 0.4), { top: mix(th.trunkDark, th.flame, 0.18), lw });
      glow(g, x, y, 0.28 * s, 0.4 * s, th.flame, 0.2 + Math.sin(t * 4 + x) * 0.06);
      embers(g, x, y, 0.28 * s, 0.14 * s, 3, seed, th.flame, 0.9);
      break;
    }
    case 'banner': {
      cyl(g, x, y, 0.04, 1.4 * s, th.iron, { lw });
      skull3(g, x, y, 1.4 * s, 0.7 * s);
      const w = Math.sin(t * 2.2 + x) * 0.05;
      poly(ctx, [cam.project(x, y, 1.35 * s), cam.project(x + 0.4 * s, y + 0.1 + w, 1.3 * s), cam.project(x + 0.36 * s, y + 0.1 - w, 0.85 * s), cam.project(x + 0.28 * s, y + 0.07, 0.7 * s), cam.project(x + 0.2 * s, y + 0.05 - w * 0.5, 0.82 * s), cam.project(x + 0.12 * s, y + 0.03, 0.6 * s), cam.project(x, y, 0.75 * s)], th.banner, INK_G, lw);
      disc(g, x + 0.2 * s, y + 0.07, 1.08 * s, 0.05 * s, th.bannerTrim, INK_G);
      break;
    }
  }
}

/* ───────────────────────────── Dağıtım (eskisiyle birebir aynı) ───────────────────────────── */

const DECOR_KINDS: Record<ThemeId, { w: number; k: SceneryKind }[]> = {
  meadow: [{ w: 6, k: 'tree' }, { w: 4, k: 'bush' }, { w: 3, k: 'flowers' }, { w: 2, k: 'rock' }, { w: 1, k: 'haystack' }, { w: 1, k: 'stump' }],
  wheat: [{ w: 4, k: 'tree' }, { w: 4, k: 'haystack' }, { w: 3, k: 'flowers' }, { w: 2, k: 'bush' }, { w: 1, k: 'crate' }, { w: 1, k: 'sign' }],
  forest: [{ w: 6, k: 'pine' }, { w: 3, k: 'tree' }, { w: 3, k: 'mushroom' }, { w: 2, k: 'rock' }, { w: 2, k: 'stump' }, { w: 1, k: 'bush' }],
  snow: [{ w: 6, k: 'pine' }, { w: 2, k: 'snowman' }, { w: 3, k: 'rock' }, { w: 2, k: 'bush' }, { w: 1, k: 'crate' }],
  kingdom: [{ w: 4, k: 'tree' }, { w: 3, k: 'banner' }, { w: 3, k: 'lamp' }, { w: 2, k: 'crate' }, { w: 2, k: 'bush' }, { w: 1, k: 'sign' }, { w: 1, k: 'rock' }],
};

/** Yapı alanının (2..14) dışına ve kenarlarına dağıtılan dekor. Aynı (theme, seed) her zaman aynı listeyi verir. */
export function makeFarmDecor(theme: ThemeId, seed: number): SceneryItem[] {
  const rnd = mulberry32((seed ^ hashStr('decor:' + theme)) >>> 0);
  const kinds = DECOR_KINDS[theme], total = kinds.reduce((s, k) => s + k.w, 0);
  const out: SceneryItem[] = [];
  const GRID = 16, LO = 2, HI = 14;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    if (i >= LO && i < HI && j >= LO && j < HI) continue;
    const edge = i === 0 || j === 0 || i === GRID - 1 || j === GRID - 1;
    if (rnd() > (edge ? 0.5 : 0.3)) continue;
    let r = rnd() * total, kind: SceneryKind = kinds[0].k;
    for (const k of kinds) { r -= k.w; if (r < 0) { kind = k.k; break; } }
    const tall = kind === 'tree' || kind === 'pine';
    out.push({ id: `d:${theme}:${i}:${j}`, kind: kind === 'pond' ? 'bush' : kind, x: i + 0.25 + rnd() * 0.5, y: j + 0.25 + rnd() * 0.5, s: (tall ? 0.95 : 0.85) + rnd() * 0.3, v: Math.floor(rnd() * 6) });
  }
  // her temada bir gölet: sol-alt kenar
  const pr = mulberry32((seed ^ 0x51ed) >>> 0);
  const px = 0.9 + pr() * 0.6, py = 5 + pr() * 6;
  if (theme !== 'snow') out.push({ id: `d:${theme}:pond`, kind: 'pond', x: px + 0.4, y: py, s: 0.9 + pr() * 0.2 });
  return out.filter(it => it.kind === 'pond' || !out.some(o => o.kind === 'pond' && Math.hypot(o.x - it.x, o.y - it.y) < 1.4));
}
