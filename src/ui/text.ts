import type { Level } from '../ai/levels.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES, TIERS } from '../engine/content.ts';
import { glazesOf, type Game, type GameEvent } from '../engine/game.ts';
import { readMove } from '../engine/moves.ts';
import type { Seat } from '../session/session.ts';

export const cap = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
export const GLAZE_NAME = (glaze: number): string => (glaze === GOLD ? 'Gold' : cap(GLAZES[glaze]!));
export const TIER_NAME = (tier: number): string => cap(TIERS[tier]!);

/** "Cobalt vase" */
export const potName = (sketch: number): string => `${GLAZE_NAME(SKETCHES[sketch]!.glaze)} ${FORMS[SKETCHES[sketch]!.form]!}`;

const withArticle = (name: string): string => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`;

/** "2 cobalt, 1 shino and 1 gold" */
export function listOf(parts: readonly string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)!}`;
}

/** Dabs by glaze, gold last, as the page says them. */
export const amounts = (dabs: readonly number[]): string =>
  listOf(dabs.flatMap((n, g) => (n > 0 ? [`${n} ${GLAZE_NAME(g).toLowerCase()}`] : [])));

/** What a take brings: "celadon, cobalt and shino", or "2 cobalt". */
export const taken = (glazes: readonly number[]): string =>
  (glazes.length === 2 && glazes[0] === glazes[1] ? `2 ${GLAZES[glazes[0]!]!}` : listOf(glazes.map((g) => GLAZES[g]!)));

export const percent = (share: number): string => `${Math.round(share * 100)}%`;

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** What a move did, for the potters who watched it. `before` is the table as it was. */
export function deed(before: Game, move: number): string {
  const info = readMove(move);
  const player = before.players[before.seat]!;
  switch (info.kind) {
    case 'take': return `took ${taken(glazesOf(before, move))}`;
    case 'reserve': return `reserved ${withArticle(potName(before.table[info.slot]!))}`;
    case 'reserveTop': return 'reserved the top sketch, unseen';
    case 'make': return `made ${withArticle(potName(before.table[info.slot]!))}`;
    case 'makeReserved': return `made ${withArticle(potName(player.reserved[info.index]!))}`;
    case 'back': return `gave back ${GLAZE_NAME(info.glaze).toLowerCase()}`;
    case 'welcome': return `welcomed ${COLLECTORS[before.collectors[info.index]!]!.name}`;
    case 'pass': return 'passed';
  }
}

/** The same move as advice: "Make the cobalt vase". */
export function order(before: Game, move: number): string {
  const info = readMove(move);
  const the = (sketch: number) => `the ${potName(sketch).toLowerCase()}`;
  switch (info.kind) {
    case 'take': return `Take ${taken(glazesOf(before, move))}`;
    case 'reserve': return `Reserve ${the(before.table[info.slot]!)}`;
    case 'reserveTop': return `Reserve the top sketch of ${TIER_NAME(info.tier).toLowerCase()}`;
    case 'make': return `Make ${the(before.table[info.slot]!)}`;
    case 'makeReserved': return `Make ${the(before.players[before.seat]!.reserved[info.index]!)}`;
    case 'back': return `Give back ${GLAZE_NAME(info.glaze).toLowerCase()}`;
    case 'welcome': return `Welcome ${COLLECTORS[before.collectors[info.index]!]!.name}`;
    case 'pass': return 'Pass';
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

export const winsText = (seats: readonly Seat[], winners: readonly number[]): string => {
  if (winners.length > 1) return `${listOf(winners.map((seat) => seatName(seats, seat)))} share the win`;
  const [seat] = winners;
  return isYou(seats, seat!) ? 'You win' : `${seatName(seats, seat!)} wins`;
};

const MANY: Record<Level, string> = { apprentice: 'apprentices', journeyman: 'journeymen', master: 'masters', elder: 'elders' };

/** "Rook and Wren are journeymen", or "Rook is a master, Wren is a journeyman". */
export function rivalsText(seats: readonly Seat[]): string {
  const rivals = seats.flatMap((seat) => (seat.kind === 'computer' ? [seat] : []));
  return rivals.length > 1 && rivals.every(({ level }) => level === rivals[0]!.level)
    ? `${listOf(rivals.map(({ name }) => name))} are ${MANY[rivals[0]!.level]}`
    : rivals.map(({ name, level }) => `${name} is ${withArticle(level)}`).join(', ');
}

/** What the table must say about what just happened: visits and the start of the last round. */
export function newsOf(events: readonly GameEvent[], seats: readonly Seat[], after: Game): string | null {
  const said = events.flatMap((e): string[] => {
    if (e.t === 'visit') {
      const who = isYou(seats, e.seat) ? 'you' : seatName(seats, e.seat);
      return [`${COLLECTORS[e.collector]!.name} visits ${who} and brings ${COLLECTORS[e.collector]!.renown} renown.`];
    }
    if (e.t === 'last') {
      const who = isYou(seats, e.seat) ? 'You have' : `${seatName(seats, e.seat)} has`;
      return [`${who} ${after.players[e.seat]!.renown} renown. This is the last round.`];
    }
    return [];
  });
  return said.length > 0 ? said.join(' ') : null;
}

/** Names for the computer potters, in seat order. */
export const RIVAL_NAMES = ['Rook', 'Wren', 'Sable'] as const;
