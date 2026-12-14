// 8 eşya ikonu (HESAP 07): 64×64, ortada, tek ışık yönü (sol-üst), kalın INK çizgi, yer gölgesi, her biri FARKLI silüet.
// Hasat ürünleri (5) + un torbası + ekmek + iksir şişesi. Bitki ikonları, tarladaki hasat aşamasının sadeleşmiş hâlidir.
import { ITEM_IDS, type ItemId } from '../../../shared/contract/v3';
import { C, INK, INK_THIN, type Ctx, ellipsePath, groundShadow, leaf, sparkle, stem, toned } from './kit';

export const ICON_SIZE = 64;
const deg = (d: number): number => (d * Math.PI) / 180;
const LW = 2.6;

type Icon = (ctx: Ctx) => void;

const ashWheat: Icon = ctx => {
  // üç başak demeti, çapraz duran, ortadan sicimle bağlı
  const ear = (x: number, y: number, ang: number): void => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    stem(ctx, [[0, 12], [0, 0], [0, -14]], C.wheat[2], 2.6, 1.6);
    for (let i = 0; i < 4; i++) {
      const yy = -12 - i * 6.2, w = 4.4 - i * 0.4;
      toned(ctx, ellipsePath(ctx, -w * 0.7, yy, w, 3.6, -0.5), -w * 0.7, yy, w, C.wheat, 1.8);
      toned(ctx, ellipsePath(ctx, w * 0.7, yy, w, 3.6, 0.5), w * 0.7, yy, w, C.wheat, 1.8);
    }
    toned(ctx, ellipsePath(ctx, 0, -38, 3.2, 4.2), 0, -38, 3.2, C.wheat, 1.8);
    ctx.restore();
  };
  ear(21, 52, deg(-24)); ear(43, 52, deg(24)); ear(32, 53, 0);
  toned(ctx, ellipsePath(ctx, 32, 46, 11, 4.4), 32, 46, 8, [C.wood[0], C.wood[1], C.wood[2]], 2);
  sparkle(ctx, 50, 12, 3.6, C.goldLight);
};

