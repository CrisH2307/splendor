import type { Game } from '../engine/game.ts';
import { INPUTS, describe } from './features.ts';

/** One hidden layer, a multiple of four. Every seat is scored by the same weights, then the scores compete. */
export const HIDDEN = 40;
export const WEIGHTS = INPUTS * HIDDEN + HIDDEN + HIDDEN + 1;

const BIAS = INPUTS * HIDDEN;
const OUT = BIAS + HIDDEN;

const rows = new Float32Array(INPUTS * 4);

/** Score of one row. `hidden` receives the activations, which training needs. */
export function score(w: Float32Array, x: Float32Array, at: number, hidden?: Float32Array, to = 0): number {
  let sum = w[OUT + HIDDEN]!;
  // Four units at a time, because then no addition has to wait for the one before it. That saves a third of the time.
  for (let h = 0; h < HIDDEN; h += 4) {
    const ra = h * INPUTS, rb = ra + INPUTS, rc = rb + INPUTS, rd = rc + INPUTS;
    let a = w[BIAS + h]!, b = w[BIAS + h + 1]!, c = w[BIAS + h + 2]!, d = w[BIAS + h + 3]!;
    for (let i = 0; i < INPUTS; i++) {
      const input = x[at + i]!;
      a += w[ra + i]! * input;
      b += w[rb + i]! * input;
      c += w[rc + i]! * input;
      d += w[rd + i]! * input;
    }
    if (a < 0) a *= 0.05;
    if (b < 0) b *= 0.05;
    if (c < 0) c *= 0.05;
    if (d < 0) d *= 0.05;
    if (hidden) hidden.set([a, b, c, d], to + h);
    sum += a * w[OUT + h]! + b * w[OUT + h + 1]! + c * w[OUT + h + 2]! + d * w[OUT + h + 3]!;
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
    for (let i = 0; i < n; i++) out[i] = game.winners.includes(i) ? 1 / game.winners.length : 0;
    return;
  }
  for (let i = 0; i < n; i++) {
    describe(game, i, rows, i * INPUTS);
    out[i] = score(w, rows, i * INPUTS);
  }
  softmax(out, n);
}
