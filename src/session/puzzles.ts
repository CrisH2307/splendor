import { legalMoves, type Game } from '../engine/game.ts';
import { decode, states } from './code.ts';
import type { Puzzle } from './puzzles.data.ts';
import { PERSON, type Seat, type Session } from './session.ts';

/** A name that stays when puzzles are added or sorted anew: the seats and the seed of its game. */
export const idOf = ({ code }: Puzzle): string => code.slice(0, 8);

/** The puzzle as a game. The potter whose turn it is sits at this screen, and the strongest rivals follow in the order of `names`. */
export function puzzleSession({ code }: Puzzle, names: readonly string[]): Session {
  const record = decode(code);
  const { seats, seed, moves } = record;
  const me = states(record).at(-1)!.seat;
  return {
    seats: Array.from({ length: seats }, (_, seat): Seat =>
      (seat === me ? PERSON : { kind: 'computer', level: 'elder', name: names[(seat - me + seats) % seats - 1]! })),
    seed,
    moves,
  };
}

export const answerTo = ({ chances }: Puzzle, game: Game): number => legalMoves(game)[chances.indexOf(Math.max(...chances))]!;

/** The chance to win after this move, and the most that any other move gives, in percent. */
export function judged({ chances }: Puzzle, game: Game, move: number): { mine: number; other: number } {
  const at = legalMoves(game).indexOf(move);
  return { mine: chances[at]!, other: Math.max(...chances.filter((_, i) => i !== at)) };
}

/** The first puzzle from this number on that is not solved yet, or simply the next one when all of them are. */
export function nextPuzzle(puzzles: readonly Puzzle[], from: number, solved: ReadonlySet<string>): number {
  const round = puzzles.map((_, i) => (from + i) % puzzles.length);
  return round.find((i) => !solved.has(idOf(puzzles[i]!))) ?? round[0]!;
}