const bonePumpkin: Icon = ctx => {
  const body = (): void => { ctx.beginPath(); ctx.ellipse(32, 40, 27, 18, 0, 0, Math.PI * 2); };
  toned(ctx, body, 32, 40, 19, C.boneT, LW);
  ctx.beginPath();
  for (const k of [-0.58, -0.2, 0.2, 0.58]) { ctx.moveTo(32 + 27 * k * 0.35, 23); ctx.quadraticCurveTo(32 + 27 * k * 2.1, 40, 32 + 27 * k * 0.35, 57); }
  ctx.strokeStyle = INK_THIN; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.stroke();
  stem(ctx, [[32, 24], [33, 17], [37, 13]], C.wood[1], 5, 1.8);
  leaf(ctx, 36, 17, deg(-15), 14, 5.4, C.leaf, 1.8, 0.3, true);
  ctx.fillStyle = C.boneT[2]; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (const x of [24, 40]) { ctx.beginPath(); ctx.ellipse(x, 40, 3.4, 4.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
};

const moonMushroom: Icon = ctx => {
  const stalk = (): void => { ctx.beginPath(); ctx.moveTo(24, 56); ctx.quadraticCurveTo(27, 44, 25, 32); ctx.lineTo(39, 32); ctx.quadraticCurveTo(37, 44, 40, 56); ctx.closePath(); };
  toned(ctx, stalk, 32, 44, 10, [C.boneT[0], '#E6DCC4', C.boneT[2]], LW);
  const cap = (): void => { ctx.beginPath(); ctx.moveTo(7, 36); ctx.bezierCurveTo(7, 6, 57, 6, 57, 36); ctx.quadraticCurveTo(32, 44, 7, 36); ctx.closePath(); };
  toned(ctx, cap, 32, 26, 22, C.mush, LW);
  ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 1.2;
  for (const [x, y, r] of [[19, 26, 4], [33, 17, 3.4], [45, 28, 4.2], [31, 31, 2.6]] as const) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  sparkle(ctx, 52, 11, 3.8, C.violetLight);
};

const bloodRose: Icon = ctx => {
  // çapraz sap + iki yaprak + tepede yuvarlak çiçek
  stem(ctx, [[17, 58], [26, 40], [38, 26]], C.leaf[2], 4.6, 1.8);
  ctx.fillStyle = C.wood[2]; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  for (const [x, y] of [[23, 46], [30, 35]] as const) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y + 2); ctx.lineTo(x + 1, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  leaf(ctx, 24, 44, deg(-175), 18, 5.4, C.leaf, 1.9);
  leaf(ctx, 29, 38, deg(25), 17, 5.2, C.leaf, 1.9);
  toned(ctx, ellipsePath(ctx, 40, 22, 15, 14), 40, 22, 15, C.rose, LW);
  for (const [k, dx, dy] of [[0.72, 0, 0.04], [0.5, -0.04, 0], [0.3, 0.02, -0.03]] as const) toned(ctx, ellipsePath(ctx, 40 + dx * 15, 22 + dy * 15, 15 * k, 14 * k), 40, 22, 15 * k, C.rose, 1.4, INK_THIN);
  ctx.beginPath(); ctx.arc(40, 22, 2.6, deg(20), deg(300)); ctx.strokeStyle = C.rose[2]; ctx.lineWidth = 1.4; ctx.stroke();
};

const shadowGrape: Icon = ctx => {
  // sarkan, ters üçgen salkım + üstte kıvrık sap ve tek yaprak
  const rows = [[-1.5, -0.5, 0.5, 1.5], [-1, 0, 1], [-0.5, 0.5], [0]];
  const R = 6.6;
  stem(ctx, [[34, 6], [32, 12], [32, 20]], C.wood[1], 3.6, 1.6);
  leaf(ctx, 33, 14, deg(-165), 20, 8, C.leaf, 1.9, 0.5, true);
  for (let r = 0; r < rows.length; r++) for (const o of rows[r]) {
    const x = 32 + o * 12.4, y = 26 + r * 10.6;
    toned(ctx, ellipsePath(ctx, x, y, R, R), x, y, R, C.grape, 1.9);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - R * 0.35, y - R * 0.38, R * 0.2, 0, Math.PI * 2); ctx.fill();
  }
};

const flour: Icon = ctx => {
  // un torbası: geniş gövde, bağlı dar boyun, sicim, tahıl işareti
  const sack = (): void => {
    ctx.beginPath(); ctx.moveTo(24, 17); ctx.lineTo(40, 17); ctx.quadraticCurveTo(42, 24, 46, 28);
    ctx.bezierCurveTo(56, 40, 54, 56, 44, 57); ctx.lineTo(20, 57); ctx.bezierCurveTo(10, 56, 8, 40, 18, 28); ctx.quadraticCurveTo(22, 24, 24, 17); ctx.closePath();
  };
  toned(ctx, sack, 32, 40, 22, ['#F4EEDD', '#DDD2B8', '#A89B80'], LW);
  toned(ctx, ellipsePath(ctx, 32, 14, 11, 5), 32, 14, 8, ['#F4EEDD', '#DDD2B8', '#A89B80'], 2);
  ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(42, 22); ctx.strokeStyle = C.wood[1]; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  // başak işareti
  ctx.strokeStyle = C.wood[2]; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(32, 52); ctx.lineTo(32, 33); ctx.stroke();
  ctx.fillStyle = C.wheat[2];
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(32 + s * 4, 36 + i * 5.4, 3.4, 1.8, s * -0.6, 0, Math.PI * 2); ctx.fill(); }
  // un tozu
  ctx.fillStyle = '#FFFDF4'; for (const [x, y] of [[48, 55], [52, 52], [14, 56]] as const) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
};

