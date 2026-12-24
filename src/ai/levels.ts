import type { Game } from '../engine/game.ts';
import type { Rng } from '../engine/rng.ts';
import { judge } from './net.ts';
import { rank } from './policy.ts';
import { search, type Budget, type Thought } from './search.ts';

export const LEVELS = ['apprentice', 'journeyman', 'master', 'elder'] as const;
export type Level = (typeof LEVELS)[number];
/** The coach never sits at the table. It gives hints and goes over finished games. */
export type Mind = Level | 'coach';

/**
 * The first two only look one turn ahead, and `slip` is how big their mistakes are.
 * The numbers were set by letting the levels play each other, so every step up is about as high as the last.
 */
const SKILL: Record<Mind, { readonly slip: number } | Budget> = {
  apprentice: { slip: 0.09 },
  journeyman: { slip: 0.026 },
  master: { rounds: 24, millis: 500 },
  elder: { rounds: 3000, millis: 1500 },
  coach: { rounds: 150, millis: 500 },
};

export function consider(game: Game, mind: Mind, w: Float32Array, rng: Rng): Thought {
  const skill = SKILL[mind];
  return 'rounds' in skill ? search(game, w, rng, skill) : glance(game, w, rng, skill.slip);
}

/** Looks one turn ahead. With a slip, each move is picked about as often as its value deserves (Gumbel noise). */
export function glance(game: Game, w: Float32Array, rng: Rng, slip: number): Thought {
  const ranked = rank(game, w, rng, 2);
  const noisy = ranked.map(({ move, win }) => ({ move, score: win - slip * Math.log(-Math.log(rng.next() || 0.5)) }));
  const win = new Float64Array(game.players.length);
  judge(game, w, win);
  return { move: noisy.reduce((a, b) => (b.score > a.score ? b : a)).move, win: Array.from(win), ranked };
}
