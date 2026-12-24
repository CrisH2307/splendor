import { useState } from 'preact/hooks';
import { Wordmark } from '../art/index.tsx';
import { LEVELS, type Level } from '../ai/client.ts';
import { PERSON, type Seat } from '../session/session.ts';
import { cap, RIVAL_NAMES } from './text.ts';

type Choice = { readonly kind: 'computer'; readonly level: Level } | { readonly kind: 'friend' };

/** Seats for you plus the chosen rivals. The first potter is always the person at this screen. */
export function seatsFor(choices: readonly Choice[]): Seat[] {
  return [PERSON, ...choices.map((c, i): Seat => (c.kind === 'friend' ? PERSON : { kind: 'computer', level: c.level, name: RIVAL_NAMES[i]! }))];
}

export const QUICK_RIVALS: Choice[] = [{ kind: 'computer', level: 'journeyman' }, { kind: 'computer', level: 'journeyman' }];

export function Start(props: {
  saved: boolean;
  soundOn: boolean;
  onQuick(seats: Seat[]): void;
  onToday(seats: Seat[]): void;
  onNew(seats: Seat[]): void;
  onContinue(): void;
  onHelp(): void;
  onSound(): void;
}) {
  const [setup, setSetup] = useState(false);
  const [count, setCount] = useState(2);
  const [choices, setChoices] = useState<Choice[]>([
    { kind: 'computer', level: 'journeyman' },
    { kind: 'computer', level: 'journeyman' },
    { kind: 'computer', level: 'journeyman' },
  ]);
  const rivals = choices.slice(0, count);

  return (
    <main class="start">
      <section class="start-plate plate" aria-labelledby="start-title">
        <h1 id="start-title" class="wordmark"><Wordmark height={64} /></h1>
        <p class="lede">Two to four potters share one kiln.</p>
        <div class="start-actions">
          <button type="button" class="primary big" onClick={() => props.onQuick(seatsFor(QUICK_RIVALS))}>Quick game</button>
          {props.saved ? <button type="button" class="big" onClick={props.onContinue}>Continue</button> : null}
          <button type="button" class="big" onClick={() => setSetup(!setup)} aria-expanded={setup}>New game</button>
          <button type="button" class="big" onClick={() => props.onToday(seatsFor(QUICK_RIVALS))}>Today's kiln</button>
          <button type="button" onClick={props.onHelp}>How to play</button>
          <button type="button" aria-pressed={props.soundOn} onClick={props.onSound}>Sound {props.soundOn ? 'on' : 'off'}</button>
        </div>
        {setup ? (
          <form class="setup" onSubmit={(e) => { e.preventDefault(); props.onNew(seatsFor(rivals)); }}>
            <label>
              Rivals
              <select value={count} onChange={(e) => setCount(Number((e.target as HTMLSelectElement).value))}>
                {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            {rivals.map((choice, i) => (
              <label key={i}>
                Rival {i + 1}
                <select
                  value={choice.kind === 'friend' ? 'friend' : choice.level}
                  onChange={(e) => {
                    const value = (e.target as HTMLSelectElement).value;
                    const next = choices.slice();
                    next[i] = value === 'friend' ? { kind: 'friend' } : { kind: 'computer', level: value as Level };
                    setChoices(next);
                  }}
                >
                  {LEVELS.map((level) => <option key={level} value={level}>Computer, {cap(level)}</option>)}
                  <option value="friend">A friend on this screen</option>
                </select>
              </label>
            ))}
            <button type="submit" class="primary">Start</button>
          </form>
        ) : null}
      </section>
    </main>
  );
}
