import type { Game } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { consider, type Level } from './levels.ts';
import { judge } from './net.ts';
import type { Thought } from './search.ts';
import { loadWeights } from './weights.ts';

export { LEVELS, type Level } from './levels.ts';
export type { Thought } from './search.ts';

export interface Thinker {
  /** Never looks at the hidden draws. Rejects with an AbortError when cancelled. */
  think(game: Game, level: Level, signal?: AbortSignal): Promise<Thought>;
  dispose(): void;
}

const w = loadWeights();

/** Each seat's chance to win, at a glance. Quick enough to call for every move of a finished game. */
export function chances(game: Game): number[] {
  const win = new Float64Array(game.players.length);
  judge(game, w, win);
  return Array.from(win);
}

/** Every thought gets its own worker: the page never stutters, and a thought can be dropped at any moment. */
export function createThinker(): Thinker {
  const closing = new AbortController();
  return {
    async think(game, level, signal) {
      const stop = signal ? AbortSignal.any([signal, closing.signal]) : closing.signal;
      stop.throwIfAborted();
      const seed = Math.floor(Math.random() * 4294967296);
      const here = () => consider(game, level, w, new Rng(seed));
      if (typeof Worker === 'undefined') return here();
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      try {
        return await new Promise<Thought>((done, fail) => {
          stop.addEventListener('abort', () => fail(stop.reason), { once: true });
          worker.onmessage = ({ data }: MessageEvent<Thought>) => done(data);
          // Some browsers refuse workers. A short stutter is better than a rival who never moves.
          worker.onerror = () => done(here());
          worker.postMessage({ game, level, seed });
        });
      } finally {
        worker.terminate();
      }
    },
    dispose: () => closing.abort(new DOMException('The game was closed', 'AbortError')),
  };
}
