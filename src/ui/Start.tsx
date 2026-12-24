import { useState } from 'preact/hooks';
import { LEVELS, type Level } from '../ai/levels.ts';
import { Icon, KilnDrawing, Lettering, PotDrawing, Wordmark } from '../art/index.tsx';
import { SKETCHES } from '../engine/content.ts';
import { PERSON, type Seat } from '../session/session.ts';
import { Pennant } from './parts.tsx';
import { Dialog } from './Plates.tsx';
import { RIVAL_NAMES, cap } from './text.ts';

/** Who sits in a rival's chair: a computer of some level, a friend at this screen, or nobody. */
type Chair = Level | 'friend' | 'nobody';

const HOW_HARD: Record<Level, string> = { apprentice: 'easy', journeyman: 'medium', master: 'hard', elder: 'very hard' };

const QUICK: readonly Chair[] = ['journeyman', 'journeyman', 'nobody'];
/** Kinder rivals while the tips explain the game. */
const FIRST: readonly Chair[] = ['apprentice', 'apprentice', 'nobody'];

/** Pots for the kiln on the start screen: a vase, a teapot and a plate. */
const SHOWN = [5, 11, 16].map((sketch, seat) => ({ sketch, seams: seat === 1 ? 2 : 0, seat }));

/** The first potter is always the person at this screen. */
const seatsFor = (chairs: readonly Chair[]): Seat[] => [
  PERSON,
  ...chairs.flatMap((chair, i): Seat[] =>
    chair === 'nobody' ? [] : chair === 'friend' ? [PERSON] : [{ kind: 'computer', level: chair, name: RIVAL_NAMES[i]! }]),
];

export function Start({ saved, fresh, pots, flat, viewRef, soundOn, onSound, onBegin, onContinue, onPuzzles, onPots, onHelp }: {
  saved: boolean;
  /** Nobody has played on this browser yet. */
  fresh: boolean;
  /** The pots in the cabinet, the newest one last. */
  pots: ReadonlyMap<number, number>;
  /** This browser cannot draw the town in 3D. */
  flat: boolean;
  viewRef: { current: HTMLElement | null };
  soundOn: boolean;
  onSound(): void;
  onBegin(seats: readonly Seat[], daily: boolean): void;
  onContinue(): void;
  onPuzzles(): void;
  onPots(): void;
  onHelp(): void;
}) {
  const [setup, setSetup] = useState(false);
  const [chairs, setChairs] = useState<readonly Chair[]>(QUICK);
  const newest = [...pots.keys()].at(-1);
  const seat = (i: number, chair: Chair) => setChairs((all) => all.with(i, chair));
  /** The seat in the game, which gives a potter their name and colour. Empty chairs do not count. */
  const seatOf = (i: number) => 1 + chairs.slice(0, i).filter((chair) => chair !== 'nobody').length;
  const sign = (text: string, act: () => void, main = false) => (
    <button type="button" class={`sign${main ? ' is-main' : ''}`} onClick={act}><Lettering text={text} /></button>
  );
  return (
    <main class="start">
      <div class="start-view" ref={(el) => { viewRef.current = el; }}>{flat ? <KilnDrawing spots={4} pots={SHOWN} /> : null}</div>
      <header>
        <h1><Wordmark height={132} /></h1>
        <p class="lede"><Lettering text="Two to four potters share one kiln." edge="#16336b" /></p>
      </header>
      <nav class="signpost" aria-label="Start">
        {saved ? sign('Continue', onContinue, true) : null}
        {fresh ? sign('First game', () => onBegin(seatsFor(FIRST), false), !saved) : sign('Quick game', () => onBegin(seatsFor(QUICK), false), !saved)}
        {sign('New game', () => setSetup(true))}
        {sign("Today's kiln", () => onBegin(seatsFor(QUICK), true))}
        {sign('Puzzles', onPuzzles)}
        {sign('How to play', onHelp)}
      </nav>
      <div class="start-corner">
        {newest === undefined ? null : (
          <button type="button" class="plate" aria-label={`Your pots, ${pots.size} of ${SKETCHES.length}`} title="Your pots" onClick={onPots}>
            <PotDrawing id={newest} seams={pots.get(newest)} size={44} /> {pots.size} of {SKETCHES.length}
          </button>
        )}
        <button type="button" class="plate" aria-label="Sound" title="Sound" aria-pressed={soundOn} onClick={onSound}>
          <Icon name={soundOn ? 'sound' : 'mute'} />
        </button>
      </div>
      {setup ? (
        <Dialog title="New game" kind="setup" onClose={() => setSetup(false)}>
          <form onSubmit={(e) => { e.preventDefault(); onBegin(seatsFor(chairs), false); }}>
            {chairs.map((chair, i) => (
              <label key={i}>
                {chair === 'nobody' ? <span /> : <Pennant seat={seatOf(i)} />}
                <span>{chair === 'nobody' ? `Chair ${i + 2}` : chair === 'friend' ? `Potter ${seatOf(i) + 1}` : RIVAL_NAMES[i]}</span>
                <select value={chair} onChange={(e) => seat(i, e.currentTarget.value as Chair)}>
                  {LEVELS.map((level) => <option key={level} value={level}>{cap(level)}, {HOW_HARD[level]}</option>)}
                  <option value="friend">A friend at this screen</option>
                  {i > 0 ? <option value="nobody">Nobody</option> : null}
                </select>
              </label>
            ))}
            <button type="submit" class="primary">Start</button>
          </form>
        </Dialog>
      ) : null}
    </main>
  );
}
