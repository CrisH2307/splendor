import type { Thinker } from '../ai/client.ts';
import type { Game } from '../engine/game.ts';
import type { Session } from './session.ts';

/** A turn on which somebody had a clearly better move. */
export interface Lapse {
  /** The number of the move, counted from 0. */
  readonly at: number;
  readonly seat: number;
  readonly better: number;
  /** The chance to win with the move that was played, and with the better one. */
  readonly played: number;
  readonly could: number;
}

/** Anything smaller is a matter of taste, or of how long the coach looked. */
const LEAST = 0.06;

async function lapseAt(game: Game, move: number, at: number, look: () => ReturnType<Thinker['think']>): Promise<Lapse | null> {
  const { ranked } = await look();
  const [best, mine] = [ranked[0]!, ranked.find((choice) => choice.move === move)!];
  return best.win - mine.win < LEAST ? null : { at, seat: game.seat, better: best.move, played: mine.win, could: best.win };
}

const cost = ({ could, played }: Lapse): number => could - played;

/**
 * Goes over every turn a person played: a quick look at each, then a long one at the worst.
 * Returns at most `count` turns in the order they were played.
 */
export async function review({ seats, moves }: Session, frames: readonly Game[], thinker: Thinker, signal: AbortSignal, count = 3): Promise<Lapse[]> {
  const suspects: Lapse[] = [];
  for (const [at, move] of moves.entries()) {
    const game = frames[at]!;
    if (seats[game.seat]!.kind !== 'person') continue;
    const lapse = await lapseAt(game, move, at, () => thinker.think(game, 'master', signal));
    if (lapse) suspects.push(lapse);
  }
  suspects.sort((a, b) => cost(b) - cost(a));
  const sure: Lapse[] = [];
  for (const { at } of suspects.slice(0, 2 * count)) {
    const lapse = await lapseAt(frames[at]!, moves[at]!, at, () => thinker.think(frames[at]!, 'elder', signal));
    if (lapse) sure.push(lapse);
  }
  return sure.sort((a, b) => cost(b) - cost(a)).slice(0, count).sort((a, b) => a.at - b.at);
}
