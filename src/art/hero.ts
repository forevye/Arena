// Kahraman portresi: SVG olarak üretilir; görünüm seviyeye göre EVRİLİR (renk değiştirmekle kalmaz, parça eklenir):
// Sv.1-2 çıplak miğfer · Sv.3-5 omuzluk + tüy · Sv.6-9 pelerin + parlayan çerçeve · Sv.10 taç halesi + kıvılcımlar.
import { HERO_MAP } from '../../shared/liveops/defs';
import { heroTier } from '../../shared/liveops/heroes';

const FRAME = ['#9a7b4f', '#c0c7d1', '#f0c75a', '#c58bff'];
const cache = new Map<string, string>();

export function heroPortraitUrl(id: string, level: number): string {
  const def = HERO_MAP[id];
  const tier = heroTier(level);
  const key = `${id}:${tier}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = def?.color ?? '#9aa7b8', f = FRAME[tier - 1];
  const parts: string[] = [];
  parts.push(`<defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="#0d0a14"/></radialGradient></defs>`);
  parts.push(`<circle cx="50" cy="50" r="46" fill="url(#g)"/>`);
  if (tier >= 3) parts.push(`<path d="M18 92 L30 52 Q50 62 70 52 L82 92 Z" fill="#3a1030" stroke="#12060f" stroke-width="2"/>`);          // pelerin
  parts.push(`<path d="M22 96 Q26 66 50 62 Q74 66 78 96 Z" fill="#2b2536" stroke="#120d18" stroke-width="2"/>`);                          // gövde
  if (tier >= 2) parts.push(`<circle cx="27" cy="68" r="9" fill="${c}" stroke="#120d18" stroke-width="2"/><circle cx="73" cy="68" r="9" fill="${c}" stroke="#120d18" stroke-width="2"/>`); // omuzluk
  parts.push(`<circle cx="50" cy="44" r="19" fill="#4a4358" stroke="#120d18" stroke-width="2.5"/>`);                                      // kafa
  // miğfer: rol başına farklı silüet
  if (id === 'ash_warden') parts.push(`<path d="M30 46 Q30 24 50 24 Q70 24 70 46 L70 50 L30 50 Z" fill="${c}" stroke="#120d18" stroke-width="2.5"/><rect x="34" y="42" width="32" height="5" rx="2" fill="#0d0a14"/>`);
  else if (id === 'veil_marshal') parts.push(`<path d="M31 47 Q31 25 50 25 Q69 25 69 47 Z" fill="${c}" stroke="#120d18" stroke-width="2.5"/><path d="M33 30 L24 14 L40 26 Z M67 30 L76 14 L60 26 Z" fill="${c}" stroke="#120d18" stroke-width="2"/><rect x="36" y="41" width="28" height="4" rx="2" fill="#0d0a14"/>`);
  else parts.push(`<path d="M28 52 Q28 20 50 20 Q72 20 72 52 Q62 40 50 40 Q38 40 28 52 Z" fill="${c}" stroke="#120d18" stroke-width="2.5"/><path d="M52 30 L45 44 L51 44 L47 55 L58 40 L52 40 Z" fill="#fff6c8"/>`);
  if (tier >= 2) parts.push(`<path d="M50 8 Q46 18 50 26 Q54 18 50 8 Z" fill="${f}" stroke="#120d18" stroke-width="1.5"/>`);                      // tüy / sorguç
  if (tier >= 4) {
    parts.push(`<circle cx="50" cy="22" r="26" fill="none" stroke="${f}" stroke-width="2.5" stroke-dasharray="3 4" opacity=".9"/>`);
    for (const [x, y] of [[16, 30], [84, 30], [10, 60], [90, 60], [50, 3]]) parts.push(`<path d="M${x} ${y - 4} L${x + 1.4} ${y - 1.4} L${x + 4} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 4} L${x - 1.4} ${y + 1.4} L${x - 4} ${y} L${x - 1.4} ${y - 1.4} Z" fill="${f}"/>`);
  }
  parts.push(`<circle cx="50" cy="50" r="46" fill="none" stroke="${f}" stroke-width="${tier >= 3 ? 5 : 3.5}"/>`);
  const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="96" height="96">${parts.join('')}</svg>`);
  cache.set(key, url);
  return url;
}
