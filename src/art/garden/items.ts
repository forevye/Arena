// 14 eşya ikonu (HESAP 07): 64×64, ortada, tek ışık yönü (sol-üst), kalın INK çizgi, yer gölgesi, her biri FARKLI silüet.
// Hasat ürünleri (5) + un torbası + ekmek + iksir + yem + peynir + hayvan ürünleri. Bitki ikonları, tarladaki hasat aşamasının sadeleşmiş hâlidir.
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


const feed: Icon = ctx => {
  // Kısa, geniş yem çuvalı: bağlanmış üst ağız ve öne bakan tahıl damgası.
  const bag = (): void => { ctx.beginPath(); ctx.moveTo(19, 18); ctx.lineTo(45, 18); ctx.lineTo(42, 27); ctx.quadraticCurveTo(57, 42, 49, 56); ctx.lineTo(15, 56); ctx.quadraticCurveTo(7, 42, 22, 27); ctx.closePath(); };
  toned(ctx, bag, 32, 40, 22, ['#C99B57', '#987044', '#68482D'], LW);
  ctx.beginPath(); ctx.moveTo(20, 18); ctx.quadraticCurveTo(32, 24, 44, 18); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(24, 12); ctx.lineTo(40, 12); ctx.lineTo(44, 18); ctx.lineTo(20, 18); ctx.closePath();
  toned(ctx, () => { ctx.beginPath(); ctx.ellipse(32, 15, 12, 4.5, 0, 0, Math.PI * 2); }, 32, 15, 5, C.wheat, 1.6);
  ctx.strokeStyle = C.wheat[2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(32, 49); ctx.lineTo(32, 31); ctx.moveTo(32, 37); ctx.lineTo(25, 32); ctx.moveTo(32, 41); ctx.lineTo(39, 35); ctx.stroke();
  ctx.fillStyle = C.wheat[1]; for (const [x,y] of [[25,32],[39,35],[32,31]] as const) { ctx.beginPath(); ctx.ellipse(x,y,3.5,2.1,-0.5,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
};

const cheese: Icon = ctx => {
  // Peynir dilimi: üçgen kama, kalın kabuk ve farklı boyutlu delikler.
  const wedge = (): void => { ctx.beginPath(); ctx.moveTo(8, 43); ctx.lineTo(47, 15); ctx.quadraticCurveTo(55, 13, 56, 23); ctx.lineTo(55, 51); ctx.quadraticCurveTo(34, 60, 8, 49); ctx.closePath(); };
  toned(ctx, wedge, 33, 38, 25, ['#FFE38A', '#EABF50', '#B77A2D'], LW);
  ctx.beginPath(); ctx.moveTo(8,43); ctx.quadraticCurveTo(31,50,55,51); ctx.strokeStyle='#9B652C'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#FFF1B0'; ctx.strokeStyle=INK_THIN; ctx.lineWidth=1.2;
  for (const [x,y,r] of [[28,31,3.4],[43,27,4.2],[23,43,2.6],[43,43,2.4]] as const) { ctx.beginPath(); ctx.ellipse(x,y,r,r*0.82,-0.2,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
};

const egg: Icon = ctx => {
  // Hasır yuvada üç yumurta; dik oval silüet.
  for (const [x,y,rx,ry,rot] of [[22,31,8,13,-0.22],[39,29,8,13,0.18],[31,40,7,11,0] ] as const) {
    toned(ctx, () => { ctx.beginPath(); ctx.ellipse(x,y,rx,ry,rot,0,Math.PI*2); }, x, y, ry, ['#FFF8E8','#E9DEC7','#A99A80'], 1.8);
  }
  ctx.beginPath(); ctx.moveTo(10,48); ctx.quadraticCurveTo(32,60,54,48); ctx.strokeStyle=C.wood[2]; ctx.lineWidth=3; ctx.stroke();
  for (let i=0;i<5;i++) { ctx.beginPath(); ctx.moveTo(13+i*8,49); ctx.quadraticCurveTo(18+i*7,42,23+i*7,49); ctx.strokeStyle=C.wood[1]; ctx.lineWidth=1.5; ctx.stroke(); }
};

const milk: Icon = ctx => {
  // Süt şişesi: dar boyun, omuz ve geniş gövde.
  const bottle = (): void => { ctx.beginPath(); ctx.moveTo(26,8); ctx.lineTo(38,8); ctx.lineTo(38,21); ctx.lineTo(46,29); ctx.lineTo(49,55); ctx.quadraticCurveTo(32,61,15,55); ctx.lineTo(18,29); ctx.lineTo(26,21); ctx.closePath(); };
  toned(ctx, bottle, 32, 38, 26, ['#F4F6F4','#BFD8E8','#7697B0'], LW);
  ctx.beginPath(); ctx.moveTo(18,39); ctx.quadraticCurveTo(32,44,48,39); ctx.strokeStyle='#E8F5FF'; ctx.lineWidth=5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(26,8); ctx.lineTo(38,8); ctx.lineTo(38,21); ctx.lineTo(26,21); ctx.closePath();
  toned(ctx, () => { ctx.beginPath(); ctx.roundRect(26, 7, 12, 14, 2); }, 32, 14, 6, [C.wood[0],C.wood[1],C.wood[2]], 1.8);
  ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(23,32); ctx.lineTo(22,49); ctx.stroke();
};

const wool: Icon = ctx => {
  // Yün yumağı: yuvarlak, kesişen ip kıvrımları.
  toned(ctx, () => { ctx.beginPath(); ctx.arc(32,34,23,0,Math.PI*2); }, 32,34,23, ['#F4E7D8','#D1B9A7','#927C71'], LW);
  ctx.save(); ctx.beginPath(); ctx.arc(32,34,21,0,Math.PI*2); ctx.clip();
  ctx.strokeStyle='#FFF5E9'; ctx.lineWidth=4; ctx.lineCap='round';
  for (const [x,y,r] of [[20,27,13],[37,25,12],[28,43,13],[43,40,10]] as const) { ctx.beginPath(); ctx.arc(x,y,r,deg(25),deg(300)); ctx.stroke(); }
  ctx.strokeStyle='#9D8579'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.arc(32,34,8,deg(20),deg(320)); ctx.stroke();
  ctx.restore();
};

const honey: Icon = ctx => {
  // Bal kavanozu: geniş cam gövde, altın bal seviyesi ve petek etiketi.
  const jar = (): void => { ctx.beginPath(); ctx.moveTo(20,17); ctx.lineTo(44,17); ctx.lineTo(47,26); ctx.lineTo(51,31); ctx.lineTo(49,55); ctx.quadraticCurveTo(32,61,15,55); ctx.lineTo(13,31); ctx.lineTo(17,26); ctx.closePath(); };
  toned(ctx, jar,32,39,23,['#F8E7B5','#D59A32','#93601F'],LW);
  ctx.save(); jar(); ctx.clip(); ctx.fillStyle='#E9A82F'; ctx.fillRect(10,39,45,22); ctx.restore();
  ctx.beginPath(); ctx.moveTo(17,15); ctx.lineTo(47,15); ctx.lineTo(45,23); ctx.lineTo(19,23); ctx.closePath();
  toned(ctx, () => { ctx.beginPath(); ctx.roundRect(18, 13, 28, 10, 2); },32,19,7,[C.wood[0],C.wood[1],C.wood[2]],2);
  ctx.fillStyle='#FFE18A'; ctx.strokeStyle=INK_THIN; ctx.lineWidth=1.2;
  for (const [x,y] of [[26,36],[35,33],[35,42],[26,45]] as const) { ctx.beginPath(); ctx.moveTo(x,y-4); ctx.lineTo(x+4,y-2); ctx.lineTo(x+4,y+2); ctx.lineTo(x,y+4); ctx.lineTo(x-4,y+2); ctx.lineTo(x-4,y-2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  sparkle(ctx, 49, 10, 3.2, C.goldLight);
};

type FruitKind = 'cherry' | 'apple' | 'peach' | 'pear' | 'orange' | 'plum';
/** Birleşik silüet: önce hepsini koyu kalın çizgiyle çiz, sonra renkle doldur → yalnızca dış çizgi kalır. */
function blob(ctx: Ctx, parts: readonly (readonly [number, number, number, number])[], color: string): void {
  ctx.strokeStyle = INK_THIN; ctx.lineWidth = 4.2;
  for (const [x, y, rx, ry] of parts) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = color;
  for (const [x, y, rx, ry] of parts) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
}
const stemLine = (ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void => {
  ctx.strokeStyle = '#547A3A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
};
const smallLeaf = (ctx: Ctx, x: number, y: number, a: number): void => {
  ctx.fillStyle = '#65A94B'; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(x, y, 8, 4, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
};
/** Altı meyvenin her biri FARKLI silüet: kiraz çift küre, elma çukurlu, şeftali yarıklı, armut iki parçalı, portakal benekli, erik dar oval. */
function drawFruit(ctx: Ctx, kind: FruitKind, color: string, highlight: string): void {
  if (kind === 'cherry') {
    stemLine(ctx, 23, 36, 26, 20, 34, 9); stemLine(ctx, 42, 38, 40, 20, 34, 9);
    blob(ctx, [[22, 44, 10, 10]], color); blob(ctx, [[42, 46, 10, 10]], color);
    ctx.fillStyle = highlight; for (const [x, y] of [[19, 40], [39, 42]]) { ctx.beginPath(); ctx.ellipse(x, y, 2.6, 4, -.4, 0, Math.PI * 2); ctx.fill(); }
    smallLeaf(ctx, 42, 10, -.5);
  } else if (kind === 'apple') {
    blob(ctx, [[24, 37, 15, 18], [39, 37, 15, 18]], color);
    ctx.fillStyle = highlight; ctx.beginPath(); ctx.ellipse(21, 30, 3.6, 7, -.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK_THIN; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(26, 21); ctx.quadraticCurveTo(32, 27, 38, 21); ctx.stroke();   // üst çukur
    stemLine(ctx, 32, 24, 31, 15, 35, 9); smallLeaf(ctx, 42, 13, -.4);
  } else if (kind === 'peach') {
    blob(ctx, [[32, 37, 18, 18]], color);
    ctx.strokeStyle = 'rgba(150,60,40,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(32, 20); ctx.quadraticCurveTo(40, 36, 33, 54); ctx.stroke();   // yarık
    ctx.fillStyle = highlight; ctx.beginPath(); ctx.ellipse(24, 30, 4, 8, -.5, 0, Math.PI * 2); ctx.fill();
    stemLine(ctx, 32, 20, 31, 14, 33, 10); smallLeaf(ctx, 40, 13, -.5); smallLeaf(ctx, 25, 13, .5);
  } else if (kind === 'pear') {
    blob(ctx, [[31, 43, 15, 14], [32, 24, 8.5, 11]], color);
    ctx.fillStyle = highlight; ctx.beginPath(); ctx.ellipse(25, 44, 3.6, 7, -.2, 0, Math.PI * 2); ctx.fill();
    stemLine(ctx, 32, 14, 31, 9, 35, 6); smallLeaf(ctx, 41, 11, -.4);
  } else if (kind === 'orange') {
    blob(ctx, [[32, 37, 19, 18.5]], color);
    ctx.fillStyle = 'rgba(160,70,10,.35)'; for (const [x, y] of [[22, 38], [30, 46], [40, 42], [36, 30], [26, 29], [44, 34], [32, 38]]) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = highlight; ctx.beginPath(); ctx.ellipse(24, 30, 4, 7, -.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4E8F3E'; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 1.4;   // çanak yaprak (yıldız)
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 3 : 6.5; ctx.lineTo(32 + Math.cos(a) * r, 20 + Math.sin(a) * r * .6); } ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    blob(ctx, [[32, 38, 14, 18.5]], color);
    ctx.strokeStyle = 'rgba(40,20,70,.45)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(32, 21); ctx.quadraticCurveTo(25, 38, 32, 56); ctx.stroke();   // erik dikişi
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(38, 30, 4, 9, .3, 0, Math.PI * 2); ctx.fill();   // tozlu kabuk parlaması
    ctx.fillStyle = highlight; ctx.beginPath(); ctx.ellipse(25, 31, 3.2, 6, -.4, 0, Math.PI * 2); ctx.fill();
    stemLine(ctx, 32, 20, 33, 14, 36, 10);
  }
}

function natureIcon(color: string, highlight: string, shape: 'fruit' | 'bottle' | 'jar' | 'flower' | 'fish' | 'sachet', fruit?: FruitKind): Icon {
  return ctx => {
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(30,22,16,.14)'; ctx.beginPath(); ctx.ellipse(32, 57, 22, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (shape === 'fruit') {
      drawFruit(ctx, fruit ?? 'apple', color, highlight);
    } else if (shape === 'bottle') {
      ctx.fillStyle = color; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(17, 22, 30, 34, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#E8F4F0'; ctx.fillRect(25, 13, 14, 10); ctx.fillStyle = '#B37B43'; ctx.fillRect(24, 10, 16, 5);
      ctx.fillStyle = highlight; ctx.beginPath(); ctx.roundRect(20, 36, 24, 12, 3); ctx.fill();
      ctx.fillStyle = '#FFF9DC'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✿', 32, 45);
    } else if (shape === 'jar') {   // reçel: geniş, alçak kavanoz + kumaş kapak (meyve suyu şişesinden farklı silüet)
      ctx.fillStyle = color; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(13, 26, 38, 30, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = highlight; ctx.beginPath(); ctx.roundRect(17, 33, 30, 14, 4); ctx.fill();
      ctx.fillStyle = '#F4E6C4'; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13, 26); ctx.lineTo(18, 16); ctx.lineTo(46, 16); ctx.lineTo(51, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#B9473F'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, 25); ctx.lineTo(50, 25); ctx.stroke();   // ip
      ctx.fillStyle = '#FFF9DC'; ctx.beginPath(); ctx.arc(32, 40, 4, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'flower') {
      ctx.fillStyle = '#4E9D4C'; ctx.fillRect(30, 32, 4, 22);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(32 + Math.cos(a) * 9, 26 + Math.sin(a) * 9, 7, 5, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#F5C94B'; ctx.beginPath(); ctx.arc(32, 26, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3F8C48'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, 47); ctx.quadraticCurveTo(20, 42, 18, 49); ctx.stroke();
    } else if (shape === 'fish') {
      ctx.fillStyle = color; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(31, 34, 19, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(47, 34); ctx.lineTo(60, 24); ctx.lineTo(60, 44); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = highlight; ctx.beginPath(); ctx.arc(23, 30, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#342A26'; ctx.beginPath(); ctx.arc(38, 31, 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = color; ctx.strokeStyle = INK_THIN; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(15, 20, 34, 35, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = highlight; ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(21 + i * 7, 26); ctx.lineTo(21 + i * 7, 49); ctx.stroke(); }
      ctx.fillStyle = '#E8DDF5'; ctx.beginPath(); ctx.arc(32, 36, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
}
const natureIcons: Record<Extract<ItemId, 'cherry' | 'apple' | 'peach' | 'pear' | 'orange' | 'plum' | 'lavender' | 'fruit_juice' | 'fruit_jam' | 'lavender_sachet' | 'fresh_fish'>, Icon> = {
  cherry: natureIcon('#D93F63', '#FFB2C0', 'fruit', 'cherry'), apple: natureIcon('#E04A45', '#FFD18D', 'fruit', 'apple'), peach: natureIcon('#F29C79', '#FFD4AE', 'fruit', 'peach'),
  pear: natureIcon('#B6C95B', '#E8EFA4', 'fruit', 'pear'), orange: natureIcon('#F39A35', '#FFD27A', 'fruit', 'orange'), plum: natureIcon('#7862A9', '#C9B3E8', 'fruit', 'plum'),
  lavender: natureIcon('#9878C8', '#D6C4F0', 'flower'), fruit_juice: natureIcon('#E8A64D', '#FFE8A9', 'bottle'), fruit_jam: natureIcon('#C65A58', '#FFD09A', 'jar'),
  lavender_sachet: natureIcon('#8E6EB9', '#D9C8EE', 'sachet'), fresh_fish: natureIcon('#5FAFC8', '#C5F1F6', 'fish'),
};
const ICONS: Record<ItemId, Icon> = {
  ash_wheat: ashWheat, bone_pumpkin: bonePumpkin, moon_mushroom: moonMushroom, blood_rose: bloodRose, shadow_grape: shadowGrape, flour, bread, potion,
  feed, cheese, egg, milk, wool, honey, ...natureIcons,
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
