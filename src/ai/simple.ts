import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, clone, legalMoves, shortfall, step, type Game } from '../engine/game.ts';
import { GIVE_BACK, LOAD, LOAD_PINNED, PIN } from '../engine/moves.ts';
import type { Rng } from '../engine/rng.ts';

/** Plays like a keen beginner: load the best pot it can, else gather toward the closest good one. */
export function simpleMove(game: Game, rng: Rng): number {
  const me = game.players[game.seat]!;
  const worth = (id: number) => 1 + SKETCHES[id]!.renown;
  const sketchOf = (move: number) => (move >= LOAD_PINNED ? me.pins[move - LOAD_PINNED]! : game.table[move - LOAD]!);
  const wish = (after: Game) => {
    const player = after.players[game.seat]!;
    let best = 0;
    for (const id of [...after.table, ...player.pins]) {
      if (id === EMPTY) continue;
      const miss = Math.max(0, shortfall(player, id) - player.dabs[GOLD]!);
      best = Math.max(best, worth(id) / (1 + miss));
    }
    return best;
  };
  const value = (move: number): number => {
    if (move >= LOAD && move < GIVE_BACK) return 10 + worth(sketchOf(move));
    const after = clone(game);
    after.rng = Math.floor(rng.next() * 4294967296);
    step(after, move);
    return wish(after) - (move >= PIN && move < LOAD ? 0.5 : 0);
  };
  return legalMoves(game)
    .map((move) => ({ move, value: value(move) + rng.next() * 0.3 }))
    .reduce((a, b) => (b.value > a.value ? b : a)).move;
}
