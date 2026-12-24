import { exp, hz, lowpass, modal, osc, place, type Rng } from './dsp.ts';

export type Voice = 'pluck' | 'marimba' | 'pad' | 'pulse';

/** Karplus-Strong string: a noise loop that is averaged each pass, so it rings and dulls like gut. */
export function pluck(sr: number, freq: number, seconds: number, rng: Rng): Float32Array {
  const period = Math.round(sr / freq - 0.5);
  const line = new Float32Array(period);
  for (let i = 0; i < period; i++) line[i] = rng() + rng() - 1;
  const out = new Float32Array(Math.ceil(sr * seconds));
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] = line[p]!;
    const q = p + 1 === period ? 0 : p + 1;
    line[p] = 0.994 * 0.5 * (line[p]! + line[q]!);
    p = q;
  }
  return out;
}

export function voice(name: Voice, sr: number, midi: number, seconds: number, rng: Rng): Float32Array {
  const f = hz(midi);
  switch (name) {
    case 'pluck': return pluck(sr, f, seconds, rng);
    case 'marimba': return modal(sr, f, seconds, [[1, 1, 0.3], [3.9, 0.22, 0.04], [9.1, 0.03, 0.012]]);
    case 'pad': {
      const swell = (t: number) => Math.min(1, t / 0.35) * Math.min(1, (seconds - t) / 0.6);
      const sum = osc(sr, seconds, () => f, (t) => 0.5 * swell(t));
      place(sum, osc(sr, seconds, () => f * 1.004, (t) => 0.4 * swell(t)), sr, 0, 1);
      place(sum, osc(sr, seconds, () => f * 2, (t) => 0.1 * swell(t)), sr, 0, 1);
      return lowpass(sum, sr, () => 900);
    }
    case 'pulse': return osc(sr, seconds, (t) => f + 25 * exp(t, 0.04), (t) => exp(t, 0.13));
  }
}
