import type { Game } from '../engine/game.ts';
import { readMove } from '../engine/moves.ts';
import { deed } from './text.ts';

/** A place on the table that a rival's move changed. */
export interface Mark {
  readonly seat: number;
  readonly kind: 'jar' | 'slot';
  readonly index: number;
}

/** The last thing each potter did before position `at`. */
export function deedsAt(frames: readonly Game[], moves: readonly number[], at: number): (string | null)[] {
  const said: (string | null)[] = frames[0]!.players.map(() => null);
  for (let i = at - 1; i >= 0 && said.includes(null); i--) said[frames[i]!.seat] ??= deed(frames[i]!, moves[i]!);
  return said;
}

/** What changed on the table between two positions, the newest last. */
export function marksBetween(frames: readonly Game[], moves: readonly number[], from: number, to: number): Mark[] {
  const marks: Mark[] = [];
  for (let i = from; i < to; i++) {
    const info = readMove(moves[i]!);
    const seat = frames[i]!.seat;
    if (info.kind === 'gather') marks.push({ seat, kind: 'jar', index: info.glaze });
    if (info.kind === 'pin' || info.kind === 'load') marks.push({ seat, kind: 'slot', index: info.slot });
  }
  return marks;
}

/** What on the table a move is about, for example 'jar:2' or 'slot:7'. */
export function pointOf(move: number): string {
  const info = readMove(move);
  switch (info.kind) {
    case 'gather': return `jar:${info.glaze}`;
    case 'loadPinned': return `pin:${info.index}`;
    case 'rinse': return 'bench';
    default: return `slot:${info.slot}`;
  }
}
