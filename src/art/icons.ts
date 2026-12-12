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


/** İkinci çizim katmanı: arayüzdeki tüm adlar için özgün, harf kullanmayan vektör ikonları. */
const EXTRA_ART: Partial<Record<IconName, string>> = {
  energy: `<path d="M27 3 9 27h12l-2 18 20-27H27Z" fill="#F5D34C" ${S}/><path d="m27 9-8 12" stroke="#FFF7BD" stroke-width="3" stroke-linecap="round"/>`,
  warning: `<path d="M24 5 45 41H3Z" fill="#F5C64D" ${S}/><path d="M24 16v12" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="34.5" r="2.7" fill="#FFFFFF"/>`,
  bell: `<path d="M10 33c4-4 4-8 4-14a10 10 0 0 1 20 0c0 6 0 10 4 14l3 3H7Z" fill="#F2C85A" ${S}/><path d="M19 40a5 5 0 0 0 10 0" fill="none" ${S}/><circle cx="24" cy="8" r="2.5" fill="#FFFFFF"/>`,
  paw: `<ellipse cx="24" cy="31" rx="12" ry="10" fill="#D98F72" ${S}/><circle cx="11" cy="17" r="5" fill="#D98F72" ${S}/><circle cx="22" cy="11" r="5" fill="#D98F72" ${S}/><circle cx="34" cy="13" r="5" fill="#D98F72" ${S}/><circle cx="41" cy="23" r="4.5" fill="#D98F72" ${S}/>`,
  crown: `<path d="m5 15 11 9 8-15 8 15 11-9-4 26H9Z" fill="#F7C942" ${S}/><path d="M12 34h24" stroke="#FFF1A5" stroke-width="3" stroke-linecap="round"/><circle cx="5" cy="13" r="3" fill="#FFFFFF"/><circle cx="24" cy="7" r="3" fill="#FFFFFF"/><circle cx="43" cy="13" r="3" fill="#FFFFFF"/>`,
  skull: `<path d="M8 22a16 16 0 1 1 32 0c0 7-4 11-8 14v6H16v-6c-4-3-8-7-8-14Z" fill="#F1E7D1" ${S}/><circle cx="18" cy="23" r="4.5" fill="#34222B"/><circle cx="30" cy="23" r="4.5" fill="#34222B"/><path d="M22 32h4l-2-4Z" fill="#D98F72"/><path d="M18 37v5m6-5v5m6-5v5" stroke="#34222B" stroke-width="2.5"/>`,
  build: `<path d="M7 39 23 23" stroke="#8C5A34" stroke-width="7" stroke-linecap="round"/><path d="m19 8 20 6-4 11-20-6Z" fill="#B7C0CB" ${S}/><path d="m19 8-4 11" ${S}/><path d="M7 39h13" stroke="#C58A50" stroke-width="4" stroke-linecap="round"/>`,
  trash: `<path d="M10 15h28l-2 27H12Z" fill="#C7D0D7" ${S}/><path d="M7 11h34M18 11V7h12v4" fill="none" ${S}/><path d="M19 20v15m10-15v15" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>`,
  play: `<circle cx="24" cy="24" r="19" fill="#63C95B" ${S}/><path d="m19 14 16 10-16 10Z" fill="#FFFFFF" stroke="#34222B" stroke-width="2.5" stroke-linejoin="round"/>`,
  pause: `<circle cx="24" cy="24" r="19" fill="#E9B64A" ${S}/><rect x="15" y="13" width="6" height="22" rx="2" fill="#FFFFFF"/><rect x="27" y="13" width="6" height="22" rx="2" fill="#FFFFFF"/>`,
  flag: `<path d="M11 44V6" stroke="#7C5738" stroke-width="4" stroke-linecap="round"/><path d="M13 8c12-8 18 7 29 0v19c-11 7-17-8-29 0Z" fill="#E65C4D" ${S}/><path d="m19 13 5 3 5-3" stroke="#FFE9A6" stroke-width="2.5" fill="none"/>`,
  refresh: `<path d="M39 18A16 16 0 0 0 12 12l-3 5m0 0V8m0 9h9M9 30a16 16 0 0 0 27 6l3-5m0 0v9m0-9h-9" fill="none" stroke="#54B7DD" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 24h16" stroke="#34222B" stroke-width="3"/>`,
  share: `<circle cx="12" cy="24" r="5" fill="#56B5E8" ${S}/><circle cx="36" cy="11" r="5" fill="#56B5E8" ${S}/><circle cx="36" cy="37" r="5" fill="#56B5E8" ${S}/><path d="m16 22 15-9M16 26l15 9" stroke="#34222B" stroke-width="3.5" stroke-linecap="round"/>`,
  copy: `<rect x="16" y="8" width="24" height="29" rx="4" fill="#F4E4C4" ${S}/><path d="M32 13H11a3 3 0 0 0-3 3v23a3 3 0 0 0 3 3h19a3 3 0 0 0 3-3V37" fill="#D6EAF2" ${S}/><path d="M21 18h13m-13 6h13" stroke="#9B6A3A" stroke-width="2.5" stroke-linecap="round"/>`,
  edit: `<path d="m9 34-2 9 9-2L40 17 31 8Z" fill="#F1C15A" ${S}/><path d="m31 8 4-4 9 9-4 4Z" fill="#D5E0E8" ${S}/><path d="m10 34 6 6" stroke="#FFFFFF" stroke-width="2.5"/>`,
  search: `<circle cx="20" cy="20" r="12" fill="#8DD5EA" ${S}/><path d="m29 29 12 12" stroke="#9B6A3A" stroke-width="7" stroke-linecap="round"/><circle cx="16" cy="15" r="3" fill="#FFFFFF"/>`,
  filter: `<path d="M5 8h38L29 25v13l-10 5V25Z" fill="#75C8E8" ${S}/><path d="M12 14h24" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>`,
  sort: `<path d="M13 8v31m0 0-7-7m7 7 7-7M35 40V9m0 0-7 7m7-7 7 7" fill="none" stroke="#F1C15A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  back: `<path d="M39 24H10m0 0 12-12M10 24l12 12" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M39 24H10m0 0 12-12M10 24l12 12" fill="none" stroke="#34222B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  'chevron-down': `<path d="m9 17 15 15 15-15" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="m9 17 15 15 15-15" fill="none" stroke="#34222B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  gear: `<path d="m20 4 8 0 2 5 5 2 5-1 4 7-4 4v6l4 4-4 7-5-1-5 2-2 5h-8l-2-5-5-2-5 1-4-7 4-4v-6l-4-4 4-7 5 1 5-2Z" fill="#AAB7C1" ${S} transform="translate(0 -1) scale(.92) translate(2 2)"/><circle cx="24" cy="24" r="7" fill="#F4E4C4" ${S}/>`,
  sound: `<path d="M7 19h8l10-8v26l-10-8H7Z" fill="#7DC8EA" ${S}/><path d="M30 18q9 6 0 12m4-18q14 12 0 24" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/>`,
  'sound-off': `<path d="M6 19h8l10-8v26l-10-8H6Z" fill="#8EA0AD" ${S}/><path d="m31 18 11 12m0-12L31 30" stroke="#E65C4D" stroke-width="4" stroke-linecap="round"/>`,
  vibrate: `<rect x="13" y="5" width="22" height="38" rx="4" fill="#B9DDE9" ${S}/><rect x="18" y="10" width="12" height="24" rx="1" fill="#6CBBD9"/><path d="M7 13 4 18v12l3 5m34-22 3 5v12l-3 5" fill="none" stroke="#E6B64A" stroke-width="3.5" stroke-linecap="round"/>`,
  download: `<path d="M24 5v24m0 0 10-10m-10 10L14 19" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 32v8h34v-8" fill="none" ${S}/><path d="M7 32v8h34v-8" fill="none" stroke="#5BBF6A" stroke-width="2"/>`,
  upload: `<path d="M24 30V6m0 0L14 16M24 6l10 10" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 30v10h34V30" fill="none" ${S}/><path d="M7 30v10h34V30" fill="none" stroke="#5BBF6A" stroke-width="2"/>`,
  send: `<path d="m5 7 39 17L5 41l7-15 16-2-16-2Z" fill="#6BC7E8" ${S}/><path d="m12 24 16 0" stroke="#FFFFFF" stroke-width="2.5"/>`,
  eye: `<path d="M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24Z" fill="#8ED3E8" ${S}/><circle cx="24" cy="24" r="7" fill="#FFFFFF" ${S}/><circle cx="24" cy="24" r="3" fill="#34222B"/>`,
  target: `<circle cx="24" cy="24" r="19" fill="#F2E4C6" ${S}/><circle cx="24" cy="24" r="12" fill="#E76B5F" ${S}/><circle cx="24" cy="24" r="5" fill="#FFFFFF" ${S}/><path d="m31 17 11-11m-7 0h7v7" fill="none" ${S}/`,
  chest: `<path d="M6 19h36v23H6Z" fill="#A97442" ${S}/><path d="M5 12h38v9H5Z" fill="#D6A653" ${S}/><path d="M19 13V8a5 5 0 0 1 10 0v5" fill="none" ${S}/><rect x="20" y="24" width="8" height="10" rx="2" fill="#F5D24C" ${S2}/>`,
  daily: `<rect x="7" y="9" width="34" height="33" rx="4" fill="#F3E6C9" ${S}/><path d="M7 17h34" stroke="#E65D4F" stroke-width="5"/><path d="M16 5v9m16-9v9" stroke="#9B6A3A" stroke-width="4" stroke-linecap="round"/><path d="m16 28 5 5 11-11" fill="none" stroke="#55B75B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  achievement: `<circle cx="24" cy="20" r="14" fill="#F5C84F" ${S}/><path d="m17 33-3 12 10-5 10 5-3-12" fill="#E56B55" ${S}/><path d="m24 10 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#FFF2A6" ${S2}/>`,
  friends: `<circle cx="17" cy="15" r="7" fill="#EFAFC0" ${S}/><circle cx="33" cy="15" r="7" fill="#75C6E8" ${S}/><path d="M4 40c0-9 5-14 13-14s13 5 13 14Z" fill="#EFAFC0" ${S}/><path d="M22 40c0-9 4-14 11-14s11 5 11 14Z" fill="#75C6E8" ${S}/><path d="M24 8v7m-3.5-3.5h7" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>`,
  chat: `<path d="M5 9a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H22L11 44v-8h-1a5 5 0 0 1-5-5Z" fill="#8AD3E8" ${S}/><circle cx="16" cy="21" r="2.5" fill="#FFFFFF"/><circle cx="24" cy="21" r="2.5" fill="#FFFFFF"/><circle cx="32" cy="21" r="2.5" fill="#FFFFFF"/>`,
  clan: `<path d="M24 4 42 11v12c0 10-7 16-18 21C13 39 6 33 6 23V11Z" fill="#4FA8D8" ${S}/><path d="m15 25 6 6 12-14" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  tower: `<path d="M12 42V15h24v27Z" fill="#9AA8B5" ${S}/><path d="M9 15V7h8v8m7 0V7h8v8m-20 0h24" fill="#C7D2DC" ${S}/><path d="M20 30h8v12h-8Z" fill="#6D8395" ${S2}/><path d="M24 2v8" stroke="#E45A4E" stroke-width="3"/>`,
  castle: `<path d="M6 42V15h9V7h7v8h4V7h7v8h9v27Z" fill="#ABB8C4" ${S}/><path d="M17 24h6v7h-6zm9 0h6v7h-6z" fill="#6F8A9B"/><path d="M19 42V31h10v11" fill="#6A7C8B" ${S2}/><path d="M6 15h36" stroke="#FFFFFF" stroke-width="2"/>`,
  deck: `<rect x="5" y="12" width="25" height="31" rx="4" fill="#77BEE0" transform="rotate(-12 17 27)" ${S}/><rect x="19" y="6" width="24" height="32" rx="4" fill="#F5E6CA" transform="rotate(9 31 22)" ${S}/><path d="m31 14 3 6 6 1-4 4 1 6-6-3-5 3 1-6-4-4 6-1Z" fill="#E8B846" ${S2}/>`,
  army: `<path d="M24 5 39 12v13c0 9-6 15-15 19C15 40 9 34 9 25V12Z" fill="#8BB2CE" ${S}/><path d="m16 22 8-8 8 8-8 8Z" fill="#F4D05A" ${S2}/><path d="M24 30v8" stroke="#FFFFFF" stroke-width="3"/>`,
  bot: `<rect x="8" y="11" width="32" height="29" rx="7" fill="#90B8C9" ${S}/><path d="M24 4v7m-5 0h10" stroke="#34222B" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="23" r="4" fill="#FFFFFF"/><circle cx="30" cy="23" r="4" fill="#FFFFFF"/><circle cx="18" cy="23" r="1.7" fill="#34222B"/><circle cx="30" cy="23" r="1.7" fill="#34222B"/><path d="M17 32q7 6 14 0" fill="none" ${S2}/>`,
  home: `<path d="m4 22 20-17 20 17v20H28V29h-8v13H4Z" fill="#E8C995" ${S}/><path d="m2 23 22-19 22 19" fill="none" stroke="#E45C4F" stroke-width="5" stroke-linecap="round"/><rect x="8" y="25" width="7" height="7" fill="#8ED2E8" ${S2}/>`,
  'm-arena': `<path d="M9 7 30 28l-5 5L4 12Z" fill="#E9EDF2" ${S}/><path d="m39 7-1 5-21 22-5-5L34 7Z" fill="#E9EDF2" ${S}/><path d="m8 36 7-7m25 7-7-7" stroke="#A97543" stroke-width="6" stroke-linecap="round"/><circle cx="8" cy="40" r="3" fill="#F4C64B"/><circle cx="40" cy="40" r="3" fill="#F4C64B"/>`,
  'm-raid': `<path d="M8 39 24 23 40 7" fill="none" stroke="#9A6B40" stroke-width="5" stroke-linecap="round"/><path d="m8 10 30 28m-4-30 6 6-6 6" fill="none" stroke="#E5EAF0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="5" fill="#E65C4F" ${S2}/>`,
  'm-test': `<path d="M18 5h12m-9 0v13L10 38a4 4 0 0 0 4 6h20a4 4 0 0 0 4-6L27 18V5" fill="#B89AE7" ${S}/><path d="M15 34h18l5 7H10Z" fill="#68CBE2" ${S2}/><circle cx="21" cy="30" r="2" fill="#FFFFFF"/><circle cx="29" cy="37" r="2" fill="#FFFFFF"/>`,
  'b-barn': `<path d="M5 22 24 7l19 15v20H5Z" fill="#D85A48" ${S}/><path d="M3 23 24 5l21 18" fill="none" stroke="#F1E6D2" stroke-width="3"/><path d="M15 42V26h18v16Z" fill="#F0D7A9" ${S}/><path d="m15 26 18 16m0-16L15 42" stroke="#9A563F" stroke-width="2.5"/>`,
  'b-shelter': `<path d="M7 39 24 9l17 30Z" fill="#DDB85A" ${S}/><path d="M24 9v30" stroke="#F8E5A7" stroke-width="3"/><path d="M18 39V27h12v12" fill="#75513B" ${S2}/>`,
  'b-camp': `<path d="m5 39 12-24 11 24Z" fill="#E45A49" ${S}/><path d="m21 39 11-22 11 22Z" fill="#4C9FD7" ${S}/><path d="M17 39V28h5v11m10 0V29h4v10" fill="#34222B"/>`,
  'b-goldfield': `<path d="M7 39 12 17l5 22m2 0 5-28 5 28m2 0 5-19 5 19" fill="#D8AE42" ${S}/><path d="M9 30h29M11 23h25" stroke="#F8E79A" stroke-width="3"/><path d="M24 4v8" stroke="#FFFFFF" stroke-width="2.5"/>`,
  'b-storage': `<path d="M7 16 24 6l17 10v26H7Z" fill="#9FB9CA" ${S}/><path d="M7 16h34v8H7Z" fill="#6D8799" ${S}/><path d="M17 25h14v17H17Z" fill="#D6E0E6" ${S2}/><path d="M24 27v12" stroke="#7893A4" stroke-width="3"/>`,
  'b-lab': `<path d="M13 6h22v7H13Z" fill="#A16BD5" ${S}/><path d="M18 13v12L9 39a3 3 0 0 0 3 4h24a3 3 0 0 0 3-4l-9-14V13" fill="#8B63C2" ${S}/><path d="M13 34h22" stroke="#7DE0D3" stroke-width="5"/><circle cx="22" cy="29" r="2" fill="#FFFFFF"/>`,
  'b-tower': `<path d="M13 42V16h22v26Z" fill="#9EAAB4" ${S}/><path d="M10 17V7h9v10m10 0V7h9v10" fill="#D4DEE5" ${S}/><path d="M17 28h14v14H17Z" fill="#6B8090" ${S2}/><path d="M24 6V2" stroke="#E45A4E" stroke-width="3"/>`,
  'b-fence': `<path d="M8 42V13m16 29V13m16 29V13M5 22h38M5 33h38" fill="none" stroke="#A87848" stroke-width="5" stroke-linecap="round"/><path d="m8 7 4 6H4Zm16 0 4 6h-8Zm16 0 4 6h-8Z" fill="#D6AE70" ${S2}/>`,
  'b-board': `<path d="M9 42V8h30v34Z" fill="#B8824D" ${S}/><rect x="13" y="12" width="22" height="24" rx="2" fill="#F0DEB7" ${S2}/><path d="M17 18h14m-14 6h14m-14 6h9" stroke="#9B6A3A" stroke-width="2.5" stroke-linecap="round"/>`,
  'b-clanhouse': `<path d="M5 23 24 7l19 16v19H5Z" fill="#69A8D5" ${S}/><path d="m3 24 21-19 21 19" fill="none" stroke="#E8F0F5" stroke-width="3"/><path d="M18 42V28h12v14" fill="#72523F" ${S2}/><path d="m24 13 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#F4CF4B" ${S2}/>`,
  'sp-heal': `<path d="M24 4C24 4 8 20 8 30a16 16 0 0 0 32 0C40 20 24 4 24 4Z" fill="#61C86B" ${S}/><path d="M24 17v17m-8-8.5h16" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>`,
  'sp-lightning': `<path d="M27 3 8 27h13l-2 18 21-28H27Z" fill="#EBCB55" ${S}/><path d="m27 9-9 12" stroke="#FFF5B3" stroke-width="3" stroke-linecap="round"/>`,
  'sp-haste': `<path d="M4 29q10-15 20-2t20-3" fill="none" stroke="#63BDE0" stroke-width="6" stroke-linecap="round"/><path d="m30 10 12 2-7 10" fill="none" ${S}/><path d="M7 18h13M3 24h12" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>`,
  'sp-shield': `<path d="M24 4 41 10v12c0 10-7 17-17 22C14 39 7 32 7 22V10Z" fill="#EAC653" ${S}/><path d="m15 24 6 6 13-14" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  'sp-poison': `<path d="M24 5C24 5 10 20 10 30a14 14 0 0 0 28 0C38 20 24 5 24 5Z" fill="#78B748" ${S}/><circle cx="19" cy="26" r="2.5" fill="#E5F2B1"/><circle cx="29" cy="33" r="3" fill="#E5F2B1"/><path d="M18 37q6-5 12 0" fill="none" stroke="#385E31" stroke-width="2.5"/>`,
  'sp-freeze': `<path d="M24 4v40M7 14l34 20M7 34l34-20M17 7l7 7 7-7m-14 34 7-7 7 7m12-24-10 1 4-9M5 31l10-1-4 9" fill="none" stroke="#78C9E9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="4" fill="#FFFFFF"/>`,
  'r-normal': `<path d="m24 4 7 14 15 2-11 10 3 15-14-8-14 8 3-15L2 20l15-2Z" fill="#A8B2BD" ${S}/><circle cx="24" cy="24" r="4" fill="#FFFFFF"/>`,
  'r-ender': `<path d="m24 4 7 14 15 2-11 10 3 15-14-8-14 8 3-15L2 20l15-2Z" fill="#4EA7E0" ${S}/><path d="m24 10 4 11 11 1-8 7 2 11-9-6Z" fill="#A8E5FF"/>`,
  'r-destansi': `<path d="m24 4 7 14 15 2-11 10 3 15-14-8-14 8 3-15L2 20l15-2Z" fill="#A36ADE" ${S}/><path d="M24 11v27m-9-17 18 10" stroke="#EEDAFF" stroke-width="2.4"/>`,
  'r-efsanevi': `<path d="m24 4 7 14 15 2-11 10 3 15-14-8-14 8 3-15L2 20l15-2Z" fill="#E7B844" ${S}/><path d="m24 9 4 10 10 2-8 7 2 11-8-5Z" fill="#FFF1A6"/>`,
  'r-ozel': `<path d="m24 3 8 13 15 3-10 12 1 15-14-7-14 7 1-15L1 19l15-3Z" fill="#E45D9A" ${S}/><circle cx="24" cy="24" r="7" fill="#FFE1F0" ${S2}/>`
};

const COLORS: Partial<Record<string, string>> = {
  gold: '#FFC93C', gem: '#4FD6F2', essence: '#B07CFF', trophy: '#F3C34E', star: '#FFD84A', energy: '#E0489A', heart: '#EE5E52',
};
const cache = new Map<string, string>();

export function icon(name: IconName): string {
  let s = cache.get(name);
  if (s) return s;
  const art = ART[name] ?? EXTRA_ART[name];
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
export const drawnIcons = (): IconName[] => ICON_NAMES.filter(n => ART[n] || EXTRA_ART[n]);
export const placeholderIcons = (): IconName[] => ICON_NAMES.filter(n => !ART[n] && !EXTRA_ART[n]);
