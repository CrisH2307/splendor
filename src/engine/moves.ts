/**
 * Every move in the game is one integer from 0 to 57. That keeps the search fast,
 * lets a policy be a plain array, and lets a replay store one character per move.
 */

/** The ten ways to take three different glazes. */
export const TRIPLES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [0, 1, 3], [0, 1, 4], [0, 2, 3], [0, 2, 4], [0, 3, 4], [1, 2, 3], [1, 2, 4], [1, 3, 4], [2, 3, 4],
];
/** One of each glaze that is left. Only legal when that is fewer than three. */
export const REST = 10;
/** Two of one glaze. */
export const PAIR = 11;
export const RESERVE = 16;
/** The top sketch of a deck, unseen. */
export const RESERVE_TOP = 28;
export const MAKE = 31;
export const MAKE_RESERVED = 43;
/** Gives one dab back, a glaze or gold. Only legal with too many on the bench. */
export const BACK = 46;
/** Picks one of several collectors, by their place in the row. */
export const WELCOME = 52;
/** Only legal when nothing else is. */
export const PASS = 57;
export const MOVE_COUNT = 58;

export type MoveInfo =
  /** The glazes to take, or null for one of each that is left. */
  | { kind: 'take'; glazes: readonly number[] | null }
  | { kind: 'reserve'; slot: number }
  | { kind: 'reserveTop'; tier: number }
  | { kind: 'make'; slot: number }
  | { kind: 'makeReserved'; index: number }
  | { kind: 'back'; glaze: number }
  | { kind: 'welcome'; index: number }
  | { kind: 'pass' };

export function readMove(move: number): MoveInfo {
  if (move < REST) return { kind: 'take', glazes: TRIPLES[move]! };
  if (move < PAIR) return { kind: 'take', glazes: null };
  if (move < RESERVE) return { kind: 'take', glazes: [move - PAIR, move - PAIR] };
  if (move < RESERVE_TOP) return { kind: 'reserve', slot: move - RESERVE };
  if (move < MAKE) return { kind: 'reserveTop', tier: move - RESERVE_TOP };
  if (move < MAKE_RESERVED) return { kind: 'make', slot: move - MAKE };
  if (move < BACK) return { kind: 'makeReserved', index: move - MAKE_RESERVED };
  if (move < WELCOME) return { kind: 'back', glaze: move - BACK };
  if (move < PASS) return { kind: 'welcome', index: move - WELCOME };
  return { kind: 'pass' };
}

/** The move that takes exactly these glazes, in any order, or undefined if there is no such move. */
export function taking(glazes: readonly number[]): number | undefined {
  const [a, b, c] = glazes.toSorted((x, y) => x - y);
  if (glazes.length === 2 && a === b) return PAIR + a!;
  const at = glazes.length === 3 ? TRIPLES.findIndex((t) => t[0] === a && t[1] === b && t[2] === c) : -1;
  return at < 0 ? undefined : at;
}
