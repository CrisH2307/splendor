import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createStage } from '../scene/index.ts';
import type { Stage } from '../scene/api.ts';
import { createThinker, type Thinker } from '../ai/client.ts';
import { audio, type Sound } from '../audio/index.ts';
import { RULES, legalMoves, newGame, type Game, type GameEvent } from '../engine/game.ts';
import { GOLD } from '../engine/content.ts';
import { readMove } from '../engine/moves.ts';
import { decode, encode } from '../session/code.ts';
import {
  canPlay, canUndo, clearSession, eventsOf, fromRecord, loadSession, newSession, present, positions,
  saveSession, toRecord, todaySeed, undo, withMove, type KeyValue, type Seat, type Session,
} from '../session/session.ts';
import { scheduleComputer } from '../session/driver.ts';
import { Table, type Mark, type Pick, type Replay } from './Table.tsx';
import { Start } from './Start.tsx';
import { EndPlate, HelpPlate, ResultPlate } from './Plates.tsx';
import { moveWords, seatName } from './text.ts';

/** Pause before a computer potter moves, so people can follow it. */
const PACE = 700;
const REPLAY_PACE = 1100;

const storage: KeyValue = {
  getItem: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  setItem: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode: play on without saving */ } },
  removeItem: (key) => { try { localStorage.removeItem(key); } catch { /* nothing to remove */ } },
};

const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);
const delay = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function soundFor(events: readonly GameEvent[]): Sound {
  if (events.some((e) => e.t === 'over')) return 'win';
  if (events.some((e) => e.t === 'open')) return 'kiln-open';
  if (events.some((e) => e.t === 'visit')) return 'visit';
  const load = events.find((e) => e.t === 'load');
  if (load?.t === 'load') return load.paid[GOLD]! > 0 ? 'gold' : 'load';
  if (events.some((e) => e.t === 'pin')) return 'pin';
  if (events.some((e) => e.t === 'return')) return 'return';
  return 'gather';
}

