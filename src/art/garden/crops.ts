// 5 bitki × 3 aşama (HESAP 07). Yerel koordinat: taban orta noktası (0,0), yukarı = -y, tam boy ≈ 100 birim, yarı genişlik ≈ 40.
// Birbirinden SİLÜETLE ayrılır (renge güvenme):
//   Kül Buğdayı = ince, çok saplı, sivri yapraklı, tepede başaklar      Kemik Kabağı = alçak, geniş, yuvarlak yapraklı, tek iri gövde
//   Ay Mantarı  = tek gövde + tepede yassı kubbe şapka                    Kan Gülü    = tek uzun dikenli sap + tepede yuvarlak çiçek
//   Gölge Üzümü = kazık + sarkık loblu yapraklar + sarkan salkım
// Aşama 0 filiz (küçük, 1–2 yaprak) · 1 gelişen (orta, gövde belli) · 2 hasada hazır (büyük, meyve/çiçek + altın/mor ışıltı).
import type { CropId } from '../../../shared/contract/v3';
import { C, INK, INK_THIN, type Ctx, ellipsePath, groundShadow, leaf, readyGlow, sparkle, stem, toned } from './kit';

type Stage = 0 | 1 | 2;
type Plant = (ctx: Ctx, stage: Stage, lw: number) => void;
const deg = (d: number): number => (d * Math.PI) / 180;

/** Kül Buğdayı: ince saplar, sivri yapraklar, solgun sarı başak. */
const ashWheat: Plant = (ctx, stage, lw) => {
  const ear = (x: number, top: number, len: number, ripe: boolean): void => {
    const tone = ripe ? C.wheat : C.leaf;
    // başak gövdesi + sol/sağ tane çiftleri + kılçık
    for (let i = 0; i < 4; i++) {
      const y = top + len * (0.1 + i * 0.22), w = len * (0.2 - i * 0.02);
      toned(ctx, ellipsePath(ctx, x - w * 0.8, y, w, len * 0.13, -0.5), x - w * 0.8, y, w, tone, lw * 0.6);
      toned(ctx, ellipsePath(ctx, x + w * 0.8, y, w, len * 0.13, 0.5), x + w * 0.8, y, w, tone, lw * 0.6);
    }
    toned(ctx, ellipsePath(ctx, x, top, len * 0.14, len * 0.16), x, top, len * 0.14, tone, lw * 0.6);
    if (ripe) { ctx.beginPath(); for (const o of [-6, 0, 6]) { ctx.moveTo(x + o * 0.4, top - len * 0.1); ctx.lineTo(x + o, top - len * 0.5); } ctx.strokeStyle = INK_THIN; ctx.lineWidth = Math.max(0.9, lw * 0.45); ctx.lineCap = 'round'; ctx.stroke(); }
  };
  if (stage === 0) {
    leaf(ctx, -2, 0, deg(-104), 30, 4.2, C.leafDry, lw);
    leaf(ctx, 2, 0, deg(-72), 26, 3.8, C.leafDry, lw);
    return;
  }
  if (stage === 1) {
    for (const [x, top] of [[-11, -56], [0, -66], [11, -58]] as const) stem(ctx, [[x * 0.5, 0], [x, top * 0.5], [x, top]], C.leafDry[1], 4.5, lw * 0.8);
    leaf(ctx, -3, -14, deg(-150), 40, 4.8, C.leafDry, lw);
    leaf(ctx, 3, -22, deg(-30), 42, 4.8, C.leafDry, lw);
    leaf(ctx, -1, -32, deg(-125), 32, 4, C.leafDry, lw);
    for (const [x, top] of [[-11, -56], [0, -66], [11, -58]] as const) ear(x, top - 4, 16, false);
    return;
  }
  readyGlow(ctx, 0, -62, 54, 56, C.gold);
  const tops: [number, number][] = [[-30, -76], [-15, -90], [0, -98], [15, -91], [30, -78]];
  for (const [x, top] of tops) stem(ctx, [[x * 0.35, 0], [x * 0.85, top * 0.5], [x, top + 14]], C.wheat[2], 4.4, lw * 0.8);
  leaf(ctx, -3, -10, deg(-158), 44, 5, C.leafDry, lw);
  leaf(ctx, 3, -18, deg(-22), 46, 5, C.leafDry, lw);
  leaf(ctx, -2, -30, deg(-135), 34, 4.2, C.leafDry, lw);
  for (const [x, top] of tops) ear(x, top, 26, true);
  sparkle(ctx, 30, -96, 4.5, C.goldLight); sparkle(ctx, -34, -64, 3.5, C.goldLight);
};

