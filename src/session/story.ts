import { chances } from '../ai/client.ts';
import type { Game } from '../engine/game.ts';

/** One move that swung the game. `at` is the number of the move, counted from 0. */
export interface Swing {
  readonly at: number;
  readonly seat: number;
  /** The winner's chance before and after the move. */
  readonly before: number;
  readonly after: number;
}

/** Smaller changes are the normal ups and downs of a turn. */
const LEAST = 0.05;

/** Every seat's chance to win at every position of a game, from the deal to the end. */
export const winLines = (frames: readonly Game[]): (readonly number[])[] => frames.map(chances);

/** The moves that changed the winner's chances most, at most `count` of them, in the order they were played. */
export function swings(frames: readonly Game[], lines: readonly (readonly number[])[], count = 3): Swing[] {
  const winners = frames.at(-1)!.winners;
  if (winners.length !== 1) return [];
  const winner = winners[0]!;
  const all = frames.slice(1).map((_, at) => ({ at, seat: frames[at]!.seat, before: lines[at]![winner]!, after: lines[at + 1]![winner]! }));
  const chosen: Swing[] = [];
  for (const swing of all.sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))) {
    if (chosen.length === count || Math.abs(swing.after - swing.before) < LEAST) break;
    // Two halves of one moment are one moment.
    if (chosen.every(({ at }) => Math.abs(at - swing.at) >= frames[0]!.players.length)) chosen.push(swing);
  }
  return chosen.sort((a, b) => a.at - b.at);
}
