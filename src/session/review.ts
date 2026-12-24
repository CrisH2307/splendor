import type { Thinker } from '../ai/client.ts';
import { SKETCHES } from '../engine/content.ts';
import { legalMoves, type Game } from '../engine/game.ts';
import { LOAD, RINSE } from '../engine/moves.ts';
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
  /** What the better move is good for, compared with the one that was played. */
  readonly why: string;
}
type Suspect = Omit<Lapse, 'why'>;

/** Anything smaller is a matter of taste, or of how long the coach looked. */
const LEAST = 0.06;

async function lapseAt(game: Game, move: number, at: number, look: () => ReturnType<Thinker['think']>): Promise<Suspect | null> {
  const { ranked } = await look();
  const [best, mine] = [ranked[0]!, ranked.find((choice) => choice.move === move)!];
  return best.win - mine.win < LEAST ? null : { at, seat: game.seat, better: best.move, played: mine.win, could: best.win };
}

const cost = ({ could, played }: Suspect): number => could - played;

/**
 * Goes over every turn a person played: a quick look at each, then a long one at the worst.
 * Returns at most `count` turns in the order they were played. The names are those of the potters, by seat.
 */
export async function review({ seats, moves }: Session, frames: readonly Game[], names: readonly string[], thinker: Thinker, signal: AbortSignal, count = 3): Promise<Lapse[]> {
  const suspects: Suspect[] = [];
  for (const [at, move] of moves.entries()) {
    const game = frames[at]!;
    if (seats[game.seat]!.kind !== 'person') continue;
    const lapse = await lapseAt(game, move, at, () => thinker.think(game, 'coach', signal));
    if (lapse) suspects.push(lapse);
  }
  suspects.sort((a, b) => cost(b) - cost(a));
  const sure: Suspect[] = [];
  for (const { at } of suspects.slice(0, 2 * count)) {
    const lapse = await lapseAt(frames[at]!, moves[at]!, at, () => thinker.think(frames[at]!, 'elder', signal));
    if (lapse) sure.push(lapse);
  }
  const worst = sure.sort((a, b) => cost(b) - cost(a)).slice(0, count).sort((a, b) => a.at - b.at);
  return Promise.all(worst.map(async (lapse) => ({ ...lapse, why: await thinker.explain(frames[lapse.at]!, lapse.better, names, signal, moves[lapse.at]!) })));
}

/**
 * One of two habits that lose games for beginners and masters alike, if this game shows it. Few other habits can be
 * seen in a single game. docs/PLAY.md tells what they cost, and how seldom a master's game shows them.
 */
export function habitOf({ moves }: Session, frames: readonly Game[], seat: number): string | null {
  const isLoad = (move: number) => move >= LOAD && move < RINSE;
  const chances = moves.filter((_, at) => frames[at]!.seat === seat && legalMoves(frames[at]!).some(isLoad));
  const habit = chances.filter(isLoad).length > 0.8 * chances.length ? 'You loaded a pot nearly every time you could.'
    : frames.at(-1)!.players[seat]!.pots.every((id) => SKETCHES[id]!.tier < 2) ? 'You made no porcelain.'
    : null;
  return habit && `${habit} While your bench has room, save for a bigger pot.`;
}
