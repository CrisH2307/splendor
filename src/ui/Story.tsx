import { useMemo, useState } from 'preact/hooks';
import { Icon } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import type { Game } from '../engine/game.ts';
import { habitOf, type Lapse } from '../session/review.ts';
import type { Session } from '../session/session.ts';
import { swings, winLines } from '../session/story.ts';
import { Pennant } from './parts.tsx';
import { deed, isYou, order, percent, seatName } from './text.ts';

const HEIGHT = 100;

/** More rows than this push the buttons off a small screen. */
const ROWS = 4;

interface Played {
  session: Session;
  frames: readonly Game[];
}

const told = ({ seats, moves }: Session, frames: readonly Game[], move: number) =>
  `${seatName(seats, frames[move]!.seat)} ${deed(frames[move]!, moves[move]!)}`;

/** How a finished game went: the chances to win, the moves that turned them, and what the coach would have done. */
export function Story({ session, frames, lapses, onWatch }: Played & {
  lapses: readonly Lapse[] | null;
  onWatch: (at: number, lapse?: Lapse) => void;
}) {
  const lines = useMemo(() => winLines(frames), [frames]);
  const turns = useMemo(() => swings(frames, lines), [frames, lines]);
  const [at, setAt] = useState(frames.length - 1);
  const { seats } = session;
  const { winner } = frames.at(-1)!;
  const chances = (seat: number) => (isYou(seats, seat) ? 'Your chances' : `${seatName(seats, seat)}'s chances`);

  const advice = (lapses ?? []).map((lapse) => ({
    at: lapse.at, lapse,
    text: `Better: ${order(frames[lapse.at]!, lapse.better).toLowerCase()}. ${chances(lapse.seat)} would be ${percent(lapse.could)}, not ${percent(lapse.played)}.`,
  }));
  const rest = turns.filter((turn) => advice.every((a) => a.at !== turn.at)).slice(0, ROWS - advice.length).map((turn) => ({
    at: turn.at, lapse: undefined,
    text: `${chances(winner)} ${turn.after > turn.before ? 'rose' : 'fell'} from ${percent(turn.before)} to ${percent(turn.after)}.`,
  }));
  const people = seats.some((seat) => seat.kind === 'person');
  const you = seats.findIndex((_, seat) => isYou(seats, seat));
  const habit = useMemo(() => (you < 0 || you === winner ? null : habitOf(session, frames, you)), [frames]);

  return (
    <section class="story" aria-label="How the game went">
      <Chances session={session} frames={frames} lines={lines} at={at} setAt={setAt} />
      <ul class="moments">
        {[...advice, ...rest].sort((a, b) => a.at - b.at).map(({ at: move, lapse, text }) => (
          <li key={move}>
            <button type="button" onClick={() => onWatch(move, lapse)} onPointerEnter={() => setAt(move + 1)} onFocus={() => setAt(move + 1)}>
              <Icon name={lapse ? 'hint' : 'play'} />
              <span><b>{told(session, frames, move)}.</b> {text}</span>
            </button>
          </li>
        ))}
      </ul>
      {habit ? <p>{habit}</p> : null}
      {people && (lapses ? lapses.length === 0 && !habit : true) ? (
        <p class="muted" role="status">{lapses ? 'The coach has nothing to add.' : 'The coach is going over the game.'}</p>
      ) : null}
    </section>
  );
}

/** How the chances to win moved from the deal to the end: every potter's share of the whole, turn by turn. */
function Chances({ session, frames, lines, at, setAt }: Played & {
  lines: readonly (readonly number[])[];
  /** The position under the pointer. */
  at: number; setAt: (at: number) => void;
}) {
  const { seats } = session;
  const end = frames.length - 1;
  const title = at === 0 ? 'The deal' : told(session, frames, at - 1);
  // Shares are stacked from the bottom, so the lowest band is the first potter's.
  const edge = (i: number, seat: number) => HEIGHT * (1 - lines[i]!.slice(0, seat).reduce((a, b) => a + b, 0));
  const band = (seat: number) => {
    const up = lines.map((_, i) => `${i},${edge(i, seat + 1)}`);
    const down = lines.map((_, i) => `${i},${edge(i, seat)}`).reverse();
    return `M${up.join('L')}L${down.join('L')}Z`;
  };
  const openings = frames.flatMap((frame, i) => (i > 0 && frame.kiln.length === 0 && frames[i - 1]!.kiln.length > 0 ? [i] : []));

  return (
    <section class="chances" aria-label="Chances to win">
      <h3>Chances to win</h3>
      <div class="chart" onPointerMove={(e) => {
        const { left, width } = e.currentTarget.getBoundingClientRect();
        setAt(Math.min(end, Math.max(0, Math.round(((e.clientX - left) / width) * end))));
      }}>
        <svg viewBox={`0 0 ${end} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {seats.map((_, seat) => <path key={seat} d={band(seat)} fill={SEAT_COLORS[seat]} />)}
          <path class="half" d={`M0 50H${end}`} />
          <path class="cross" d={`M${at} 0V${HEIGHT}`} />
        </svg>
        {openings.map((i) => <span key={i} class="chart-opening" style={{ left: `${(100 * i) / end}%` }} title="The kiln opened"><Icon name="kiln" /></span>)}
        <input type="range" min={0} max={end} value={at} aria-label="Moment of the game"
          aria-valuetext={`${title}. ${lines[at]!.map((share, seat) => `${seatName(seats, seat)} ${percent(share)}`).join(', ')}`}
          onInput={(e) => setAt(Number(e.currentTarget.value))} />
      </div>
      <p class="readout" aria-hidden="true">
        <span class="readout-title">{title}</span>
        {lines[at]!.map((share, seat) => <span key={seat}><Pennant seat={seat} /><b>{percent(share)}</b> {seatName(seats, seat)}</span>)}
      </p>
    </section>
  );
}
