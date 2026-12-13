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
import { gothic, INK_G } from './theme';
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

export function drawScenery(ctx: CanvasRenderingContext2D, cam: IsoCamera, item: SceneryItem, theme: ThemeId, t: number): void {
  const th = gothic(theme), s = item.s ?? 1, v = item.v ?? 0, { x, y } = item, vv = v % 3;
  const g: Gfx = { ctx, cam, th, t }, lw = LW(g, 0.85), k = cam.scale, seed = seedOf(x, y, v);
  const bw = Math.max(1.6, k * 0.045 * s);
  const sh = (rx: number, ry: number, a?: number): void => shadow(ctx, cam, x, y, rx * s, ry * s, a);
  switch (item.kind) {
    case 'tree': {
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
