// Büyü kartı illüstrasyonları (256×256 tasarım uzayı, şeffaf zemin). Dark Fantasy: rün çemberi, ruh kıvılcımı,
// mor enerji, zehir sisi, buz kristali, yıldırım, koruma kalkanı. Hayvan/çiftlik sembolü YOK.
import { mulberry32 } from '../../../shared/rng';
import { INK, TAU, type Ctx, alpha, disc, fillWith, gem, glow, groundShadow, ink, lin, oval, poly, puffs, rrect, runeRing, spark } from './kit';

/** Zemin rün plakası: gölge + iç ışıma + çift halka. */
function plate(c: Ctx, col: string, rot = 0): void {
  groundShadow(c, 128, 221, 106, 20, 0.5);
  c.save(); c.translate(128, 217); c.scale(1, 0.24);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 100);
  g.addColorStop(0, alpha(col, 0)); g.addColorStop(0.65, alpha(col, 0.16)); g.addColorStop(1, alpha(col, 0.55));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 100, 0, TAU); c.fill(); c.restore();
  runeRing(c, 128, 217, 99, 24, alpha(INK, 0.6), rot, 12, 10);
  runeRing(c, 128, 217, 99, 24, col, rot, 12, 5);
}
/** Kıvılcım kümesi: [x, y, r] üçlüleri; renkli ışıma + beyaz çekirdek. */
function sparks(c: Ctx, col: string, p: readonly number[]): void {
  for (let i = 0; i < p.length; i += 3) {
    glow(c, p[i], p[i + 1], p[i + 2] * 2.4, col, 0.7);
    spark(c, p[i], p[i + 1], p[i + 2], '#FFFFFF', Math.max(1.4, p[i + 2] * 0.18));
  }
}
function plus(c: Ctx, x: number, y: number, s: number, t: number): void {
  const a = s / 2, b = t / 2;
  poly(c, [x - b, y - a, x + b, y - a, x + b, y - b, x + a, y - b, x + a, y + b, x + b, y + b, x + b, y + a, x - b, y + a, x - b, y + b, x - a, y + b, x - a, y - b, x - b, y - b]);
}

