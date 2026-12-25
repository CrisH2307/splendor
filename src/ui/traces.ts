import { glazesOf, type Game } from '../engine/game.ts';
import { BACK, PASS, readMove } from '../engine/moves.ts';

/** A jar that a rival took dabs from. */
export interface Mark {
  readonly seat: number;
  readonly glaze: number;
}

/** A move, and the table as it was before. */
export interface Deed {
  readonly before: Game;
  readonly move: number;
}

/** The last thing each potter did before position `at`. Giving dabs back and a visit only follow from it. */
export function deedsAt(frames: readonly Game[], moves: readonly number[], at: number): (Deed | null)[] {
  const done: (Deed | null)[] = frames[0]!.players.map(() => null);
  for (let i = at - 1; i >= 0 && done.includes(null); i--) if (moves[i]! < BACK || moves[i] === PASS) done[frames[i]!.seat] ??= { before: frames[i]!, move: moves[i]! };
  return done;
}

/** Who took from which jar between two positions, the newest last. */
export function marksBetween(frames: readonly Game[], moves: readonly number[], from: number, to: number): Mark[] {
  const marks: Mark[] = [];
  for (let i = from; i < to; i++) {
    if (readMove(moves[i]!).kind === 'take') for (const glaze of new Set(glazesOf(frames[i]!, moves[i]!))) marks.push({ seat: frames[i]!.seat, glaze });
  }
  return marks;
}

/**
 * What on the table a move is about, for example 'jar:2', 'jars:0,2,4' or 'slot:7'. A take of
 * the glazes that are left says 'jars', since the move alone does not name them.
 */
export function pointOf(move: number): string {
  const info = readMove(move);
  switch (info.kind) {
    case 'take': {
      if (!info.glazes) return 'jars';
      const glazes = [...new Set(info.glazes)];
      return glazes.length === 1 ? `jar:${glazes[0]}` : `jars:${glazes.join(',')}`;
    }
    case 'reserve':
    case 'make': return `slot:${info.slot}`;
    case 'reserveTop': return `deck:${info.tier}`;
    case 'makeReserved': return `reserved:${info.index}`;
    case 'back': return 'bench';
    case 'welcome': return `visitor:${info.index}`;
    case 'pass': return 'bench';
  }
}
