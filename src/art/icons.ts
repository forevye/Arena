// İKON SANATI — DARK FANTASY. `icon(name)` bir SVG metni döndürür (viewBox="0 0 48 48").
// Stil: kalın koyu mor-siyah mürekkep dış çizgi, orta tonlu çelik/altın/kemik gövdeler, sol-üst ışık (açık yüz + sağ-alt gölge),
// ruhani vurgu renkleri (mor, kızıl, buz mavisi, zehir yeşili). Gradient/filtre/metin/CSS değişkeni YOK: yalnızca düz renk,
// böylece satır içi SVG, `<img src="data:image/svg+xml">` ve tuval (drawImage) yolları aynı görünür; kimlik çakışması olmaz.
// İsimlendirme sözleşmesi korunur: ICON_NAMES (icon-names.ts) içindeki her ad bir SVG'ye sahiptir. Eski çiftlik/hayvan adları
// (tab-farm, b-barn, paw …) yalnızca uyumluluk için durur; çizimleri artık hisar/birlik temalıdır.
// Yeni ikon eklemek için `ART` tablosuna ad → iç SVG ekle; arayüz kodu değişmez.
import { ICON_NAMES, type IconName } from './icon-names';
export { ICON_NAMES, type IconName };

/** 10 kanonik birliğin ikon kimlikleri (TroopId ile aynı). */
export const UNIT_ICON_IDS = [
  'dreadguard', 'veilarcher', 'sigil_mage', 'miregoblin', 'oathknight',
  'bonecaller', 'plaguealchemist', 'shadeassassin', 'obsidiangolem', 'hellbrute',
] as const;
export type UnitIconId = typeof UNIT_ICON_IDS[number];
/** Birlik ikonu adı: `icon('u-dreadguard')` ya da `unitIcon('dreadguard')`. IconName listesine bağlı değildir. */
export type UnitIconName = `u-${UnitIconId}`;
export type AnyIconName = IconName | UnitIconName;

/* ───────────── Renk paleti (sabit hex) ───────────── */
const K = '#1A1225';                                                    // mürekkep (dış çizgi)
const S0 = '#F1EEFB', S1 = '#BDB7D6', S2 = '#8C84AB', S3 = '#5C5480', S4 = '#382F57';   // çelik
const G0 = '#FFF4B8', G1 = '#FFD35C', G2 = '#EBA92A', G3 = '#B8741A', G4 = '#7A4A10';   // altın
const B0 = '#FFF8E6', B1 = '#EADFC0', B2 = '#B9A981', B3 = '#7E6F4F';                   // kemik / parşömen
const W1 = '#B67C48', W2 = '#85542E', W3 = '#55331C';                                   // ahşap / deri
const V0 = '#F0E4FF', V1 = '#C7A2FF', V2 = '#9A62F2', V3 = '#6636BC', V4 = '#3E1F7C';   // mor (arkana)
const R0 = '#FFBCC4', R1 = '#F25A72', R2 = '#C72548', R3 = '#8C1432', R4 = '#580B20';   // kızıl
const C0 = '#E8FCFF', C1 = '#92E7FF', C2 = '#38B8E0', C3 = '#1F7DA8', C4 = '#134D70';   // buz / mavi
const T0 = '#EAFFBE', T1 = '#B9F264', T2 = '#70C030', T3 = '#3C8220';                   // zehir yeşili
const E1 = '#86F2BA', E2 = '#28B473', E3 = '#12744C';                                   // zümrüt
const A1 = '#FFE48C', A2 = '#FFA53C', A3 = '#EA661E', A4 = '#A8410E';                   // köz / turuncu
const P1 = '#FF9FD6', P2 = '#E84CA8', P3 = '#B22078';                                   // pembe (enerji / özel)

/* ───────────── Çizim yardımcıları ───────────── */
const f1 = (n: number): number => Math.round(n * 10) / 10;
/** Dolgu, çizgisiz. */
const F = (d: string, c: string): string => `<path d="${d}" fill="${c}" stroke="none"/>`;
/** Dolgu + mürekkep çizgisi (isteğe bağlı kalınlık/çizgi rengi). */
const O = (d: string, c: string, w = 3, s?: string): string => `<path d="${d}" fill="${c}"${w === 3 ? '' : ` stroke-width="${w}"`}${s ? ` stroke="${s}"` : ''}/>`;
/** Yalnızca mürekkep çizgisi. */
const N = (d: string, w = 3): string => `<path d="${d}" fill="none"${w === 3 ? '' : ` stroke-width="${w}"`}/>`;
/** Renkli çizgi (parlama, iç damar, ince detay). */
const L = (d: string, c: string, w = 2.4): string => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
/** Dolgulu daire (mürekkep çizgili). */
const Ci = (cx: number, cy: number, r: number, c: string, w = 3, s?: string): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"${w === 3 ? '' : ` stroke-width="${w}"`}${s ? ` stroke="${s}"` : ''}/>`;
/** Çizgisiz daire. */
const Cf = (cx: number, cy: number, r: number, c: string): string => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}" stroke="none"/>`;
/** Dört köşeli parıltı. */
const spark = (x: number, y: number, r: number, c: string): string =>
  F(`M${x} ${f1(y - r)}Q${x} ${y} ${f1(x + r)} ${y}Q${x} ${y} ${x} ${f1(y + r)}Q${x} ${y} ${f1(x - r)} ${y}Q${x} ${y} ${x} ${f1(y - r)}Z`, c);
/** (cx,cy,r) dairesinin sağ-alt gölge hilali: aynı daire sol-üste k kadar kaydırılıp çıkarılır. */
function crescent(cx: number, cy: number, r: number, k: number): string {
  const d = k * Math.SQRT2, h = Math.sqrt(r * r - d * d / 4), mx = cx - k / 2, my = cy - k / 2, p = Math.SQRT1_2;
  const ax = f1(mx + h * p), ay = f1(my - h * p), bx = f1(mx - h * p), by = f1(my + h * p);
  return `M${ax} ${ay}A${r} ${r} 0 1 1 ${bx} ${by}A${r} ${r} 0 0 0 ${ax} ${ay}Z`;
}
/** Gölgeli disk: dolgu → gölge hilali → dış çizgi (çizgi en üstte kalır). */
const disc = (cx: number, cy: number, r: number, c: string, sh?: string, w = 3): string =>
  Cf(cx, cy, r, c) + (sh ? F(crescent(cx, cy, r, f1(r * 0.17)), sh) : '') + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"${w === 3 ? '' : ` stroke-width="${w}"`}/>`;
/** Gövde: dolgu → (isteğe bağlı) gölge parçası → dış çizgi; çizgi en üstte kalır. */
const Q = (d: string, c: string, sd?: string, sc?: string, w = 3): string => F(d, c) + (sd && sc ? F(sd, sc) : '') + N(d, w);
const poly = (p: number[][]): string => 'M' + p.map(q => f1(q[0]) + ' ' + f1(q[1])).join('L') + 'Z';
/** Yıldız köşe noktaları (çift indeks dış, tek indeks iç köşe). */
function starP(cx: number, cy: number, n: number, R: number, r: number, rot = -90): number[][] {
  const o: number[][] = [];
  for (let i = 0; i < n * 2; i++) { const a = (rot + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; o.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]); }
  return o;
}
/** Alev katmanları (uç 0,0; iç içe: dış, orta, çekirdek). */
const FIRE = ['M0 0C-1 6.5 6 9.5 6 16.5a7 7 0 0 1-14 0c0-3 1.5-5 3-7 .2 2 1.2 3 2.2 3.5C-3.5 8.5-3 3.5 0 0Z', 'M-.5 7.5c-.5 4 3 6 3 9a3.5 3.5 0 0 1-7 0c0-2 1-3 2-4.5.2 1 .8 1.5 1.2 1.8C-1.5 11.5-1.5 9.5-.5 7.5Z', 'M-.8 14c0 1.8 1.6 2.6 1.6 4a1.8 1.8 0 0 1-3.6 0c0-1.4 2-2.2 2-4Z'];
/** Alev: ucu (x,y) noktasında, s ölçeğinde; çizgi kalınlığı ölçekten bağımsız 2.4. */
const fire = (x: number, y: number, s: number): string =>
  `<g transform="translate(${x} ${y}) scale(${s})">` + F(FIRE[0], A3) + F(FIRE[1], A2) + F(FIRE[2], A1) + N(FIRE[0], f1(2.4 / s)) + '</g>';
/** Yuvarlak köşeli dikdörtgen (dolgu + mürekkep çizgisi). */
const RR = (x: number, y: number, w: number, h: number, r: number, c: string, sw = 3): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"${sw === 3 ? '' : ` stroke-width="${sw}"`}/>`;
/** Kukuletalı omuz büstü (tab-profile ve friends için): gövde c, gölge sh, göz rengi e. */
const BUST = (c: string, sh: string, e: string, c2 = c, sh2 = sh): string =>
  Q('M4 45c0-8.5 5.5-13.5 14-14.5h12c8.5 1 14 6 14 14.5Z', c2, 'M24 30.5h6c8.5 1 14 6 14 14.5H24Z', sh2) +
  Q('M24 3C16 3 11 9 11 16.5c0 5 2.5 9 6 11.5h14c3.5-2.5 6-6.5 6-11.5C37 9 32 3 24 3Z', c, 'M24 3c8 0 13 6 13 13.5 0 5-2.5 9-6 11.5H24Z', sh) +
  '<ellipse cx="24" cy="16.5" rx="7.2" ry="8.6" fill="' + K + '" stroke="none"/>' + Cf(21, 16.8, 1.7, e) + Cf(27, 16.8, 1.7, e);
