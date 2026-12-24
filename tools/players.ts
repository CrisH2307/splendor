import { LEVELS, consider, glance, type Level } from '../src/ai/levels.ts';
import { search } from '../src/ai/search.ts';
import { simpleMove } from '../src/ai/simple.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { legalMoves, type Game } from '../src/engine/game.ts';
import type { Rng } from '../src/engine/rng.ts';

export type Player = (game: Game, rng: Rng) => number;

/**
 * A level name, `random`, `simple`, `net[:<slip>]` (one turn ahead, with mistakes of that size) or
 * `search:<rounds>[:<curiosity>[:<doubt>]]`.
 */
export function player(name: string): Player {
  const w = loadWeights();
  const [kind, amount, curiosity, doubt] = name.split(':');
  if (kind === 'random') return (game, rng) => { const moves = legalMoves(game); return moves[rng.int(moves.length)]!; };
  if (kind === 'simple') return simpleMove;
  if (kind === 'net') return (game, rng) => glance(game, w, rng, Number(amount ?? 0)).move;
  if (kind === 'search') {
    const budget = { rounds: Number(amount), millis: Infinity, curiosity: curiosity ? Number(curiosity) : undefined, doubt: doubt ? Number(doubt) : undefined };
    return (game, rng) => search(game, w, rng, budget).move;
  }
  if (LEVELS.includes(kind as Level)) return (game, rng) => consider(game, kind as Level, w, rng).move;
  throw new Error(`Nobody is called ${name}`);
}
