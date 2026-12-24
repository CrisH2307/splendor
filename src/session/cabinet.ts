import { SKETCHES } from '../engine/content.ts';

/** A finished pot in one word, to be remembered by the browser: its sketch, and how much gold went into it. */
export const wordOf = (sketch: number, seams: number): string => `${sketch}+${seams}`;

/** Adds words to those that are remembered. One that comes again counts as new and moves to the end. */
export const withWords = (words: Iterable<string>, more: readonly string[]): ReadonlySet<string> =>
  new Set([...[...words].filter((word) => !more.includes(word)), ...more]);

/** The gold in every pot that ever came home, by sketch, the newest last. Of two alike, the one with more gold stands in front. */
export function cabinetOf(words: Iterable<string>): ReadonlyMap<number, number> {
  const pots = new Map<number, number>();
  for (const word of words) {
    const [, sketch, seams] = (/^(\d{1,3})\+(\d{1,2})$/.exec(word) ?? []).map(Number);
    if (sketch === undefined || sketch >= SKETCHES.length) continue;
    const most = Math.max(seams!, pots.get(sketch) ?? 0);
    pots.delete(sketch);
    pots.set(sketch, most);
  }
  return pots;
}

/** What stands on the shelf of one glaze: from the plainest clay to the finest, and every form once in five. */
export const shelfOf = (glaze: number): number[] => SKETCHES.flatMap((sketch, id) => (sketch.glaze === glaze ? [id] : []))
  .sort((a, b) => Math.floor(a / 25) - Math.floor(b / 25) || SKETCHES[a]!.form - SKETCHES[b]!.form);