/** Mazgallı gövde yolu: sol-üst (x,y), genişlik w, alt çizgi yBot, n mazgal dişi, boşluk derinliği th. */
function cren(x: number, y: number, w: number, yBot: number, n: number, th = 3.2): string {
  const g = f1(w / (2 * n - 1));
  let d = `M${x} ${yBot}V${y}`;
  for (let i = 0; i < n; i++) d += `h${g}` + (i < n - 1 ? `v${th}h${g}v${-th}` : '');
  return d + `V${yBot}Z`;
}
/** Dişli çark yolu (n diş, dış yarıçap Ro, vadi yarıçapı Ri). */
function gearP(cx: number, cy: number, n: number, Ro: number, Ri: number): string {
  const P = (a: number, r: number): string => `${f1(cx + r * Math.cos(a))} ${f1(cy + r * Math.sin(a))}`;
  const w = Math.PI / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = i * 2 * w;
    d += (i ? `A${Ri} ${Ri} 0 0 1 ` : 'M') + P(t - w * 0.6, Ri) + 'L' + P(t - w * 0.34, Ro) + 'L' + P(t + w * 0.34, Ro) + 'L' + P(t + w * 0.6, Ri);
  }
  return d + `A${Ri} ${Ri} 0 0 1 ` + P(-w * 0.6, Ri) + 'Z';
}
/** Yüzeyli yıldız: açık gövde, her kolun sağ yüzü koyu, çizgi en üstte. */
function starIcon(cx: number, cy: number, n: number, R: number, r: number, base: string, dark: string, w = 3): string {
  const p = starP(cx, cy, n, R, r), d = poly(p);
  let s = F(d, base);
  for (let k = 0; k < n; k++) s += F(poly([[cx, cy], p[2 * k], p[2 * k + 1]]), dark);
  return s + N(d, w);
}

/* ───────────── Çizilmiş ikonlar (iç SVG) ───────────── */
const DROP = 'M24 3C24 3 9.5 18.5 9.5 29a14.5 14.5 0 0 0 29 0C38.5 18.5 24 3 24 3Z';
const FLAME = 'M26 3C20 12 9 19 9 30a15 15 0 0 0 30 0C39 21 31 15 26 3Z';
const SHIELD = 'M24 3 41 8v14c0 11-7.5 18.5-17 23C14.5 40.5 7 33 7 22V8Z';
const BOLT = 'M28 2 10 27h11l-3 19 20-27H27Z';
const BELL = 'M24 5c-2 0-3.5 1.5-3.5 3.5C14 10 11 15 11 22v7l-4 5.5V37h34v-2.5l-4-5.5v-7C37 15 34 10 27.5 8.5c0-2-1.5-3.5-3.5-3.5Z';
const CROWN = 'M5 41 4.5 15l11.5 9.5L24 8l8 16.5L43.5 15 43 41Z';
const SKULL = 'M8 21.5a16 16 0 1 1 32 0c0 6.5-3.5 10-8 12.5V41H16v-7C11.5 31.5 8 28 8 21.5Z';
const GLASS = 'M14 8h20c0 8-6 12-6 16s6 8 6 16H14c0-8 6-12 6-16s-6-8-6-16Z';
const HELM = 'M9 24C9 14 15 9 24 9s15 5 15 15v12l-6 8H15l-6-8Z';
const ANVIL = 'M4 14h36v7h-9c1 3 1 6 0 9h5v9H12v-9h5c-1-3-1-6 0-9H12C7 21 4 18 4 14Z';
const EYE = 'M3 24c5-8 12-13 21-13s16 5 21 13c-5 8-12 13-21 13S8 32 3 24Z';
const ARROWS4 = 'M24 4 32 13h-5v8h8v-5l9 8-9 8v-5h-8v8h5l-8 9-8-9h5v-8h-8v5L4 24l9-8v5h8v-8h-5l8-9Z';
const CHEV = 'M5 8h9l12 16-12 16H5l12-16Z';
/** Dikey kılıç (uç yukarı); sword/tab-battle döndürerek kullanır. */
const SWORD = F('M24 1.5 28 6.5V29H20V6.5Z', S1) + F('M24 1.5 28 6.5V29h-4Z', S2) + N('M24 1.5 28 6.5V29H20V6.5Z') + L('M24 8v19', S3, 1.6) +
  O('M10.5 29.5h27a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-27a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2Z', G2) + L('M12 31.4h10', G0, 1.6) + O('M21.5 34.5h5V42h-5Z', W2, 2.6) +
  L('M21.8 37.5h4.4M21.8 40h4.4', W3, 1.4) + Ci(24, 44.4, 3.3, R2, 2.4);
/** Zırhlı miğfer (ordu ve eski "paw" adı). */
const ARMY = O('M22 11C17 10 13 7 11 3.2 16 3.4 20 5.8 22.5 9.2Z', R2, 2.2) + O('M26 11C31 10 35 7 37 3.2 32 3.4 28 5.8 25.5 9.2Z', R3, 2.2) + O('M24 11C20.5 8.7 21 5.2 24 2.4 27 5.2 27.5 8.7 24 11Z', R1, 2.2) +
  Q(HELM, S2, 'M24 9c8.3 0 15 5 15 15v12l-6 8H24Z', S3) + F('M13 22.5h22v4.5H13Z', K) + F('M22 27h4v11h-4Z', K) + Cf(18.5, 24.8, 1.5, A2) + Cf(29.5, 24.8, 1.5, A2) + L('M13.5 19.5c.8-4 3.5-6.5 8-7.5', S0, 2.4) + Cf(14, 34, 1.2, S0) + Cf(34, 34, 1.2, S0);
/** Bulut (yıldırım ve zehir büyüsü). */
const CLOUD = 'M14 25A5.5 5.5 0 0 1 16 14.4A8 8 0 0 1 31.95 13.2A6 6 0 0 1 33.5 25Z';
/** Birlik madalyonu: çelik halka + temalı fon (b: fon, s: fon gölgesi). Büst fonun içinde, kafa/boynuz halkaya taşabilir. */
const D0 = '#241A3C';
const medal = (b: string, s: string): string => disc(24, 24, 21.5, S2, S3) + L('M5.6 19.1A19 19 0 0 1 13.1 8.4', S0, 2) + disc(24, 24, 16.6, b, s, 2);
/** Madalyon omuz tabanı (alt kenarı iç dairenin yayında biter) ve sağ gölgesi. */
const SHP = 'M12.3 35.8C13 30.5 17.5 28 24 28s11 2.5 11.7 7.8A16.6 16.6 0 0 1 12.3 35.8Z';
const SHPR = 'M24 28c6.5 0 11 2.5 11.7 7.8A16.6 16.6 0 0 1 24 40.6Z';
/** Yuvarlak "mühür" rozeti: altın halka + renkli göbek (check, cross, info, play, pause). */
const badge = (c: string, sh: string): string => disc(24, 24, 19, G2, G3) + disc(24, 24, 14, c, sh, 2.4) + L('M9.6 18.2A16.4 16.4 0 0 1 17.4 9.8', G0, 2.4);

/** Listede olup çizilmemiş (ya da bilinmeyen) ad için güvenli, harfsiz "bilinmeyen rün" mührü. */
const UNKNOWN = disc(24, 24, 19, S2, S3) + disc(24, 24, 12.5, S4, undefined, 2) + L('M18 19.5a6 6 0 1 1 8.4 5.5c-1.6.8-2.4 1.8-2.4 3.5', S0, 3) + Cf(24, 34, 2, S0);

