import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { thinker } from '../ai/client.ts';
import { Icon } from '../art/index.tsx';
import { audio } from '../audio/index.ts';
import { newGame, type Game } from '../engine/game.ts';
import type { Stage } from '../scene/api.ts';
import { createStage } from '../scene/index.ts';
import { LAND } from '../scene/seasons.ts';
import { cabinetOf, withWords, wordOf } from '../session/cabinet.ts';
import { decode, encode } from '../session/code.ts';
import { tipFor } from '../session/guide.ts';
import { LADDER, climb, rungOf } from '../session/ladder.ts';
import { PUZZLES } from '../session/puzzles.data.ts';
import { answerTo, idOf, judged, nextPuzzle, puzzleSession } from '../session/puzzles.ts';
import { review, type Lapse } from '../session/review.ts';
import { fromRecord, loadSession, newSession, toRecord, todaySeed, type KeyValue, type Seat, type Session } from '../session/session.ts';
import { CabinetPlate } from './Cabinet.tsx';
import { useKeptFocus } from './focus.ts';
import { EndPlate, HelpPlate, MenuPlate, PotPlate } from './Plates.tsx';
import type { Finished } from './parts.tsx';
import { ReplayBar } from './Replay.tsx';
import { Start, seatsFor } from './Start.tsx';
import { Table, type Pick } from './Table.tsx';
import { RIVAL_NAMES, namesOf, order, rivalsText, seatName, winsText } from './text.ts';
import { deedsAt, marksBetween, pointOf } from './traces.ts';
import { useGame } from './useGame.ts';

const store: KeyValue = {
  getItem: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  setItem: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode: play on without saving */ } },
  removeItem: (key) => { try { localStorage.removeItem(key); } catch { /* nothing to remove */ } },
};

const NOTHING: ReadonlySet<number> = new Set();
const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);
/** Above everything, an open plate too. */
const raise = (el: HTMLElement | null) => el?.showPopover?.();
const taskOf = (at: number): string => `Puzzle ${at + 1} of ${PUZZLES.length}. Find your best move.`;

/** A switch the browser remembers. */
function useSwitch(key: string): [on: boolean, flip: () => void] {
  const [on, setOn] = useState(() => store.getItem(key) !== '0');
  useEffect(() => store.setItem(key, on ? '1' : '0'), [on]);
  return [on, () => setOn(!on)];
}

/** Words the browser remembers, the newest last. */
function useWords(key: string): [words: ReadonlySet<string>, add: (...more: string[]) => void] {
  const [words, setWords] = useState<ReadonlySet<string>>(() => new Set((store.getItem(key) ?? '').split(' ').filter(Boolean)));
  return [words, (...more) => {
    const all = withWords(words, more);
    if ([...all].join() === [...words].join()) return;
    setWords(all);
    store.setItem(key, [...all].join(' '));
  }];
}

