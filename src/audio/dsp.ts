export type Rng = () => number;

export function rngFrom(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) h = Math.imul(h ^ (p | 0), 0x01000193);
  return (h ^ (h >>> 16)) >>> 0;
}

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export const exp = (t: number, tau: number) => Math.exp(-t / tau);

export function osc(
  sr: number, seconds: number, freq: (t: number) => number, amp: (t: number) => number,
): Float32Array {
  const out = new Float32Array(Math.ceil(sr * seconds));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    out[i] = amp(t) * Math.sin(phase);
    phase += (2 * Math.PI * freq(t)) / sr;
  }
  return out;
}

export function noise(sr: number, seconds: number, rng: Rng): Float32Array {
  const out = new Float32Array(Math.ceil(sr * seconds));
  for (let i = 0; i < out.length; i++) out[i] = rng() * 2 - 1;
  return out;
}

export function lowpass(x: Float32Array, sr: number, cutoff: (t: number) => number): Float32Array {
  const out = new Float32Array(x.length);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    const a = 1 - Math.exp((-2 * Math.PI * cutoff(i / sr)) / sr);
    y += a * (x[i]! - y);
    out[i] = y;
  }
  return out;
}

export function highpass(x: Float32Array, sr: number, cutoff: (t: number) => number): Float32Array {
  const low = lowpass(x, sr, cutoff);
  return x.map((v, i) => v - low[i]!);
}

export function envelope(x: Float32Array, sr: number, f: (t: number) => number): Float32Array {
  return x.map((v, i) => v * f(i / sr));
}

/** Adds `src` into `out` starting `at` seconds in. */
export function place(out: Float32Array, src: Float32Array, sr: number, at: number, gain: number): void {
  const start = Math.round(at * sr);
  for (let i = 0; i < src.length && start + i < out.length; i++) out[start + i]! += src[i]! * gain;
}

/** Sum of decaying partials: [frequency ratio, amplitude, decay in seconds]. */
export function modal(
  sr: number, freq: number, seconds: number, modes: readonly (readonly [number, number, number])[],
): Float32Array {
  const out = new Float32Array(Math.ceil(sr * seconds));
  for (const [ratio, amp, decay] of modes) {
    place(out, osc(sr, seconds, () => freq * ratio, (t) => amp * exp(t, decay)), sr, 0, 1);
  }
  return out;
}
