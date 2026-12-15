// ARENA CHARACTER MOTION — deterministic, frame-rate independent pose sampling.
// All movement is derived from simulation time and the unit's art style. No random values,
// timers, mutable per-unit animation state, or gameplay/simulation dependencies are used.
import { resetPose, type AnimalAnim, type Pose, type Style, type UnitDef } from './rig';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
type Dir = readonly [number, number];

const finite = (v: number, fallback = 0): number => Number.isFinite(v) ? v : fallback;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, finite(v)));
const sstep = (a: number, b: number, x: number): number => {
  const q = clamp01((x - a) / (b - a));
  return q * q * (3 - 2 * q);
};
const smoothPulse = (a: number, inA: number, inB: number, outA: number, outB: number): number =>
  sstep(inA, inB, a) * (1 - sstep(outA, outB, a));
const damped = (t: number, start: number, decay: number, frequency: number): number => {
  const q = Math.max(0, t - start);
  return Math.exp(-q * decay) * Math.sin(q * frequency);
};
const wave = (t: number, rate: number, phase = 0): number => Math.sin(t * TAU * rate + phase);

/** Rest-direction transforms for the rig's upper/lower arm pivots. */
const relF = (d: Dir): Dir => {
  const a = (d[0] - 58) * DEG;
  return [a, (d[1] + 25) * DEG - a];
};
const relB = (d: Dir): Dir => {
  const a = (d[0] - 69) * DEG;
  return [a, (d[1] - 20) * DEG - a];
};
function blendF(p: Pose, w: number, W: Dir, s: number, S: Dir): void {
  const a = relF(W), b = relF(S);
  p.aF = w * a[0] + s * b[0]; p.fF = w * a[1] + s * b[1];
}
function blendB(p: Pose, w: number, W: Dir, s: number, S: Dir): void {
  const a = relB(W), b = relB(S);
  p.aB = w * a[0] + s * b[0]; p.fB = w * a[1] + s * b[1];
}
export function setF(p: Pose, d: Dir, k = 1): void {
  const a = relF(d); p.aF = a[0] * k; p.fF = a[1] * k;
}
export function setB(p: Pose, d: Dir, k = 1): void {
  const a = relB(d); p.aB = a[0] * k; p.fB = a[1] * k;
}

/** Subtle layered breathing: chest, head, hips, and loose gear do not move in lockstep. */
function idle(p: Pose, st: Style, t: number): void {
  const k = Math.max(0, finite(st.idle ?? 1, 1));
  const breath = wave(t, 0.34, 0.1);
  const sway = wave(t, 0.19, 0.75);
  const gear = wave(t, 0.47, 1.35);
  const settle = wave(t, 0.27, 2.1);

  p.bsy = 1 + 0.011 * k * breath;
  p.by -= 0.36 * k * breath;
  p.bx += 0.2 * k * sway;
  p.br += 0.012 * k * sway + 0.006 * k * settle;
  p.rr += 0.006 * k * sway;
  p.hy -= 0.48 * k * wave(t, 0.34, -0.62);
  p.hr += 0.022 * k * wave(t, 0.21, 0.5);
  p.aF += 0.025 * k * wave(t, 0.34, 0.8);
  p.fF += 0.022 * k * wave(t, 0.34, 1.7);
  p.aB += 0.018 * k * wave(t, 0.34, 2.1);
  p.fB += 0.014 * k * wave(t, 0.34, 2.7);
  p.lF += 0.009 * k * sway; p.lB -= 0.009 * k * sway;
  p.bk = 0.045 * k * gear;
  p.fr = 0.035 * k * wave(t, 0.43, 2.2);
  p.gl = 0.5 + 0.5 * wave(t, 0.49, 0.2);
}

/**
 * A complete gait cycle with separate swing, lift, plant, and compression phases.
 * Heavy units keep a low centre of mass; light units get a quicker, more elastic step.
 */