/* ───────────── ŞİFA: zümrüt kalp kristali + artı ───────────── */
function heal(c: Ctx): void {
  plate(c, '#7DFFB0', 0.4);
  glow(c, 128, 122, 118, '#7DFFA8', 0.5);
  const heart = (): void => {
    c.beginPath(); c.moveTo(128, 202);
    c.bezierCurveTo(56, 152, 46, 98, 80, 76); c.bezierCurveTo(102, 62, 124, 74, 128, 98);
    c.bezierCurveTo(132, 74, 154, 62, 176, 76); c.bezierCurveTo(210, 98, 200, 152, 128, 202); c.closePath();
  };
  // altın çerçeve (kalp yatağı): kalın mürekkep → altın halka → zümrüt dolgu
  heart(); c.lineJoin = 'round'; c.lineWidth = 24; c.strokeStyle = INK; c.stroke();
  heart(); c.lineWidth = 15; c.strokeStyle = lin(c, 60, 70, 200, 200, '#FFF0B0', '#F3C34E', '#A9741A'); c.stroke();
  heart(); fillWith(c, lin(c, 70, 66, 190, 200, '#D6FFDC', '#43C46F', '#0F6B3C'));
  c.save(); heart(); c.clip();
  c.fillStyle = alpha('#FFFFFF', 0.3); poly(c, [128, 98, 76, 66, 52, 132, 128, 160]); c.fill();           // sol-üst açık yüz
  c.fillStyle = alpha('#06361F', 0.38); poly(c, [128, 98, 128, 204, 214, 130, 188, 70]); c.fill();         // sağ-alt koyu yüz
  c.strokeStyle = alpha('#06361F', 0.4); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
  c.moveTo(128, 98); c.lineTo(128, 204); c.moveTo(128, 98); c.lineTo(78, 70); c.moveTo(128, 98); c.lineTo(180, 70); c.moveTo(128, 150); c.lineTo(62, 118); c.moveTo(128, 150); c.lineTo(196, 118); c.stroke();
  c.restore();
  heart(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  oval(c, 93, 90, 15, 7.5, -0.7); fillWith(c, 'rgba(255,255,255,0.85)');
  disc(c, 74, 108, 4); fillWith(c, 'rgba(255,255,255,0.8)');
  // altın başlıklar (yatak vidaları)
  for (const [x, y] of [[82, 70], [174, 70], [62, 138], [194, 138], [128, 204]]) gem(c, x, y, 8.5, '#F3C34E', 3);
  // parlayan artı
  plus(c, 128, 130, 62, 22); ink(c, lin(c, 100, 100, 156, 160, '#FFFFFF', '#E4FFEA', '#86E6A6'), 6);
  glow(c, 128, 130, 46, '#FFFFFF', 0.5);
  sparks(c, '#9CFFC4', [46, 74, 10, 212, 58, 12, 226, 140, 8, 36, 150, 7, 168, 34, 8, 92, 36, 6]);
}

/* ───────────── YILDIRIM: fırtına bulutu + mor-beyaz çatallı şimşek ───────────── */
function lightning(c: Ctx): void {
  plate(c, '#C9A6FF', 0.1);
  // yanık iz
  c.save(); c.translate(128, 217); c.scale(1, 0.24);
  const sc = c.createRadialGradient(0, 0, 0, 0, 0, 62); sc.addColorStop(0, alpha(INK, 0.85)); sc.addColorStop(1, alpha(INK, 0));
  c.fillStyle = sc; c.beginPath(); c.arc(0, 0, 62, 0, TAU); c.fill(); c.restore();
  // fırtına bulutu
  puffs(c, [58, 86, 24, 92, 66, 30, 136, 58, 36, 178, 70, 30, 200, 92, 22, 130, 94, 36, 84, 100, 26, 170, 102, 26], lin(c, 0, 22, 0, 126, '#9A86D6', '#5E4C9A', '#2E2558'), 7);
  c.strokeStyle = alpha('#E2D6FF', 0.7); c.lineWidth = 5; c.lineCap = 'round';
  for (const [x, y, r] of [[92, 66, 22], [136, 58, 28], [178, 70, 22], [58, 86, 16]]) { c.beginPath(); c.arc(x, y, r, Math.PI * 1.08, Math.PI * 1.5); c.stroke(); }
  glow(c, 128, 124, 90, '#B07CFF', 0.4);
  // çatal kolları
  const fork = (p: number[]): void => {
    c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#B98CFF'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#FFFFFF'; c.stroke();
  };
  fork([94, 112, 80, 136, 94, 144, 66, 182]); fork([184, 118, 206, 148, 192, 154, 222, 192]);
  // ana şimşek
  const bolt = [152, 74, 194, 74, 170, 120, 202, 120, 128, 214, 146, 150, 112, 150];
  c.lineJoin = 'round'; for (const [w, a] of [[30, 0.1], [21, 0.16], [13, 0.24]]) { poly(c, bolt); c.lineWidth = w; c.strokeStyle = alpha('#C9A6FF', a); c.stroke(); }
  poly(c, bolt); ink(c, lin(c, 112, 74, 200, 214, '#FFFFFF', '#EBDDFF', '#B98CFF'), 9);
  poly(c, [158, 84, 184, 84, 160, 128, 140, 148]); fillWith(c, 'rgba(255,255,255,0.85)');
  // çarpma anı
  glow(c, 128, 212, 56, '#D9BFFF', 0.95);
  spark(c, 128, 210, 20, '#FFFFFF', 4);
  const r = mulberry32(77);
  c.strokeStyle = '#EBDDFF'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + 0.9 * (i / 8)) + (r() - 0.5) * 0.2, d0 = 24 + r() * 8, d1 = d0 + 14 + r() * 16; c.moveTo(128 + Math.cos(a) * d0, 212 + Math.sin(a) * d0 * 0.5); c.lineTo(128 + Math.cos(a) * d1, 212 + Math.sin(a) * d1 * 0.5); }
  c.stroke();
  sparks(c, '#C9A6FF', [48, 134, 8, 214, 100, 7, 34, 60, 6]);
}

