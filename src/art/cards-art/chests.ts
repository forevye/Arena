// Sandık illüstrasyonları (256×256 tasarım uzayı, şeffaf zemin): Ahşap, Gümüş, Altın, Büyülü, Efsanevi.
// open=true: kapak arkaya devrilir; içeriden ışık hüzmesi, sikke, kristal ve yıldız taşar.
import type { ChestType } from '../../../shared/types';
import { INK, TAU, type Ctx, alpha, body, darken, disc, fillWith, gem, glow, groundShadow, ink, lighten, lin, oval, own, poly, rrect, runeRing, spark, tone } from './kit';

interface Style { wood: string; metal: string; gem: string; glow: string; rune?: string }
const STYLE: Record<ChestType, Style> = {
  wood: { wood: '#8E5C32', metal: '#7D788F', gem: '#FF9A4A', glow: '#FFD98A' },
  silver: { wood: '#9DAEC2', metal: '#E8EEF6', gem: '#5FD0FF', glow: '#C8F1FF', rune: '#D2F6FF' },
  gold: { wood: '#E3A92C', metal: '#FFE08A', gem: '#E83A56', glow: '#FFE39A' },
  magic: { wood: '#7B4BC4', metal: '#CDB0FF', gem: '#46E6FF', glow: '#C9A6FF', rune: '#EBDDFF' },
  legend: { wood: '#D8458E', metal: '#FFD25A', gem: '#7CFFD8', glow: '#FFC2E6' },
};

const lidClosed = (c: Ctx): void => {
  c.beginPath(); c.moveTo(40, 136); c.lineTo(40, 108); c.bezierCurveTo(40, 72, 78, 48, 128, 48); c.bezierCurveTo(178, 48, 216, 72, 216, 108); c.lineTo(216, 136); c.closePath();
};
const lidOpen = (c: Ctx): void => {
  c.beginPath(); c.moveTo(54, 118); c.lineTo(62, 58); c.bezierCurveTo(64, 28, 192, 28, 194, 58); c.lineTo(202, 118); c.closePath();
};

function coin(c: Ctx, x: number, y: number, r: number, rot = 0): void {
  c.save(); c.translate(x, y); c.rotate(rot);
  oval(c, 0, 0, r, r * 0.78); ink(c, lin(c, -r, -r, r, r, '#FFF3B0', '#F3C34E', '#B07A1C'), Math.max(2, r * 0.26));
  oval(c, 0, 0, r * 0.58, r * 0.44); c.strokeStyle = alpha('#8A5A12', 0.7); c.lineWidth = Math.max(1.2, r * 0.14); c.stroke();
  c.restore();
}

/** Sandığın arkasından yükselen ışık hüzmeleri (toplamsal). */
function beams(c: Ctx, st: Style, cx: number, cy: number, len: number, spread: number, n: number, a: number): void {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5, ang = -Math.PI / 2 + t * spread, w0 = 7 + (i % 2) * 3, w1 = 26 + (i % 2) * 12;
    const ex = cx + Math.cos(ang) * len, ey = cy + Math.sin(ang) * len, nx = -Math.sin(ang), ny = Math.cos(ang);
    const g = c.createLinearGradient(cx, cy, ex, ey); g.addColorStop(0, alpha(st.glow, a)); g.addColorStop(1, alpha(st.glow, 0));
    poly(c, [cx + nx * w0, cy + ny * w0, ex + nx * w1, ey + ny * w1, ex - nx * w1, ey - ny * w1, cx - nx * w0, cy - ny * w0]); fillWith(c, g);
  }
  c.restore();
}

function crown(c: Ctx, x: number, y: number, s: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  poly(c, [-30, 18, -34, -14, -16, 2, 0, -22, 16, 2, 34, -14, 30, 18]); ink(c, lin(c, -34, -22, 34, 18, '#FFF0B0', '#F3C34E', '#A9741A'), 6);
  rrect(c, -30, 12, 60, 12, 4); ink(c, lin(c, 0, 12, 0, 24, '#FFE08A', '#B07A1C'), 4.5);
  for (const [gx, gy, col] of [[-34, -16, '#FF5C8A'], [0, -24, '#7CFFD8'], [34, -16, '#FF5C8A']] as const) { disc(c, gx, gy, 6); ink(c, col, 3); }
  gem(c, 0, 4, 8, '#E83A56', 3);
  c.restore();
}