function walk(p: Pose, st: Style, t: number): void {
  const ph = t * TAU * st.gait;
  const s = Math.sin(ph), c = Math.cos(ph);
  const weight = clamp01(st.weight);
  const lightness = 1 - weight;
  const lift = 1.7 + 4.1 * lightness;
  const frontPlant = Math.pow(Math.max(0, c), 7);
  const backPlant = Math.pow(Math.max(0, -c), 7);
  const plant = frontPlant + backPlant;
  const runElastic = Math.max(0, s) * Math.max(0, s);
  const armHold = st.restF ? 0.16 : 1;

  p.lF = -s * st.stride;
  p.lB = s * st.stride;
  p.lFy = -Math.pow(Math.max(0, c), 1.25) * lift;
  p.lBy = -Math.pow(Math.max(0, -c), 1.25) * lift;
  p.by = -(1 - Math.abs(s)) * st.bob - runElastic * lightness * 0.45;
  p.bsy = 1 - plant * (0.014 + weight * 0.009) + runElastic * lightness * 0.008;
  p.br = st.lean + 0.022 * s * (0.55 + weight * 0.45);
  p.bx = 0.28 * s * (0.4 + lightness);
  p.rr = 0.018 * s * (0.35 + weight * 0.65);

  // Arms counter-swing the legs. Held weapons remain readable instead of flailing.
  p.aF += s * st.swing * armHold;
  p.fF += -0.085 * (1 + c) * armHold + 0.035 * s * armHold;
  p.aB = -s * st.swing * (0.88 + lightness * 0.12);
  p.fB = -0.075 * (1 - c) + 0.025 * s;

  // Head/neck lag behind the torso on each step.
  p.hr = -st.lean * 0.48 + 0.021 * c - 0.012 * s;
  p.hy = -0.42 * Math.abs(c) * (0.35 + lightness * 0.65);
  p.hx = -0.18 * s * (0.3 + weight * 0.7);

  // Cape, straps, and front armour trail the body's acceleration with phase offsets.
  p.bk = 0.16 + 0.12 * Math.sin(ph - 0.95) + 0.035 * Math.sin(ph * 2 - 0.3);
  p.fr = 0.12 + 0.085 * Math.sin(ph - 1.45) - 0.025 * Math.sin(ph * 2);
  p.gl = 0.5 + 0.5 * wave(t, 0.49, 0.2);
}

/** Hit reaction: fast recoil followed by a small damped body/gear settle. */
function hit(p: Pose, st: Style, flash: number, t: number): void {
  const k = Math.max(0.35, clamp01(flash));
  const pulse = damped(t, 0.025, 5.4, 31);
  const mass = 1.15 - clamp01(st.weight) * 0.35;
  p.br = -0.19 * k; p.bx = -3.1 * k * mass + pulse * 1.4;
  p.by = 0.8 * k + Math.abs(pulse) * 0.5;
  p.hr = -0.25 * k + pulse * 0.055; p.hx = -1.2 * k;
  p.aF = 0.58 * k; p.fF = 0.18 * k;
  p.aB = 0.42 * k; p.fB = 0.12 * k;
  p.lF = -0.085 * k; p.lB = 0.12 * k;
  p.rr = pulse * 0.025; p.rsy = 1 - 0.035 * k; p.rsx = 1 + 0.025 * k;
  p.bk = 0.22 * k + pulse * 0.06; p.fr = 0.18 * k - pulse * 0.04;
  p.ev = 2;
}

