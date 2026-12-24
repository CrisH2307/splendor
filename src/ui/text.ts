import type { Seat } from '../session/session.ts';
import { FORMS, GLAZES, GOLD, TIERS } from '../engine/content.ts';
import { readMove } from '../engine/moves.ts';

export const cap = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
export const GLAZE_NAME = (glaze: number): string => (glaze === GOLD ? 'Gold' : cap(GLAZES[glaze]!));
export const FORM_NAME = (form: number): string => cap(FORMS[form]!);
export const TIER_NAME = (tier: number): string => cap(TIERS[tier]!);

/** What a move did, said as the potter would say it now and afterwards. */
export function moveWords(move: number): { now: string; past: string } {
  const info = readMove(move);
  switch (info.kind) {
    case 'gather':
      return { now: `take the ${GLAZE_NAME(info.glaze).toLowerCase()} dabs`, past: `took ${GLAZE_NAME(info.glaze).toLowerCase()} dabs` };
    case 'pin':
      return { now: 'pin a sketch', past: 'pinned a sketch' };
    case 'load':
      return { now: 'load a pot', past: 'loaded a pot' };
    case 'loadPinned':
      return { now: 'load a pinned pot', past: 'loaded a pinned pot' };
    case 'giveBack':
      return { now: `give back a ${GLAZE_NAME(info.glaze).toLowerCase()} dab`, past: 'gave a dab back' };
  }
}

/** Computer seats have their own names. Friends on this screen are Potter 1, Potter 2 and so on. */
export function seatName(seats: readonly Seat[], seat: number): string {
  const s = seats[seat]!;
  return s.kind === 'computer' ? s.name : `Potter ${seat + 1}`;
}

/** Names for the computer potters, in seat order. */
export const RIVAL_NAMES = ['Rook', 'Wren', 'Sable'] as const;
