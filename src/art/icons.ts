// İKON SANATI. `icon(name)` bir SVG metni döndürür (viewBox="0 0 48 48"; kalın mürekkep dış çizgisi, çizgi film tarzı).
// Burada çizilen ikonlar gerçek SVG'dir; listedeki henüz çizilmemiş adlar için yer tutucu (renkli yuvarlak + harf) üretilir.
// Yeni ikon eklemek için `ART` tablosuna ad → iç SVG ekle; arayüz kodu değişmez.
import { ICON_NAMES, type IconName } from './icon-names';
export { ICON_NAMES, type IconName };

const INK = '#34222B';
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

const STAR_PTS = '24,4 30,17.5 44.5,18.8 33.5,28.5 36.8,43 24,35.6 11.2,43 14.5,28.5 3.5,18.8 18,17.5';

/** Çizilmiş ikonlar (iç SVG). */
const ART: Partial<Record<IconName, string>> = {
  gold: `<circle cx="24" cy="24" r="19" fill="#FFC93C" ${S}/><circle cx="24" cy="24" r="12.5" fill="#F7B21F" stroke="#C97F0B" stroke-width="2.5"/><path d="M19 17.5c1.6-1.4 3.4-2.1 5.4-2.1" fill="none" stroke="#FFF1B0" stroke-width="3" stroke-linecap="round"/><path d="M24 15.5l2.6 6.4 6.4.6-4.9 4.2 1.6 6.3-5.7-3.5-5.7 3.5 1.6-6.3-4.9-4.2 6.4-.6Z" fill="#E59A12" stroke="#B26A06" stroke-width="1.6" stroke-linejoin="round"/>`,
  gem: `<path d="M24 5 41 16.5 24 43 7 16.5Z" fill="#35C6EA" ${S}/><path d="M7 16.5h34L24 5Z" fill="#8CE8FF" ${S2}/><path d="M17 16.5 24 43l7-26.5-7-11.5Z" fill="#5ED8F6" ${S2}/><path d="M14 12.5l3-3" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>`,
  essence: `<path d="M24 4C24 4 9 20 9 30a15 15 0 0 0 30 0C39 20 24 4 24 4Z" fill="#A66BFF" ${S}/><path d="M17 31a8 8 0 0 0 5 7.4" fill="none" stroke="#E4CFFF" stroke-width="3" stroke-linecap="round"/><circle cx="19.5" cy="24" r="2.6" fill="#E4CFFF"/>`,
  trophy: `<path d="M12 8h24v9a12 12 0 0 1-24 0V8Z" fill="#FFC93C" ${S}/><path d="M12 11H5c0 8 3 12 9 13M36 11h7c0 8-3 12-9 13" fill="none" ${S}/><path d="M24 29v7" ${S}/><path d="M15 43h18l-2.5-7h-13L15 43Z" fill="#9B6A3A" ${S}/><path d="M17 12v5c0 3 1 5 3 7" fill="none" stroke="#FFF1B0" stroke-width="3" stroke-linecap="round"/>`,
  star: `<polygon points="${STAR_PTS}" fill="#FFD84A" ${S}/><path d="M16 18l5-2" stroke="#FFF6C4" stroke-width="3" stroke-linecap="round"/>`,
  'star-empty': `<polygon points="${STAR_PTS}" fill="#5A4350" ${S}/>`,
  xp: `<polygon points="${STAR_PTS}" fill="#6CCBF5" ${S}/><path d="M16 18l5-2" stroke="#E6F8FF" stroke-width="3" stroke-linecap="round"/>`,
  heart: `<path d="M24 41C10 31 5 24 5 16.5A9.5 9.5 0 0 1 24 13a9.5 9.5 0 0 1 19 3.5C43 24 38 31 24 41Z" fill="#EE5E52" ${S}/><path d="M12 15.5a5 5 0 0 1 5-4" fill="none" stroke="#FFC4BE" stroke-width="3" stroke-linecap="round"/>`,
  sword: `<path d="M20 28 40 8" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M20 28 40 8" stroke="#E5E8EE" stroke-width="5" stroke-linecap="round"/><path d="M16 21l11 11" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M16 21l11 11" stroke="#FFC93C" stroke-width="4.5" stroke-linecap="round"/><path d="M19 29 9 39" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M19 29 9 39" stroke="#9B6A3A" stroke-width="4" stroke-linecap="round"/><circle cx="8" cy="40" r="3.6" fill="#FFC93C" ${S2}/>`,
  shield: `<path d="M24 4 41 9v13c0 10-7 17-17 22C14 39 7 32 7 22V9l17-5Z" fill="#4FB4EC" ${S}/><path d="M24 4 41 9v13c0 10-7 17-17 22V4Z" fill="#2A82C4" opacity=".55"/><path d="M24 14v18M15 23h18" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`,
  hammer: `<path d="M8 40 26 22" stroke="#9B6A3A" stroke-width="7" stroke-linecap="round"/><path d="M8 40 26 22" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".35"/><path d="M22 8 40 14 36 24 18 18Z" fill="#B7BCC6" ${S}/><path d="M22 8l-4 10" ${S}/><path d="M25 12l9 3" stroke="#F4F7FB" stroke-width="2.6" stroke-linecap="round"/>`,
  shop: `<path d="M8 20h32v21H8Z" fill="#F1E3C3" ${S}/><path d="M5 9h38l3 11c0 3-2.6 5-6 5s-5.7-2-6-5c-.3 3-3 5-6 5s-5.7-2-6-5c-.3 3-3 5-6 5s-5.7-2-6-5c-.3 3-3 5-6 5s-6-2-6-5L5 9Z" fill="#EE5E52" ${S}/><path d="M16 9l-2.5 11M32 9l2.5 11" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><rect x="19" y="29" width="10" height="12" rx="1" fill="#9B6A3A" ${S2}/>`,
  plus: `<path d="M24 8v32M8 24h32" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M24 8v32M8 24h32" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`,
  minus: `<path d="M8 24h32" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M8 24h32" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`,
  upgrade: `<path d="M24 5 41 24H30v17H18V24H7L24 5Z" fill="#6FD95F" ${S}/><path d="M14 22 24 11" stroke="#CFF7C4" stroke-width="3" stroke-linecap="round"/>`,
  collect: `<path d="M24 5v19" ${S} stroke-width="5"/><path d="M14 17 24 28 34 17" fill="none" ${S} stroke-width="5"/><path d="M6 31h36v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V31Z" fill="#FFC93C" ${S}/><path d="M24 5v19M14 17 24 28 34 17" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  move: `<path d="M24 4 32 13H27v8h8v-5l9 8-9 8v-5h-8v8h5l-8 9-8-9h5v-8h-8v5L4 24l9-8v5h8v-8h-5l8-9Z" fill="#F4F7FB" ${S}/>`,
  rotate: `<path d="M38 24a14 14 0 1 1-4.2-10" fill="none" ${S} stroke-width="6"/><path d="M38 24a14 14 0 1 1-4.2-10" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><path d="M27 6 38 8 35 19Z" fill="#FFFFFF" ${S}/>`,
  speed: `<path d="M27 3 10 27h11l-3 18 20-26H27L27 3Z" fill="#FFD84A" ${S}/><path d="M24 10 16 22" stroke="#FFF6C4" stroke-width="3" stroke-linecap="round"/>`,
  bolt: `<path d="M27 3 10 27h11l-3 18 20-26H27L27 3Z" fill="#FFD84A" ${S}/>`,
  info: `<circle cx="24" cy="24" r="19" fill="#4FB4EC" ${S}/><circle cx="24" cy="14.5" r="3.2" fill="#FFFFFF"/><path d="M24 22v13" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`,
  check: `<circle cx="24" cy="24" r="19" fill="#5CCB52" ${S}/><path d="m14 25 7 7 14-15" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  cross: `<circle cx="24" cy="24" r="19" fill="#EE5E52" ${S}/><path d="m16 16 16 16M32 16 16 32" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>`,
  close: `<path d="m11 11 26 26M37 11 11 37" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="m11 11 26 26M37 11 11 37" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`,
  clock: `<circle cx="24" cy="24" r="19" fill="#F1E3C3" ${S}/><path d="M24 12v13l8 5" fill="none" ${S} stroke-width="4.5"/>`,
  hourglass: `<path d="M12 5h24M12 43h24M14 5c0 10 10 12 10 19S14 33 14 43M34 5c0 10-10 12-10 19s10 9 10 19" fill="#E8D9B3" ${S}/><path d="M18 38c2-3 4-4 6-4s4 1 6 4Z" fill="#FFC93C"/>`,
  lock: `<path d="M14 21v-6a10 10 0 0 1 20 0v6" fill="none" ${S} stroke-width="5"/><rect x="9" y="21" width="30" height="22" rx="5" fill="#B7B3B3" ${S}/><circle cx="24" cy="31" r="3.2" fill="${INK}"/><path d="M24 31v6" ${S2}/>`,
  quest: `<path d="M9 6h28a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V6Z" fill="#F6E2B3" ${S}/><path d="M16 15h16M16 22h16M16 29h10" stroke="#9B6A3A" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="34" r="7" fill="#5CCB52" ${S2}/><path d="m31 34 2.4 2.4L38 31.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  'chevron-right': `<path d="m17 8 16 16-16 16" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="m17 8 16 16-16 16" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  'tab-farm': `<path d="M6 23 24 7l18 16v18H6V23Z" fill="#F1E3C3" ${S}/><path d="M3 24 24 5l21 19" fill="none" ${S} stroke-width="5"/><path d="M3 24 24 5l21 19" fill="none" stroke="#D4523F" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="19" y="27" width="10" height="14" rx="1" fill="#9B6A3A" ${S2}/><rect x="9" y="26" width="7" height="7" fill="#8FD6F2" ${S2}/>`,
  'tab-battle': `<path d="M8 5 9 9 29 31l-4 4L5 13 4 8 8 5Z" fill="#E5E8EE" ${S}/><path d="M40 5 44 8l-1 5-20 22-4-4L39 9l1-4Z" fill="#E5E8EE" ${S}/><path d="m9 38 5-5M39 38l-5-5" stroke="#9B6A3A" stroke-width="6" stroke-linecap="round"/><circle cx="7" cy="41" r="3" fill="#FFC93C" ${S2}/><circle cx="41" cy="41" r="3" fill="#FFC93C" ${S2}/>`,
  'tab-cards': `<rect x="5" y="9" width="23" height="32" rx="4" fill="#9B67D1" transform="rotate(-12 16 25)" ${S}/><rect x="19" y="7" width="23" height="32" rx="4" fill="#FFF3D6" transform="rotate(9 30 23)" ${S}/><path d="m31 17 3 6 6 1-4.5 4 1.2 6.4L31 31l-5.7 3.4 1.2-6.4L22 24l6-1Z" fill="#FFC93C" transform="rotate(9 30 23) translate(-1 -3) scale(.9)" ${S2}/>`,
  'tab-clan': `<path d="M8 5h32v32l-16 7-16-7V5Z" fill="#4FB4EC" ${S}/><path d="M24 12l3.5 7 7.5 1-5.5 5 1.4 7.5L24 29l-6.9 3.5 1.4-7.5-5.5-5 7.5-1Z" fill="#FFD84A" ${S2}/>`,
  'tab-profile': `<circle cx="24" cy="15" r="9" fill="#F7B8C4" ${S}/><path d="M6 43c0-10 8-16 18-16s18 6 18 16H6Z" fill="#6FD95F" ${S}/>`,
};

