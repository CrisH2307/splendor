import { envelope, exp, highpass, hz, lowpass, modal, noise, osc, place, type Rng } from './dsp.ts';
import { voice, type Voice } from './voices.ts';

export type Sound =
  | 'tap' | 'gather' | 'return' | 'pin' | 'load' | 'gold' | 'turn' | 'deny'
  | 'kiln-shut' | 'kiln-roar' | 'kiln-open' | 'pot-home' | 'visit' | 'win' | 'lose';

type Recipe = (sr: number, rng: Rng) => Float32Array;

const canvas = (sr: number, seconds: number) => new Float32Array(Math.ceil(sr * seconds));
const jitter = (rng: Rng, spread: number) => 1 + (rng() * 2 - 1) * spread;
const swoosh = (sr: number, rng: Rng, seconds: number, from: number, to: number) => {
  const band = highpass(noise(sr, seconds, rng), sr, () => 300);
  const sweep = lowpass(band, sr, (t) => from + (to - from) * Math.min(1, t / seconds));
  return envelope(sweep, sr, (t) => Math.min(1, t / 0.05) * exp(t, 0.1));
};
const clink = (sr: number, rng: Rng) => modal(sr, 2800 * jitter(rng, 0.03), 0.35, [[1, 0.6, 0.08], [1.59, 0.3, 0.05], [2.73, 0.2, 0.03]]);
const bell = (sr: number, f: number, seconds: number) => modal(sr, f, seconds, [[1, 1, 0.55], [2.76, 0.4, 0.22], [5.4, 0.15, 0.09]]);

const PHRASE_SECONDS = 2.6;
/** The phrase on the music's own instruments; `soft` plays it quieter and leaves the last tone open. */
function phrase(sr: number, rng: Rng, soft: boolean): Float32Array {
  const out = canvas(sr, PHRASE_SECONDS);
  const level = soft ? 0.55 : 1;
  const notes: [Voice, number, number, number][] = [
    ['marimba', 62, 0, 0.5], ['marimba', 66, 0.25, 0.5], ['pluck', 69, 0.5, 0.6],
    ['marimba', soft ? 66 : 74, 0.75, 0.5], ['pluck', 62, 0.75, 0.45],
  ];
  for (const [name, midi, at, vel] of notes) {
    place(out, voice(name, sr, midi, PHRASE_SECONDS - at, rng), sr, at, vel * level);
  }
  place(out, voice('pad', sr, 50, PHRASE_SECONDS, rng), sr, 0, 0.3 * level);
  return out;
}

