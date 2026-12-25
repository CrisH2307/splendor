import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, legalMoves, shortfall, type Game } from '../engine/game.ts';
import { BACK, MAKE, MAKE_RESERVED, RESERVE } from '../engine/moves.ts';
import type { Rng } from '../engine/rng.ts';
import { imagine } from './policy.ts';

/** Plays like a keen beginner: make the best pot it can, else take toward the closest good one. */
export function simpleMove(game: Game, rng: Rng, among = legalMoves(game)): number {
  const me = game.players[game.seat]!;
  const worth = (id: number) => 1 + SKETCHES[id]!.renown;
  const sketchOf = (move: number) => (move >= MAKE_RESERVED ? me.reserved[move - MAKE_RESERVED]! : game.table[move - MAKE]!);
  const wish = (after: Game) => {
    const player = after.players[game.seat]!;
    let best = 0;
    for (const id of [...after.table, ...player.reserved]) {
      if (id === EMPTY) continue;
      const miss = Math.max(0, shortfall(player, id) - player.dabs[GOLD]!);
      best = Math.max(best, worth(id) / (1 + miss));
    }
    return best;
  };
  const value = (move: number): number => {
    if (move >= MAKE && move < BACK) return 10 + worth(sketchOf(move));
    return wish(imagine(game, move, rng)) - (move >= RESERVE && move < MAKE ? 0.5 : 0);
  };
  return among
    .map((move) => ({ move, value: value(move) + rng.next() * 0.3 }))
    .reduce((a, b) => (b.value > a.value ? b : a)).move;
}