function chestBody(c: Ctx, st: Style, type: ChestType, open: boolean): void {
  const m = tone(st.metal);
  // gövde
  rrect(c, 46, 126, 164, 84, 9); ink(c, body(c, 46, 126, 210, 210, st.wood), 8);
  c.save(); rrect(c, 46, 126, 164, 84, 9); c.clip();
  c.fillStyle = alpha('#FFFFFF', 0.16); c.fillRect(46, 126, 42, 90);
  c.fillStyle = alpha(darken(st.wood, 0.7), 0.28); c.fillRect(172, 126, 40, 90);
  c.strokeStyle = alpha(darken(st.wood, 0.7), 0.4); c.lineWidth = 2.5; c.beginPath();
  if (type === 'wood') { for (const x of [87, 128, 169]) { c.moveTo(x, 130); c.lineTo(x, 208); } }
  else { c.moveTo(87, 150); c.lineTo(87, 196); c.moveTo(169, 150); c.lineTo(169, 196); }
  c.stroke(); c.restore();
  // kilidin altında, bantlar arasında parlayan rün sırası
  if (st.rune) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    for (const [i, x] of [104, 128, 152].entries()) {
      c.moveTo(x, 176); c.lineTo(x, 200);
      if (i === 0) { c.moveTo(x - 7, 184); c.lineTo(x, 190); c.lineTo(x + 7, 184); }
      else if (i === 1) { c.moveTo(x - 7, 180); c.lineTo(x + 7, 192); c.moveTo(x + 7, 180); c.lineTo(x - 7, 192); }
      else { c.moveTo(x - 7, 192); c.lineTo(x, 185); c.lineTo(x + 7, 192); }
    }
    glow(c, 128, 188, 40, st.rune, 0.4);
    c.lineWidth = 8; c.strokeStyle = alpha(INK, 0.55); c.stroke(); c.lineWidth = 3.6; c.strokeStyle = st.rune; c.stroke(); c.restore();
  }
  if (type === 'gold') {
    c.strokeStyle = alpha('#8A5A12', 0.65); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    for (const sx of [-1, 1]) { const x0 = 128 + sx * 58; c.moveTo(x0 - sx * 18, 192); c.bezierCurveTo(x0 + sx * 6, 192, x0 + sx * 12, 166, x0 - sx * 4, 164); c.bezierCurveTo(x0 - sx * 16, 162, x0 - sx * 12, 178, x0 - sx * 2, 176); }
    c.stroke();
  }
  // düşey bantlar (gövde kısmı)
  for (const x of [72, 164]) {
    rrect(c, x, 128, 20, 82, 4); ink(c, lin(c, x, 0, x + 20, 0, m.hi, m.mid, m.lo), 5);
    c.fillStyle = alpha('#FFFFFF', 0.4); c.fillRect(x + 3, 132, 3, 72);
    for (const y of [140, 196]) { disc(c, x + 10, y, 3.6); ink(c, lighten(st.metal, 0.5), 2); }
  }
  // köşe takviyeleri
  rrect(c, 42, 190, 22, 24, 5); ink(c, lin(c, 42, 190, 64, 214, m.hi, m.mid, m.lo), 5);
  rrect(c, 192, 190, 22, 24, 5); ink(c, lin(c, 192, 190, 214, 214, m.hi, m.mid, m.lo), 5);
  for (const [x, y] of [[53, 201], [203, 201]]) { disc(c, x, y, 3.2); ink(c, lighten(st.metal, 0.6), 2); }
}

