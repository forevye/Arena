// Ortak renk araçları ve tema paletleri. Tüm çizim modülleri aynı mürekkep rengini ve gölgelemeyi kullanır.
import type { ThemeId } from '../../shared/types';

export const INK = '#34222B';        // tüm kalın dış çizgiler
export const INK_SOFT = '#5A4350';   // ince iç detay çizgileri
export const WHITE = '#FFFFFF';

export function hex2rgb(h: string): [number, number, number] {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map(c => c + c).join('');
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb2hex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex2rgb(a), [r2, g2, b2] = hex2rgb(b);
  return rgb2hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
export const alpha = (hex: string, a: number): string => { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; };
/** f>1 açar (beyaza doğru), f<1 koyulaştırır (sıcak koyu mora doğru). f=1 değişmez. */
export function lit(base: string, f: number): string {
  return f >= 1 ? mix(base, '#FFFFFF', Math.min(1, (f - 1) * 1.6)) : mix(base, '#2A1840', Math.min(1, (1 - f) * 1.1));
}
export const lighten = (hex: string, t: number): string => mix(hex, '#FFFFFF', t);
export const darken = (hex: string, t: number): string => mix(hex, '#2A1840', t);

export interface ThemePalette {
  grassA: string; grassB: string; grassLine: string; dirt: string; dirtDark: string;
  water: string; waterDeep: string; foam: string;
  wood: string; woodDark: string; stone: string; stoneDark: string;
  leaf: string; leafDark: string; trunk: string; flowerA: string; flowerB: string;
  sky: string; edge: string; shadow: string; accent: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  meadow: {
    grassA: '#82CC5E', grassB: '#74BF52', grassLine: '#5FAA45', dirt: '#D2AE6F', dirtDark: '#B58E52',
    water: '#5CB9E8', waterDeep: '#3C97CF', foam: '#EAF8FF', wood: '#B9824A', woodDark: '#8A5B32',
    stone: '#B7B3B3', stoneDark: '#8D898C', leaf: '#4FAE4A', leafDark: '#2F8040', trunk: '#8A5B32',
    flowerA: '#FF7BA8', flowerB: '#FFD84A', sky: '#BFE8FF', edge: '#4B8F3C', shadow: 'rgba(40,40,70,0.28)', accent: '#FFC93C',
  },
  wheat: {
    grassA: '#C9D368', grassB: '#BAC85A', grassLine: '#A4B44A', dirt: '#DDB86B', dirtDark: '#BE9650',
    water: '#5CB9E8', waterDeep: '#3C97CF', foam: '#EAF8FF', wood: '#B9824A', woodDark: '#8A5B32',
    stone: '#C3B9A6', stoneDark: '#9B917E', leaf: '#8DB84A', leafDark: '#5F8A32', trunk: '#8A5B32',
    flowerA: '#FF9A4A', flowerB: '#FFE35A', sky: '#FFE9B8', edge: '#9AA43E', shadow: 'rgba(70,50,20,0.28)', accent: '#FFB000',
  },
  forest: {
    grassA: '#4F9F55', grassB: '#448F4B', grassLine: '#367C3E', dirt: '#B18C5C', dirtDark: '#8D6B40',
    water: '#4FB0D8', waterDeep: '#2E88B5', foam: '#DDF3FA', wood: '#9C6B3C', woodDark: '#6E4624',
    stone: '#A4A8A4', stoneDark: '#7B807C', leaf: '#2F8A55', leafDark: '#1D5E3C', trunk: '#6E4624',
    flowerA: '#C98CFF', flowerB: '#FFE06A', sky: '#B4DCCB', edge: '#2B6B3A', shadow: 'rgba(10,30,30,0.32)', accent: '#7BE07B',
  },
  snow: {
    grassA: '#EAF4F9', grassB: '#DBEAF2', grassLine: '#C2DAE8', dirt: '#CFC4B8', dirtDark: '#AFA396',
    water: '#8AD0EC', waterDeep: '#5CB0D8', foam: '#FFFFFF', wood: '#A87A52', woodDark: '#7A5636',
    stone: '#C9D2DA', stoneDark: '#9AA6B2', leaf: '#2F7D5A', leafDark: '#1D5640', trunk: '#6E4F3A',
    flowerA: '#7AC8FF', flowerB: '#FFFFFF', sky: '#D6EEFA', edge: '#A9C6D8', shadow: 'rgba(40,60,100,0.25)', accent: '#7AD8FF',
  },
  kingdom: {
    grassA: '#8FCB6B', grassB: '#80BE5E', grassLine: '#6BAA4C', dirt: '#C7B49A', dirtDark: '#A39078',
    water: '#5CB9E8', waterDeep: '#3C97CF', foam: '#EAF8FF', wood: '#B9824A', woodDark: '#8A5B32',
    stone: '#BDB6AA', stoneDark: '#938C80', leaf: '#4FAE4A', leafDark: '#2F8040', trunk: '#8A5B32',
    flowerA: '#FF7BA8', flowerB: '#FFD84A', sky: '#CDEBFF', edge: '#6E8F4A', shadow: 'rgba(40,40,70,0.28)', accent: '#FFD35A',
  },
};
