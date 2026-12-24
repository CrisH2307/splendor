import type { Level } from '../ai/levels.ts';
import type { Seat } from '../session/session.ts';
import { FORMS, GLAZES, GOLD, SKETCHES, TIERS } from '../engine/content.ts';
import { fits, type Game } from '../engine/game.ts';
import { readMove } from '../engine/moves.ts';

export const cap = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
export const GLAZE_NAME = (glaze: number): string => (glaze === GOLD ? 'Gold' : cap(GLAZES[glaze]!));
export const FORM_NAME = (form: number): string => cap(FORMS[form]!);
export const TIER_NAME = (tier: number): string => cap(TIERS[tier]!);

/** "Cobalt vase" */
export const potName = (sketch: number): string => `${GLAZE_NAME(SKETCHES[sketch]!.glaze)} ${FORMS[SKETCHES[sketch]!.form]!}`;

const withArticle = (name: string): string => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`;

/** "2 cobalt, 1 shino and 1 gold" */
export function listOf(parts: readonly string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)!}`;
}

export const amounts = (dabs: readonly number[]): string =>
  listOf(dabs.flatMap((n, g) => (n > 0 ? [`${n} ${GLAZE_NAME(g).toLowerCase()}`] : [])));

export const percent = (share: number): string => `${Math.round(share * 100)}%`;

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** What a move did, for the potters who watched it. `before` is the table as it was. */
export function deed(before: Game, move: number): string {
  const info = readMove(move);
  switch (info.kind) {
    case 'gather': return `took ${fits(before, before.seat, info.glaze)} ${GLAZE_NAME(info.glaze).toLowerCase()}`;
    case 'pin': return `pinned ${withArticle(potName(before.table[info.slot]!))}`;
    case 'load': return `loaded ${withArticle(potName(before.table[info.slot]!))}`;
    case 'loadPinned': return `loaded ${withArticle(potName(before.players[before.seat]!.pins[info.index]!))}`;
    case 'rinse': return 'rinsed the bench';
  }
}

/** The same move as advice: "Load the cobalt vase". */
export function order(before: Game, move: number): string {
  const info = readMove(move);
  const the = (sketch: number) => `the ${potName(sketch).toLowerCase()}`;
  switch (info.kind) {
    case 'gather': return `Take the ${GLAZE_NAME(info.glaze).toLowerCase()}`;
    case 'pin': return `Pin ${the(before.table[info.slot]!)}`;
    case 'load': return `Load ${the(before.table[info.slot]!)}`;
    case 'loadPinned': return `Load ${the(before.players[before.seat]!.pins[info.index]!)}`;
    case 'rinse': return 'Rinse the bench';
  }
}

/** True when this seat is the only person at the table, so the page can simply say "you". */
export const isYou = (seats: readonly Seat[], seat: number): boolean =>
  seats[seat]!.kind === 'person' && seats.filter((s) => s.kind === 'person').length === 1;

/** Computer seats have their own names. Friends on one screen are Potter 1, Potter 2 and so on. */
export function seatName(seats: readonly Seat[], seat: number): string {
  const s = seats[seat]!;
  return s.kind === 'computer' ? s.name : isYou(seats, seat) ? 'You' : `Potter ${seat + 1}`;
}

export const namesOf = (seats: readonly Seat[]): string[] => seats.map((_, seat) => seatName(seats, seat));

export const winsText = (seats: readonly Seat[], seat: number): string => (isYou(seats, seat) ? 'You win' : `${seatName(seats, seat)} wins`);

const MANY: Record<Level, string> = { apprentice: 'apprentices', journeyman: 'journeymen', master: 'masters', elder: 'elders' };

/** "Rook and Wren are journeymen", or "Rook is a master, Wren is a journeyman". */
export function rivalsText(seats: readonly Seat[]): string {
  const rivals = seats.flatMap((seat) => (seat.kind === 'computer' ? [seat] : []));
  return rivals.length > 1 && rivals.every(({ level }) => level === rivals[0]!.level)
    ? `${listOf(rivals.map(({ name }) => name))} are ${MANY[rivals[0]!.level]}`
    : rivals.map(({ name, level }) => `${name} is ${withArticle(level)}`).join(', ');
}

/** Names for the computer potters, in seat order. */
export const RIVAL_NAMES = ['Rook', 'Wren', 'Sable'] as const;
