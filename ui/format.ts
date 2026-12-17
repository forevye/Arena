// Sayı ve süre biçimleri (Türkçe). Kaynak sayılarında binlik ayracı nokta: 12.345
const nf = new Intl.NumberFormat('tr-TR');
export const fmtNum = (n: number): string => nf.format(Math.round(n));
/** 1.2B, 15B, 2,4M gibi kısa biçim (yer dar olduğunda) */
export function fmtShort(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace('.', ',') + 'B';
  return fmtNum(n);
}
/** Saniyeyi kısa süreye çevirir: 45sn · 3dk 20sn · 2sa 5dk · 1g 4sa */
export function fmtDur(sec: number): string {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return `${sec}sn`;
  const m = Math.floor(sec / 60), s = sec % 60;
  if (sec < 3600) return s && m < 10 ? `${m}dk ${s}sn` : `${m}dk`;
  const hr = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60);
  if (sec < 86400) return mm ? `${hr}sa ${mm}dk` : `${hr}sa`;
  const d = Math.floor(sec / 86400), hh = Math.floor((sec % 86400) / 3600);
  return hh ? `${d}g ${hh}sa` : `${d}g`;
}
/** 183 → 3:03 */
export function fmtClock(sec: number): string {
  sec = Math.max(0, Math.ceil(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
export const pct = (v: number, d = 0): string => `${(v * 100).toFixed(d).replace('.', ',')}%`;
export const signed = (n: number): string => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtNum(Math.abs(n));
/** Göreli zaman: "az önce", "5 dk önce", "2 sa önce" */
export function fmtAgo(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 45) return 'az önce';
  if (s < 3600) return `${Math.round(s / 60)} dk önce`;
  if (s < 86400) return `${Math.round(s / 3600)} sa önce`;
  return `${Math.round(s / 86400)} gün önce`;
}
export function fmtClockTime(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