const RECIPES: Record<Sound, Recipe> = {
  tap: (sr, rng) => {
    const out = canvas(sr, 0.12);
    place(out, modal(sr, 260 * jitter(rng, 0.03), 0.1, [[1, 1, 0.02], [2.3, 0.4, 0.01]]), sr, 0, 0.8);
    place(out, highpass(envelope(noise(sr, 0.01, rng), sr, (t) => exp(t, 0.003)), sr, () => 1800), sr, 0, 0.5);
    return out;
  },
  gather: (sr, rng) => {
    const out = canvas(sr, 0.45);
    place(out, swoosh(sr, rng, 0.22, 900, 2400), sr, 0, 0.5);
    place(out, clink(sr, rng), sr, 0.14, 0.35);
    return out;
  },
  return: (sr, rng) => {
    const out = canvas(sr, 0.4);
    place(out, swoosh(sr, rng, 0.2, 2000, 600), sr, 0, 0.45);
    place(out, clink(sr, rng), sr, 0.2, 0.2);
    return out;
  },
  pin: (sr, rng) => {
    const out = canvas(sr, 0.45);
    place(out, highpass(envelope(noise(sr, 0.012, rng), sr, (t) => exp(t, 0.003)), sr, () => 2000), sr, 0, 0.6);
    place(out, modal(sr, 190 * jitter(rng, 0.03), 0.1, [[1, 1, 0.025], [1.6, 0.3, 0.015]]), sr, 0, 0.7);
    place(out, modal(sr, 3900 * jitter(rng, 0.03), 0.35, [[1, 0.15, 0.12], [1.5, 0.1, 0.08], [2, 0.05, 0.06]]), sr, 0.05, 0.5);
    return out;
  },
  load: (sr, rng) => {
    const out = canvas(sr, 0.25);
    const thud = osc(sr, 0.18, (t) => 70 + 80 * exp(t, 0.03), (t) => exp(t, 0.05));
    place(out, thud, sr, 0, 0.9 * jitter(rng, 0.1));
    place(out, swoosh(sr, rng, 0.05, 1500, 500), sr, 0, 0.4);
    return out;
  },
  gold: (sr, rng) => {
    const out = RECIPES.load(sr, rng);
    place(out, modal(sr, 3900 * jitter(rng, 0.03), 0.3, [[1, 0.15, 0.12], [1.5, 0.1, 0.08]]), sr, 0.1, 0.5);
    return out;
  },
  turn: (sr, rng) => {
    const out = canvas(sr, 0.2);
    place(out, modal(sr, 420 * jitter(rng, 0.03), 0.18, [[1, 1, 0.035], [2.07, 0.35, 0.02]]), sr, 0, 0.7);
    return out;
  },
  deny: (sr, rng) => {
    const out = canvas(sr, 0.15);
    const f = 120 * jitter(rng, 0.03);
    place(out, osc(sr, 0.09, (t) => f - (40 * t) / 0.09, (t) => exp(t, 0.03)), sr, 0, 0.8);
    place(out, lowpass(envelope(noise(sr, 0.03, rng), sr, (t) => exp(t, 0.01)), sr, () => 350), sr, 0, 0.3);
    return out;
  },
  'kiln-shut': (sr, rng) => {
    const out = canvas(sr, 0.5);
    place(out, osc(sr, 0.4, (t) => 60 - 22 * Math.min(1, t / 0.4), (t) => exp(t, 0.15)), sr, 0, 1);
    place(out, lowpass(envelope(noise(sr, 0.25, rng), sr, (t) => exp(t, 0.05)), sr, () => 300), sr, 0, 0.5);
    place(out, modal(sr, 1300, 0.06, [[1, 0.5, 0.01]]), sr, 0.12, 0.3);
    return out;
  },
  'kiln-roar': (sr, rng) => {
    const seconds = 2.5;
    const out = canvas(sr, seconds);
    const body = lowpass(noise(sr, seconds, rng), sr, (t) => 700 + 200 * Math.sin(2 * Math.PI * 0.4 * t));
    const hiss = highpass(lowpass(noise(sr, seconds, rng), sr, () => 4000), sr, () => 1500);
    const swell = (t: number) => Math.min(1, Math.max(0, t / 1.4)) * (1 - 0.3 * Math.min(1, Math.max(0, (t - 1.8) / 0.7)));
    const flutter = (t: number) => 1 + 0.18 * Math.sin(2 * Math.PI * 6.5 * t) + 0.1 * Math.sin(2 * Math.PI * 11.3 * t + 1);
    for (let i = 0; i < out.length; i++) {
      const t = i / sr;
      out[i] = (body[i]! * 0.9 + hiss[i]! * 0.04) * swell(t) * flutter(t);
      if (rng() < 0.0025) out[i]! += (rng() * 2 - 1) * 0.5;
    }
    return out;
  },
  'kiln-open': (sr, rng) => {
    const out = canvas(sr, 1.1);
    place(out, swoosh(sr, rng, 0.35, 1200, 2600), sr, 0, 0.35);
    place(out, lowpass(envelope(noise(sr, 0.7, rng), sr, (t) => exp(t, 0.35)), sr, (t) => 500 - 300 * Math.min(1, t / 0.7)), sr, 0.3, 0.25);
    return out;
  },
  'pot-home': (sr, rng) => {
    const out = canvas(sr, 1);
    const base = hz(62 + 2 * Math.floor(rng() * 6)) * jitter(rng, 0.02);
    place(out, modal(sr, base, 1, [[1, 1, 0.45], [2.76, 0.35, 0.2], [5.4, 0.12, 0.08]]), sr, 0, 0.45);
    return out;
  },
  visit: (sr, rng) => {
    const out = canvas(sr, 1.6);
    const f = hz(76) * jitter(rng, 0.02);
    place(out, bell(sr, f, 1.4), sr, 0, 0.5);
    place(out, bell(sr, f * 0.75, 1.2), sr, 0.42, 0.4);
    return out;
  },
  win: (sr, rng) => phrase(sr, rng, false),
  lose: (sr, rng) => phrase(sr, rng, true),
};

/** Loudness of each effect in dBFS (RMS). The bench sets these so they sit within a few dB of each other. */
const LOUDNESS: Record<Sound, number> = {
  tap: -22, gather: -22, return: -22, pin: -22, load: -22, gold: -22, turn: -22, deny: -22,
  'kiln-shut': -22, 'kiln-roar': -20, 'kiln-open': -22, 'pot-home': -22, visit: -22, win: -17, lose: -20,
};

/** Renders one effect at the given sample rate. Every call differs a little in pitch and level. */
export function renderSound(sound: Sound, sr: number, rng: Rng): Float32Array {
  const raw = RECIPES[sound](sr, rng);
  const power = raw.reduce((sum, v) => sum + v * v, 0) / raw.length;
  if (power === 0) return raw;
  const gain = 10 ** (LOUDNESS[sound] / 20) / Math.sqrt(power);
  return raw.map((v) => Math.max(-0.85, Math.min(0.85, v * gain)));
}
