/**
 * Every move in the game is one integer from 0 to 40. That keeps the search fast,
 * lets a policy be a plain array, and lets a replay store one character per move.
 */
export const MOVE_COUNT = 41;

export const gather = (dish: number): number => dish;
export const pin = (tier: number, slot: number): number => 5 + tier * 4 + slot;
export const pinDeck = (tier: number): number => 17 + tier;
export const fire = (tier: number, slot: number): number => 20 + tier * 4 + slot;
export const firePinned = (index: number): number => 32 + index;
export const giveBack = (glaze: number): number => 35 + glaze;

export type MoveInfo =
  | { kind: 'gather'; dish: number }
  | { kind: 'pin'; tier: number; slot: number }
  | { kind: 'pinDeck'; tier: number }
  | { kind: 'fire'; tier: number; slot: number }
  | { kind: 'firePinned'; index: number }
  | { kind: 'giveBack'; glaze: number };

export function readMove(move: number): MoveInfo {
  if (move < 5) return { kind: 'gather', dish: move };
  if (move < 17) return { kind: 'pin', tier: (move - 5) >> 2, slot: (move - 5) & 3 };
  if (move < 20) return { kind: 'pinDeck', tier: move - 17 };
  if (move < 32) return { kind: 'fire', tier: (move - 20) >> 2, slot: (move - 20) & 3 };
  if (move < 35) return { kind: 'firePinned', index: move - 32 };
  return { kind: 'giveBack', glaze: move - 35 };
}
