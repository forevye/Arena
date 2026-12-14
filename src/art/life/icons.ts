// Üs ekranı kısayol ikonları: Tarla ve Pazar. Stil `src/art/icons.ts` ile aynı (48×48, kalın mürekkep çizgi, düz renk, sol-üst ışık).
// Ortak ikon tablosuna dokunmamak için ayrı tutulur; arayüzde `lifeIcon('garden')` ile satır içi SVG olarak kullanılır.
const K = '#1A1225';
const W1 = '#B67C48', W2 = '#85542E', W3 = '#55331C';
const T1 = '#B9F264', T2 = '#70C030', T3 = '#3C8220';
const A1 = '#FFE48C', A2 = '#FFA53C', A3 = '#EA661E';
const R1 = '#F25A72', R2 = '#C72548', R3 = '#8C1432';
const B0 = '#FFF8E6', B1 = '#EADFC0', B2 = '#B9A981';
const G1 = '#FFD35C', G2 = '#EBA92A';
const V1 = '#C7A2FF';

const p = (d: string, fill: string, w = 3): string => `<path d="${d}" fill="${fill}"${w === 3 ? '' : ` stroke-width="${w}"`}/>`;
const line = (d: string, c: string, w = 2.2): string => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;

const stem = (d: string): string => line(d, K, 5) + line(d, T3, 2.2);

const ART = {
  // Tarla: toprak tarla, iki filiz ve ortada kemik kabağı
  garden:
    p('M5 26 Q24 20 43 26 L41 41 Q24 45 7 41 Z', W2) +
    p('M5 26 Q24 20 43 26 L42 30 Q24 25 6 30 Z', W1) +
    line('M10 35 Q24 39 38 35', W3, 2) + line('M9 31 Q24 35 39 31', W3, 1.6) +
    stem('M12 34 V24') +
    p('M12 25 Q6 22 7 16 Q13 17 12 25 Z', T2) + p('M12 25 Q19 22 18 15 Q12 16 12 25 Z', T1) +
    stem('M36 34 V24') +
    p('M36 25 Q30 22 31 16 Q37 17 36 25 Z', T2) + p('M36 25 Q43 22 42 15 Q36 16 36 25 Z', T1) +
    p('M24 36 Q15 36 16 28 Q17 20 24 20 Q31 20 32 28 Q33 36 24 36 Z', A2) +
    line('M24 21 Q21 28 24 35', A3, 2) + line('M24 21 Q27 28 24 35', A3, 2) +
    p('M24 21 Q23 16 27 14 Q27 18 25 21 Z', T3, 2.4) +
    line('M19 24 Q17 27 18 30', A1, 2),
  // Pazar: çizgili tente, tezgâh ve altın paralar
  market:
    p('M7 17 L11 7 H37 L41 17 Z', B1) +
    p('M11 7 H17 L15 17 H7 Z', R2) + p('M25 7 H31 L29 17 H21 Z', R2) + p('M37 7 L41 17 H33 L31 7 Z', R2) +
    p('M7 17 Q10 22 13 17 Q16 22 19 17 Q22 22 25 17 Q28 22 31 17 Q34 22 37 17 Q40 22 41 17', B0, 2.6) +
    line('M12 9 H15', R1, 2) + line('M26 9 H29', R1, 2) +
    line('M9 21 V41', K, 3) + line('M39 21 V41', K, 3) + line('M9 21 V41', W1, 1.2) + line('M39 21 V41', W1, 1.2) +
    p('M6 30 H42 V42 H6 Z', W1) + p('M6 30 H42 V33.5 H6 Z', W2, 2.4) + line('M14 36 V41 M24 36 V41 M34 36 V41', W3, 1.6) +
    p('M13 29 a4.6 2.4 0 1 0 9.2 0 a4.6 2.4 0 1 0 -9.2 0 Z', G2, 2.4) + p('M13 26.6 a4.6 2.4 0 1 0 9.2 0 a4.6 2.4 0 1 0 -9.2 0 Z', G1, 2.4) +
    p('M28 29 L33 23 L38 29 Z', V1, 2.4) + line('M33 24 V28', B0, 1.4),
} as const;
export type LifeIconName = keyof typeof ART;

export function lifeIcon(name: LifeIconName): string {
  return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" focusable="false"><g fill="none" stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${ART[name]}</g></svg>`;
}
