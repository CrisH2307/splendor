import type { Game } from '../engine/game.ts';
import type { Rng } from '../engine/rng.ts';
import { judge } from './net.ts';
import { rank } from './policy.ts';
import { search, type Budget, type Thought } from './search.ts';

export const LEVELS = ['apprentice', 'journeyman', 'master', 'elder'] as const;
export type Level = (typeof LEVELS)[number];

/** The first two only look one turn ahead, and `slip` is how big their mistakes are. */
const SKILL: Record<Level, { readonly slip: number } | Budget> = {
  apprentice: { slip: 0.09 },
  journeyman: { slip: 0.02 },
  master: { rounds: 150, millis: 500 },
  elder: { rounds: 3000, millis: 1500 },
};

export function consider(game: Game, level: Level, w: Float32Array, rng: Rng): Thought {
  const skill = SKILL[level];
  if ('rounds' in skill) return search(game, w, rng, skill);
  const ranked = rank(game, w, rng, 2);
  // Gumbel noise: picks each move about as often as its value deserves.
  const noisy = ranked.map(({ move, win }) => ({ move, score: win - skill.slip * Math.log(-Math.log(rng.next() || 0.5)) }));
  const win = new Float64Array(game.players.length);
  judge(game, w, win);
  return { move: noisy.reduce((a, b) => (b.score > a.score ? b : a)).move, win: Array.from(win), ranked };
}