/** Kemik Kabağı: alçak/geniş; yuvarlak yapraklar, tırmanıcı filiz, kemik beyazı kaburgalı kabak. */
const bonePumpkin: Plant = (ctx, stage, lw) => {
  const pumpkin = (cx: number, cy: number, r: number): void => {
    const body = (): void => { ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.34, r * 0.92, 0, 0, Math.PI * 2); };
    toned(ctx, body, cx, cy, r, C.boneT, lw);
    ctx.beginPath();
    for (const k of [-0.58, -0.2, 0.2, 0.58]) { ctx.moveTo(cx + r * k * 0.35, cy - r * 0.88); ctx.quadraticCurveTo(cx + r * k * 2.1, cy, cx + r * k * 0.35, cy + r * 0.88); }
    ctx.strokeStyle = INK_THIN; ctx.lineWidth = Math.max(0.9, lw * 0.5); ctx.lineCap = 'round'; ctx.stroke();
    stem(ctx, [[cx, cy - r * 0.8], [cx + r * 0.06, cy - r * 1.08], [cx + r * 0.26, cy - r * 1.2]], C.wood[1], r * 0.24, lw * 0.8);
  };
  if (stage === 0) {
    leaf(ctx, -1, -2, deg(-160), 20, 8, C.leaf, lw, 0.15, true);
    leaf(ctx, 1, -2, deg(-20), 20, 8, C.leaf, lw, 0.15, true);
    return;
  }
  if (stage === 1) {
    stem(ctx, [[0, 0], [-6, -10], [-2, -20]], C.leaf[1], 4, lw * 0.8);
    leaf(ctx, -2, -8, deg(-168), 34, 13, C.leaf, lw, 0.2, true);
    leaf(ctx, 2, -8, deg(-12), 36, 14, C.leaf, lw, 0.2, true);
    leaf(ctx, 0, -14, deg(-90), 24, 10, C.leaf, lw, 0, true);
    ctx.beginPath(); ctx.moveTo(14, -6); ctx.bezierCurveTo(30, -14, 36, 0, 28, 2); ctx.bezierCurveTo(24, 3, 24, -4, 29, -4);
    ctx.strokeStyle = C.leaf[2]; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.stroke();
    pumpkin(-16, -12, 11);
    return;
  }
  readyGlow(ctx, 0, -28, 62, 44, C.gold);
  leaf(ctx, -20, -8, deg(-172), 34, 13, C.leaf, lw, 0.2, true);
  leaf(ctx, 22, -8, deg(-8), 34, 13, C.leaf, lw, 0.2, true);
  pumpkin(0, -30, 28);
  leaf(ctx, 8, -56, deg(-48), 26, 10, C.leaf, lw, 0.1, true);
  // iki oyuk göz: "tekinsiz-sevimli"
  ctx.fillStyle = C.boneT[2]; ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.6;
  for (const x of [-11, 9]) { ctx.beginPath(); ctx.ellipse(x, -32, 4.6, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  sparkle(ctx, 36, -62, 4.5, C.goldLight); sparkle(ctx, -40, -50, 3.2, C.goldLight);
};

/** Ay Mantarı: tek gövde + kubbe şapka; hasatta mavi-beyaz parlayan, benekli şapka. */
const moonMushroom: Plant = (ctx, stage, lw) => {
  const cap = (cx: number, cy: number, rx: number, ry: number, spots: boolean): void => {
    const dome = (): void => { ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.bezierCurveTo(cx - rx, cy - ry * 1.5, cx + rx, cy - ry * 1.5, cx + rx, cy); ctx.quadraticCurveTo(cx, cy + ry * 0.35, cx - rx, cy); ctx.closePath(); };
    toned(ctx, dome, cx, cy - ry * 0.5, rx * 0.8, C.mush, lw);
    if (spots) {
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK_THIN; ctx.lineWidth = Math.max(0.8, lw * 0.4);
      for (const [dx, dy, r] of [[-0.45, -0.55, 0.14], [0.1, -0.85, 0.12], [0.5, -0.45, 0.13], [-0.1, -0.35, 0.09]] as const) { ctx.beginPath(); ctx.ellipse(cx + dx * rx, cy + dy * ry, r * rx, r * rx * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
  };
  const stalk = (x: number, h: number, w: number): void => {
    const body = (): void => { ctx.beginPath(); ctx.moveTo(x - w * 0.75, 0); ctx.quadraticCurveTo(x - w * 0.4, -h * 0.5, x - w * 0.5, -h); ctx.lineTo(x + w * 0.5, -h); ctx.quadraticCurveTo(x + w * 0.45, -h * 0.5, x + w * 0.85, 0); ctx.closePath(); };
    toned(ctx, body, x, -h * 0.5, w, [C.boneT[0], '#E6DCC4', C.boneT[2]], lw);
  };
  if (stage === 0) { stalk(0, 12, 8); cap(0, -11, 12, 8, false); return; }
  if (stage === 1) { stalk(0, 32, 11); cap(0, -30, 21, 14, false); leaf(ctx, -10, 0, deg(-150), 20, 4, C.leaf, lw); return; }
  readyGlow(ctx, 0, -54, 62, 56, C.violet);
  readyGlow(ctx, 0, -62, 46, 40, C.moonBlue);
  stalk(-26, 26, 9); cap(-26, -24, 15, 10, true);
  stalk(0, 50, 14); cap(0, -48, 36, 30, true);
  stalk(27, 20, 8); cap(27, -18, 12, 8, true);
  sparkle(ctx, 34, -86, 4.6, '#FFFFFF'); sparkle(ctx, -36, -62, 3.4, C.violetLight);
};

/** Kan Gülü: tek uzun dikenli sap, sivri yapraklar, tepede koyu kırmızı yuvarlak çiçek. */
const bloodRose: Plant = (ctx, stage, lw) => {
  const thorns = (pts: readonly [number, number][]): void => {
    ctx.fillStyle = C.wood[2]; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.8, lw * 0.5);
    for (const [x, y] of pts) { const s = x > 0 ? 1 : -1; ctx.beginPath(); ctx.moveTo(x - s * 1.5, y - 2.2); ctx.lineTo(x + s * 6, y - 5); ctx.lineTo(x - s * 1.5, y + 2.2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  };
  const bloom = (cx: number, cy: number, r: number): void => {
    // dıştan içe: koyu → orta → açık petal halkaları + merkez spiral
    toned(ctx, ellipsePath(ctx, cx, cy, r, r * 0.92), cx, cy, r, C.rose, lw);
    for (const [k, dx, dy] of [[0.72, 0, 0.04], [0.5, -0.04, 0], [0.3, 0.02, -0.03]] as const) {
      toned(ctx, ellipsePath(ctx, cx + dx * r, cy + dy * r, r * k, r * k * 0.9), cx, cy, r * k, [C.rose[0], C.rose[1], C.rose[2]], lw * 0.55, INK_THIN);
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.17, deg(20), deg(300)); ctx.strokeStyle = C.rose[2]; ctx.lineWidth = Math.max(0.9, lw * 0.5); ctx.lineCap = 'round'; ctx.stroke();
  };
  if (stage === 0) {
    stem(ctx, [[0, 0], [1, -12], [0, -22]], C.leaf[2], 3.6, lw * 0.8);
    leaf(ctx, 0, -14, deg(-150), 17, 4.5, C.leaf, lw);
    leaf(ctx, 0, -18, deg(-30), 17, 4.5, C.leaf, lw);
    return;
  }
  if (stage === 1) {
    stem(ctx, [[0, 0], [-3, -26], [1, -50], [0, -62]], C.leaf[2], 4.6, lw * 0.8);
    thorns([[-1, -16], [2, -30], [-2, -44]]);
    leaf(ctx, -2, -22, deg(-160), 24, 6, C.leaf, lw);
    leaf(ctx, 1, -34, deg(-22), 25, 6, C.leaf, lw);
    leaf(ctx, 0, -46, deg(-148), 20, 5, C.leaf, lw);
    // kapalı tomurcuk (damla)
    const bud = (): void => { ctx.beginPath(); ctx.moveTo(0, -60); ctx.bezierCurveTo(-11, -66, -9, -82, 0, -90); ctx.bezierCurveTo(9, -82, 11, -66, 0, -60); ctx.closePath(); };
    toned(ctx, bud, 0, -74, 10, C.rose, lw);
    leaf(ctx, 0, -61, deg(-125), 14, 3.4, C.leaf, lw * 0.8); leaf(ctx, 0, -61, deg(-55), 14, 3.4, C.leaf, lw * 0.8);
    return;
  }
  readyGlow(ctx, 0, -76, 54, 54, C.gold);
  stem(ctx, [[0, 0], [-4, -30], [2, -58], [0, -66]], C.leaf[2], 5.2, lw * 0.8);
  thorns([[-1, -14], [2, -28], [-2, -42], [2, -54]]);
  leaf(ctx, -2, -20, deg(-165), 30, 7.5, C.leaf, lw);
  leaf(ctx, 1, -34, deg(-18), 31, 7.5, C.leaf, lw);
  leaf(ctx, 0, -48, deg(-150), 24, 6, C.leaf, lw);
  bloom(0, -78, 22);
  sparkle(ctx, 30, -96, 4.6, C.goldLight); sparkle(ctx, -32, -62, 3.2, C.goldLight);
};

/** Gölge Üzümü: kazık + dolanan asma, SARKIK loblu yapraklar, hasatta sarkan mor salkım. */
const shadowGrape: Plant = (ctx, stage, lw) => {
  const stake = (h: number): void => { stem(ctx, [[0, 2], [0, -h * 0.5], [0, -h]], C.wood[1], 6, lw * 0.9); };
  const vine = (h: number): void => {
    ctx.beginPath(); ctx.moveTo(0, -4);
    for (let y = 8; y <= h; y += 14) { ctx.quadraticCurveTo(((y / 14) % 2 ? 1 : -1) * 13, -y + 7, 0, -y); }
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2 + lw * 1.2; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = C.leaf[2]; ctx.lineWidth = 3.4; ctx.stroke();
  };
  const lobed = (x: number, y: number, dir: 1 | -1, s: number): void => {
    // sarkık: yaprak yana çıkıp aşağı sarkar
    leaf(ctx, x, y, dir > 0 ? deg(18) : deg(162), 26 * s, 9 * s, C.leaf, lw, 0.9 * dir * dir, true);
  };
  const cluster = (cx: number, top: number): void => {
    const rows = [[-1.5, -0.5, 0.5, 1.5], [-1, 0, 1], [-0.5, 0.5], [0]];
    for (let r = 0; r < rows.length; r++) for (const o of rows[r]) {
      const x = cx + o * 8.4, y = top + r * 9, rr = 5.4;
      toned(ctx, ellipsePath(ctx, x, y, rr, rr), x, y, rr, C.grape, lw * 0.7);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - rr * 0.35, y - rr * 0.38, rr * 0.2, 0, Math.PI * 2); ctx.fill();
    }
    stem(ctx, [[cx, top - 14], [cx, top - 8], [cx, top - 4]], C.wood[1], 3.2, lw * 0.6);
  };
  if (stage === 0) {
    stake(36);
    leaf(ctx, 1, -22, deg(25), 18, 6.5, C.leaf, lw, 0.9, true);
    leaf(ctx, -1, -14, deg(158), 16, 6, C.leaf, lw, 0.9, true);
    return;
  }
  if (stage === 1) {
    stake(72); vine(66);
    lobed(3, -24, 1, 1); lobed(-3, -38, -1, 1.05); lobed(3, -52, 1, 1); lobed(-3, -64, -1, 0.8);
    return;
  }
  readyGlow(ctx, 6, -58, 56, 58, C.violet);
  stake(98); vine(92);
  lobed(3, -30, 1, 1.1); lobed(-3, -48, -1, 1.1); lobed(3, -68, 1, 1); lobed(-3, -82, -1, 0.85);
  cluster(22, -62);
  cluster(-24, -48);
  sparkle(ctx, 36, -92, 4.4, C.violetLight); sparkle(ctx, -36, -80, 3.2, C.violetLight);
};

const PLANTS: Record<CropId, Plant> = { ash_wheat: ashWheat, bone_pumpkin: bonePumpkin, moon_mushroom: moonMushroom, blood_rose: bloodRose, shadow_grape: shadowGrape };

/** (cx, cy) = taban orta noktası; size ≈ bitkinin tam boyunun piksel karşılığı. */
export function paintCrop(ctx: Ctx, crop: CropId, stage: Stage, cx: number, cy: number, size: number): void {
  const draw = PLANTS[crop];
  if (!draw || !Number.isFinite(size) || size <= 0) return;
  const st: Stage = stage === 0 || stage === 1 || stage === 2 ? stage : 0, u = size / 100;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(u, u);
  const lw = Math.max(3.4, 1.4 / u);
  groundShadow(ctx, 0, 0, st === 0 ? 20 : st === 1 ? 28 : 36, st === 0 ? 6 : 8);
  // toprak yığını (taban)
  ctx.beginPath(); ctx.ellipse(0, 1, st === 0 ? 11 : 16, 4.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#3A2C23'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.6; ctx.stroke();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  draw(ctx, st, lw);
  ctx.restore();
}