/** Fall, impact, then settle. The final pose remains readable until the existing fade completes. */
function die(p: Pose, d: number): void {
  const fall = sstep(0.02, 0.58, d);
  const settle = sstep(0.48, 0.9, d);
  const impact = d > 0.52 ? damped(d, 0.52, 9, 42) : 0;
  p.rr = -1.38 * fall + impact * 0.035;
  p.rx = -13 * fall + impact * 1.2;
  p.ry = -2.5 * (1 - fall) + 5.5 * settle;
  p.br = 0.13 * fall; p.by = 3.2 * fall + 0.8 * settle;
  p.aF = 0.72 * fall; p.fF = 0.26 * fall;
  p.aB = -0.48 * fall; p.fB = 0.25 * fall;
  p.lF = -0.28 * fall; p.lB = 0.34 * fall;
  p.hr = -0.22 * fall; p.hy = 1.8 * fall;
  p.bk = 0.38 * fall + impact * 0.08; p.fr = 0.3 * fall;
  p.ev = 2;
  const scale = 1 - 0.075 * settle;
  p.rsx = scale; p.rsy = scale;
  p.al = 1 - sstep(0.7, 1, d);
  p.sh = 1 - 0.28 * settle;
}

/** Reward pose: alternating knee compression makes the cheer feel less like a static bounce. */
function cheer(p: Pose, t: number): void {
  const w = t * TAU * 2.15;
  const jump = Math.max(0, Math.sin(w));
  const arms = Math.sin(w * 0.5 + 0.25);
  const gear = Math.sin(w - 0.8);
  p.ry = -jump * 2.2;
  p.by = -jump * 2.4;
  p.br = -0.055 + 0.018 * Math.sin(w * 2);
  p.hr = -0.09 + 0.035 * Math.sin(w * 2 + 0.5);
  setF(p, [-64 + 7 * arms, -78 + 8 * arms]);
  setB(p, [-96 - 7 * Math.sin(w * 0.5 + 1), -61]);
  p.lF = -0.25 * jump; p.lB = 0.31 * jump;
  p.lFy = -1.2 * jump; p.lBy = -0.7 * jump;
  p.rsy = 1 + 0.025 * jump; p.rsx = 1 - 0.018 * jump;
  p.bk = 0.24 * gear; p.fr = 0.2 * Math.sin(w - 1.1);
  p.ev = 3; p.gl = 1; p.fv = 0;
}

