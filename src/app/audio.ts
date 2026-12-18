// Ses efektleri: WebAudio ile üretilir (dosya yok). Ayara uyar; ilk dokunuşta açılır. Titreşim de burada.
import { getSave } from './store';

export type Sfx =
  | 'tap' | 'ok' | 'error' | 'coin' | 'gem' | 'build' | 'upgrade' | 'levelup' | 'chest' | 'card'
  | 'deploy' | 'hit' | 'hitHeavy' | 'shoot' | 'tower' | 'spell' | 'heal' | 'zap' | 'win' | 'lose' | 'tick' | 'star'
  | 'clear' | 'buildComplete' | 'collect' | 'trainingComplete';

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let last: Partial<Record<Sfx, number>> = {};

function ctx(): AudioContext | null {
  if (ac) return ac;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  } catch { ac = null; }
  return ac;
}
/** İlk kullanıcı dokunuşunda çağrılır (tarayıcı politikası). */
export function unlock(): void {
  const c = ctx();
  if (c && c.state === 'suspended') void c.resume();
}

interface Tone { f: number; f2?: number; d: number; type?: OscillatorType; v?: number; at?: number }
function play(tones: Tone[]): void {
  const c = ctx();
  if (!c || !master || c.state !== 'running') return;
  const t0 = c.currentTime;
  for (const t of tones) {
    const o = c.createOscillator(), g = c.createGain();
    const s = t0 + (t.at ?? 0);
    o.type = t.type ?? 'sine';
    o.frequency.setValueAtTime(t.f, s);
    if (t.f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, t.f2), s + t.d);
    const v = t.v ?? 0.25;
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, s + t.d);
    o.connect(g); g.connect(master); o.start(s); o.stop(s + t.d + 0.03);
  }
}
function noise(d: number, v = 0.2, hp = 600, at = 0): void {
  const c = ctx();
  if (!c || !master || c.state !== 'running') return;
  const n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = c.createGain(); g.gain.value = v;
  src.connect(f); f.connect(g); g.connect(master); src.start(c.currentTime + at);
}

const BANK: Record<Sfx, () => void> = {
  tap: () => play([{ f: 520, f2: 700, d: 0.06, type: 'triangle', v: 0.12 }]),
  ok: () => play([{ f: 520, d: 0.09, type: 'triangle' }, { f: 780, d: 0.14, type: 'triangle', at: 0.07 }]),
  error: () => play([{ f: 200, f2: 120, d: 0.2, type: 'square', v: 0.12 }]),
  coin: () => play([{ f: 988, d: 0.07, type: 'square', v: 0.1 }, { f: 1319, d: 0.16, type: 'square', v: 0.1, at: 0.06 }]),
  gem: () => play([{ f: 1400, f2: 2000, d: 0.18, type: 'triangle', v: 0.14 }, { f: 1800, d: 0.2, type: 'sine', v: 0.1, at: 0.08 }]),
  build: () => { noise(0.09, 0.25, 300); play([{ f: 140, f2: 90, d: 0.12, type: 'square', v: 0.14 }]); },
  upgrade: () => play([{ f: 392, d: 0.1, type: 'triangle' }, { f: 523, d: 0.1, type: 'triangle', at: 0.09 }, { f: 784, d: 0.22, type: 'triangle', at: 0.18 }]),
  levelup: () => play([{ f: 523, d: 0.12, type: 'triangle' }, { f: 659, d: 0.12, type: 'triangle', at: 0.11 }, { f: 784, d: 0.12, type: 'triangle', at: 0.22 }, { f: 1047, d: 0.35, type: 'triangle', at: 0.33 }]),
  chest: () => { play([{ f: 180, f2: 320, d: 0.25, type: 'sawtooth', v: 0.12 }, { f: 880, d: 0.2, type: 'triangle', at: 0.2, v: 0.15 }]); noise(0.2, 0.1, 2000, 0.15); },
  card: () => play([{ f: 660, f2: 880, d: 0.08, type: 'triangle', v: 0.14 }]),
  deploy: () => { play([{ f: 300, f2: 180, d: 0.14, type: 'triangle', v: 0.18 }]); noise(0.06, 0.12, 900); },
  hit: () => { noise(0.05, 0.14, 800); play([{ f: 180, f2: 110, d: 0.06, type: 'square', v: 0.06 }]); },
  hitHeavy: () => { noise(0.12, 0.25, 200); play([{ f: 120, f2: 60, d: 0.16, type: 'square', v: 0.16 }]); },
  shoot: () => play([{ f: 700, f2: 300, d: 0.07, type: 'triangle', v: 0.07 }]),
  tower: () => { noise(0.35, 0.3, 120); play([{ f: 90, f2: 40, d: 0.4, type: 'sawtooth', v: 0.18 }]); },
  spell: () => play([{ f: 440, f2: 880, d: 0.25, type: 'sine', v: 0.16 }]),
  heal: () => play([{ f: 660, d: 0.12, type: 'sine', v: 0.14 }, { f: 880, d: 0.2, type: 'sine', v: 0.14, at: 0.1 }]),
  zap: () => { noise(0.18, 0.3, 1500); play([{ f: 1200, f2: 200, d: 0.2, type: 'sawtooth', v: 0.14 }]); },
  win: () => play([{ f: 523, d: 0.14, type: 'triangle' }, { f: 659, d: 0.14, type: 'triangle', at: 0.13 }, { f: 784, d: 0.14, type: 'triangle', at: 0.26 }, { f: 1047, d: 0.5, type: 'triangle', at: 0.4 }]),
  lose: () => play([{ f: 392, d: 0.22, type: 'triangle' }, { f: 330, d: 0.22, type: 'triangle', at: 0.2 }, { f: 262, d: 0.5, type: 'triangle', at: 0.4 }]),
  tick: () => play([{ f: 900, d: 0.03, type: 'square', v: 0.05 }]),
  star: () => play([{ f: 880, f2: 1320, d: 0.2, type: 'triangle', v: 0.16 }]),
  clear: () => { noise(0.11, 0.16, 420); play([{ f: 260, f2: 520, d: 0.16, type: 'triangle', v: 0.11 }]); },
  buildComplete: () => play([{ f: 392, d: 0.08, type: 'triangle', v: 0.14 }, { f: 587, d: 0.1, type: 'triangle', v: 0.14, at: 0.08 }, { f: 784, d: 0.18, type: 'triangle', v: 0.16, at: 0.16 }]),
  collect: () => play([{ f: 660, f2: 990, d: 0.1, type: 'sine', v: 0.12 }, { f: 990, f2: 1480, d: 0.14, type: 'triangle', v: 0.13, at: 0.07 }]),
  trainingComplete: () => play([{ f: 392, d: 0.1, type: 'triangle', v: 0.12 }, { f: 523, d: 0.1, type: 'triangle', v: 0.14, at: 0.09 }, { f: 659, d: 0.14, type: 'triangle', v: 0.15, at: 0.18 }, { f: 880, d: 0.24, type: 'sine', v: 0.16, at: 0.29 }]),
};

/** Ses çal. Aynı efekt 40 ms içinde tekrar çalınmaz (kalabalık savaşta patlamayı önler). */
export function sfx(name: Sfx): void {
  if (!getSave().settings.sound) return;
  const t = performance.now();
  if ((last[name] ?? 0) > t - 40) return;
  last[name] = t;
  try { BANK[name](); } catch { /* ses hatası oyunu durdurmaz */ }
}
export function haptic(ms: number | number[] = 12): void {
  if (!getSave().settings.vibrate) return;
  try { navigator.vibrate?.(ms); } catch { /* destek yok */ }
}
