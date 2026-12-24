import type { Game } from '../engine/game.ts';
import { INPUTS, describe } from './features.ts';

/** One hidden layer. Every seat is scored by the same weights, then the scores compete. */
export const HIDDEN = 40;
export const WEIGHTS = INPUTS * HIDDEN + HIDDEN + HIDDEN + 1;

const BIAS = INPUTS * HIDDEN;
const OUT = BIAS + HIDDEN;

const rows = new Float32Array(INPUTS * 4);

/** Score of one row. `hidden` receives the activations, which training needs. */
export function score(w: Float32Array, x: Float32Array, at: number, hidden?: Float32Array, to = 0): number {
  let sum = w[OUT + HIDDEN]!;
  for (let h = 0; h < HIDDEN; h++) {
    let a = w[BIAS + h]!;
    const row = h * INPUTS;
    for (let i = 0; i < INPUTS; i++) a += w[row + i]! * x[at + i]!;
    const y = a > 0 ? a : a * 0.05;
    if (hidden) hidden[to + h] = y;
    sum += y * w[OUT + h]!;
  }
  return sum;
}

/** Adds the gradient of one row's score, times `scale`, to `grad`. */
export function backward(w: Float32Array, x: Float32Array, at: number, hidden: Float32Array, to: number, scale: number, grad: Float32Array): void {
  grad[OUT + HIDDEN]! += scale;
  for (let h = 0; h < HIDDEN; h++) {
    const y = hidden[to + h]!;
    grad[OUT + h]! += scale * y;
    const slope = scale * w[OUT + h]! * (y > 0 ? 1 : 0.05);
    grad[BIAS + h]! += slope;
    const row = h * INPUTS;
    for (let i = 0; i < INPUTS; i++) grad[row + i]! += slope * x[at + i]!;
  }
}

/** Turns scores into chances that add up to one, in place. */
export function softmax(values: Float64Array, n: number): void {
  let top = -Infinity;
  for (let i = 0; i < n; i++) if (values[i]! > top) top = values[i]!;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i] = Math.exp(values[i]! - top);
  for (let i = 0; i < n; i++) values[i]! /= sum;
}

/** Each seat's chance to win this position, written to `out`. */
export function judge(game: Game, w: Float32Array, out: Float64Array): void {
  const n = game.players.length;
  if (game.phase === 'over') {
    for (let i = 0; i < n; i++) out[i] = i === game.winner ? 1 : 0;
    return;
  }
  for (let i = 0; i < n; i++) {
    describe(game, i, rows, i * INPUTS);
    out[i] = score(w, rows, i * INPUTS);
  }
  softmax(out, n);
}
