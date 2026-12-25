import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { thinker } from '../ai/client.ts';
import { cuesAfter, cuesDuring, type Cue } from '../audio/cues.ts';
import { audio } from '../audio/index.ts';
import { RULES, legalMoves, type Game } from '../engine/game.ts';
import type { Stage } from '../scene/api.ts';
import { FLIGHT_SECONDS } from '../scene/timeline.ts';
import { scheduleComputer } from '../session/driver.ts';
import { canPlay, canUndo, clearSession, eventsOf, positions, present, saveSession, undo, withMove, type KeyValue, type Session } from '../session/session.ts';
import { sendFlights } from './flights.tsx';
import { newsOf } from './text.ts';

/** Pause before a computer potter moves, so people can follow it. */
const PACE = 700;
/** Without the 3D town a move is over once everything has landed. */
const BREATH = FLIGHT_SECONDS * 1000 + 40;
/** A browser that loses its graphics never finishes the scene, so the game does not wait for it forever. */
const LONGEST = 3000;

export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

interface State {
  readonly session: Session | null;
  /** The position the picture rests on. While a move is acted out, that is the one before it. */
  readonly settled: Game | null;
  readonly acting: boolean;
  /** What the last move brought to the table, such as a visit. */
  readonly news: string | null;
  /** A shared game or a puzzle. It is not kept, so the saved game stays. */
  readonly guest: boolean;
}

const CLOSED: State = { session: null, settled: null, acting: false, news: null, guest: false };

/** The sounds still to come. A fire is heard for longer than the game waits for it. */
const coming = new Set<ReturnType<typeof setTimeout>>();

function playCues(cues: readonly Cue[]): void {
  for (const { sound, at } of cues) {
    const timer = setTimeout(() => {
      coming.delete(timer);
      audio.play(sound);
    }, at * 1000);
    coming.add(timer);
  }
}

function hush(): void {
  coming.forEach((timer) => clearTimeout(timer));
  coming.clear();
}

/** One game at this screen: whose turn it is, the moves of people and computers, and acting them out one at a time. */
export function useGame(stage: { readonly current: Stage | null }, store: KeyValue, running: boolean) {
  const [state, setState] = useState<State>(CLOSED);
  // Moves arrive from timers and workers, so they look here for the newest state, not at the last drawing.
  const now = useRef(state);
  const run = useRef(0);
  const { session, settled, acting, news } = state;

  const frames = useMemo(() => (session ? positions(session) : []), [session]);
  const game = frames.at(-1) ?? null;
  const theirs = !!session && !!game && game.phase !== 'over' && session.seats[game.seat]!.kind === 'person';
  const legal = useMemo(() => new Set(theirs && !acting ? legalMoves(game!) : []), [game, theirs, acting]);

  function change(part: Partial<State>) {
    now.current = { ...now.current, ...part };
    setState(now.current);
  }

  /** Shows this game as it stands. A move still being acted out is dropped. */
  function open(next: Session | null, guest = false) {
    run.current += 1;
    hush();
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
    const { session: cur, acting: taken } = now.current;
    if (!cur || taken) return;
    const before = present(cur);
    if (!canPlay(before, move)) return;
    const { after, events } = eventsOf(before, move);
    const mine = run.current += 1;
    const next = withMove(cur, move);
    sendFlights(before, move, stage.current);
    change({ session: next, acting: true, news: null });
    keep(next);

    playCues(cuesDuring(events, stage.current !== null && !matchMedia('(prefers-reduced-motion: reduce)').matches));
    audio.heat(Math.max(...after.players.map((p) => p.renown)) / RULES.target);
    await (stage.current ? Promise.race([stage.current.play(events, after), wait(LONGEST)]) : wait(BREATH));
    if (mine !== run.current) return;

    const won = after.winners.some((seat) => cur.seats[seat]!.kind === 'person');
    const yourTurn = cur.seats[before.seat]!.kind === 'computer' && after.phase !== 'over' && cur.seats[after.seat]!.kind === 'person';
    playCues(yourTurn ? [{ sound: 'turn', at: 0 }] : cuesAfter(events, won));
    change({ settled: after, acting: false, news: newsOf(events, cur.seats, after) });
  }

  useEffect(() => {
    if (!running || !session || !game || acting) return;
    // An answer that arrives just after an undo belongs to a position that is gone.
    return scheduleComputer(session, game, thinker, PACE, (move) => void (now.current.session === session && act(move)));
  }, [running, session, game, acting]);

  return {
    session, frames, game, settled, acting, news, legal,
    /** The position to draw on the page. */
    table: game,
    canUndo: !!session && !acting && canUndo(session),
    open,
    act: (move: number) => void act(move),
    undo: () => { if (session && !acting && canUndo(session)) open(undo(session), now.current.guest); },
  };
}
