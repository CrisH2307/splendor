import type { Thinker } from '../ai/client.ts';
import type { Game } from '../engine/game.ts';
import { isComputerTurn, type Session } from './session.ts';

/**
 * When a computer seat is to move, picks its move after a short pause and hands it to `commit`.
 * The returned function cancels it. Call it before anything changes, so a move never runs twice
 * or after the game was closed.
 */
export function scheduleComputer(
  session: Session,
  game: Game,
  thinker: Thinker,
  pace: number,
  commit: (move: number) => void,
): () => void {
  if (!isComputerTurn(session, game)) return () => {};
  const seat = session.seats[game.seat]!;
  if (seat.kind !== 'computer') return () => {};
  const abort = new AbortController();
  const timer = setTimeout(() => {
    thinker.think(game, seat.level, abort.signal).then(
      ({ move }) => {
        if (!abort.signal.aborted) commit(move);
      },
      () => {},
    );
  }, pace);
  return () => {
    clearTimeout(timer);
    abort.abort();
  };
}
