import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { thinker } from '../ai/client.ts';
import { cuesAfter, cuesDuring, type Cue } from '../audio/cues.ts';
import { audio } from '../audio/index.ts';
import { kilnSize, legalMoves, type Game, type GameEvent } from '../engine/game.ts';
import type { Stage } from '../scene/api.ts';
import { FLIGHT_SECONDS, openSeconds } from '../scene/timeline.ts';
import { scheduleComputer } from '../session/driver.ts';
import {
  canPlay, canUndo, clearSession, eventsOf, positions, present, saveSession, undo, whileFiring, withMove,
  type KeyValue, type Session,
} from '../session/session.ts';
import { sendFlights } from './flights.tsx';

/** Pause before a computer potter moves, so people can follow it. */
const PACE = 700;
/** Without the 3D town a move is over once everything has landed. */
const BREATH = FLIGHT_SECONDS * 1000 + 40;

export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** What came out of the kiln, until somebody has looked at it. */
export interface Opening {
  readonly events: readonly GameEvent[];
  readonly after: Game;
}

interface State {
  readonly session: Session | null;
  /** The position the picture rests on. While a move is acted out, that is the one before it. */
  readonly settled: Game | null;
  /** What the table shows while the kiln is on fire. */
  readonly firing: Game | null;
  readonly acting: boolean;
  readonly opening: Opening | null;
  /** A shared game or a puzzle. It is not kept, so the saved game stays. */
  readonly guest: boolean;
}

const CLOSED: State = { session: null, settled: null, firing: null, acting: false, opening: null, guest: false };

/** Plays the sounds at their times. The returned function drops those still to come. */
function playCues(cues: readonly Cue[]): () => void {
  const timers = cues.map(({ sound, at }) => setTimeout(() => audio.play(sound), at * 1000));
  return () => timers.forEach(clearTimeout);
}

/** One game at this screen: whose turn it is, the moves of people and computers, and acting them out one at a time. */
export function useGame(stage: { readonly current: Stage | null }, store: KeyValue, running: boolean) {
  const [state, setState] = useState<State>(CLOSED);
  // Moves arrive from timers and workers, so they look here for the newest state, not at the last drawing.
  const now = useRef(state);
  const run = useRef(0);
  const { session, settled, firing, acting, opening } = state;

  const frames = useMemo(() => (session ? positions(session) : []), [session]);
  const game = frames.at(-1) ?? null;
  const theirs = !!session && !!game && game.phase !== 'over' && session.seats[game.seat]!.kind === 'person';
  const legal = useMemo(() => new Set(theirs && !acting && !opening ? legalMoves(game!) : []), [game, theirs, acting, opening]);

  function change(part: Partial<State>) {
    now.current = { ...now.current, ...part };
    setState(now.current);
  }

  /** Shows this game as it stands. A move still being acted out is dropped. */
  function open(next: Session | null, guest = false) {
    run.current += 1;
    stage.current?.skip();
    change({ ...CLOSED, session: next, settled: next && present(next), guest });
    if (next) keep(next);
  }

  function keep(next: Session) {
    if (now.current.guest) return;
    if (present(next).phase === 'over') clearSession(store);
    else saveSession(store, next);
  }

  async function act(move: number) {
    const { session: cur, acting: taken, opening: shown } = now.current;
    if (!cur || taken || shown) return;
    const before = present(cur);
    if (!canPlay(before, move)) return;
    const { after, events } = eventsOf(before, move);
    const opens = events.some((e) => e.t === 'open');
    const mine = run.current += 1;
    const next = withMove(cur, move);
    sendFlights(before, move, stage.current);
    change({ session: next, acting: true, firing: opens ? whileFiring(before, after, events) : null });
    keep(next);

    const hush = playCues(cuesDuring(events, stage.current !== null));
    audio.heat(after.kiln.length / kilnSize(after));
    // A browser that loses its graphics never finishes the scene, so the game does not wait for it forever.
    const longest = opens ? openSeconds(kilnSize(before)) * 1000 + 3000 : 3000;
    await (stage.current ? Promise.race([stage.current.play(events, after), wait(longest)]) : wait(BREATH));
    hush();
    if (mine !== run.current) return;

    const winner = after.winner >= 0 ? cur.seats[after.winner]! : null;
    const ending = cuesAfter(events, winner?.kind === 'person');
    const yourTurn = !opens && cur.seats[before.seat]!.kind === 'computer' && cur.seats[after.seat]!.kind === 'person';
    playCues(yourTurn ? [{ sound: 'turn', at: 0 }] : ending);
    change({ settled: after, firing: null, acting: false, opening: opens ? { events, after } : null });
  }

  useEffect(() => {
    if (!running || !session || !game || acting || opening) return;
    return scheduleComputer(session, game, thinker, PACE, (move) => void act(move));
  }, [running, session, game, acting, opening]);

  return {
    session, frames, game, settled, acting, opening, legal,
    /** The position to draw on the page. */
    table: firing ?? game,
    firing: firing !== null,
    canUndo: !!session && !acting && canUndo(session),
    open,
    act: (move: number) => void act(move),
    undo: () => { if (session && !acting && canUndo(session)) open(undo(session), now.current.guest); },
    /** Everybody has seen what came out of the kiln. */
    goOn: () => change({ opening: null }),
  };
}
