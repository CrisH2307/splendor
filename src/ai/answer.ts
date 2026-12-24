import type { Game } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { consider, type Mind } from './levels.ts';
import type { Thought } from './search.ts';

/** What the page asks: what to do. */
export interface Question { readonly game: Game; readonly mind: Mind; readonly seed: number }

export const answer = ({ game, mind, seed }: Question, w: Float32Array): Thought => consider(game, mind, w, new Rng(seed));
