// Prosedürel animasyon: idle / walk / attack / hit / die / cheer. Hepsi saf fonksiyon, t (saniye) ve ilerleme değerlerinden pozu üretir.
// Açı işareti: kol/bacak (aşağı sarkan) için NEGATİF = öne, POZİTİF = arkaya; gövde/baş (yukarı uzanan) için POZİTİF = öne eğilme.
import { resetPose, type AnimalAnim, type Pose, type Style, type UnitDef } from './rig';

const TAU = Math.PI * 2;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const D = Math.PI / 180;
/** Standart iskelet dinlenme yönleri (derece; 0° ileri, 90° aşağı, −90° yukarı): F üst kol 58°, F ön kol −25°; B üst kol 69°, B ön kol 20°. */
type Dir = readonly [number, number];
const relF = (d: Dir): Dir => { const a = (d[0] - 58) * D; return [a, (d[1] + 25) * D - a]; };
const relB = (d: Dir): Dir => { const a = (d[0] - 69) * D; return [a, (d[1] - 20) * D - a]; };
/** Hazırlık (w) ve darbe (s) ağırlıklarıyla iki anahtar yönü harmanlar. */
function blendF(p: Pose, w: number, W: Dir, s: number, S: Dir): void { const a = relF(W), b = relF(S); p.aF = w * a[0] + s * b[0]; p.fF = w * a[1] + s * b[1]; }
function blendB(p: Pose, w: number, W: Dir, s: number, S: Dir): void { const a = relB(W), b = relB(S); p.aB = w * a[0] + s * b[0]; p.fB = w * a[1] + s * b[1]; }
export function setF(p: Pose, d: Dir, k = 1): void { const a = relF(d); p.aF = a[0] * k; p.fF = a[1] * k; }
export function setB(p: Pose, d: Dir, k = 1): void { const a = relB(d); p.aB = a[0] * k; p.fB = a[1] * k; }
const sstep = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function idle(p: Pose, st: Style, t: number): void {
  const k = st.idle ?? 1, w = t * TAU * 0.75;
  p.bsy = 1 + 0.013 * k * Math.sin(w);
  p.hy = -0.5 * k * Math.sin(w - 0.7); p.hr = 0.03 * k * Math.sin(w * 0.5 + 0.4);
  p.aF += 0.04 * k * Math.sin(w + 0.5); p.aB = 0.035 * k * Math.sin(w + 1.1); p.fF += 0.04 * k * Math.sin(w + 1.4);
  p.bk = 0.05 * k * Math.sin(w * 0.8 + 0.3); p.fr = 0.05 * k * Math.sin(w * 0.8 + 0.9);
  p.gl = 0.5 + 0.5 * Math.sin(t * 3.1);
}
function walk(p: Pose, st: Style, t: number): void {
  const ph = t * TAU * st.gait, s = Math.sin(ph), c = Math.cos(ph);
  p.lF = -s * st.stride; p.lB = s * st.stride;
  const lift = 2 + 3.2 * (1 - st.weight);
  p.lFy = -Math.max(0, c) * lift; p.lBy = -Math.max(0, -c) * lift;
  p.by = -(1 - Math.abs(s)) * st.bob;
  p.br = st.lean + 0.03 * s * (0.6 + st.weight);
  const hold = st.restF ? 0.25 : 1;
  p.aF += s * st.swing * hold; p.aB = -s * st.swing; p.fF += -0.12 * (1 + c) * hold; p.fB = -0.1 * (1 - c);
  p.hr = -st.lean * 0.55 + 0.025 * c; p.hy = -0.6 * Math.abs(c) * (1 - st.weight * 0.5);
  p.bk = 0.2 + 0.14 * Math.sin(ph - 1.0); p.fr = 0.14 + 0.1 * Math.sin(ph - 1.5);
  p.rr = 0.018 * s * st.weight;
  p.gl = 0.5 + 0.5 * Math.sin(t * 3.1);
}
function hit(p: Pose, st: Style, flash: number, t: number): void {
  const k = Math.max(0.55, flash || 0.8);
  p.br = -0.2 * k; p.bx = -3.5 * k * (1.2 - st.weight * 0.5); p.hr = -0.28 * k + 0.04 * Math.sin(t * 38); p.hx = -1.5 * k;
  p.aF += 0.7 * k; p.aB = 0.5 * k; p.fF = 0.2 * k;
  p.lF = -0.1 * k; p.lB = 0.15 * k;
  p.rsy = 1 - 0.05 * k; p.rsx = 1 + 0.04 * k; p.ev = 2;
  p.bk = 0.3 * k; p.fr = 0.25 * k;
}
function die(p: Pose, d: number): void {
  const f = sstep(0, 0.7, d), fall = f + 0.07 * Math.sin(f * Math.PI);
  p.rr = -(Math.PI / 2) * fall; p.ry = -15 * f; p.rx = -6 * f;
  p.aF += 0.9 * f; p.aB = -0.5 * f; p.fF = 0.4 * f; p.fB = 0.3 * f; if (f > 0) setF(p, [100, 70], f);
  p.lF = -0.35 * f; p.lB = 0.4 * f; p.hr = -0.25 * f; p.ev = 2;
  p.bk = 0.5 * f; p.fr = 0.4 * f;
  const sc = 1 - 0.12 * sstep(0.55, 1, d); p.rsx = p.rsy = sc;
  p.al = 1 - sstep(0.62, 1, d); p.sh = 1 - sstep(0.5, 1, d);
}
function cheer(p: Pose, t: number): void {
  const w = t * Math.PI * 2.2, j = Math.abs(Math.sin(w));
  p.ry = -j * 9; p.sh = 1 - 0.28 * j;
  const wag = Math.sin(t * 14);
  setF(p, [-62 + 8 * wag, -74 + 10 * wag]); setB(p, [-98 - 6 * Math.sin(t * 14 + 1), -58]);
  p.hr = -0.1 + 0.05 * Math.sin(w * 2); p.br = -0.06; p.hy = -1;
  p.lF = -0.3 * j; p.lB = 0.4 * j; p.rsy = 1 + 0.04 * j; p.rsx = 1 - 0.03 * j;
  p.bk = 0.3 * j; p.fr = 0.3 * j; p.ev = 3; p.gl = 1; p.fv = 0;
}
/** Dinlenme pozuna eklenen saldırı hareketi. a: 0..1 (≈0.5 darbe anı). Kol yönleri MUTLAK derecedir (bkz. relF). */
function attack(p: Pose, st: Style, a: number): void {
  const wnd = sstep(0, 0.4, a) * (1 - sstep(0.46, 0.53, a));      // hazırlık ağırlığı
  const str = sstep(0.44, 0.53, a) * (1 - sstep(0.6, 1, a));      // darbe ağırlığı
  const hv = st.weight;
  p.ev = a > 0.08 && a < 0.92 ? 1 : 0;
  const imp = a > 0.53 ? Math.exp(-(a - 0.53) * 11) * Math.sin((a - 0.53) * 70) : 0; // yere çarpma sarsıntısı
  const kw = st.kw, ks = st.ks;
  switch (st.atk) {
    case 'slash':
      p.br = -0.14 * wnd + 0.2 * str; p.bx = -2 * wnd + 7 * str;
      blendF(p, wnd, kw ?? [-55, -135], str, ks ?? [10, 50]); blendB(p, wnd, [60, 30], str, [30, 10]);
      p.lF = 0.1 * wnd - 0.3 * str; p.lB = -0.1 * wnd + 0.3 * str; p.hr = -0.1 * wnd + 0.12 * str; break;
    case 'overhead':
      p.br = -0.22 * wnd + 0.36 * str; p.bx = -3 * wnd + 8 * str; p.by = 3.5 * str * hv;
      blendF(p, wnd, kw ?? [-78, -152], str, ks ?? [28, 68]); blendB(p, wnd, [-30, -60], str, [40, 20]);
      p.lF = 0.15 * wnd - 0.38 * str; p.lB = -0.15 * wnd + 0.34 * str; p.hr = -0.12 * wnd + 0.2 * str;
      p.ry = imp * 1.6 * hv; break;
    case 'club':
      p.br = -0.28 * wnd + 0.34 * str; p.bx = -3 * wnd + 7 * str; p.by = -4 * wnd * (1 - str);
      blendF(p, wnd, kw ?? [-72, -158], str, ks ?? [18, 58]); blendB(p, wnd, [10, -30], str, [50, 30]);
      p.lF = 0.25 * wnd - 0.4 * str; p.lB = -0.2 * wnd + 0.35 * str; p.hr = -0.2 * wnd + 0.22 * str; break;
    case 'thrust':
      p.br = -0.08 * wnd + 0.13 * str; p.bx = -1.5 * wnd + 5 * str;
      blendF(p, wnd, kw ?? [70, -8], str, ks ?? [-8, -22]); blendB(p, wnd, [60, 30], str, [30, 10]);
      p.lF = 0.1 * wnd - 0.25 * str; p.lB = -0.1 * wnd + 0.22 * str; p.hr = -0.06 * wnd + 0.1 * str; break;
    case 'cast': {
      const up = sstep(0.05, 0.4, a) * (1 - sstep(0.5, 0.58, a));
      p.br = -0.1 * up + 0.12 * str; p.bx = 4 * str;
      blendF(p, up, kw ?? [-80, -85], str, ks ?? [-20, -30]); blendB(p, up, [-70, -40], str, [-30, -10]);
      p.hr = -0.15 * up + 0.08 * str; p.gl = up * 0.8 + str; p.dw = up; break;
    }
    case 'smash':
      p.br = -0.2 * wnd + 0.4 * str; p.bx = -2 * wnd + 6 * str; p.by = 4 * str;
      blendF(p, wnd, kw ?? [-100, -150], str, ks ?? [30, 60]); blendB(p, wnd, [-105, -150], str, [35, 65]);
      p.lF = 0.1 * wnd - 0.25 * str; p.lB = -0.1 * wnd + 0.2 * str; p.hr = -0.1 * wnd + 0.2 * str;
      p.ry = imp * 2.2; p.gl = str; break;
    case 'shoot': {
      const up = sstep(0, 0.14, a) * (1 - sstep(0.84, 1, a)), pull = sstep(0.1, 0.46, a) * (1 - sstep(0.5, 0.56, a));
      setF(p, kw ?? [-4, -6], up); setB(p, [-12, -168 + 26 * str], Math.max(up * 0.35, pull));
      p.br = -0.05 * pull + 0.07 * str; p.bx = -1.5 * str; p.hr = 0.03 * pull;
      p.lF = -0.12 * up; p.lB = 0.14 * up; p.dw = pull; p.gl = str; break;
    }
    case 'throw':
      p.br = -0.14 * wnd + 0.22 * str; p.bx = -1.5 * wnd + 4 * str;
      blendF(p, wnd, kw ?? [-95, -165], str, ks ?? [-30, -50]); blendB(p, wnd, [10, -20], str, [60, 30]);
      p.lF = 0.1 * wnd - 0.25 * str; p.lB = -0.1 * wnd + 0.2 * str; p.hr = -0.1 * wnd + 0.1 * str;
      p.fv = a < 0.52 ? 0 : 1; p.dw = wnd; break;
    case 'stab': {
      const lo = sstep(0, 0.34, a) * (1 - sstep(0.46, 0.53, a));
      const s2 = sstep(0.36, 0.43, a) * (1 - sstep(0.5, 0.7, a));
      p.br = 0.1 * lo + 0.32 * str; p.bx = -3 * lo + 9 * str; p.by = 2.5 * lo;
      blendF(p, lo, kw ?? [75, -50], str, ks ?? [-5, -15]); blendB(p, lo, [80, 10], s2, [-8, -20]);
      p.lF = 0.2 * lo - 0.5 * str; p.lB = -0.3 * lo + 0.4 * str; p.hr = 0.1 * str; break;
    }
  }
}
export function samplePose(u: UnitDef, anim: AnimalAnim, t: number, atk: number, dieP: number, flash: number, p: Pose): Pose {
  resetPose(p);
  const st = u.style;
  if (st.restF) setF(p, st.restF);
  switch (anim) {
    case 'walk': walk(p, st, t); break;
    case 'attack': idle(p, st, t); p.bsy = 1; attack(p, st, clamp01(atk)); break;
    case 'hit': hit(p, st, flash, t); break;
    case 'die': die(p, clamp01(dieP)); break;
    case 'cheer': cheer(p, t); break;
    default: idle(p, st, t);
  }
  if (st.crouch && anim !== 'die') p.by += st.crouch;
  u.fx?.(p, anim, t, atk);
  return p;
}
