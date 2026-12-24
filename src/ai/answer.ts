import type { Game } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { explain } from './coach.ts';
import { consider, type Mind } from './levels.ts';
import type { Thought } from './search.ts';

/** What the page asks: what to do, or what a move is good for. */
export type Question =
  | { readonly game: Game; readonly mind: Mind; readonly seed: number }
  | { readonly game: Game; readonly move: number; readonly names: readonly string[]; readonly instead?: number };

export const answer = (question: Question, w: Float32Array): Thought | string => ('mind' in question
  ? consider(question.game, question.mind, w, new Rng(question.seed))
  : explain(question.game, question.move, question.names, w, question.instead));
