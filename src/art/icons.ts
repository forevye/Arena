// İKON SANATI — ajan C1 bu dosyayı gerçek SVG'lerle doldurur.
// `icon(name)` bir SVG metni döndürür (viewBox="0 0 48 48"; kalın mürekkep dış çizgisi, çizgi film tarzı).
// ŞU AN: yer tutucu — her ad için renkli yuvarlak + ilk harf.
import { ICON_NAMES, type IconName } from './icon-names';
export { ICON_NAMES, type IconName };

const COLORS: Partial<Record<string, string>> = {
  gold: '#FFC93C', gem: '#4FD6F2', essence: '#B07CFF', trophy: '#F3C34E', star: '#FFD84A', energy: '#E0489A', heart: '#EE5E52',
};
const cache = new Map<string, string>();

export function icon(name: IconName): string {
  let s = cache.get(name);
  if (s) return s;
  const c = COLORS[name] ?? '#D2A464';
  const ch = name.replace(/^[a-z]+-/, '').charAt(0).toUpperCase();
  s = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><circle cx="24" cy="24" r="19" fill="${c}" stroke="#34222B" stroke-width="4"/><text x="24" y="31" font-size="20" font-weight="800" text-anchor="middle" fill="#fff" stroke="#34222B" stroke-width="3" paint-order="stroke" font-family="sans-serif">${ch}</text></svg>`;
  cache.set(name, s);
  return s;
}