const bread: Icon = ctx => {
  const loaf = (): void => { ctx.beginPath(); ctx.moveTo(6, 40); ctx.bezierCurveTo(4, 20, 22, 14, 32, 14); ctx.bezierCurveTo(44, 14, 60, 20, 58, 40); ctx.bezierCurveTo(58, 52, 50, 56, 32, 56); ctx.bezierCurveTo(14, 56, 6, 52, 6, 40); ctx.closePath(); };
  toned(ctx, loaf, 32, 35, 26, ['#E0A862', '#B87A3A', '#7A4A24'], LW);
  ctx.beginPath();
  for (const x of [19, 31, 43]) { ctx.moveTo(x - 4, 36); ctx.quadraticCurveTo(x, 28, x + 5, 24); }
  ctx.strokeStyle = '#F6D79A'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = INK_THIN; ctx.lineWidth = 1.1; ctx.stroke();
};

const potion: Icon = ctx => {
  // yuvarlak gövde + dar boyun + mantar; mor sıvı, sol-üstte parlama
  const flask = (): void => { ctx.beginPath(); ctx.moveTo(26, 12); ctx.lineTo(38, 12); ctx.lineTo(38, 24); ctx.bezierCurveTo(54, 28, 58, 54, 44, 58); ctx.lineTo(20, 58); ctx.bezierCurveTo(6, 54, 10, 28, 26, 24); ctx.closePath(); };
  ctx.save(); flask(); ctx.clip();
  ctx.fillStyle = 'rgba(230,240,255,0.55)'; ctx.fillRect(0, 0, 64, 64);
  ctx.restore();
  toned(ctx, flask, 32, 40, 24, C.grape, LW);
  ctx.save(); flask(); ctx.clip(); ctx.fillStyle = 'rgba(147,96,200,0.9)'; ctx.fillRect(0, 0, 64, 31); ctx.restore();
  ctx.save(); flask(); ctx.clip();
  ctx.fillStyle = 'rgba(234,247,255,0.55)'; ctx.fillRect(0, 0, 64, 29); ctx.restore();
  ctx.beginPath(); ctx.moveTo(26, 12); ctx.lineTo(38, 12); ctx.lineTo(38, 24); ctx.bezierCurveTo(54, 28, 58, 54, 44, 58); ctx.lineTo(20, 58); ctx.bezierCurveTo(6, 54, 10, 28, 26, 24); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = LW; ctx.lineJoin = 'round'; ctx.stroke();
  toned(ctx, (): void => { ctx.beginPath(); ctx.moveTo(25, 13); ctx.lineTo(39, 13); ctx.lineTo(37, 5); ctx.lineTo(27, 5); ctx.closePath(); }, 32, 9, 7, [C.wood[0], C.wood[1], C.wood[2]], 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(21, 42, 2.6, 6.5, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.violetLight; for (const [x, y, r] of [[38, 44, 2.4], [32, 50, 1.8], [44, 38, 1.5]] as const) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
};

const ICONS: Record<ItemId, Icon> = {
  ash_wheat: ashWheat, bone_pumpkin: bonePumpkin, moon_mushroom: moonMushroom, blood_rose: bloodRose, shadow_grape: shadowGrape, flour, bread, potion,
};
export const ICON_IDS: readonly ItemId[] = ITEM_IDS;

/** 64×64 alanında ikonu çizer; (0,0) sol-üst. Dışarıdan tuvale doğrudan çizmek isteyenler için. */
export function paintItemIcon(ctx: Ctx, id: ItemId, size = ICON_SIZE): void {
  const draw = ICONS[id];
  if (!draw) return;
  ctx.save();
  ctx.scale(size / ICON_SIZE, size / ICON_SIZE);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  groundShadow(ctx, 32, 58, 22, 5);
  draw(ctx);
  ctx.restore();
}