const ART: Record<AnyIconName, string> = {
  /* ── kaynak ve istatistik ── */
  gold: disc(24, 24, 19, G2, G3) + Ci(24, 24, 12.6, G1, 2, G4) + O('M24 16.5 31.5 24 24 31.5 16.5 24Z', G3, 1.8, G4) + F('M24 20.2 27.8 24 24 27.8 20.2 24Z', G0) +
    L('M9 18.5A16 16 0 0 1 17.2 9.5', G0, 2.6) + L('M15.4 18A10.5 10.5 0 0 1 20.4 14.1', G0, 2),
  gem: F('M14 6h20l10 11-20 26L4 17Z', C2) + F('M4 17 14 6l10 11Z', C1) + F('M14 6h20L24 17Z', C0) + F('M34 6l10 11H24Z', C1) + F('M24 17v26L4 17Z', C2) + F('M24 17v26l20-26Z', C3) +
    N('M14 6h20l10 11-20 26L4 17Z') + L('M4 17h40M14 6l10 11 10-11M24 17v26M14 17l10 26M34 17 24 43', C4, 1.5) + spark(18.5, 11.2, 3.6, '#FFFFFF'),
  essence: F(FLAME, V3) + F('M24.5 9C20 16 12.5 21 12.5 30a11.5 11.5 0 0 0 23 0c0-8-7-12-11-21Z', V2) + F('M23.8 17.5c-3 5-7.3 8-7.3 13a7.5 7.5 0 0 0 15 0c0-5-4.7-8-7.7-13Z', V1) +
    F('M23.4 26c-1.9 2.8-3.7 4-3.7 6.4a3.8 3.8 0 0 0 7.6 0c0-2.4-1.8-3.6-3.9-6.4Z', V0) + N(FLAME) + spark(37.5, 12, 3.4, V1) + spark(10.5, 13, 2.5, V1),
  trophy: L('M13 11H6.5c0 8 3 12.5 8.5 13.5', K, 5.6) + L('M13 11H6.5c0 8 3 12.5 8.5 13.5', G2, 2.4) + L('M35 11h6.5c0 8-3 12.5-8.5 13.5', K, 5.6) + L('M35 11h6.5c0 8-3 12.5-8.5 13.5', G2, 2.4) +
    F('M12 5h24v11a12 12 0 0 1-24 0Z', G2) + F('M12 5h7v21.9A12 12 0 0 1 12 16Z', G1) + F('M31 5h5v11a12 12 0 0 1-5 9.8Z', G3) + N('M12 5h24v11a12 12 0 0 1-24 0Z') +
    O('M24 11 28 15.5 24 21 20 15.5Z', R2, 2) + F('M22.6 14.4 24 12.8l.7 1.7Z', R0) + O('M20 27.5h8v6h-8Z', G3, 2.6) + O('M13 43h22l-2.5-9.5h-17Z', S3) + F('M16.2 39.5h15.6l.8 2H15.4Z', S4) + L('M15.2 38.2h17.6', G2, 2.4),
  star: starIcon(24, 25, 5, 21, 9, G1, G2) + L('M16.5 19.5 19.5 18', G0, 2.6),
  'star-empty': starIcon(24, 25, 5, 21, 9, S3, S4),
  xp: starIcon(24, 24, 4, 22, 8.6, C2, C3) + Ci(24, 24, 3.4, C0, 1.8, C4) + L('M23 9.5 21.4 17', C0, 2.4),
  heart: F('M24 41C10 31 5 24 5 16.5A9.5 9.5 0 0 1 24 13a9.5 9.5 0 0 1 19 3.5C43 24 38 31 24 41Z', R2) + F('M24 13a9.5 9.5 0 0 1 19 3.5C43 24 38 31 24 41Z', R3) +
    N('M24 41C10 31 5 24 5 16.5A9.5 9.5 0 0 1 24 13a9.5 9.5 0 0 1 19 3.5C43 24 38 31 24 41Z') + L('M10.5 17a5.8 5.8 0 0 1 5.6-5.2', R0, 3) + L('M24 14v6', R4, 1.6),
  sword: '<g transform="rotate(45 24 24)">' + SWORD + '</g>',
  shield: F(SHIELD, S2) + F('M24 3 41 8v14c0 11-7.5 18.5-17 23Z', S3) + L('M24 7.4 37.2 11.3v10.5c0 8.4-5.6 14.4-13.2 18.3C16.4 36.2 10.8 30.2 10.8 21.8V11.3Z', G2, 2.4) + N(SHIELD) +
    disc(24, 21.5, 6.2, G2, G3, 2.4) + Cf(24, 21.5, 2.6, R2) + L('M13.5 13 13.5 21', S1, 2.2),
  bolt: F(BOLT, G1) + F('M21 27 18 46 38 19H27Z', G2) + N(BOLT) + L('M26 7 14.5 23', G0, 2.4),
  energy: F(DROP, P2) + F(crescent(24, 29, 14.5, 3), P3) + N(DROP) + L('M15.2 28a9 9 0 0 0 4.8 7.8', P1, 2.8) + spark(31.5, 18, 3.4, '#FFFFFF'),
  clock: disc(24, 24, 19, S3, S4) + disc(24, 24, 13.6, B1, B2, 2.2) + L('M24 12.5v3M24 32.5v3M12.5 24h3M32.5 24h3', B3, 2) + L('M24 24V16', K, 3.2) + L('M24 24l5.8 3.6', K, 3.2) + Ci(24, 24, 2.2, G2, 1.8) + L('M8.8 18.2A16.6 16.6 0 0 1 17 9.2', S1, 2.4),
  hourglass: F(GLASS, C0) + F('M17 38c1-5 4-7 7-7s6 2 7 7Z', A2) + F('M17.5 10h13c-.8 4-3 6-4.5 8h-4c-1.5-2-3.7-4-4.5-8Z', A2) + L('M24 21v10', A2, 1.6) + N(GLASS) + L('M17.5 13c.5 4 2.5 6.2 4 8', '#FFFFFF', 1.8) +
    O('M9 3h30v6H9Z', G2) + O('M9 39h30v6H9Z', G2) + L('M11 5.4h26M11 41.4h26', G1, 1.6),
  lock: L('M15 22v-7a9 9 0 0 1 18 0v7', K, 7.6) + L('M15 22v-7a9 9 0 0 1 18 0v7', S1, 3) + '<rect x="9" y="21" width="30" height="22" rx="4.5" fill="' + S2 + '"/>' + F('M24 22.5h11.5a2 2 0 0 1 2 2V39a2 2 0 0 1-2 2H24Z', S3) +
    disc(24, 30, 5.4, G2, G3, 2.4) + Cf(24, 29.2, 1.9, K) + L('M24 30.5v4', K, 2.6),
  check: badge(E2, E3) + L('M15 25.2 21.4 31.4 33.5 17', K, 7.4) + L('M15 25.2 21.4 31.4 33.5 17', B0, 4),
  cross: badge(R2, R3) + L('M17.4 17.4l13.2 13.2M30.6 17.4 17.4 30.6', K, 7.4) + L('M17.4 17.4l13.2 13.2M30.6 17.4 17.4 30.6', B0, 4),
  plus: L('M24 9v30M9 24h30', K, 11) + L('M24 9v30M9 24h30', B0, 5.2) + L('M24 11v10M11 24h10', '#FFFFFF', 2),
  minus: L('M9 24h30', K, 11) + L('M9 24h30', B0, 5.2) + L('M11 23h10', '#FFFFFF', 2),
  info: badge(C3, C4) + Ci(24, 16.4, 2.9, B0, 1.8) + L('M24 23v10.5', K, 7) + L('M24 23v10.5', B0, 3.6),
  warning: F('M24 4.5 45 41H3Z', A2) + F('M24 4.5 45 41H24Z', A3) + N('M24 4.5 45 41H3Z') + L('M24 17v11', K, 5) + Cf(24, 34.4, 2.9, K) + L('M11.5 36.5 19.5 22', A1, 2.2),
  bell: F(BELL, G2) + F('M24 5c2 0 3.5 1.5 3.5 3.5C34 10 37 15 37 22v7l4 5.5V37H24Z', G3) + N(BELL) + L('M7.8 34.6h32.4', G4, 1.8) + L('M15.2 22c0-4.6 1.8-8 5-9.6', G0, 2.6) + Ci(24, 40.6, 3.2, G3, 2.4),
  paw: ARMY, // eski "pati" sembolü kaldırıldı: ad uyumluluk için durur, çizim ordu miğferidir
  crown: F(CROWN, G2) + F('M24 8l8 16.5L43.5 15 43 41H24Z', G3) + F('M4.8 34h38.4L43 41H5Z', G4) + N(CROWN) + L('M4.8 34h38.4', G1, 1.6) + L('M9 31 8.6 21.5', G0, 2.2) +
    Ci(4.5, 13.4, 2.6, G1, 2) + Ci(24, 6.6, 2.8, G1, 2) + Ci(43.5, 13.4, 2.6, G1, 2) + Ci(24, 27, 3.4, R2, 2) + Cf(23.2, 26.2, 1, R0) + Ci(13.5, 29.5, 2.3, V2, 1.8) + Ci(34.5, 29.5, 2.3, V2, 1.8),
  skull: F(SKULL, B1) + F('M24 5.5a16 16 0 0 1 16 16c0 6.5-3.5 10-8 12.5V41H24Z', B2) + N(SKULL) + '<ellipse cx="17.2" cy="23" rx="4.6" ry="5.2" fill="' + K + '" stroke="none"/><ellipse cx="30.8" cy="23" rx="4.6" ry="5.2" fill="' + K + '" stroke="none"/>' +
    Cf(17.4, 24, 1.9, T1) + Cf(30.6, 24, 1.9, T1) + F('M24 28.6l-2.7 4.4h5.4Z', K) + L('M20 41v-5M24 41v-5M28 41v-5', K, 2.2) + L('M11.5 17a12.5 12.5 0 0 1 6.5-8', B0, 2.6),
  /* ── alt gezinme sekmeleri ── */
  'tab-farm': Q('M14 42V17h4v3h4v-3h4v3h4v-3h4v25Z', S2, 'M24 17h2v3h4v-3h4v25H24Z', S3) +
    Q('M19.5 42V33a4.5 4.5 0 0 1 9 0v9Z', V4, 'M21.6 42v-8.4a2.4 2.4 0 0 1 4.8 0V42Z', V2, 2.4) + F('M23 22h2v5h-2Z', A1) +
    L('M24 17V8', K, 3.2) + O('M24 8.5 32 11.5 24 14.5Z', R2, 2) +
    Q('M4 42V23h12v19Z', S2, 'M10 23h6v19h-6Z', S3) + Q('M2.5 23 10 6l7.5 17Z', V3, 'M10 6l7.5 17H10Z', V4) + F('M8.6 29h2v6h-2Z', A1) +
    Q('M32 42V23h12v19Z', S2, 'M38 23h6v19h-6Z', S3) + Q('M30.5 23 38 6l7.5 17Z', V3, 'M38 6l7.5 17H38Z', V4) + F('M36.6 29h2v6h-2Z', A1),
  'tab-battle': '<g transform="rotate(-45 24 24)">' + SWORD + '</g><g transform="rotate(45 24 24)">' + SWORD + '</g>',
  'tab-cards': '<g transform="rotate(-14 17 24)"><rect x="6" y="9" width="22" height="31" rx="3.5" fill="' + V3 + '"/><rect x="9.5" y="12.5" width="15" height="24" rx="2" fill="none" stroke="' + V1 + '" stroke-width="1.6"/>' +
    O('M17 19.5 21 24.5 17 29.5 13 24.5Z', G2, 1.8, G4) + '</g>' +
    '<g transform="rotate(10 30 22)"><rect x="19" y="7" width="22" height="31" rx="3.5" fill="' + B1 + '"/><rect x="22.5" y="10.5" width="15" height="24" rx="2" fill="none" stroke="' + B3 + '" stroke-width="1.6"/>' +
    O('M30 16.5 34 22 30 27.5 26 22Z', R2, 1.8, R4) + F('M28.6 20.6 30 18.9l.8 1.7Z', R0) + '</g>',
  'tab-clan': L('M9 43 36 7', K, 5.6) + L('M9 43 36 7', W1, 2.4) + O('M35.5 6.5 46 11l-9.5 6Z', R2, 2.4) +
    Q('M19 16l11 3.5v9c0 7-5 11-11 14.5C13 39.5 8 35.5 8 28.5v-9Z', S2, 'M19 16l11 3.5v9c0 7-5 11-11 14.5Z', S3) + O('M19 22.5l4 5-4 6.5-4-6.5Z', V2, 1.8, V4) + L('M11.5 21.5v6', S1, 2),
  'tab-world': Ci(24, 24, 17, B1, 3) + F('M12 17c4-5 9-5 11-2s-1 6-4 7-3 4-1 7c-4 0-8-4-9-9 0-1 1-2 3-3Z', G2) + F('M27 10c4 0 9 3 11 8-3 0-5-1-6 1s2 4 0 7c-2 1-3-1-4-3s1-5-1-7Z', G2) + L('M10 33c5 3 14 6 22 2', B3, 2) + Ci(24, 24, 17, 'none', 3),
  'tab-profile': BUST(V2, V3, C1, V3, V4) + Ci(24, 30, 2.4, G2, 1.8) + L('M13.5 12a12 12 0 0 1 6-6', V1, 2.4),
  /* ── eylem ve arayüz ── */
  build: Q(ANVIL, S2, 'M24 14h16v7h-9c1 3 1 6 0 9h5v9H24Z', S3) + L('M7.5 16.5h30', S0, 2) + spark(33, 6.5, 4.4, A1) + spark(40.5, 11, 2.4, A2) + spark(26, 8, 2.2, G0),
  hammer: '<g transform="translate(24 24) scale(.92) rotate(40) translate(-24 -24)">' + O('M21 21h6v22h-6Z', W2, 2.6) + L('M21.4 31h5.2M21.4 35h5.2', W3, 1.4) +
    Q('M9 6.5h30V9l-3 2v6l3 2v2.5H9V19l3-2v-6L9 9Z', S2, 'M24 6.5h15V9l-3 2v6l3 2v2.5H24Z', S3) + L('M12 9.4h12', S0, 2.2) + O('M20 39h8v5h-8Z', G3, 2) + '</g>',
  upgrade: Q('M24 4 41 22H30v19H18V22H7Z', E2, 'M24 4 41 22H30v19H24Z', E3) + L('M13.5 21 24 9.5', E1, 2.8) + spark(38, 8.5, 3.4, G1),
  collect: F('M9 32c2-7 8-10 15-10s13 3 15 10Z', G1) + F('M24 22c6 0 12 3 15 10H24Z', G2) + spark(14, 24.5, 2.4, G0) +
    Q('M4 31h40v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z', S3, 'M24 31h20v9a4 4 0 0 1-4 4H24Z', S4) + L('M7 34.5h34', S1, 1.8) + Q('M20 3h8v14h7L24 29 13 17h7Z', E2, 'M24 3h4v14h7L24 29Z', E3),
  move: Q(ARROWS4, S1, 'M35 16l9 8-9 8v-5h-8v-6h8ZM32 35l-8 9-8-9h5v-8h6v8Z', S2) + L('M24 7.5l-4.6 5.6', S0, 2) + Ci(24, 24, 3.4, G2, 2, G4),
  rotate: L('M38 24a14 14 0 1 1-4.2-10', K, 8.2) + L('M38 24a14 14 0 1 1-4.2-10', C1, 4) + O('M27 6 40.5 8 35 20.5Z', C1, 2.6) + L('M11.5 18a14 14 0 0 1 8-7', C0, 2),
  trash: Q('M11 17h26l-2.2 26H13.2Z', S2, 'M24 17h13l-2.2 26H24Z', S3) + L('M18.5 22v16M24 22v16M29.5 22v16', S4, 2.2) +
    N('M18 10V6.8A1.8 1.8 0 0 1 19.8 5h8.4A1.8 1.8 0 0 1 30 6.8V10') + Q('M7 10h34v6.5H7Z', R2, 'M24 10h17v6.5H24Z', R3) + L('M10 12.2h12', R1, 1.8),
  speed: Q(CHEV, A3) + '<g transform="translate(17 0)">' + Q(CHEV, A2) + L('M8 11h5l9 13', A1, 2) + '</g>',
  play: badge(E2, E3) + O('M20 15.5 33.5 24 20 32.5Z', B0, 2.4),
  pause: badge(A2, A3) + O('M16.5 16h5v16h-5Z', B0, 2.2) + O('M26.5 16h5v16h-5Z', B0, 2.2),
  flag: L('M10 44V5', K, 5.6) + L('M10 44V5', W1, 2.4) + Ci(10, 4.8, 2.6, G2, 2.2) +
    Q('M11 8c8-4 14 4 22 0h9l-4 8.5 4 8.5h-9c-8 4-14-4-22 0Z', R2, 'M26 8.4c2.4.4 4.8.2 7-.4h9l-4 8.5 4 8.5h-9c-2.3 1.2-4.7 1.5-7 1.1Z', R3) + O('M22 11.5 25.5 16.2 22 21 18.5 16.2Z', G2, 1.6, G4) + L('M14 11.6c2-.5 4 0 6 .6', R1, 1.8),
  refresh: L('M9 24a15 15 0 0 1 25.5-10.5', K, 8) + L('M9 24a15 15 0 0 1 25.5-10.5', C1, 4) + O('M37.5 5.5 38 18 26 14.6Z', C1, 2.4) +
    L('M39 24a15 15 0 0 1-25.5 10.5', K, 8) + L('M39 24a15 15 0 0 1-25.5 10.5', C2, 4) + O('M10.5 42.5 10 30l12 3.4Z', C2, 2.4),
  share: L('M15 22.5 33 13M15 25.5 33 35', K, 6.4) + L('M15 22.5 33 13M15 25.5 33 35', V1, 2.6) + disc(11, 24, 6.6, V2, V3) + disc(37, 11, 6.6, V2, V3) + disc(37, 37, 6.6, V2, V3) +
    Cf(9.2, 22.2, 1.6, V0) + Cf(35.2, 9.2, 1.6, V0) + Cf(35.2, 35.2, 1.6, V0),
  copy: Q('M17 5h18l7 7v21a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z', B2) +
    Q('M9 13h18l7 7v21a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V16a3 3 0 0 1 3-3Z', B1, 'M27 13l7 7h-7Z', B2) + L('M27 13v7h7', B3, 2) + L('M11.5 28h16M11.5 34h11', B3, 2.2),
  edit: Q('M42 4C32 6 22 12 16 24c-1 3-2 7-3 11 4-1 8-2 11-3C34 26 40 16 42 4Z', V2, 'M42 4C40 16 34 26 24 32c-3 1-7 2-11 3 4-5 10-10 14-15 6-6 11-11 15-16Z', V3) + L('M40.5 6C30 14 20 24 13 36', V0, 2) + O('M13 36l-3.5 7 8-3Z', G2, 2.2),
  search: L('M30 30 42.5 42.5', K, 10) + L('M30 30 42.5 42.5', W2, 5) + disc(20, 20, 14, S2, S3) + Cf(20, 20, 9.4, C1) + F(crescent(20, 20, 9.4, 1.8), C2) + '<circle cx="20" cy="20" r="9.4" fill="none" stroke-width="2.4"/>' + L('M14.4 17.2a6.4 6.4 0 0 1 4.6-4', '#FFFFFF', 2.4),
  filter: Q('M5 8h38L29 25v13l-10 6V25Z', S2, 'M24 8h19L29 25v13l-5 3Z', S3) + L('M9 12h30', S0, 2) + F('M21 29h6v4l-3 2-3-2Z', V2),
  sort: Q('M14 4 24 15h-7v29h-6V15H4Z', C1, 'M14 4l10 11h-7v29h-3Z', C2) + Q('M34 44 24 33h7V4h6v29h7Z', G1, 'M34 44l10-11h-7V4h-3Z', G2),
  back: Q('M4 24 20 7v10h24v14H20v10Z', B0, 'M4 24l16 17V31h24v-7Z', B1),
  close: L('M12 12 36 36M36 12 12 36', K, 11) + L('M12 12 36 36M36 12 12 36', B0, 5.2) + L('M12.6 11.2 21 19.6', '#FFFFFF', 2),
  'chevron-right': L('M17 8 33 24 17 40', K, 11) + L('M17 8 33 24 17 40', B0, 5),
  'chevron-down': L('M8 17 24 33 40 17', K, 11) + L('M8 17 24 33 40 17', B0, 5),
  gear: F(gearP(24, 24, 8, 21, 15.5), S2) + F(crescent(24, 24, 15.5, 3), S3) + N(gearP(24, 24, 8, 21, 15.5)) + Ci(24, 24, 8.6, S3, 2.4) + Ci(24, 24, 4, G2, 2.2) + L('M11 16.5l2.5-3.5', S0, 2.2),
  sound: Q('M5 18h8l10-8.5v29L13 30H5Z', S2, 'M13 18l10-8.5v29L13 30Z', S3) + L('M29.5 17.5c3.4 3.6 3.4 9.4 0 13', K, 6.4) + L('M29.5 17.5c3.4 3.6 3.4 9.4 0 13', C1, 2.8) +
    L('M35 12c6.5 6.5 6.5 17.5 0 24', K, 6.4) + L('M35 12c6.5 6.5 6.5 17.5 0 24', C1, 2.8),
  'sound-off': Q('M5 18h8l10-8.5v29L13 30H5Z', S2, 'M13 18l10-8.5v29L13 30Z', S3) + L('M30 18l12 12M42 18 30 30', K, 7.4) + L('M30 18l12 12M42 18 30 30', R1, 3.4),
  vibrate: Q('M14 5h20a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z', S3, 'M24 5h10a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H24Z', S4) + O('M16 10h16v24H16Z', V3, 2) + L('M18.4 14h6', V1, 2) + Cf(24, 38.6, 1.7, S1) +
    L('M7 15l-3 5v8l3 5M41 15l3 5v8l-3 5', K, 6) + L('M7 15l-3 5v8l3 5M41 15l3 5v8l-3 5', A2, 2.6),
  download: Q('M19 4h10v14h7L24 31 12 18h7Z', E2, 'M24 4h5v14h7L24 31Z', E3) + L('M6 31v9a3 3 0 0 0 3 3h30a3 3 0 0 0 3-3v-9', K, 7) + L('M6 31v9a3 3 0 0 0 3 3h30a3 3 0 0 0 3-3v-9', S2, 3),
  upload: Q('M24 4 36 17h-7v14H19V17h-7Z', A2, 'M24 4l12 13h-7v14h-5Z', A3) + L('M6 31v9a3 3 0 0 0 3 3h30a3 3 0 0 0 3-3v-9', K, 7) + L('M6 31v9a3 3 0 0 0 3 3h30a3 3 0 0 0 3-3v-9', S2, 3),
  send: Q('M5 8 43 24 5 40l6-16Z', C1, 'M11 24h32L5 40Z', C2) + L('M11 24h19', C4, 2),
  eye: F(EYE, B0) + F('M3 24c5 8 12 13 21 13s16-5 21-13c-5 3-12 5-21 5S8 27 3 24Z', B1) + disc(24, 24, 8.8, V2, V3, 2.4) + Cf(24, 24, 3.8, K) + Cf(21.4, 21.4, 1.8, '#FFFFFF') + N(EYE),
  target: disc(22, 26, 17, B1, B2) + Ci(22, 26, 12, R2, 2.4) + Ci(22, 26, 7, B1, 2.4) + Ci(22, 26, 3, R2, 2) + L('M24.5 23.5 40 8', K, 6.4) + L('M24.5 23.5 40 8', W1, 2.6) + L('M35.5 8.5l4 4M38 6l4 4M40.5 3.5l4 4', R1, 2.6),
  /* ── oyun ve sosyal ── */
  chest: F('M6 22V16C6 10.5 10.5 7 16 7h16c5.5 0 10 3.5 10 9v6Z', W2) + F('M24 7h8c5.5 0 10 3.5 10 9v6H24Z', W3) + F('M6 22h36v19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z', W2) + F('M24 22h18v19a2 2 0 0 1-2 2H24Z', W3) +
    Q('M12 8.5h5V43h-5Z', S2, undefined, undefined, 2.2) + Q('M31 8.5h5V43h-5Z', S3, undefined, undefined, 2.2) +
    N('M6 22V16C6 10.5 10.5 7 16 7h16c5.5 0 10 3.5 10 9v6Z') + N('M6 22h36v19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z') + L('M7.5 25.2h33', V1, 1.8) +
    O('M19.5 18.5h9V29a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5Z', G2, 2.4) + F('M24 19.8h3.7V29a.5.5 0 0 1-.5.5H24Z', G3) + Cf(24, 23.2, 1.9, K) + F('M23.1 24h1.8l.7 4h-3.2Z', K) +
    spark(41, 5.5, 3.2, V1),
  daily: Q('M7 11h34a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2Z', B1, 'M24 11h17a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H24Z', B2) + Q('M5 13a2 2 0 0 1 2-2h34a2 2 0 0 1 2 2v7H5Z', R2, 'M24 11h17a2 2 0 0 1 2 2v7H24Z', R3) +
    O('M12.2 4h3.6v9h-3.6Z', S2, 2.2) + O('M32.2 4h3.6v9h-3.6Z', S2, 2.2) + O('M29 23.5A8.5 8.5 0 1 0 32.5 35.5A6.6 6.6 0 0 1 29 23.5Z', G1, 2.2, G4) + spark(36, 27, 2.8, G3),
  quest: Q('M11 9h26v30H11Z', B1, 'M24 9h13v30H24Z', B2) + L('M16 17h16M16 22.5h16M16 28h8', B3, 2.2) + O('M8 4.5h32v6H8Z', W1, 2.6) + O('M8 37.5h32v6H8Z', W1, 2.6) +
    Ci(7, 7.5, 3.2, G2, 2.2) + Ci(41, 7.5, 3.2, G2, 2.2) + Ci(7, 40.5, 3.2, G2, 2.2) + Ci(41, 40.5, 3.2, G2, 2.2) + disc(33, 31.5, 6.4, R2, R3, 2.4) + spark(32.6, 31.1, 3.2, R0),
  achievement: Q('M38 3H28l-8 18 9 3Z', R3) + Q('M10 3h10l8 18-9 3Z', R2) + disc(24, 31, 13.5, G2, G3) + Ci(24, 31, 9.6, G1, 2, G4) + starIcon(24, 31.4, 5, 6.5, 2.9, R2, R3, 2) + L('M12.5 26a12 12 0 0 1 6-7', G0, 2.4),
  friends: '<g transform="translate(14.4 6.5) scale(.72)">' + BUST(V3, V4, C1) + '</g><g transform="translate(-1.2 5.5) scale(.86)">' + BUST(V2, V3, C0) + '</g>',
  chat: Q('M8 6h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H23l-9 8v-8H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z', V2, 'M24 6h16a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H24Z', V3) + Cf(15, 20, 2.7, G1) + Cf(24, 20, 2.7, G1) + Cf(33, 20, 2.7, G1) + L('M9.5 11.5h9', V1, 2.2),
  clan: Q('M9 9h30v31l-15-9-15 9Z', R2, 'M24 9h15v31l-15-9Z', R3) + O('M5 5h38v4H5Z', G2, 2.4) + Ci(5, 7, 2.8, G1, 2.2) + Ci(43, 7, 2.8, G1, 2.2) + O('M24 13.5 31 20.5 24 27.5 17 20.5Z', G2, 2, G4) + F('M24 17.5 27 20.5 24 23.5 21 20.5Z', R3),
  tower: fire(24, 1.8, .52) +
    Q('M15 45V21h18v24Z', S2, 'M24 21h9v24h-9Z', S3) + O(cren(11, 13, 26, 22, 4), S1) + F('M22.7 25h2.6v8h-2.6Z', K) + F('M20.5 45v-5a3.5 3.5 0 0 1 7 0v5Z', K),
  castle: Q(cren(3, 22, 11, 43, 2, 2.8), S2, 'M9 25h5v18H9Z', S3) + Q(cren(34, 22, 11, 43, 2, 2.8), S2, 'M40 25h5v18h-5Z', S3) + Q(cren(15, 12, 18, 43, 3), S2, 'M26 15.5h7V43h-7Z', S3) +
    F('M19.5 43V34a4.5 4.5 0 0 1 9 0v9Z', K) + L('M22.5 31v12M25.5 31v12M19.5 36h9', S3, 1.4) + F('M8 28h3v5H8Z', A2) + F('M37 28h3v5h-3Z', A2) + F('M22.5 18h3v6h-3Z', A2) + L('M24 12.5V3', K, 3.6) + O('M24.8 3.5 33 6 24.8 8.8Z', R2, 2),
  deck: RR(16, 4, 25, 31, 3.5, V4) + RR(11.5, 8.5, 25, 31, 3.5, V3) + RR(7, 13, 25, 31, 3.5, V2) + '<rect x="10.5" y="16.5" width="18" height="24" rx="2" fill="none" stroke="' + V1 + '" stroke-width="1.6"/>' + O('M19.5 22.5 24 28.5 19.5 34.5 15 28.5Z', G2, 1.8, G4) + F('M19.5 25.5l1.8 3-1.8 3Z', G0),
  army: ARMY,
  shop: F('M7 17h34v16H7Z', K) + Cf(24, 25.5, 7.5, A3) + O('M7.5 18h3v15h-3Z', W3, 2.2) + O('M37.5 18h3v15h-3Z', W3, 2.2) + L('M24 17v4', K, 2) + O('M21.5 21h5v6.5h-5Z', A1, 2) +
    Q('M4 30h40v14H4Z', W2, 'M24 30h20v14H24Z', W3) + L('M4 33.2h40', W1, 1.8) + Ci(14, 28.6, 3.2, G1, 2) +
    O('M4 5h10v8a5 5 0 0 1-10 0Z', R2, 2.4) + O('M14 5h10v8a5 5 0 0 1-10 0Z', B1, 2.4) + O('M24 5h10v8a5 5 0 0 1-10 0Z', R2, 2.4) + O('M34 5h10v8a5 5 0 0 1-10 0Z', B1, 2.4) + O('M3 3h42v4.5H3Z', R3, 2.4),
  bot: L('M24 14V7', K, 5) + L('M24 14V7', S2, 2) + Ci(24, 5.5, 3.2, V2, 2.2) + O('M2 21h4v11H2Z', S3, 2.2) + O('M42 21h4v11h-4Z', S3, 2.2) +
    Q('M10 14h28a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4Z', S2, 'M24 14h14a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H24Z', S3) +
    F('M11 20h26v9H11Z', K) + Cf(17.5, 24.5, 2.6, C1) + Cf(30.5, 24.5, 2.6, C1) + L('M12 17h10', S0, 2) + F('M14 34h20v6H14Z', S4) + L('M18 34v6M22 34v6M26 34v6M30 34v6', S2, 1.6),
  home: O('M33 12V6h5.5v14Z', S3, 2.4) + Q('M8 24h32v20H8Z', B1, 'M24 24h16v20H24Z', B2) + Q('M2.5 26 24 6l21.5 20Z', W2, 'M24 6l21.5 20H24Z', W3) +
    F('M20 44v-9a4 4 0 0 1 8 0v9Z', W3) + N('M20 44v-9a4 4 0 0 1 8 0v9', 2.4) + Cf(26, 39.5, 1, G1) + O('M11.5 29h5.5v6h-5.5Z', A2, 2.2) + O('M31 29h5.5v6H31Z', A2, 2.2) + L('M14.25 29v6M31 32h5.5', W3, 1.2),
  /* ── oyun modları ── */
  'm-arena': L('M24 12.5V3.4', K, 3.6) + O('M24.8 3.8 33.5 6.5 24.8 9.3Z', R2, 2) + Q('M4 19C4 15.5 12 12.5 24 12.5S44 15.5 44 19V44H4Z', S2, 'M24 12.5C36 12.5 44 15.5 44 19V44H24Z', S3) + L('M4.5 31.5h39', S4, 1.8) +
    F('M8.5 44V37a3.5 3.5 0 0 1 7 0v7Z', K) + F('M20.5 44V37a3.5 3.5 0 0 1 7 0v7Z', K) + F('M32.5 44V37a3.5 3.5 0 0 1 7 0v7Z', K) + F('M10 28v-3a2 2 0 0 1 4 0v3Z', K) + F('M22 28v-3a2 2 0 0 1 4 0v3Z', K) + F('M34 28v-3a2 2 0 0 1 4 0v3Z', K),
  'm-raid': fire(25, 2.4, 1) + O('M21.5 31h5l-1 12.5h-3Z', W2, 2.4) + O('M15.5 24h17l-3.2 8H18.7Z', S2, 2.6) + L('M19 27h7', S0, 1.8) +
    Cf(11, 14, 1.5, A1) + Cf(37, 9, 1.3, A1) + Cf(39, 21, 1.1, A2) + Cf(9, 24, 1.1, A2),
  'm-test': O('M21.5 14h5v30h-5Z', W2, 2.6) + O('M7 19.5h34v5H7Z', W2, 2.6) + O('M12 42h24v3H12Z', W3, 2.2) + disc(24, 31, 8.5, B1, B2, 2.6) + Ci(24, 31, 5, R2, 2) + Cf(24, 31, 1.9, B1) +
    disc(24, 9, 6, B1, B2, 2.6) + L('M19.5 13.8h9', W1, 2.2) + L('M25 5.5l2.5 2.5M27.5 5.5 25 8', B3, 1.4) + L('M20 8.5h3', B3, 1.4),
  /* ── binalar ── */
  'b-barn': Q('M8 44V18l4 3 4-9 4 6 4-12 4 12 4-6 4 9 4-3v26Z', S2, 'M24 6l4 12 4-6 4 9 4-3v26H24Z', S3) + F('M19 44V32l5-7 5 7v12Z', V2) + F('M24 25l5 7v12h-5Z', V3) + F('M22 44V36l2-2.5 2 2.5v8Z', V0) + N('M19 44V32l5-7 5 7v12', 2.4) +
    F('M12.5 26h3v8h-3Z', V1) + F('M32.5 26h3v8h-3Z', V1) + L('M30 38l-2 3 2.5 2', S4, 1.4) + L('M12 40h4', S3, 1.4),
  'b-shelter': Q('M5 25h38v19H5Z', S2, 'M24 25h19v19H24Z', S3) + Q('M2 27 24 9l22 18Z', R2, 'M24 9l22 18H24Z', R3) + L('M7 25.5h34', R4, 1.6) + O('M24 14.5l4.5 1.5v3.5c0 2.5-2 4.2-4.5 5.2-2.5-1-4.5-2.7-4.5-5.2V16Z', G2, 1.8, G4) + F('M24 15.5l3 1v2.8c0 1.8-1.4 3-3 3.8Z', G3) +
    F('M18.5 44V33h11v11Z', K) + L('M24 33v11', S3, 1.4) + F('M9 31h4v5H9Z', A2) + F('M35 31h4v5h-4Z', A2),
  'b-camp': Q('M3 44 22 7l19 37Z', R2, 'M22 7l19 37H22Z', R3) + L('M22 7V3.2', K, 3.2) + O('M22.6 3.4 31 5.9 22.6 8.4Z', G2, 1.8) + F('M16 44l6-17 6 17Z', K) + L('M9 37h26', R1, 1.6) +
    L('M31.5 44l12-6M43.5 44l-12-6', K, 5.2) + L('M31.5 44l12-6M43.5 44l-12-6', W2, 2.4) + fire(37.5, 21.5, .74),
  'b-goldfield': Q('M2 44C2 28 11 15 24 15s22 13 22 29Z', S3, 'M24 15c13 0 22 13 22 29H24Z', S4) + F('M16 33h16v11H16Z', K) + O('M12 29h24v4H12Z', W2, 2.4) + O('M12 29h4v15h-4Z', W2, 2.4) + O('M32 29h4v15h-4Z', W2, 2.4) + Cf(21, 41, 1.3, G1) + Cf(27, 39, 1, G0) + Cf(25, 42, 1, G1) +
    O('M29 44c0-4.5 3-7 6.5-7S42 39.5 42 44Z', G2, 2.2) + F('M33 40.5l2.5-.8 1 2Z', G0) + Ci(15.5, 41.5, 2.4, G1, 1.8) + spark(37, 11, 3.4, G1) + spark(11, 12, 2.4, G1),
  'b-storage': Q('M8 6h32a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z', S2, 'M24 6h16a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H24Z', S3) + Ci(24, 25, 15.5, S3, 2.6) + disc(24, 25, 11.8, S1, S2, 2.2) +
    L('M24 17v16M16 25h16M18.4 19.4l11.2 11.2M29.6 19.4 18.4 30.6', K, 4.6) + L('M24 17v16M16 25h16M18.4 19.4l11.2 11.2M29.6 19.4 18.4 30.6', G1, 2) + disc(24, 25, 3.8, G2, G3, 2),
  'b-lab': F('M19 6h10v10l9 18a5 5 0 0 1-4.5 7.5h-19A5 5 0 0 1 10 34l9-18Z', C0) + F('M14 26h20l4 8a5 5 0 0 1-4.5 7.5h-19A5 5 0 0 1 10 34Z', V2) + F('M14 26h20l1.8 3.6H12.2Z', V1) + F('M29 26h5l4 8a5 5 0 0 1-4.5 7.5H29Z', V3) +
    N('M19 6h10v10l9 18a5 5 0 0 1-4.5 7.5h-19A5 5 0 0 1 10 34l9-18Z') + O('M17.5 3.5h13v4h-13Z', S2, 2.4) + Ci(20, 35, 2.2, V0, 1.6) + Ci(27.5, 32, 1.5, V0, 1.4) + Cf(24, 38.5, 1, V0) + L('M21.5 10v7', '#FFFFFF', 1.8) + spark(40, 12, 3.4, V1) + spark(8, 15, 2.4, V1),
  'b-tower': Q('M24 3 36 18H12Z', V3, 'M24 3 36 18H24Z', V4) + Q('M15 18h18l2 27H13Z', S2, 'M24 18h9l2 27H24Z', S3) + O('M10 18h28v3.5H10Z', S1, 2.2) + F('M16.5 29c2.2-3.6 4.5-5.5 7.5-5.5s5.3 1.9 7.5 5.5c-2.2 3.6-4.5 5.5-7.5 5.5s-5.3-1.9-7.5-5.5Z', B0) + Ci(24, 29, 3.3, G2, 1.8, G4) + Cf(24, 29, 1.5, K) + N('M16.5 29c2.2-3.6 4.5-5.5 7.5-5.5s5.3 1.9 7.5 5.5c-2.2 3.6-4.5 5.5-7.5 5.5s-5.3-1.9-7.5-5.5Z', 1.8) + F('M21 45v-5a3 3 0 0 1 6 0v5Z', K) + L('M18 12.5l4-6', V1, 2),
  'b-archer': Q('M24 3 31.5 15h-15Z', V3, 'M24 3 31.5 15H24Z', V4) + Q('M17 15h14l1.8 30H15.2Z', S2, 'M24 15h7l1.8 30H24Z', S3) + O('M13 15h22v3.6H13Z', S1, 2.2) + F('M22.2 23h3.6v10h-3.6Z', K) + L('M24 24v9', R1, 1.6) + F('M20.4 36h7.2v9h-7.2Z', K) + L('M34 24c5 4.5 5 12 0 16.5', W1, 2.6) + L('M34 24v16.5', B1, 1) + spark(39, 9, 3, V1),
  'b-mortar': Q('M5 44V35h38v9Z', S3, 'M24 35h19v9H24Z', S4) + Q('M12 35 15 17h18l3 18Z', S2, 'M24 17h9l3 18H24Z', S3) + O('M10 17h28v5H10Z', S1, 2.2) + F('M16 17h16v-2.6H16Z', K) + F('M17.5 14.5c1.2-3.6 3.8-6 6.5-6s5.3 2.4 6.5 6Z', A3) + F('M21 14.5c.6-2.2 1.8-3.6 3-3.6s2.4 1.4 3 3.6Z', A1) + Ci(10, 40.5, 2.8, S4, 2) + Ci(16.5, 41, 2.8, S4, 2) + Ci(13.2, 37.4, 2.6, S4, 2) + spark(40, 9, 3.2, A1),
  'b-shrine': Q('M5 44v-5h38v5Z', S3, 'M24 39h19v5H24Z', S4, 2.4) + Q('M18.5 39 21.5 17 24 10.5 26.5 17 29.5 39Z', S2, 'M24 10.5 26.5 17l3 22H24Z', S3) + L('M22.5 24h3M24 24v4.5M22.2 34h3.6', V1, 1.8) + Q('M24 1.5 29.5 7.5 24 14.5 18.5 7.5Z', V2, 'M24 1.5 29.5 7.5 24 14.5Z', V3, 2.4) + spark(38, 16, 3.2, V1) + spark(9, 21, 2.4, V1),
  'b-fence': Q('M3 44V27h42v17Z', S2, 'M24 27h21v17H24Z', S3) + L('M3 35.5h42M15 27v8.5M29 27v8.5M9 35.5V44M22 35.5V44M36 35.5V44', S4, 1.4) + [8, 16, 24, 32, 40].map(x => Q(`M${x - 3.8} 27 ${x} ${x === 24 ? 5 : 10}l3.8 17Z`, S1, `M${x} ${x === 24 ? 5 : 10}l3.8 17H${x}Z`, S2, 2.2)).join(''),
  'b-board': Q('M10 44v-4h28v4Z', S3, 'M24 40h14v4H24Z', S4, 2.4) + Q('M13.5 40v-4h21v4Z', S2, 'M24 36h10.5v4H24Z', S3, 2.4) + Q('M17.5 36 20 13 24 3.5 28 13l2.5 23Z', S2, 'M24 3.5 28 13l2.5 23H24Z', S3) +
    L('M22 17.5h4M24 17.5v5.5M21.5 29l2.5-3.5 2.5 3.5M21.5 32.5h5', V1, 1.8) + spark(37, 11, 3.4, V1) + spark(11, 14, 2.4, V1),
  'b-clanhouse': Q('M5 27h38v17H5Z', S3, 'M24 27h19v17H24Z', S4) + Q('M3 29 24 11l21 18Z', V3, 'M24 11l21 18H24Z', V4) + O('M23 12C19 11 15 8 14 2.5 17 6 21 6.5 24 8Z', B1, 2.2) + O('M25 12c4-1 8-4 9-9.5-3 3.5-7 4-10 5.5Z', B2, 2.2) +
    F('M19.5 44V35a4.5 4.5 0 0 1 9 0v9Z', A2) + F('M22 44V36.5a2 2 0 0 1 4 0V44Z', A1) + L('M24 31v13', K, 1.4) + O('M8.5 31h6v8l-3 2.2-3-2.2Z', R2, 2) + O('M33.5 31h6v8l-3 2.2-3-2.2Z', R2, 2) + Cf(11.5, 34, 1.3, G1) + Cf(36.5, 34, 1.3, G1),
  /* ── büyüler ── */
  'sp-heal': Q('M20 4h8l-1.2 14.5L44 20v8l-17.2 1.5L28 44h-8l1.2-14.5L4 28v-8l17.2-1.5Z', E2, 'M24 4h4l-1.2 14.5H24ZM24 29.5h2.8L28 44h-4ZM4 24h20v5.5h-2.8L4 28ZM24 24h20v4l-17.2 1.5H24Z', E3) + L('M21.6 8v9M8 21.8h9', E1, 2.4) + disc(24, 24, 5.2, E1, E2, 2.2) + Cf(22.6, 22.6, 1.4, '#FFFFFF') + spark(39, 8.5, 3.2, E1) + spark(9, 39, 2.4, E1),
  'sp-lightning': Q(CLOUD, S3, 'M24 14.5c4 0 6 3 6 6.5v4H14.5c4 0 6.5-3 9.5-10.5Z', S4) + L('M12.2 18.5a5 5 0 0 1 4.8-3.7', S2, 2.2) + Q('M28 21 16.5 34h8l-4 12 16-18h-8.5l5-7Z', V0, 'M28 21l4.5 7h-8.5L36.5 28 20.5 46l4-12Z', V1) + spark(10, 33, 2.6, V1) + spark(40, 40, 2.8, V1),
  'sp-haste': '<g transform="translate(24 24) scale(.88) translate(-24 -24)">' + L('M5 15h24a6 6 0 1 0-6-6', K, 7.4) + L('M9 25h28a6 6 0 1 1-6 6', K, 7.4) + L('M13 38h12a4 4 0 1 1-4 4', K, 7.4) + L('M5 15h24a6 6 0 1 0-6-6', C1, 3.4) + L('M9 25h28a6 6 0 1 1-6 6', C1, 3.4) + L('M13 38h12a4 4 0 1 1-4 4', C2, 3.4) + L('M8 14.2h10M12 24.2h12', C0, 1.4) + spark(41, 12, 3, C0) + '</g>',
  'sp-shield': Q('M24 3 41 12.5v23L24 45 7 35.5v-23Z', V2, 'M24 3l17 9.5v23L24 45Z', V3) + L('M24 8.5 36.2 15.4v17.2L24 39.5 11.8 32.6V15.4Z', G1, 2) + O('M24 15l7 2.5v6c0 4-3 7-7 9-4-2-7-5-7-9v-6Z', G1, 2, G4) + F('M24 17.5l4.5 1.7v4c0 2.8-2 5-4.5 6.4Z', G2) + L('M19.5 19.5v4', G0, 1.8) + spark(41, 41, 2.4, G1),
  'sp-poison': Q(CLOUD, T2, 'M24 14.5c4 0 6 3 6 6.5v4H14.5c4 0 6.5-3 9.5-10.5Z', T3) + F('M24.5 11a5 5 0 0 0-5 5c0 1.8.9 3.2 2.3 4.1V22h5.4v-1.9c1.4-.9 2.3-2.3 2.3-4.1a5 5 0 0 0-5-5Z', B1) + Cf(22.4, 16.3, 1.3, K) + Cf(26.6, 16.3, 1.3, K) + L('M23.2 22v-1.3M24.5 22v-1.3M25.8 22v-1.3', K, 1) +
    O('M14.5 30c0 0-3 3.4-3 5.6a3 3 0 0 0 6 0C17.5 33.4 14.5 30 14.5 30Z', T1, 2) + O('M24.5 31c0 0-3.8 4.2-3.8 7a3.8 3.8 0 0 0 7.6 0C28.3 35.2 24.5 31 24.5 31Z', T2, 2.2) + Ci(35, 34, 3.2, T1, 2),
  'sp-freeze': starIcon(24, 24, 6, 21.5, 8.5, C1, C2) + O(poly(starP(24, 24, 6, 8.2, 8.2)), C0, 1.8, C3) + L('M24 9v8M24 31v8M10.8 16.4l6.9 4M30.3 27.6l6.9 4M10.8 31.6l6.9-4M30.3 20.4l6.9-4', C2, 1.4) + Cf(24, 24, 2, C2) + spark(39, 8, 2.8, C0),
  /* ── nadirlik rozetleri ── */
  'r-normal': Q('M24 4 41 24 24 44 7 24Z', '#A39E9B', 'M24 4 41 24 24 44Z', '#756F6C') + L('M24 9.5 12.5 24', '#D8D4D1', 2.4) + L('M24 14v20', '#756F6C', 1.6) + Cf(24, 24, 2.6, '#D8D4D1'),
  'r-ender': Q('M15 5h18l10 10v18L33 43H15L5 33V15Z', E2, 'M24 5h9l10 10v18L33 43H24Z', E3) + O('M17.5 12h13l5.5 5.5v13L30.5 36h-13L12 30.5v-13Z', E1, 2, E3) + F('M24 12h6.5l5.5 5.5v13L30.5 36H24Z', E2) + L('M15.5 15.5l3-3', '#FFFFFF', 2.2),
  'r-destansi': '<g transform="translate(1.2 1.2) scale(.95)">' + Q('M9 20l6 6v14l-6 4-5-4V26Z', V3, 'M9 20l6 6v14l-6 4Z', V4) + Q('M39 20l5 6v14l-5 4-6-4V26Z', V3, 'M39 20l5 6v14l-5 4Z', V4) + Q('M24 2 34 12v26l-10 8-10-8V12Z', V2, 'M24 2l10 10v26l-10 8Z', V3) + L('M24 2v44M14 12 24 22 34 12', V4, 1.4) + F('M24 2 14 12l10 10Z', V1) + L('M17.5 14.5l4-4', V0, 2.2) + '</g>',
  'r-efsanevi': starIcon(24, 24, 8, 21.5, 12.5, G1, G2) + disc(24, 24, 9, G2, G3, 2.2) + Ci(24, 24, 5, R2, 2, R4) + Cf(22.5, 22.5, 1.5, R0),
  'r-ozel': Q('M24 2Q26.5 21.5 46 24 26.5 26.5 24 46 21.5 26.5 2 24 21.5 21.5 24 2Z', P2, 'M24 24Q26.5 26.5 24 46 26.5 26.5 46 24 26.5 21.5 24 24Z', P3) + L('M24 7Q25 20 33 23', P1, 1.6) + spark(37.5, 10.5, 3.8, P1) + spark(10.5, 37.5, 2.8, P1) + Cf(24, 24, 3.2, '#FFFFFF'),
  /* ── birlik madalyonları (IconName listesinde yok; icon('u-<kimlik>') ya da unitIcon('<kimlik>')) ── */
  'u-dreadguard': medal(R3, R4) + Cf(24, 21, 11.5, R2) + Q(SHP, S4, SHPR, D0) + O('M12.5 33 10.5 22l7 7Z', S3, 2) + O('M35.5 33 37.5 22l-7 7Z', S3, 2) +
    Q('M14 26C14 17.5 18.5 11.5 24 11.5S34 17.5 34 26v6.5c0 1.8-3.5 3.2-10 3.2S14 34.3 14 32.5Z', S4, 'M24 11.5C29.5 11.5 34 17.5 34 26v6.5c0 1.8-3.5 3.2-10 3.2Z', D0) +
    O('M17 15.5 18.5 6.5 22.5 12Z', S3, 2) + O('M21.5 12 24 2.5 26.5 12Z', S2, 2) + O('M25.5 12 29.5 6.5 31 15.5Z', S3, 2) + F('M15.5 22h17v4.5h-17Z', K) + F('M17 23.3h14v1.9H17Z', R1),
  'u-veilarcher': medal(C4, '#0C3552') + L('M36.5 9c6 5 6 24 0 30', K, 5.6) + L('M36.5 9c6 5 6 24 0 30', W1, 2.4) + L('M11 14v21', K, 4) + L('M11 14v21', B1, 1.6) + O('M11 9.5 14.5 15h-7Z', S1, 1.8) + Q(SHP, V3, SHPR, V4) +
    Q('M24 7C17.5 9 14 14.5 14 21c0 4 1.5 7 3.5 9h13c2-2 3.5-5 3.5-9 0-6.5-3.5-12-10-14Z', V3, 'M24 7c6.5 2 10 7.5 10 14 0 4-1.5 7-3.5 9H24Z', V4) + F('M24 13.5c-4 0-6.6 3.2-6.6 7.5 0 3 1.5 5.5 3.2 7h6.8c1.7-1.5 3.2-4 3.2-7 0-4.3-2.6-7.5-6.6-7.5Z', K) +
    Cf(21, 20.5, 1.6, C1) + Cf(27, 20.5, 1.6, C1) + F('M17.8 24.5c2 1.7 4 2.5 6.2 2.5s4.2-.8 6.2-2.5l1 6.5H16.8Z', C1),
  'u-sigil_mage': medal(G3, G4) + Q(SHP, V3, SHPR, V4) + F('M17.5 24h13v4c0 3.2-3 6-6.5 6s-6.5-2.8-6.5-6Z', K) + Cf(21.2, 26.2, 1.5, G1) + Cf(26.8, 26.2, 1.5, G1) +
    Q('M17 28c2.2.6 4.5.9 7 .9s4.8-.3 7-.9c-.3 6.5-3.2 10.3-7 11.1C20.2 38.3 17.3 34.5 17 28Z', B0) +
    O('M9 20a15 4 0 1 0 30 0a15 4 0 1 0-30 0Z', V2, 2.4) + Q('M16 20C17 13 21 7 28.5 2.5 28 8.5 31 14 32 20Z', V2, 'M28.5 2.5C28 8.5 31 14 32 20h-8Z', V3) + L('M16.5 18c4.5 1.3 10.5 1.3 15 0', G1, 2.4) + spark(24.5, 12, 3.4, G1),
  'u-miregoblin': medal(A4, W3) + O('M15 20.5 3.5 14 5.5 26.5 15 27Z', T2, 2.2) + O('M33 20.5 44.5 14 42.5 26.5 33 27Z', T3, 2.2) + Q(SHP, W2, SHPR, W3) +
    Q('M24 9.5c-6.5 0-10.5 4.5-10.5 11 0 6.5 4 11.5 10.5 11.5S34.5 27 34.5 20.5C34.5 14 30.5 9.5 24 9.5Z', T2, 'M24 9.5c6.5 0 10.5 4.5 10.5 11C34.5 27 30.5 32 24 32Z', T3) + L('M17 14c1.5-2 3.5-3.2 6-3.6', T1, 2.2) +
    Ci(19.5, 19.5, 3.3, A1, 1.8) + Ci(28.5, 19.5, 3.3, A1, 1.8) + '<ellipse cx="19.8" cy="19.8" rx="1" ry="2" fill="' + K + '" stroke="none"/><ellipse cx="28.2" cy="19.8" rx="1" ry="2" fill="' + K + '" stroke="none"/>' +
    L('M15.5 15.5 22 17M32.5 15.5 26 17', K, 2.2) + F('M17 26.5c3.5 4.5 10.5 4.5 14 0-3.5 1.8-10.5 1.8-14 0Z', K) + F('M20.5 28.5l1.2 2.4L23 29.5Z', B0) + F('M25 29.5l1.3 1.9 1.3-2.2Z', B0),
  'u-oathknight': medal(C3, C4) + Q(SHP, S1, SHPR, S2) + L('M13.5 33.5c7 4 14 4 21 0', G1, 2.4) + O('M24 11.5C20.5 8 21 4 24.5 1.8 28 4.5 28 8.5 24 11.5Z', R2, 2.2) +
    Q('M13.5 25C13.5 16.5 17.5 11.5 24 11.5S34.5 16.5 34.5 25v8.5c0 1.2-3.5 2.7-10.5 2.7S13.5 34.7 13.5 33.5Z', S1, 'M24 11.5c6.5 0 10.5 5 10.5 13.5v8.5c0 1.2-3.5 2.7-10.5 2.7Z', S2) + F('M15.5 21h17v3.6h-17Z', K) + F('M22 17.5h4v17.5h-4Z', K) + L('M13.8 28.5h20.4', G2, 2),
  'u-bonecaller': medal(S4, D0) + Cf(24, 20, 12.5, E3) + L('M36.5 38V11', K, 5) + L('M36.5 38V11', W1, 2) + O('M36.5 5a4 4 0 0 0-4 4c0 1.5.8 2.6 1.8 3.3V14h4.4v-1.7c1-.7 1.8-1.8 1.8-3.3a4 4 0 0 0-4-4Z', B1, 1.8) + Cf(35, 8.7, .9, K) + Cf(38, 8.7, .9, K) +
    Q(SHP, S3, SHPR, S4) + L('M14 32c6 3 14 3 20 0', B1, 2.4) + O('M17 17C10 18 6.5 12.5 8 6c2 4.5 6 6 10.5 5.5Z', B1, 2.2) + O('M31 17c7 1 10.5-4.5 9-11-2 4.5-6 6-10.5 5.5Z', B2, 2.2) +
    Q('M24 11c-6 0-10 3.8-10 9.5 0 3.8 1.8 6.2 4.2 7.7V33h11.6v-4.8c2.4-1.5 4.2-3.9 4.2-7.7C34 14.8 30 11 24 11Z', B1, 'M24 11c6 0 10 3.8 10 9.5 0 3.8-1.8 6.2-4.2 7.7V33H24Z', B2) +
    '<ellipse cx="19.5" cy="21.5" rx="3" ry="3.4" fill="' + K + '" stroke="none"/><ellipse cx="28.5" cy="21.5" rx="3" ry="3.4" fill="' + K + '" stroke="none"/>' + Cf(19.5, 22, 1.4, T1) + Cf(28.5, 22, 1.4, T1) + F('M24 25.5l-1.6 3h3.2Z', K),
  'u-plaguealchemist': medal(T3, '#2A5E16') + Q(SHP, W3, SHPR, '#3A2212') + Q('M14.5 27c0-5 2-9.5 9.5-9.5s9.5 4.5 9.5 9.5c0 2.5-2 4-4 4.5h-11c-2-.5-4-2-4-4.5Z', W2, 'M24 17.5c7.5 0 9.5 4.5 9.5 9.5 0 2.5-2 4-4 4.5H24Z', W3) + Q('M20.5 24.5 24 40l3.5-15.5Z', B1, 'M24 24.5h3.5L24 40Z', B2) +
    Ci(19.2, 23, 3.8, T1, 2.2, S3) + Ci(28.8, 23, 3.8, T1, 2.2, S3) + Cf(18, 21.8, 1, '#FFFFFF') + Cf(27.6, 21.8, 1, '#FFFFFF') + O('M10 17.5a14 3.8 0 1 0 28 0a14 3.8 0 1 0-28 0Z', W3, 2.4) + O('M16 17.5V9c0-1.5 3.5-2.5 8-2.5s8 1 8 2.5v8.5Z', W3, 2.2) + L('M16.2 13.5h15.6', G2, 2),
  'u-shadeassassin': medal(S1, S2) + L('M15.4 31.6 9 38M32.6 31.6 39 38', K, 5) + L('M15.4 31.6 9 38M32.6 31.6 39 38', W2, 2.2) + Ci(8.3, 38.7, 1.8, G2, 1.6) + Ci(39.7, 38.7, 1.8, G2, 1.6) + O('M13.8 30 38.5 8.5 17 33.2Z', S0, 2) + O('M34.2 30 9.5 8.5 31 33.2Z', S0, 2) + L('M12.6 28.8l5.6 5.6M35.4 28.8l-5.6 5.6', K, 4.6) + L('M12.6 28.8l5.6 5.6M35.4 28.8l-5.6 5.6', G2, 2) + Q(SHP, V4, SHPR, D0) +
    Q('M24 6.5C17 8 13.5 14 14 21c.3 4 2.3 7.5 4.5 9.5h11c2.2-2 4.2-5.5 4.5-9.5C34.5 14 31 8 24 6.5Z', V4, 'M24 6.5C31 8 34.5 14 34 21c-.3 4-2.3 7.5-4.5 9.5H24Z', D0) + F('M24 13c-4.5 0-7.5 3.5-7.5 8 0 3.5 2.5 6.5 7.5 6.5s7.5-3 7.5-6.5c0-4.5-3-8-7.5-8Z', K) +
    F('M17.8 20.5l4.5 1.8-.3 2.2-4.7-1.8Z', V1) + F('M30.2 20.5l-4.5 1.8.3 2.2 4.7-1.8Z', V1),
  'u-obsidiangolem': medal(A3, A4) + Cf(24, 21, 12, A2) + Q('M12.3 35.8 13.5 30l7-2.5h7l7 2.5 1.2 5.8A16.6 16.6 0 0 1 12.3 35.8Z', S4, 'M24 27.5h3.5l7 2.5 1.2 5.8A16.6 16.6 0 0 1 24 40.6Z', D0) + L('M20 29l2 3-1.5 3', A2, 1.6) +
    Q('M15 14.5 24 10l9 4.5 2.5 8.5-3 9.5H15.5l-3-9.5Z', S4, 'M24 10l9 4.5 2.5 8.5-3 9.5H24Z', D0) + F('M15 14.5 24 10l-1.5 6.5L14 21Z', S3) + F('M17 20.5 22.5 21.5 22 25 17.5 24Z', A1) + F('M31 20.5 25.5 21.5 26 25 30.5 24Z', A1) +
    L('M24 11.5v5M27.5 13l-2.5 4.5 3 2.5M20 25l-2 4.5 3 1.5', A2, 1.6) + L('M19 29.5h10', A2, 1.8),
  'u-hellbrute': medal(S3, S4) + Q(SHP, R3, SHPR, R4) + O('M12.5 34 11 26l6 5Z', S2, 2) + O('M35.5 34 37 26l-6 5Z', S2, 2) + O('M16 17C10 18 6.5 13.5 8 8c2 3.5 5 4.5 10 4Z', B1, 2.2) + O('M32 17c6 1 9.5-3.5 8-9-2 3.5-5 4.5-10 4Z', B2, 2.2) +
    Q('M24 11c-6.8 0-11 4-11.5 10-.5 4.8 1.7 8.7 4.8 11.2 1.6 1 4 1.8 6.7 1.8s5.1-.8 6.7-1.8c3.1-2.5 5.3-6.4 4.8-11.2C35 15 30.8 11 24 11Z', R2, 'M24 11c6.8 0 11 4 11.5 10 .5 4.8-1.7 8.7-4.8 11.2-1.6 1-4 1.8-6.7 1.8Z', R3) +
    F('M14.5 18.5 23 21.5V24L15 22.5Z', K) + F('M33.5 18.5 25 21.5V24L33 22.5Z', K) + Cf(19.5, 24.2, 1.6, A1) + Cf(28.5, 24.2, 1.6, A1) + F('M17.5 29.5c4 2 9 2 13 0l-1 4c-3 1.5-8 1.5-11 0Z', K) + O('M17.5 30.5 15.5 24l4.5 4.5Z', B0, 1.8) + O('M30.5 30.5 32.5 24l-4.5 4.5Z', B0, 1.8),
} as Record<AnyIconName, string>;

const cache = new Map<string, string>();

export function icon(name: AnyIconName): string {
  let s = cache.get(name);
  if (s) return s;
  const art = ART[name];
  s = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" focusable="false"><g fill="none" stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${art ?? UNKNOWN}</g></svg>`;
  cache.set(name, s);
  return s;
}

/** Birlik kimliğinden madalyon ikonu; bilinmeyen kimlik için `army` miğferi döner. */
export function unitIcon(id: string): string {
  return icon(((UNIT_ICON_IDS as readonly string[]).includes(id) ? 'u-' + id : 'army') as AnyIconName);
}

/** Hangi ikonların gerçek SVG'si var / hangileri yok (kalite denetimi için). */
export const drawnIcons = (): IconName[] => ICON_NAMES.filter(n => ART[n]);
export const placeholderIcons = (): IconName[] => ICON_NAMES.filter(n => !ART[n]);
