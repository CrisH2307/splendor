import type { Game } from '../engine/game.ts';
import { answer, type Question } from './answer.ts';
import type { Mind } from './levels.ts';
import { judge } from './net.ts';
import type { Thought } from './search.ts';
import { loadWeights } from './weights.ts';

/** Never looks at the hidden draws. Rejects with an AbortError when cancelled. */
export interface Thinker { think(game: Game, mind: Mind, signal?: AbortSignal): Promise<Thought> }

const w = loadWeights();

/** Each seat's chance to win, at a glance. Quick enough to call for every move of a finished game. */
export function chances(game: Game): number[] {
  const win = new Float64Array(game.players.length);
  judge(game, w, win);
  return Array.from(win);
}

/** Every question gets its own worker: the page never stutters, and a thought can be dropped at any moment. */
async function ask(question: Question, signal?: AbortSignal): Promise<Thought> {
  signal?.throwIfAborted();
  // Some browsers refuse workers. A short stutter is better than a rival who never moves.
  const here = () => answer(question, w);
  let worker: Worker;
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return here();
  }
  try {
    return await new Promise<Thought>((done, fail) => {
      signal?.addEventListener('abort', () => fail(signal.reason), { once: true });
      worker.onmessage = ({ data }: MessageEvent<Thought>) => done(data);
      worker.onerror = () => done(here());
      worker.postMessage(question);
    });
  } finally {
    worker.terminate();
  }
}

export const thinker: Thinker = {
  think: (game, mind, signal) => ask({ game, mind, seed: Math.floor(Math.random() * 4294967296) }, signal),
};
