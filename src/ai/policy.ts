import { clone, legalMoves, step, type Game } from '../engine/game.ts';
import type { Rng } from '../engine/rng.ts';
import { judge } from './net.ts';

export interface Choice {
  readonly move: number;
  /** Chance to win for the seat that moves. */
  readonly win: number;
}

const chances = new Float64Array(4);

/** Plays a move on a copy whose hidden draws are replaced first, so nobody can peek. */
export function imagine(game: Game, move: number, rng: Rng): Game {
  const next = clone(game);
  next.rng = Math.floor(rng.next() * 4294967296);
  step(next, move);
  return next;
}

/** Gives back extra dabs one at a time, each time the one that hurts least. */
export function settle(game: Game, w: Float32Array, rng: Rng): Game {
  let now = game;
  while (now.phase === 'return') {
    const seat = now.seat;
    let best = -1;
    let kept = now;
    for (const move of legalMoves(now)) {
      const next = imagine(now, move, rng);
      judge(next, w, chances);
      if (chances[seat]! > best) {
        best = chances[seat]!;
        kept = next;
      }
    }
    now = kept;
  }
  return now;
}

/** Looks one turn ahead and sorts the legal moves, best first. */
export function rank(game: Game, w: Float32Array, rng: Rng, samples = 1): Choice[] {
  const seat = game.seat;
  return legalMoves(game)
    .map((move) => {
      let win = 0;
      for (let i = 0; i < samples; i++) {
        judge(settle(imagine(game, move, rng), w, rng), w, chances);
        win += chances[seat]!;
      }
      return { move, win: win / samples };
    })
    .sort((a, b) => b.win - a.win);
}