/** Attack choreography. `a` is normalized progress; impact is centred near 0.51. */
function attack(p: Pose, st: Style, a: number): void {
  const wind = smoothPulse(a, 0.035, 0.34, 0.43, 0.515);
  const strike = smoothPulse(a, 0.445, 0.515, 0.585, 0.72);
  const recovery = sstep(0.515, 0.88, a);
  const impact = a > 0.515 ? damped(a, 0.515, 12.5, 76) : 0;
  const weight = clamp01(st.weight);
  const force = 0.78 + weight * 0.42;
  const kw = st.kw, ks = st.ks;

  p.ev = a > 0.09 && a < 0.9 ? 1 : 0;
  p.bk += -0.075 * wind + damped(a, 0.515, 8.5, 48) * 0.11;
  p.fr += 0.055 * wind - damped(a, 0.515, 9, 52) * 0.075;
  p.br = -0.12 * wind + 0.17 * strike * force;
  p.bx = -1.8 * wind + (4.8 + weight * 2.4) * strike;
  p.by += 0.35 * wind - impact * (0.8 + weight * 1.2);
  p.rr += -0.012 * wind + impact * 0.026 * force;
  p.hr = -0.07 * wind + 0.11 * strike - impact * 0.025;
  p.lFy += -0.35 * strike; p.lBy += 0.18 * strike;
  p.lF = 0.07 * wind - 0.27 * strike * force;
  p.lB = -0.08 * wind + 0.24 * strike * force;

  switch (st.atk) {
    case 'slash':
      blendF(p, wind, kw ?? [-55, -132], strike, ks ?? [8, 47]);
      blendB(p, wind, [58, 28], strike, [26, 8]);
      p.br += -0.045 * wind + 0.035 * strike;
      break;
    case 'overhead':
      blendF(p, wind, kw ?? [-78, -150], strike, ks ?? [28, 66]);
      blendB(p, wind, [-28, -58], strike, [38, 18]);
      p.by += 1.6 * strike * weight; p.hr -= 0.035 * wind;
      break;
    case 'club':
      blendF(p, wind, kw ?? [-72, -154], strike, ks ?? [18, 56]);
      blendB(p, wind, [8, -28], strike, [46, 26]);
      p.by -= 2.6 * wind * (1 - strike); p.br += 0.045 * strike;
      break;
    case 'thrust':
      blendF(p, wind, kw ?? [66, -24], strike, ks ?? [-12, -25]);
      blendB(p, wind, [58, 26], strike, [28, 8]);
      p.bx += 1.8 * strike; p.br += 0.025 * strike;
      break;
    case 'cast': {
      const channel = smoothPulse(a, 0.04, 0.28, 0.62, 0.83);
      blendF(p, channel, kw ?? [-42, -8], strike, ks ?? [-8, 38]);
      blendB(p, channel, [-72, -42], strike, [-32, -12]);
      p.br += -0.045 * channel + 0.06 * strike;
      p.gl = Math.max(p.gl, 0.25 + 0.75 * channel);
      p.dw = Math.max(p.dw, channel);
      break;
    }
    case 'smash':
      blendF(p, wind, kw ?? [-100, -150], strike, ks ?? [30, 60]);
      blendB(p, wind, [-104, -146], strike, [34, 62]);
      p.by += -1.3 * wind + 2.8 * strike;
      p.rr += impact * 0.035;
      p.gl = Math.max(p.gl, strike);
      break;
    case 'shoot': {
      const aim = sstep(0.025, 0.16, a) * (1 - sstep(0.82, 0.98, a));
      const draw = smoothPulse(a, 0.12, 0.43, 0.5, 0.575);
      setF(p, kw ?? [-4, -6], aim);
      setB(p, [-12, -168 + 25 * strike], Math.max(aim * 0.34, draw));
      p.br += -0.035 * draw + 0.045 * strike;
      p.hr += 0.025 * draw;
      p.dw = Math.max(p.dw, draw); p.gl = Math.max(p.gl, strike);
      break;
    }
    case 'throw':
      blendF(p, wind, kw ?? [-95, -162], strike, ks ?? [-28, -48]);
      blendB(p, wind, [12, -18], strike, [58, 28]);
      p.fv = a < 0.515 ? 0 : 1;
      p.dw = Math.max(p.dw, wind * (1 - recovery));
      break;
    case 'stab': {
      const load = smoothPulse(a, 0.015, 0.3, 0.405, 0.49);
      const brace = smoothPulse(a, 0.28, 0.4, 0.49, 0.68);
      blendF(p, load, kw ?? [78, -48], strike, ks ?? [-8, -18]);
      blendB(p, load, [78, 8], brace, [-8, -20]);
      p.br += 0.06 * load + 0.05 * strike;
      p.bx += -1.2 * load + 2.8 * strike;
      p.lF -= 0.18 * strike; p.lB += 0.12 * strike;
      break;
    }
  }

  // Sub-frame impact response: torso, head and trailing pieces settle at different rates.
  p.bk += impact * 0.07;
  p.fr -= impact * 0.045;
  p.hr -= impact * 0.018;
}

/** Pure pose sampler used by the arena, raid, overworld and previews. */
export function samplePose(
  u: UnitDef,
  anim: AnimalAnim,
  t: number,
  atk: number,
  dieP: number,
  flash: number,
  p: Pose,
): Pose {
  resetPose(p);
  const st = u.style;
  const time = finite(t);
  if (st.restF) setF(p, st.restF);

  switch (anim) {
    case 'walk': walk(p, st, time); break;
    case 'attack': idle(p, st, time * 0.32); attack(p, st, clamp01(atk)); break;
    case 'hit': hit(p, st, flash, time); break;
    case 'die': die(p, clamp01(dieP)); break;
    case 'cheer': cheer(p, time); break;
    default: idle(p, st, time);
  }

  if (st.crouch && anim !== 'die') p.by += finite(st.crouch);
  u.fx?.(p, anim, time, clamp01(atk));
  return p;
}