function chestLock(c: Ctx, st: Style, type: ChestType, y: number): void {
  const m = tone(st.metal);
  rrect(c, 108, y - 12, 40, 50, 8); ink(c, lin(c, 108, y - 12, 148, y + 38, m.hi, m.mid, m.lo), 6);
  if (type === 'wood' || type === 'gold') {
    disc(c, 128, y + 12, 8); fillWith(c, INK); poly(c, [124, y + 14, 132, y + 14, 134, y + 30, 122, y + 30]); fillWith(c, INK);
    if (type === 'gold') gem(c, 128, y - 1, 8, st.gem, 3);
  } else gem(c, 128, y + 12, 14, st.gem, 4.5);
  for (const [x, yy] of [[116, y - 3], [140, y - 3], [116, y + 29], [140, y + 29]]) { disc(c, x, yy, 2.8); ink(c, lighten(st.metal, 0.6), 1.6); }
}

function drawChest(c: Ctx, type: ChestType, open: boolean): void {
  const st = STYLE[type], m = tone(st.metal);
  groundShadow(c, 128, 216, 108, 16, 0.5);
  if (type === 'magic' || type === 'legend') {
    c.save(); c.translate(128, 218); c.scale(1, 0.2); const g = c.createRadialGradient(0, 0, 0, 0, 0, 108);
    g.addColorStop(0, alpha(st.glow, 0.5)); g.addColorStop(1, alpha(st.glow, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 108, 0, TAU); c.fill(); c.restore();
    runeRing(c, 128, 218, 104, 17, alpha(INK, 0.5), 0.3, 14, 8); runeRing(c, 128, 218, 104, 17, st.glow, 0.3, 14, 4);
  }
  if (type === 'legend') beams(c, st, 128, 128, 150, 3.0, 9, open ? 0.0 : 0.32);

  if (open) {
    // arkaya devrilmiş kapak: dış kabuk + koyu astar + bant uçları
    lidOpen(c); ink(c, body(c, 54, 28, 202, 118, st.wood), 8);
    c.save(); lidOpen(c); c.clip();
    c.translate(128, 78); c.scale(0.8, 0.76); c.translate(-128, -78); lidOpen(c);
    fillWith(c, lin(c, 0, 30, 0, 118, darken(st.wood, 0.84), darken(st.wood, 0.7), alpha(darken(st.glow, 0.35), 0.9)));
    c.lineWidth = 4; c.strokeStyle = alpha(INK, 0.7); c.stroke(); c.restore();
    c.save(); lidOpen(c); c.clip();
    for (const x of [74, 164]) { rrect(c, x, 20, 17, 100, 4); ink(c, lin(c, x, 0, x + 17, 0, m.hi, m.mid, m.lo), 4); }
    c.restore();
    lidOpen(c); c.lineWidth = 8; c.strokeStyle = INK; c.stroke();
    // iç ışık havuzu + hüzmeler
    poly(c, [50, 130, 206, 130, 196, 108, 60, 108]); ink(c, lin(c, 0, 108, 0, 130, '#FFFFFF', st.glow, darken(st.glow, 0.25)), 7);
    glow(c, 128, 116, 52, st.glow, 0.6);
    beams(c, st, 128, 114, 98, 1.45, 7, 0.46);
    // hazine yığını
    for (const [x, y, r, rot] of [[78, 118, 12, -0.3], [100, 112, 13, 0.2], [128, 108, 14, 0], [156, 112, 13, -0.2], [180, 118, 12, 0.3], [112, 120, 12, 0.1], [146, 122, 12, -0.1]] as const) coin(c, x, y, r, rot);
    gem(c, 90, 110, 10, st.gem, 3.5); gem(c, 168, 108, 11, type === 'magic' ? '#FF7CF0' : '#FF6A8C', 3.5);
  }
  // gövde ve ön ayrıntılar
  chestBody(c, st, type, open);
  if (!open) {
    lidClosed(c); ink(c, body(c, 40, 48, 216, 136, st.wood), 8);
    c.save(); lidClosed(c); c.clip();
    c.fillStyle = alpha('#FFFFFF', 0.22); c.beginPath(); c.moveTo(40, 136); c.lineTo(40, 100); c.bezierCurveTo(48, 70, 84, 54, 112, 50); c.lineTo(96, 136); c.closePath(); c.fill();
    c.fillStyle = alpha(darken(st.wood, 0.7), 0.3); c.beginPath(); c.moveTo(190, 56); c.bezierCurveTo(206, 68, 216, 86, 216, 108); c.lineTo(216, 136); c.lineTo(170, 136); c.closePath(); c.fill();
    for (const x of [72, 164]) { rrect(c, x, 40, 20, 100, 3); ink(c, lin(c, x, 0, x + 20, 0, m.hi, m.mid, m.lo), 5); c.fillStyle = alpha('#FFFFFF', 0.4); c.fillRect(x + 3, 44, 3, 90); }
    if (type === 'magic' || type === 'legend') {
      for (const [x, y, r] of [[108, 84, 5], [150, 74, 6], [190, 98, 4.5], [88, 108, 4], [128, 100, 5]]) spark(c, x, y, r + 2, alpha(st.rune ?? '#FFF0B0', 0.95), 0);
    }
    if (type === 'wood') { c.strokeStyle = alpha(darken(st.wood, 0.75), 0.45); c.lineWidth = 2.5; c.beginPath(); c.moveTo(112, 54); c.lineTo(112, 128); c.moveTo(144, 54); c.lineTo(144, 128); c.stroke(); }
    if (type === 'gold') { c.strokeStyle = alpha('#8A5A12', 0.6); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(106, 82); c.bezierCurveTo(116, 70, 140, 70, 150, 82); c.moveTo(112, 98); c.bezierCurveTo(120, 88, 136, 88, 144, 98); c.stroke(); }
    c.restore();
    rrect(c, 34, 124, 188, 18, 6); ink(c, lin(c, 0, 124, 0, 142, m.hi, m.mid, m.lo), 6);
    for (const x of [46, 70, 186, 210]) { disc(c, x, 133, 3); ink(c, lighten(st.metal, 0.6), 2); }
    if (type === 'wood') for (const x of [52, 204]) { poly(c, [x - 6, 56, x, 40, x + 6, 56]); }
    if (type === 'magic') { gem(c, 50, 96, 9, '#46E6FF', 3); gem(c, 206, 96, 9, '#46E6FF', 3); }
  } else {
    rrect(c, 34, 124, 188, 18, 6); ink(c, lin(c, 0, 124, 0, 142, m.hi, m.mid, m.lo), 6);
    for (const x of [46, 70, 186, 210]) { disc(c, x, 133, 3); ink(c, lighten(st.metal, 0.6), 2); }
    // kenardan taşan sikkeler
    coin(c, 60, 146, 10, 0.5); coin(c, 196, 150, 10, -0.4); coin(c, 176, 160, 8, 0.2);
  }
  chestLock(c, st, type, 128);
  if (type === 'legend') {
    if (!open) crown(c, 128, 38, 1.05);
    else { glow(c, 128, 36, 54, '#FFE9A0', 0.8); crown(c, 128, 38, 1.05); }
  }
  if (open) {
    const sp: number[] = type === 'wood' ? [84, 70, 8, 176, 56, 9, 128, 30, 7] : [70, 66, 9, 190, 52, 10, 128, 22, 8, 40, 108, 6, 222, 100, 7];
    for (let i = 0; i < sp.length; i += 3) { glow(c, sp[i], sp[i + 1], sp[i + 2] * 2.6, st.glow, 0.75); spark(c, sp[i], sp[i + 1], sp[i + 2], '#FFFFFF', 1.8); }
  } else if (type === 'magic' || type === 'legend') {
    for (const [x, y, r] of [[34, 70, 7], [222, 80, 8], [212, 40, 6]]) { glow(c, x, y, r * 2.6, st.glow, 0.7); spark(c, x, y, r, '#FFFFFF', 1.6); }
  }
}

export function drawChestArt(c: Ctx, type: ChestType, open: boolean): void { drawChest(c, own(STYLE, type) ? type : 'wood', open); }