/* ───────────── HIZ: mor deri-çelik çizme + mavi rün + rüzgâr izleri ───────────── */
function haste(c: Ctx): void {
  plate(c, '#7FD3FF', 0.9);
  glow(c, 120, 130, 110, '#65BDE0', 0.32);
  // rüzgâr izleri (çizmenin arkasında)
  const streak = (x0: number, y: number, len: number, bend: number, lw: number): void => {
    c.beginPath(); c.moveTo(x0, y); c.bezierCurveTo(x0 + len * 0.35, y - bend, x0 + len * 0.6, y + bend, x0 + len, y - bend * 0.3);
    c.lineCap = 'round'; c.lineWidth = lw + 8; c.strokeStyle = INK; c.stroke();
    c.lineWidth = lw; c.strokeStyle = '#7FD3FF'; c.stroke(); c.lineWidth = lw * 0.36; c.strokeStyle = '#FFFFFF'; c.stroke();
  };
  streak(20, 108, 76, 12, 11); streak(30, 142, 90, -12, 13); streak(18, 176, 72, 10, 10); streak(46, 82, 50, -8, 7);
  c.save(); c.translate(130, 150); c.rotate(-0.07); c.translate(-130, -150);
  // çizme gövdesi (sağa bakar; ayak öne uzun)
  const boot = (): void => {
    c.beginPath(); c.moveTo(88, 62); c.lineTo(148, 62); c.lineTo(150, 120);
    c.bezierCurveTo(152, 134, 178, 140, 200, 150); c.bezierCurveTo(222, 160, 226, 190, 208, 204);
    c.lineTo(86, 204); c.bezierCurveTo(78, 192, 82, 176, 86, 160); c.bezierCurveTo(90, 138, 88, 100, 88, 62); c.closePath();
  };
  boot(); ink(c, lin(c, 86, 62, 210, 204, '#A07DE6', '#5B3A99', '#2B1A55'), 9);
  c.save(); boot(); c.clip();
  c.fillStyle = alpha('#FFFFFF', 0.2); poly(c, [88, 62, 108, 62, 104, 204, 86, 204]); c.fill();
  c.fillStyle = alpha('#12082E', 0.32); poly(c, [138, 62, 150, 62, 230, 214, 150, 214]); c.fill();
  c.restore();
  boot(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // kayışlar + tokalar
  for (const y of [90, 114]) { rrect(c, 86, y, 64, 12, 3); ink(c, lin(c, 0, y, 0, y + 12, '#6B4A33', '#3A2619'), 4); rrect(c, 138, y - 2, 12, 16, 3); ink(c, lin(c, 138, y, 150, y + 14, '#FFE9A0', '#F3C34E', '#A9741A'), 3.5); }
  // çelik burun koruması (ayağın önü)
  c.beginPath(); c.moveTo(188, 148); c.bezierCurveTo(212, 154, 228, 172, 222, 194); c.lineTo(210, 204); c.lineTo(170, 204); c.bezierCurveTo(166, 182, 170, 158, 188, 148); c.closePath();
  ink(c, lin(c, 168, 148, 226, 204, '#F1F4FA', '#A7B1C4', '#566079'), 6);
  c.strokeStyle = alpha('#566079', 0.7); c.lineWidth = 2.5; c.beginPath(); c.moveTo(196, 160); c.quadraticCurveTo(206, 176, 200, 196); c.stroke();
  // taban + çiviler
  rrect(c, 78, 192, 142, 18, 7); ink(c, lin(c, 0, 192, 0, 210, '#6E6A80', '#2E2A3E'), 6);
  c.fillStyle = '#C9C4D8'; for (const x of [96, 118, 140, 162, 184, 206]) { disc(c, x, 201, 3.2); c.fill(); }
  // manşet + dikenler
  for (const x of [96, 117, 138]) { poly(c, [x - 8, 58, x, 38, x + 8, 58]); ink(c, lin(c, x - 8, 38, x + 8, 58, '#D9D6E6', '#7C7892'), 4); }
  rrect(c, 78, 52, 78, 22, 8); ink(c, lin(c, 0, 52, 0, 74, '#FFE9A0', '#F3C34E', '#A9741A'), 6);
  // parlayan mavi rün
  glow(c, 116, 150, 40, '#65BDE0', 0.85);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(106, 134); c.lineTo(118, 150); c.lineTo(106, 166); c.moveTo(122, 134); c.lineTo(134, 150); c.lineTo(122, 166);
  c.lineWidth = 9; c.strokeStyle = alpha(INK, 0.7); c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#BFF0FF'; c.stroke();
  c.restore();
  sparks(c, '#9FE4FF', [214, 84, 11, 188, 36, 8, 30, 54, 7, 236, 132, 7]);
}

/* ───────────── KORUYUCU KALKAN: altın-demir kalkan + mor mühür taşı + enerji halesi ───────────── */
function shield(c: Ctx): void {
  plate(c, '#FFD86B', 0.2);
  glow(c, 128, 120, 124, '#FFE08A', 0.55);
  c.strokeStyle = alpha('#FFE9A0', 0.75); c.lineWidth = 4; c.beginPath(); c.arc(128, 120, 106, Math.PI * 0.9, Math.PI * 2.1); c.stroke();
  c.strokeStyle = alpha('#FFFFFF', 0.5); c.lineWidth = 2; c.beginPath(); c.arc(128, 120, 112, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  const sh = (k: number): void => {
    c.save(); c.translate(128, 124); c.scale(k, k); c.translate(-128, -124);
    c.beginPath(); c.moveTo(60, 56); c.quadraticCurveTo(94, 70, 128, 50); c.quadraticCurveTo(162, 70, 196, 56);
    c.lineTo(196, 120); c.bezierCurveTo(196, 166, 164, 192, 128, 212); c.bezierCurveTo(92, 192, 60, 166, 60, 120); c.closePath(); c.restore();
  };
  sh(1); ink(c, lin(c, 60, 50, 196, 212, '#9A95B2', '#575270', '#2B2640'), 10);
  sh(0.82); ink(c, lin(c, 70, 60, 190, 200, '#FFF0B0', '#F3C34E', '#B07A1C'), 5);
  c.save(); sh(0.82); c.clip();
  c.fillStyle = alpha('#FFFFFF', 0.3); poly(c, [70, 52, 118, 52, 80, 200, 62, 200]); c.fill();
  c.fillStyle = alpha('#5A3A08', 0.3); poly(c, [150, 50, 200, 50, 200, 210, 130, 214]); c.fill();
  c.restore();
  // mor baklava + mühür çizgileri
  poly(c, [128, 66, 170, 122, 128, 182, 86, 122]); ink(c, lin(c, 86, 66, 170, 182, '#B58CFF', '#6A3FB8', '#35205F'), 5);
  poly(c, [128, 80, 158, 122, 128, 168, 98, 122]); c.lineWidth = 2.4; c.strokeStyle = alpha('#FFE9A0', 0.8); c.stroke();
  c.beginPath(); c.moveTo(128, 70); c.lineTo(128, 178); c.moveTo(90, 122); c.lineTo(166, 122); c.stroke();
  // merkez mühür taşı
  disc(c, 128, 122, 28); ink(c, lin(c, 100, 94, 156, 150, '#FFE9A0', '#F3C34E', '#A9741A'), 6);
  gem(c, 128, 122, 20, '#C79BFF', 4);
  // perçinler
  for (const [x, y] of [[74, 68], [182, 68], [72, 112], [184, 112], [86, 154], [170, 154], [106, 188], [150, 188]]) { disc(c, x, y, 4.6); ink(c, lin(c, x - 4, y - 4, x + 4, y + 4, '#E6E3F2', '#7C7892'), 2.5); }
  sparks(c, '#FFE9A0', [44, 70, 10, 214, 54, 12, 232, 134, 8, 30, 148, 7, 190, 20, 8]);
}

/* ───────────── ZEHİR BULUTU: yeşil zehir şişesi + kabarcık + sis + kafatası ───────────── */
function fog(c: Ctx, p: readonly number[], fill: string | CanvasGradient, lw: number, flat: number): void {
  c.save(); c.translate(0, 216); c.scale(1, flat); c.translate(0, -216); puffs(c, p, fill, lw / flat); c.restore();
}
function poison(c: Ctx): void {
  plate(c, '#B6F04A', 0.6);
  // arka sis (yer düzleminde yassı)
  fog(c, [54, 210, 24, 90, 220, 20, 170, 220, 20, 206, 208, 24, 128, 230, 16], lin(c, 0, 190, 0, 232, '#C6F25E', '#5E9A2A'), 5, 0.5);
  c.save(); c.translate(128, 214); c.scale(0.84, 0.84); c.translate(-128, -214);
  // şişe camı (boyun + gövde birleşimi)
  c.beginPath(); c.rect(112, 66, 32, 44); c.moveTo(184, 152); c.arc(128, 152, 56, 0, TAU);
  c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = INK; c.stroke(); fillWith(c, lin(c, 72, 66, 184, 208, '#E9FFF4', '#BCEBD3', '#7FB8A0'));
  rrect(c, 104, 58, 48, 16, 6); ink(c, lin(c, 104, 58, 152, 74, '#F4FFFA', '#A9D9C2'), 5.5);
  // sıvı
  c.save(); disc(c, 128, 152, 52); c.clip();
  c.beginPath(); c.moveTo(70, 132); for (let x = 70; x <= 188; x += 6) c.lineTo(x, 132 + Math.sin(x * 0.12) * 3.5); c.lineTo(188, 214); c.lineTo(70, 214); c.closePath();
  fillWith(c, lin(c, 0, 128, 0, 206, '#D9FF5A', '#7CC62E', '#2F7A24'));
  c.fillStyle = alpha('#F4FFB0', 0.55); c.beginPath(); c.moveTo(70, 132); for (let x = 70; x <= 188; x += 6) c.lineTo(x, 132 + Math.sin(x * 0.12) * 3.5); for (let x = 188; x >= 70; x -= 6) c.lineTo(x, 141 + Math.sin(x * 0.12) * 3.5); c.closePath(); c.fill();
  c.fillStyle = alpha('#0C3A16', 0.32); poly(c, [150, 130, 190, 130, 190, 214, 120, 214]); c.fill();
  c.strokeStyle = alpha('#FFFFFF', 0.8); c.lineWidth = 2.8; for (const [x, y, r] of [[90, 174, 6], [168, 188, 5], [106, 198, 4], [152, 148, 3.5]]) { disc(c, x, y, r); c.stroke(); }
  c.restore();
  // kafatası
  const sx = 128, sy = 164;
  disc(c, sx, sy - 3, 18); ink(c, lin(c, sx - 18, sy - 21, sx + 18, sy + 14, '#FFFBE6', '#E8DDB6', '#B8A878'), 4.5);
  rrect(c, sx - 11, sy + 8, 22, 15, 4); ink(c, lin(c, 0, sy + 8, 0, sy + 23, '#E8DDB6', '#B8A878'), 4.5);
  oval(c, sx - 7.5, sy - 3, 5, 6); fillWith(c, INK); oval(c, sx + 7.5, sy - 3, 5, 6); fillWith(c, INK);
  poly(c, [sx - 2.6, sy + 5.5, sx + 2.6, sy + 5.5, sx, sy + 1]); fillWith(c, INK);
  c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(sx - 4, sy + 15); c.lineTo(sx - 4, sy + 23); c.moveTo(sx + 4, sy + 15); c.lineTo(sx + 4, sy + 23); c.stroke();
  // cam parlaması
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(128, 152, 44, Math.PI * 0.86, Math.PI * 1.22); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.moveTo(118, 80); c.lineTo(118, 102); c.stroke();
  // boyundan süzülen damlalar
  for (const [x, y] of [[104, 112], [154, 122]]) { c.beginPath(); c.moveTo(x, y - 9); c.quadraticCurveTo(x + 7, y + 2, x, y + 8); c.quadraticCurveTo(x - 7, y + 2, x, y - 9); ink(c, lin(c, x, y - 9, x, y + 8, '#D9FF5A', '#5FA82A'), 3.2); }
  c.restore();
  // yüzen mantar tıpa
  c.save(); c.translate(204, 78); c.rotate(0.55); rrect(c, -13, -16, 26, 32, 6); ink(c, lin(c, -13, -16, 13, 16, '#D9A066', '#A8703B', '#5E3A1E'), 5); c.strokeStyle = alpha('#3A2210', 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -9); c.lineTo(-5, 9); c.moveTo(5, -5); c.lineTo(5, 11); c.stroke(); c.restore();
  // ağızdan taşan zehir sisi (kıvrımlı, yanlara açılır)
  puffs(c, [126, 82, 13, 108, 66, 17, 146, 64, 18, 127, 66, 10, 92, 48, 15, 164, 46, 17, 148, 38, 9, 126, 40, 22, 106, 24, 16, 150, 22, 15, 70, 62, 10, 186, 66, 10], lin(c, 0, 8, 0, 92, '#DEFF86', '#8ED03A', '#4B8A2A'), 6);
  c.fillStyle = alpha('#FFFFFF', 0.45); for (const [x, y, r] of [[118, 36, 6], [150, 26, 5], [100, 20, 4], [100, 62, 4]]) { disc(c, x, y, r); c.fill(); }
  for (const [x, y, r] of [[168, 100, 8], [196, 122, 5], [66, 100, 6], [52, 128, 4]]) { disc(c, x, y, r); ink(c, alpha('#D9FF7A', 0.45), 3); c.fillStyle = 'rgba(255,255,255,0.8)'; disc(c, x - r * 0.3, y - r * 0.3, r * 0.28); c.fill(); }
  // ön sis
  fog(c, [64, 218, 18, 196, 220, 18, 100, 232, 12], lin(c, 0, 200, 0, 236, '#D5F67A', '#6FB030'), 4, 0.5);
  sparks(c, '#D9FF7A', [38, 156, 7, 222, 160, 8, 214, 40, 8]);
}

/* ───────────── DONMA: buz kristal kümesi + kırağı rün çemberi + kar tanesi ───────────── */
function crystal(c: Ctx, x: number, y: number, w: number, h: number, tilt: number, lw: number): void {
  c.save(); c.translate(x, y); c.rotate(tilt);
  const o = [0, -h, w / 2, -h * 0.74, w * 0.42, 0, -w * 0.42, 0, -w / 2, -h * 0.74];
  poly(c, o); ink(c, lin(c, -w / 2, -h, w / 2, 0, '#F2FDFF', '#9FDCF0', '#4F8FC8'), lw);
  c.save(); poly(c, o); c.clip();
  c.fillStyle = alpha('#FFFFFF', 0.55); poly(c, [0, -h, -w * 0.5, -h * 0.74, -w * 0.42, 0, -w * 0.12, 0, -w * 0.06, -h * 0.7]); c.fill();
  c.fillStyle = alpha('#1D4F9A', 0.42); poly(c, [0, -h, w * 0.5, -h * 0.74, w * 0.45, 0, w * 0.08, 0, w * 0.1, -h * 0.66]); c.fill();
  c.restore();
  c.strokeStyle = alpha('#2D6FB4', 0.5); c.lineWidth = Math.max(1.5, lw * 0.4); c.beginPath(); c.moveTo(0, -h); c.lineTo(-w * 0.06, -h * 0.7); c.lineTo(-w * 0.12, 0); c.moveTo(-w * 0.06, -h * 0.7); c.lineTo(w * 0.5, -h * 0.74); c.moveTo(-w * 0.06, -h * 0.7); c.lineTo(-w * 0.5, -h * 0.74); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.9)'; oval(c, -w * 0.22, -h * 0.55, w * 0.045, h * 0.13, 0.12); c.fill();
  c.restore();
}
function freeze(c: Ctx): void {
  plate(c, '#BDEBFF', 1.4);
  glow(c, 128, 130, 116, '#9FDCF0', 0.5);
  // arkadaki kar tanesi
  c.save(); c.translate(128, 118); c.strokeStyle = alpha('#E6FAFF', 0.7); c.lineWidth = 4; c.lineCap = 'round';
  for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * TAU) / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -100); c.moveTo(0, -62); c.lineTo(-16, -80); c.moveTo(0, -62); c.lineTo(16, -80); c.moveTo(0, -36); c.lineTo(-11, -48); c.moveTo(0, -36); c.lineTo(11, -48); c.stroke(); c.restore(); }
  c.restore();
  crystal(c, 60, 210, 44, 96, -0.3, 6);
  crystal(c, 198, 212, 46, 108, 0.26, 6);
  crystal(c, 128, 214, 70, 158, 0, 8);
  crystal(c, 92, 220, 34, 66, -0.12, 5);
  crystal(c, 164, 222, 34, 72, 0.14, 5);
  // sis ve kırağı
  fog(c, [70, 226, 20, 104, 232, 14, 158, 232, 14, 190, 226, 20, 128, 236, 14], lin(c, 0, 206, 0, 240, '#FFFFFF', '#BDE6F6'), 4, 0.5);
  sparks(c, '#D6F4FF', [40, 90, 9, 220, 70, 11, 232, 150, 7, 24, 160, 6, 170, 26, 7, 86, 36, 6]);
}

/** Bilinmeyen büyü kimliği için: mor mühür. */
function seal(c: Ctx): void {
  plate(c, '#C9A6FF', 0.5); glow(c, 128, 122, 100, '#B07CFF', 0.5);
  disc(c, 128, 122, 62); ink(c, lin(c, 70, 60, 190, 190, '#B58CFF', '#6A3FB8', '#35205F'), 8);
  gem(c, 128, 122, 34, '#C79BFF', 5); sparks(c, '#E2D0FF', [60, 60, 9, 200, 70, 8]);
}

export function drawSpell(c: Ctx, id: string): void {
  switch (id) {
    case 'heal': heal(c); break;
    case 'lightning': lightning(c); break;
    case 'haste': haste(c); break;
    case 'shield': shield(c); break;
    case 'poison': poison(c); break;
    case 'freeze': freeze(c); break;
    default: seal(c);
  }
}
