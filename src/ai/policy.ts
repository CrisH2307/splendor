import { legalMoves, redeal, step, type Game } from '../engine/game.ts';
import { MAKE, RESERVE } from '../engine/moves.ts';
import type { Rng } from '../engine/rng.ts';
import { judge } from './net.ts';

export interface Choice {
  readonly move: number;
  /** Chance to win for the seat that moves. */
  readonly win: number;
}

const chances = new Float64Array(4);

/** Plays a move on a copy in which everything hidden from the potter who moves is dealt again, so nobody can peek. */
export function imagine(game: Game, move: number, rng: Rng): Game {
  const next = redeal(game, game.seat, Math.floor(rng.next() * 4294967296));
  step(next, move);
  return next;
}

/** Looks one turn ahead and sorts the legal moves, best first. */
export function rank(game: Game, w: Float32Array, rng: Rng, samples = 1): Choice[] {
  const seat = game.seat;
  return legalMoves(game)
    .map((move) => {
      let win = 0;
      for (let i = 0; i < samples; i++) {
        judge(imagine(game, move, rng), w, chances);
        win += chances[seat]!;
      }
      return { move, win: win / samples };
    })
    .sort((a, b) => b.win - a.win);
}

/**
 * With a slip, each move is picked about as often as its value deserves (Gumbel noise). Reserving is misjudged as a
 * whole: at the start half of all legal moves reserve, and who errs on each of them alone hoards sketches and gold.
 */
export function slipping(ranked: readonly Choice[], slip: number, rng: Rng): number {
  const error = () => -slip * Math.log(-Math.log(rng.next() || 0.5));
  const onReserving = error();
  return ranked
    .map(({ move, win }) => ({ move, score: win + (move >= RESERVE && move < MAKE ? onReserving : error()) }))
    .reduce((a, b) => (b.score > a.score ? b : a)).move;
}
