import { redeal, type Game } from '../engine/game.ts';
import type { Rng } from '../engine/rng.ts';
import { judge } from './net.ts';
import { rank, slipping } from './policy.ts';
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
  apprentice: { slip: 0.16 },
  journeyman: { slip: 0.042 },
  master: { rounds: 24, millis: 500 },
  elder: { rounds: 3000, millis: 1500 },
  coach: { rounds: 150, millis: 500 },
};

export function consider(game: Game, mind: Mind, w: Float32Array, rng: Rng): Thought {
  const skill = SKILL[mind];
  return 'rounds' in skill ? search(game, w, rng, skill) : glance(game, w, rng, skill.slip);
}

/** Looks one turn ahead and makes mistakes of about this size. */
export function glance(game: Game, w: Float32Array, rng: Rng, slip: number): Thought {
  const ranked = rank(game, w, rng, 2);
  const win = new Float64Array(game.players.length);
  judge(redeal(game, game.seat, game.turn), w, win);
  return { move: slipping(ranked, slip, rng), win: Array.from(win), ranked };
}
