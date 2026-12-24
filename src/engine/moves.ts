/**
 * Every move in the game is one integer from 0 to 32. That keeps the search fast,
 * lets a policy be a plain array, and lets a replay store one character per move.
 */
export const PIN = 5;
export const LOAD = 17;
export const LOAD_PINNED = 29;
/** Empties the bench. Only legal when nothing else is. */
export const RINSE = 32;
export const MOVE_COUNT = 33;

export const gather = (glaze: number): number => glaze;
export const pin = (slot: number): number => PIN + slot;
export const load = (slot: number): number => LOAD + slot;
export const loadPinned = (index: number): number => LOAD_PINNED + index;

export type MoveInfo =
  | { kind: 'gather'; glaze: number }
  | { kind: 'pin'; slot: number }
  | { kind: 'load'; slot: number }
  | { kind: 'loadPinned'; index: number }
  | { kind: 'rinse' };

export function readMove(move: number): MoveInfo {
  if (move < PIN) return { kind: 'gather', glaze: move };
  if (move < LOAD) return { kind: 'pin', slot: move - PIN };
  if (move < LOAD_PINNED) return { kind: 'load', slot: move - LOAD };
  if (move < RINSE) return { kind: 'loadPinned', index: move - LOAD_PINNED };
  return { kind: 'rinse' };
}
