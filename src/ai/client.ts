import { clone, legalMoves, type Game } from '../engine/game.ts';
import { LOAD } from '../engine/moves.ts';

export const LEVELS = ['apprentice', 'journeyman', 'master', 'elder'] as const;
export type Level = (typeof LEVELS)[number];

export interface Thought {
  readonly move: number;
  /** Chance to win for each seat, before the move. */
  readonly win: readonly number[];
  /** Every legal move, best first, with the chance to win of the seat that moves. */
  readonly ranked: readonly { readonly move: number; readonly win: number }[];
}

export interface Thinker {
  /** Never looks at the hidden draws. Rejects with an AbortError when cancelled. */
  think(game: Game, level: Level, signal?: AbortSignal): Promise<Thought>;
  dispose(): void;
}

export function createThinker(): Thinker {
  return {
    async think(game) {
      const moves = legalMoves(clone(game));
      const move = moves.filter((m) => m >= LOAD).at(-1) ?? moves[0]!;
      return { move, win: game.players.map(() => 1 / game.players.length), ranked: moves.map((m) => ({ move: m, win: 0.5 })) };
    },
    dispose() {},
  };
}