const COLORS: Partial<Record<string, string>> = {
  gold: '#FFC93C', gem: '#4FD6F2', essence: '#B07CFF', trophy: '#F3C34E', star: '#FFD84A', energy: '#E0489A', heart: '#EE5E52',
};
const cache = new Map<string, string>();

export function icon(name: IconName): string {
  let s = cache.get(name);
  if (s) return s;
  const art = ART[name];
  if (art) {
    s = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" focusable="false">${art}</svg>`;
  } else {
    // yer tutucu: henüz çizilmemiş ikon
    const c = COLORS[name] ?? '#D2A464';
    const ch = name.replace(/^[a-z]+-/, '').charAt(0).toUpperCase();
    s = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" focusable="false"><circle cx="24" cy="24" r="19" fill="${c}" stroke="#34222B" stroke-width="4"/><text x="24" y="31" font-size="20" font-weight="800" text-anchor="middle" fill="#fff" stroke="#34222B" stroke-width="3" paint-order="stroke" font-family="sans-serif">${ch}</text></svg>`;
  }
  cache.set(name, s);
  return s;
}

/** Hangi ikonların gerçek SVG'si var / hangileri hâlâ yer tutucu (kalite denetimi için). */
export const drawnIcons = (): IconName[] => ICON_NAMES.filter(n => ART[n]);
export const placeholderIcons = (): IconName[] => ICON_NAMES.filter(n => !ART[n]);
