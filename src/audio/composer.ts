import { hash, rngFrom } from './dsp.ts';
import type { Voice } from './voices.ts';

export interface Note {
  voice: Voice;
  midi: number;
  beat: number;
  vel: number;
  /** Passing tones that only appear when the kiln is hot. */
  move?: true;
}

const SECTION_BARS = 12;
const PHRASE_BARS = 4;
const ROOTS = [57, 59, 60, 62, 64, 67];
const PENTA = [0, 2, 4, 7, 9];
const RAISED_FOURTH = [0, 2, 4, 6, 7, 9];
const STEPS = [-2, -1, -1, 0, 1, 1, 2];
const RHYTHMS: readonly (readonly number[])[] = [
  [0, 1, 2, 3], [0, 1.5, 2], [0, 2.5], [0, 1, 2.5, 3], [1, 2], [0, 2],
];

const pick = <T>(rng: () => number, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;

/** Section keys change every 12 bars (about 38 s at 76 bpm). A third of them lift the fourth. */
export function keyOf(seed: number, section: number) {
  const rng = rngFrom(hash(seed, section, 7));
  const root = pick(rng, ROOTS);
  const scale = rng() < 0.33 ? RAISED_FOURTH : PENTA;
  return { root, scale };
}

/** Scale degree k: five or six steps per octave, so k runs up through the octaves. */
const degree = (scale: readonly number[], k: number) =>
  scale[k % scale.length]! + 12 * Math.floor(k / scale.length);

/** A pure function of seed and bar: the same inputs always give the same notes. */
export function composeBar(seed: number, bar: number, heat: number): Note[] {
  const { root, scale } = keyOf(seed, Math.floor(bar / SECTION_BARS));
  const top = 2 * scale.length - 1;
  const phrase = Math.floor(bar / PHRASE_BARS);
  const pos = bar % PHRASE_BARS;
  const phraseRng = rngFrom(hash(seed, phrase, 11));
  const anchors = Array.from({ length: PHRASE_BARS }, () => Math.floor(phraseRng() * (scale.length + 2)));
  const rng = rngFrom(hash(seed, bar, 1));
  const cadence = pos === PHRASE_BARS - 1;
  const notes: Note[] = [];

  const padMidi = root - 12 + pick(rng, [0, 7, 9]);
  notes.push({ voice: 'pad', midi: padMidi, beat: 0, vel: 0.22 });

  if (rng() >= (cadence ? 0.35 : 0.12)) {
    const rhythm = pick(rng, RHYTHMS);
    let k = anchors[pos]!;
    rhythm.forEach((beat, i) => {
      if (i > 0) k = Math.min(top, Math.max(0, k + pick(rng, STEPS)));
      const last = cadence && i === rhythm.length - 1;
      if (last) k = 0;
      notes.push({
        voice: rng() < 0.7 ? 'pluck' : 'marimba',
        midi: root + degree(scale, k),
        beat,
        vel: 0.3 + 0.15 * rng(),
      });
    });
  }

  if (heat > 0) {
    for (const beat of [0, 2]) notes.push({ voice: 'pulse', midi: root - 12, beat, vel: 0.5 * heat });
  }

  if (heat >= 0.5) {
    const moves = rngFrom(hash(seed, bar, 2));
    for (const beat of [0.5, 1.5, 2.5, 3.5]) {
      if (moves() < 0.5) {
        const k = Math.floor(moves() * (top + 1));
        notes.push({ voice: 'marimba', midi: root + degree(scale, k), beat, vel: 0.1 + 0.1 * heat, move: true });
      }
    }
  }
  return notes;
}
