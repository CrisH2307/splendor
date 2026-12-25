import type { Level } from '../ai/levels.ts';
import type { Seat } from './session.ts';

/**
 * The rivals of a quick game, from easy to hard. After a win the next ones come, after a loss the ones before.
 * One up and one down like this, whoever stands between the two ends soon wins about every second game.
 */
export const LADDER: readonly (readonly Level[])[] = [
  ['apprentice'],
  ['apprentice', 'apprentice'],
  ['journeyman', 'apprentice'],
  ['journeyman', 'journeyman'],
  ['master', 'journeyman'],
  ['master', 'master'],
  ['elder', 'master'],
  ['elder', 'elder'],
];

/** The first game, where the tips say enough. */
export const FIRST = 1;

/** The rung somebody stands on, from what the browser remembers. */
export const rungOf = (remembered: string | null): number => (/^\d$/.test(remembered ?? '') && LADDER[Number(remembered)] ? Number(remembered) : FIRST);

/** The rung after a game that ended, or null if the rivals were not those of this rung. Such a game does not count. */
export function climb(rung: number, seats: readonly Seat[], winners: readonly number[]): number | null {
  const levels = seats.map((seat) => (seat.kind === 'computer' ? seat.level : 'person'));
  if (String(levels) !== String(['person', ...LADDER[rung]!])) return null;
  return Math.min(Math.max(rung + (winners.includes(0) ? 1 : -1), 0), LADDER.length - 1);
}