/** The mark a rival's move leaves on the table. */
function markFor(game: Game, move: number, seat: number, seats: readonly Seat[]): Mark | null {
  const info = readMove(move);
  const text = `${seatName(seats, seat)} ${moveWords(move).past}`;
  switch (info.kind) {
    case 'gather': return { seat, kind: 'jar', index: info.glaze, text };
    case 'pin': return { seat, kind: 'slot', index: info.slot, text };
    case 'load':
    case 'loadPinned': return { seat, kind: 'kiln', index: game.kiln.length, text };
    case 'giveBack': return null;
  }
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [screen, setScreen] = useState<'start' | 'play' | 'replay'>('start');
  const [shown, setShown] = useState<Game | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ events: GameEvent[]; after: Game } | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const [soundOn, setSoundOn] = useState(() => storage.getItem('goldseam.sound') !== '0');
  const [stageOn, setStageOn] = useState(false);
  const [, setTick] = useState(0);
  const [replayAt, setReplayAt] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [saved, setSaved] = useState(() => loadSession(storage) !== null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const kilnRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Stage | null>(null);
  const [thinker] = useState<Thinker>(() => createThinker());
  const sessionRef = useRef<Session | null>(null);
  const busyRef = useRef(false);

  const frames = useMemo(() => (session ? positions(session) : []), [session]);
  const game = useMemo(() => (session ? present(session) : null), [session]);
  const view = screen === 'replay' ? frames[replayAt] ?? null : game;
  const legal = useMemo(() => {
    if (!game || !session || screen !== 'play' || busy || result || game.phase === 'over') return new Set<number>();
    if (session.seats[game.seat]!.kind !== 'person') return new Set<number>();
    return new Set(legalMoves(game));
  }, [game, session, screen, busy, result]);
  const persons = session ? session.seats.filter((s) => s.kind === 'person').length : 0;

  function adopt(next: Session) {
    sessionRef.current = next;
    setSession(next);
    if (present(next).phase === 'over') clearSession(storage);
    else saveSession(storage, next);
  }

  function reset() {
    setResult(null);
    setMark(null);
    setPicked(null);
    setHint(null);
    setBanner(null);
  }

  function begin(seats: Seat[], seed: number) {
    const next = newSession(seats, seed);
    adopt(next);
    setShown(present(next));
    reset();
    setScreen('play');
    setNotice(null);
  }

  // The 3D town, when it can be drawn. Otherwise the CSS hillside stays.
  useEffect(() => {
    let alive = true;
    let off = () => {};
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    createStage(canvasRef.current!, { quality: 'high', still })
      .then((stage) => {
        if (!alive) {
          stage?.dispose();
          return;
        }
        stageRef.current = stage;
        if (stage) off = stage.onMove(() => setTick((t) => t + 1));
        setStageOn(stage !== null);
      })
      .catch(() => setStageOn(false));
    return () => {
      alive = false;
      off();
      stageRef.current?.dispose();
      stageRef.current = null;
      thinker.dispose();
    };
  }, []);

  useEffect(() => {
    audio.setSound(soundOn);
    storage.setItem('goldseam.sound', soundOn ? '1' : '0');
  }, [soundOn]);

  useEffect(() => {
    const wake = () => audio.wake();
    window.addEventListener('pointerdown', wake, { once: true });
    return () => window.removeEventListener('pointerdown', wake);
  }, []);

  // A game link opens as a replay, so it never replaces a saved game until someone plays it.
  useEffect(() => {
    const match = /game=([\w-]+)/.exec(location.hash);
    if (!match) return;
    try {
      const linked = fromRecord(decode(match[1]!));
      sessionRef.current = linked;
      setSession(linked);
      setReplayAt(positions(linked).length - 1);
      setScreen('replay');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'That game link is damaged.');
    }
  }, []);

  // Where the picture is framed: the whole window on the start screen, the open part of the kiln at the table.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (screen === 'start') {
      const fit = () => stage.frame({ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight });
      fit();
      window.addEventListener('resize', fit);
      return () => window.removeEventListener('resize', fit);
    }
    const el = kilnRef.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      stage.frame({ x: r.left, y: r.top, width: r.width, height: r.height });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [screen, stageOn]);

  // The picture follows what has been shown. During a move's scene, that is the position before it.
  const picture = screen === 'start' ? newGame(3, todaySeed(new Date())) : shown ?? view;
  useEffect(() => {
    if (picture) stageRef.current?.show(picture);
  }, [picture, stageOn]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 1600);
    return () => clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    if (!replayPlaying) return;
    const t = setInterval(() => {
      setReplayAt((i) => {
        if (i >= frames.length - 1) setReplayPlaying(false);
        return Math.min(i + 1, Math.max(0, frames.length - 1));
      });
    }, REPLAY_PACE);
    return () => clearInterval(t);
  }, [replayPlaying, frames.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenu(false);
      setHelp(false);
      setPicked(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Computer potters move on their own turn, and only while nothing else is on screen.
  useEffect(() => {
    if (!session || !game || screen !== 'play' || busy || result) return;
    return scheduleComputer(session, game, thinker, PACE, (move) => {
      void commitMove(move);
    });
  }, [session, game, screen, busy, result]);

  async function commitMove(move: number) {
    const cur = sessionRef.current;
    if (!cur || busyRef.current) return;
    const before = present(cur);
    if (!canPlay(before, move)) return;
    const { after, events } = eventsOf(before, move);
    const mover = before.seat;
    const mine = cur.seats[mover]!.kind === 'person';
    busyRef.current = true;
    setBusy(true);
    setPicked(null);
    setHint(null);
    setMark(mine ? null : markFor(before, move, mover, cur.seats));
    adopt(withMove(cur, move));
    audio.play(soundFor(events));
    const opened = events.some((e) => e.t === 'open');
    if (stageRef.current) await stageRef.current.play(events, after);
    else await delay(opened ? 500 : 220);
    setShown(after);
    if (after.phase !== 'over' && persons > 1 && cur.seats[after.seat]!.kind === 'person' && after.seat !== mover) {
      setBanner(`Over to ${seatName(cur.seats, after.seat)}`);
    }
    if (opened) setResult({ events, after });
    busyRef.current = false;
    setBusy(false);
  }

  function act(move: number) {
    void commitMove(move);
  }

  function skip() {
    stageRef.current?.skip();
  }

  function undoMove() {
    const cur = sessionRef.current;
    if (!cur || busyRef.current || !canUndo(cur)) return;
    const next = undo(cur);
    adopt(next);
    setShown(present(next));
    reset();
  }

  async function hintMe() {
    const cur = sessionRef.current;
    if (!cur) return;
    const controller = new AbortController();
    const { move } = await thinker.think(present(cur), 'master', controller.signal);
    setHint(`Suggested: ${moveWords(move).now}.`);
  }

  async function copyLink() {
    if (!session) return;
    const url = `${location.origin}${location.pathname}#game=${encode(toRecord(session))}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Link copied. Anyone with it can watch this game.');
    } catch {
      setNotice(url);
    }
  }

  function goStart() {
    setMenu(false);
    setScreen('start');
    setSaved(loadSession(storage) !== null);
  }

  function openReplay() {
    setMenu(false);
    setReplayAt(frames.length - 1);
    setReplayPlaying(false);
    setScreen('replay');
  }

  function resume() {
    const saved = loadSession(storage);
    if (!saved) return;
    sessionRef.current = saved;
    setSession(saved);
    setShown(present(saved));
    reset();
    setScreen('play');
  }

  const replayControls: Replay | null = screen === 'replay' && session
    ? {
        index: replayAt,
        total: frames.length,
        playing: replayPlaying,
        step: (by) => setReplayAt((i) => Math.min(frames.length - 1, Math.max(0, i + by))),
        toggle: () => setReplayPlaying((on) => !on),
        scrub: (to) => {
          setReplayPlaying(false);
          setReplayAt(Math.min(frames.length - 1, Math.max(0, to)));
        },
        finish: () => setScreen('play'),
      }
    : null;

  const chamberAt = (spot: number) => stageRef.current?.chamberAt(spot) ?? null;
  // The workshop shows the potter to act. While a computer moves, it stays on the first person at this screen.
  const firstPerson = session ? session.seats.findIndex((s) => s.kind === 'person') : -1;
  const viewSeat = view && (screen === 'replay' || firstPerson < 0 || session!.seats[view.seat]!.kind === 'person') ? view?.seat ?? 0 : firstPerson;

  return (
    <div class="app" data-stage={stageOn ? 'on' : 'off'}>
      <div class="hill" aria-hidden="true" />
      <canvas class="stage-canvas" ref={canvasRef} aria-hidden="true" />

      {screen === 'start' ? (
        <Start
          saved={saved}
          soundOn={soundOn}
          onQuick={(seats) => begin(seats, randomSeed())}
          onToday={(seats) => begin(seats, todaySeed(new Date()))}
          onNew={(seats) => begin(seats, randomSeed())}
          onContinue={resume}
          onHelp={() => setHelp(true)}
          onSound={() => setSoundOn((on) => !on)}
        />
      ) : null}

      {screen !== 'start' && session && view ? (
        <Table
          session={session}
          game={view}
          viewSeat={viewSeat}
          legal={legal}
          busy={busy}
          mark={mark}
          picked={picked}
          banner={banner}
          hint={hint}
          resultOpen={!!result}
          canUndo={!!session && canUndo(session)}
          soundOn={soundOn}
          stageOn={stageOn}
          kilnRef={kilnRef}
          chamberAt={chamberAt}
          replay={replayControls}
          act={act}
          pick={setPicked}
          skip={skip}
          undo={undoMove}
          hintMe={hintMe}
          toggleSound={() => setSoundOn((on) => !on)}
          help={() => setHelp(true)}
          menu={() => setMenu(true)}
        />
      ) : null}

      {screen === 'play' && session && game && result ? (
        <div class="scrim">
          <ResultPlate events={result.events} after={result.after} session={session} onDone={() => { setResult(null); }} />
        </div>
      ) : null}

      {screen === 'play' && session && game && !result && game.phase === 'over' ? (
        <div class="scrim">
          <EndPlate
            session={session}
            game={game}
            onAgain={goStart}
            onReplay={openReplay}
            onCopy={copyLink}
          />
        </div>
      ) : null}

      {help ? (
        <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) setHelp(false); }}>
          <HelpPlate onClose={() => setHelp(false)} />
        </div>
      ) : null}

      {menu ? (
        <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) setMenu(false); }}>
          <section class="menu plate" aria-label="Menu">
            <button type="button" onClick={copyLink}>Copy link to this game</button>
            {session ? <button type="button" onClick={openReplay}>Watch the replay</button> : null}
            <button type="button" onClick={goStart}>Back to start</button>
            <button type="button" class="quiet" onClick={() => setMenu(false)}>Close</button>
          </section>
        </div>
      ) : null}

      {notice ? <p class="notice plate" role="status">{notice} <button type="button" class="quiet" onClick={() => setNotice(null)}>Dismiss</button></p> : null}
      <span class="sr-only" aria-live="polite">{session && game ? `Turn ${game.turn + 1}. ${RULES.target} renown wins.` : ''}</span>
    </div>
  );
}
