import { composeBar } from './composer.ts';
import { rngFrom } from './dsp.ts';
import { playBuffer, toBuffer } from './output.ts';
import { voice, type Voice } from './voices.ts';

const BEAT = 60 / 76;
export const BAR = 4 * BEAT;
/** Music sits about 12 dB under the effects. */
const MUSIC_GAIN = 0.16;

/** Rendered length of each voice. Notes overlap and fade inside their own buffer. */
const LENGTH: Record<Voice, number> = { pluck: 1.6, marimba: 1.2, pad: 3.6, pulse: 0.6 };

export type Cache = Map<string, AudioBuffer>;

export function scheduleBar(
  ctx: BaseAudioContext, bus: AudioNode, cache: Cache, seed: number, bar: number, heat: number, when: number,
): void {
  for (const note of composeBar(seed, bar, heat)) {
    const key = `${note.voice}${note.midi}`;
    let buffer = cache.get(key);
    if (!buffer) {
      const data = voice(note.voice, ctx.sampleRate, note.midi, LENGTH[note.voice], rngFrom(note.midi));
      buffer = toBuffer(ctx, data);
      cache.set(key, buffer);
    }
    playBuffer(ctx, bus, buffer, when + note.beat * BEAT, note.vel * MUSIC_GAIN);
  }
}
