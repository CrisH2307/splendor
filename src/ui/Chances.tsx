import { useMemo, useState } from 'preact/hooks';
import { Icon } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import type { Game } from '../engine/game.ts';
import type { Session } from '../session/session.ts';
import { swings, winLines } from '../session/story.ts';
import { Pennant } from './parts.tsx';
import { cap, deed, isYou, seatName } from './text.ts';

const HEIGHT = 100;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** How the chances to win moved from the deal to the end: every potter's share of the whole, turn by turn. */
export function Chances({ session, frames, onWatch }: { session: Session; frames: readonly Game[]; onWatch: (at: number) => void }) {
  const { seats, moves } = session;
  const lines = useMemo(() => winLines(frames), [frames]);
  const moments = useMemo(() => swings(frames, lines), [frames, lines]);
  const end = frames.length - 1;
  const [at, setAt] = useState(end);
  const winner = frames[end]!.winner;

  const what = (move: number) => `${seatName(seats, frames[move]!.seat)} ${deed(frames[move]!, moves[move]!)}`;
  const title = at === 0 ? 'The deal' : what(at - 1);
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
          onInput={(e) => setAt(Number(e.currentTarget.value))} onClick={() => onWatch(at)} />
      </div>
      <p class="readout" aria-hidden="true">
        <span class="readout-title">{title}</span>
        {lines[at]!.map((share, seat) => <span key={seat}><Pennant seat={seat} /><b>{percent(share)}</b> {seatName(seats, seat)}</span>)}
      </p>
      {moments.length > 0 ? (
        <ul class="moments">
          {moments.map(({ at: move, before, after }) => (
            <li key={move}>
              <button type="button" onClick={() => onWatch(move)} onPointerEnter={() => setAt(move + 1)} onFocus={() => setAt(move + 1)}>
                <Icon name="play" />
                <span><b>{what(move)}.</b> {cap(isYou(seats, winner) ? 'your' : `${seatName(seats, winner)}'s`)} chances {after > before ? 'rose' : 'fell'} from {percent(before)} to {percent(after)}.</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
