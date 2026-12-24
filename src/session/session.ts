import { GOLD } from '../engine/content.ts';
import { legalMoves, play as playMove, type Game, type GameEvent } from '../engine/game.ts';
import { LEVELS, type Level } from '../ai/levels.ts';
import { states, type GameRecord } from './code.ts';

export type Seat = { readonly kind: 'person' } | { readonly kind: 'computer'; readonly level: Level; readonly name: string };

/** A game in progress: who sits where, the deal, and every move so far. */
export interface Session {
  readonly seats: readonly Seat[];
  readonly seed: number;
  readonly moves: readonly number[];
}

export const PERSON: Seat = { kind: 'person' };

export function newSession(seats: readonly Seat[], seed: number): Session {
  if (seats.length < 2 || seats.length > 4) throw new Error('A game has 2 to 4 potters');
  return { seats, seed, moves: [] };
}

/** Every position from the deal to the last move. */
export function positions(session: Session): Game[] {
  return states({ seats: session.seats.length, seed: session.seed, moves: [...session.moves] });
}

export function present(session: Session): Game {
  return positions(session).at(-1)!;
}

export function canPlay(game: Game, move: number): boolean {
  return legalMoves(game).includes(move);
}

/** Adds a move. The caller checks it with `canPlay`, and `play` in the engine checks again. */
export function withMove(session: Session, move: number): Session {
  return { ...session, moves: [...session.moves, move] };
}

export function isComputerTurn(session: Session, game: Game): boolean {
  return game.phase !== 'over' && session.seats[game.seat]!.kind === 'computer';
}

/** Takes back the last human choice, and every computer move after it. */
export function undo(session: Session): Session {
  const before = positions(session);
  const computer = (i: number) => session.seats[before[i]!.seat]!.kind === 'computer';
  let k = session.moves.length;
  while (k > 0 && computer(k - 1)) k--;
  if (k > 0) k--;
  return { ...session, moves: session.moves.slice(0, k) };
}

export function canUndo(session: Session): boolean {
  return session.moves.length > 0 && session.seats.some((s) => s.kind === 'person');
}

export function toRecord(session: Session): GameRecord {
  return { seats: session.seats.length, seed: session.seed, moves: [...session.moves] };
}

/** A game from a link: every seat is a person, so friends can carry on at one screen. */
export function fromRecord(record: GameRecord): Session {
  const session: Session = { seats: Array.from({ length: record.seats }, () => PERSON), seed: record.seed, moves: [...record.moves] };
  positions(session);
  return session;
}

/** The same deal for everyone on one day. */
export function todaySeed(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Events of the move that is about to be played, for the picture. */
export function eventsOf(game: Game, move: number): { after: Game; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const after = playMove(game, move, events);
  return { after, events };
}

/**
 * The table while the kiln fires: the last pot is in and paid for, but what comes out is still
 * behind the doors, so the page does not give the result away before the picture has shown it.
 */
export function whileFiring(before: Game, after: Game, events: readonly GameEvent[]): Game {
  const load = events.find((e) => e.t === 'load')!;
  const { dabs, pins } = after.players[load.seat]!;
  return {
    ...after,
    seat: before.seat,
    phase: before.phase,
    winner: before.winner,
    collectors: before.collectors,
    players: before.players.map((p, seat) => (seat === load.seat ? { ...p, dabs, pins } : p)),
    kiln: [...before.kiln, load.sketch],
    kilnSeats: [...before.kilnSeats, load.seat],
    kilnSeams: [...before.kilnSeams, load.paid[GOLD]!],
  };
}

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const SAVE_KEY = 'goldseam.game';

export function saveSession(store: KeyValue, session: Session): void {
  store.setItem(SAVE_KEY, JSON.stringify(session));
}

export function clearSession(store: KeyValue): void {
  store.removeItem(SAVE_KEY);
}

/** Saved data can be old or damaged, so it is checked by the rules like a link. */
export function loadSession(store: KeyValue): Session | null {
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Session;
    if (!Array.isArray(data.seats) || !Array.isArray(data.moves) || !Number.isInteger(data.seed)) return null;
    if (data.seats.some((s) => s.kind !== 'person' && !(s.kind === 'computer' && LEVELS.includes(s.level)))) return null;
    positions(data);
    return data;
  } catch {
    return null;
  }
}