export function App() {
  const [screen, setScreen] = useState<'start' | 'play' | 'replay' | 'puzzle'>('start');
  const [plate, setPlate] = useState<'menu' | 'help' | 'pots' | null>(null);
  const [pot, setPot] = useState<Finished | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** The 3D town takes a moment to load, and some browsers cannot draw it at all. */
  const [town, setTown] = useState<'loading' | 'on' | 'off'>('loading');
  const stageOn = town === 'on';
  const [soundOn, flipSound] = useSwitch('goldseam.sound');
  const [musicOn, flipMusic] = useSwitch('goldseam.music');
  /** The sketch somebody is looking at, by its number, so it stays open while rivals move. */
  const [picked, setPicked] = useState<Pick | null>(null);
  /** Unseen sketches that somebody at this screen has pressed to look at. */
  const [seen, see] = useState<readonly number[]>([]);
  /** A neighbour whose workshop is on show. */
  const [visit, setVisit] = useState<number | null>(null);
  const [advice, setAdvice] = useState<{ game: Game; move: number; text: string } | null>(null);
  /** The turn the coach is thinking about. */
  const [asked, setAsked] = useState<Game | null>(null);
  const [tipsOn, flipTips] = useSwitch('goldseam.tips');
  /** The tips this person has already been told. */
  const [told, tell] = useWords('goldseam.told2');
  /** The position whose tip has been put away. One tip in a turn is enough. */
  const [heard, setHeard] = useState<Game | null>(null);
  const [replayAt, setReplayAt] = useState(0);
  /** What the coach says about a finished game, and the turn somebody is looking at. */
  const [verdict, setVerdict] = useState<{ session: Session; lapses: readonly Lapse[] } | null>(null);
  const [lapse, setLapse] = useState<Lapse | null>(null);
  const [puzzleAt, setPuzzleAt] = useState(0);
  const [solved, solve] = useWords('goldseam.solved');
  /** Every pot that ever came home to somebody at this screen. */
  const [made, collect] = useWords('goldseam.cabinet');
  const pots = useMemo(() => cabinetOf(made), [made]);
  /** Where the person at this screen stands among the rivals, and the last game that counted for it. */
  const [rung, setRung] = useState(() => rungOf(store.getItem('goldseam.rung')));
  const [climbed, setClimbed] = useState<{ session: Session; by: number } | null>(null);
  /** Nobody has played on this browser yet. */
  const fresh = tipsOn && told.size === 0;
  /** What the move is worth that somebody tried in a puzzle, and the position it was tried in. */
  const [tried, setTried] = useState<ReturnType<typeof judged> & { from: Game | null } | null>(null);
  const right = tried !== null && tried.mine > tried.other;

  useKeptFocus();
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const puzzle = screen === 'puzzle' ? PUZZLES[puzzleAt]! : null;
  // In a puzzle the rivals only answer a wrong move, to show what is wrong with it.
  const play = useGame(stage, store, screen === 'play' || (puzzle !== null && tried !== null && !right));
  const { session, frames, game } = play;
  const latest = useRef(game);
  latest.current = game;

  // The 3D town, when it can be drawn. Otherwise the plain hillside stays.
  useEffect(() => {
    let closed = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    void createStage(canvas.current!, { still }).then((made) => {
      if (closed) made?.dispose();
      else {
        stage.current = made;
        setTown(made ? 'on' : 'off');
      }
    });
    return () => {
      closed = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => audio.setSound(soundOn), [soundOn]);
  useEffect(() => audio.setMusic(musicOn && soundOn), [musicOn, soundOn]);
  useEffect(() => {
    // Browsers allow sound only after a click or a key.
    const events = ['pointerdown', 'keydown'] as const;
    const wake = () => {
      audio.wake();
      for (const e of events) removeEventListener(e, wake);
    };
    for (const e of events) addEventListener(e, wake);
    return () => { for (const e of events) removeEventListener(e, wake); };
  }, []);

  // A game link opens as a replay, so it never replaces a saved game until somebody plays on.
  useEffect(() => {
    const read = () => {
      const code = /game=([\w-]+)/.exec(location.hash)?.[1];
      if (!code) return;
      try {
        play.open(fromRecord(decode(code)), true);
        setReplayAt(0);
        setLapse(null);
        show('replay');
      } catch {
        setNotice(code[0] === '1' ? 'This game was played with older rules. It cannot be opened any more.' : 'This game link is damaged. Ask for it again.');
      }
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);

  // The town keeps the kiln inside the part of the window that no plate covers. Set before anything is painted.
  useLayoutEffect(() => {
    const el = view.current;
    if (!stageOn || !el) return;
    const fit = () => {
      const { left: x, top: y, width, height } = el.getBoundingClientRect();
      stage.current?.frame({ x, y, width, height });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      removeEventListener('resize', fit);
    };
  }, [screen, stageOn]);

  // On the start screen the town shows today's deal, before anybody has moved.
  const today = useMemo(() => newGame(3, todaySeed(new Date())), []);
  const picture = screen === 'start' ? today : screen === 'replay' ? null : play.settled;
  useLayoutEffect(() => {
    if (picture) stage.current?.show(picture);
  }, [picture, stageOn]);

  // What the last move brought to the table, such as a visit or the last round.
  // At once, or it would replace what a quick click puts there.
  useLayoutEffect(() => { if (play.news) setNotice(play.news); }, [play.news]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setPicked(null); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const finished = screen === 'play' && game?.phase === 'over' ? session : null;
  useEffect(() => {
    if (!finished || verdict?.session === finished) return;
    const stop = new AbortController();
    review(finished, frames, namesOf(finished.seats), thinker, stop.signal).then((lapses) => setVerdict({ session: finished, lapses }), () => { /* they left */ });
    return () => stop.abort();
  }, [finished]);

  useEffect(() => {
    if (!finished || climbed?.session === finished) return;
    const next = climb(rung, finished.seats, game!.winners);
    if (next === null) return;
    setRung(next);
    store.setItem('goldseam.rung', String(next));
    setClimbed({ session: finished, by: next - rung });
  }, [finished]);

  useEffect(() => {
    if (screen !== 'play' || !session || !play.settled) return;
    collect(...play.settled.players.flatMap((p, seat) => (session.seats[seat]!.kind === 'person' ? p.pots.map((sketch, i) => wordOf(sketch, p.seams[i]!)) : [])));
  }, [play.settled]);

  // The verdict comes once the move has been acted out.
  const judgedNow = tried !== null && play.settled !== tried.from;
  useEffect(() => {
    if (!judgedNow || !right || latest.current?.phase === 'over') return;
    const chime = setTimeout(() => audio.play('visit'), 400);
    return () => clearTimeout(chime);
  }, [judgedNow, right]);

  const myTurn = play.legal.size > 0;
  useEffect(() => { if (myTurn) setVisit(null); }, [myTurn]);

  const hinted = advice !== null && advice.game === game && myTurn ? advice : null;
  const tip = useMemo(() => (screen === 'play' && session && game && tipsOn && myTurn && heard !== game
    ? tipFor(game, game.seat, session.seats.map((_, seat) => seatName(session.seats, seat)), told)
    : null), [screen, session, game, tipsOn, myTurn, heard, told]);

  function remember(id: string) {
    tell(id);
    setHeard(game);
  }

  function begin(seats: readonly Seat[], seed: number) {
    play.open(newSession(seats, seed));
    enter('play');
  }

  /** Against rivals that fit the person at this screen. */
  function quick() {
    const seats = seatsFor(LADDER[rung]!);
    begin(seats, randomSeed());
    if (!fresh) setNotice(`${rivalsText(seats)}.`);
  }

  function openPuzzle(at: number) {
    play.open(puzzleSession(PUZZLES[at]!, RIVAL_NAMES), true);
    setPuzzleAt(at);
    enter('puzzle');
    setNotice(taskOf(at));
  }

  function show(next: typeof screen) {
    setScreen(next);
    setNotice(null);
    setTried(null);
    setPlate(null);
    setPicked(null);
    setVisit(null);
    see([]);
  }

  function enter(next: typeof screen) {
    show(next);
    if (location.hash) history.replaceState(null, '', location.pathname);
  }

  function leave() {
    play.open(null);
    enter('start');
  }

  function watch(at: number, about?: Lapse) {
    setReplayAt(at);
    setLapse(about ?? null);
    enter('replay');
  }

  /** Takes the game back to a position of the replay and plays it from there. */
  function playFrom(at: number) {
    play.open({ ...session!, moves: session!.moves.slice(0, at) });
    enter('play');
  }

  function act(move: number) {
    if (tip && !hinted) remember(tip.id);
    if (puzzle) {
      const worth = judged(puzzle, game!, move);
      setTried({ ...worth, from: play.settled });
      setNotice(null);
      if (worth.mine > worth.other && !hinted) solve(idOf(puzzle));
    }
    setPicked(null);
    play.act(move);
  }

  async function hint() {
    if (!game || asked === game) return;
    if (puzzle) {
      const move = answerTo(puzzle, game);
      setNotice(null);
      return setAdvice({ game, move, text: `${order(game, move)}. ${puzzle.why}` });
    }
    setAsked(game);
    const { move } = await thinker.think(game, 'coach');
    const why = await thinker.explain(game, move, namesOf(session!.seats));
    setAsked((now) => (now === game ? null : now));
    // The thought can arrive after somebody has moved or left.
    if (latest.current === game) setAdvice({ game, move, text: `${order(game, move)}. ${why}` });
  }

  async function copyLink() {
    const url = `${location.origin}${location.pathname}#game=${encode(toRecord(session!))}`;
    setPlate(null);
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Link copied. Whoever opens it can watch this game.');
    } catch {
      prompt('Copy this link:', url);
    }
  }

  const table = screen === 'replay' ? frames[replayAt] : play.table;
  const counted = climbed !== null && climbed.session === session ? climbed : null;
  const shown = screen === 'replay' && lapse?.at === replayAt ? lapse : null;
  const note = (text: string, buttons?: ComponentChildren) => (
    <div class="message plate" key={text}>
      <p>{text}</p>
      {buttons ? <div class="message-buttons">{buttons}</div> : null}
    </div>
  );
  const choosing = game?.phase === 'choose' && myTurn && screen !== 'replay';
  /** On the table a notice stands in the town, where it hides nothing that matters, unless something else is said there. */
  const inTown = screen === 'start' || game?.phase === 'over' || shown || tried || hinted || tip || choosing ? null : notice;

  return (
    <div class="app" data-town={town}>
      <div class="hill" aria-hidden="true" style={{ '--light': LAND.light, '--meadow': LAND.meadow, '--wood': LAND.wood }} />
      <canvas class="stage-canvas" ref={canvas} aria-hidden="true" />

      {screen === 'start' ? (
        <Start
          saved={loadSession(store) !== null}
          fresh={fresh}
          rivals={LADDER[rung]!}
          pots={pots}
          flat={town === 'off'}
          viewRef={view}
          soundOn={soundOn}
          onSound={flipSound}
          onQuick={quick}
          onBegin={(seats, daily) => {
            begin(seats, daily ? todaySeed(new Date()) : randomSeed());
            if (daily) setNotice('Everybody gets this same deal today.');
          }}
          onContinue={() => {
            const saved = loadSession(store);
            if (!saved) return setNotice('That game is not saved any more.');
            play.open(saved);
            enter('play');
          }}
          onPuzzles={() => openPuzzle(nextPuzzle(PUZZLES, 0, solved))}
          onPots={() => setPlate('pots')}
          onHelp={() => setPlate('help')}
        />
      ) : session && table ? (() => {
        const { moves, seats } = session;
        const n = seats.length;
        const at = screen === 'replay' ? replayAt : frames.length - 1;
        const isPerson = (seat: number) => seats[seat]!.kind === 'person';
        // While computers move, the next person at this screen already sees their own workshop.
        const next = [0, 1, 2, 3].map((i) => (table.seat + i) % n).find(isPerson) ?? 0;
        const home = screen === 'replay' ? (table.phase === 'over' ? table.winners[0]! : table.seat) : next;
        const viewSeat = visit ?? home;
        let quiet = at;
        while (quiet > 0 && !isPerson(frames[quiet - 1]!.seat)) quiet--;
        return (
          <Table
            session={session}
            game={table}
            viewSeat={viewSeat}
            homeSeat={home}
            legal={screen !== 'replay' && !tried && viewSeat === table.seat ? play.legal : NOTHING}
            deeds={deedsAt(frames, moves, at)}
            marks={marksBetween(frames, moves, screen === 'replay' ? Math.max(0, at - 1) : quiet, at)}
            resting={tried !== null && (right || myTurn)}
            task={puzzle && !tried ? taskOf(puzzleAt) : null}
            picked={picked}
            seen={seen}
            point={visit !== null ? null : shown ? pointOf(shown.better) : hinted ? pointOf(hinted.move) : tip?.point ?? null}
            message={shown ? note(`${order(table, shown.better)}. ${shown.why}`, (
              <button type="button" class="primary" onClick={() => playFrom(shown.at)}>Play from here</button>
            )) : puzzle && tried ? (!judgedNow ? null : right ? note(
              `Your chances are ${tried.mine}% now. No other move gives you more than ${tried.other}%. ${puzzle.why}${PUZZLES.every((p) => solved.has(idOf(p))) ? ` You have solved all ${PUZZLES.length} puzzles.` : ''}`,
              <button type="button" class="primary" onClick={() => openPuzzle(nextPuzzle(PUZZLES, puzzleAt + 1, solved))}>Next puzzle</button>,
            ) : note(
              `${game!.phase === 'over' ? `${winsText(seats, game!.winners)}.` : `Your chances are ${tried.mine}% now.`} There is a better move.`,
              <button type="button" class="primary" onClick={() => openPuzzle(puzzleAt)}>Try again</button>,
            )) : hinted ? note(hinted.text, (
              <>
                <button type="button" class="primary" onClick={() => act(hinted.move)}>Do it</button>
                <button type="button" onClick={() => setAdvice(null)}>Not now</button>
              </>
            )) : tip ? note(tip.text, (
              <>
                <button type="button" onClick={() => remember(tip.id)}>Got it</button>
                <button type="button" class="quiet" onClick={flipTips}>No more tips</button>
              </>
            )) : choosing ? note('More than one collector wants to visit you. Choose one.')
              : inTown ? note(inTown) : null}
            flat={town === 'off'}
            viewRef={view}
            tools={
              <div class="tools plate">
                {screen === 'play' ? (
                  <button type="button" aria-label="Undo" title="Undo" disabled={!play.canUndo} onClick={play.undo}><Icon name="undo" /></button>
                ) : null}
                {screen !== 'replay' ? (
                  <button type="button" aria-label="Hint" title="Hint" aria-busy={myTurn && asked === game} disabled={!myTurn || tried !== null} onClick={() => void hint()}><Icon name="hint" /></button>
                ) : null}
                <button type="button" aria-label="Sound" title="Sound" aria-pressed={soundOn} onClick={flipSound}><Icon name={soundOn ? 'sound' : 'mute'} /></button>
                <button type="button" aria-label="Menu" title="Menu" onClick={() => setPlate('menu')}><Icon name="menu" /></button>
              </div>
            }
            footer={screen === 'replay' ? (
              <ReplayBar session={session} frames={frames} at={replayAt} go={setReplayAt} paused={shown !== null} stage={stage} stageOn={stageOn}
                onPlay={() => playFrom(replayAt)} onDone={() => enter('play')} />
            ) : undefined}
            act={act}
            pick={(pick) => {
              if (pick !== null) audio.play('tap');
              setPicked(pick);
            }}
            see={(sketch) => see([...seen, sketch])}
            look={(seat) => setVisit(seat === home ? null : seat)}
            onPot={setPot}
          />
        );
      })() : null}

      {screen === 'play' && session && game?.phase === 'over' && !play.acting ? (
        <EndPlate session={session} frames={frames} lapses={verdict?.session === session ? verdict.lapses : null}
          next={counted?.by ? `The next game is ${counted.by > 0 ? 'harder' : 'easier'}: ${rivalsText(seatsFor(LADDER[rung]!))}.` : null}
          onAgain={() => (counted ? quick() : begin(session.seats, randomSeed()))} onWatch={watch} onCopy={() => void copyLink()} onLeave={leave} onPot={setPot} />
      ) : null}
      {plate === 'pots' ? <CabinetPlate pots={pots} onPot={setPot} onClose={() => setPlate(null)} /> : null}
      {pot ? <PotPlate pot={pot} onClose={() => setPot(null)} /> : null}

      {plate === 'help' ? <HelpPlate onClose={() => setPlate(null)} /> : null}
      {plate === 'menu' ? (
        <MenuPlate
          musicOn={musicOn}
          onMusic={flipMusic}
          tipsOn={tipsOn}
          onTips={flipTips}
          onHelp={() => setPlate('help')}
          onWatch={screen === 'play' && frames.length > 1 ? () => watch(0) : null}
          onCopy={puzzle ? null : () => void copyLink()}
          onLeave={leave}
          onClose={() => setPlate(null)}
        />
      ) : null}

      <div role="status">{notice && !inTown ? <p class="notice plate" key={notice} popover="manual" ref={raise}>{notice}</p> : null}</div>
    </div>
  );
}

