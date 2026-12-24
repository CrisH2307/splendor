import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../art/index.tsx';
import type { Game } from '../engine/game.ts';
import type { Stage } from '../scene/api.ts';
import { eventsOf, type Session } from '../session/session.ts';
import { sendFlights } from './flights.tsx';
import { Pennant } from './parts.tsx';
import { cap, deed, seatName } from './text.ts';
import { wait } from './useGame.ts';

/** Time to read one move before the next. */
const PACE = 1000;

/** Walks through a finished or a shared game. Steps forward are acted out, jumps are not. */
export function ReplayBar({ session, frames, at, go, paused, stage, stageOn, onPlay, onDone }: {
  session: Session; frames: readonly Game[]; at: number; go: (at: number) => void;
  /** Opens at rest, because there is something to read first. */
  paused: boolean;
  stage: { readonly current: Stage | null }; stageOn: boolean; onPlay: () => void; onDone: () => void;
}) {
  const end = frames.length - 1;
  const [playing, setPlaying] = useState(end > 0 && !paused);
  const shown = useRef(at);
  const last = at > 0 ? { by: frames[at - 1]!.seat, text: deed(frames[at - 1]!, session.moves[at - 1]!) } : null;

  useEffect(() => {
    const forward = at === shown.current + 1;
    shown.current = at;
    const town = stage.current;
    if (!forward) town?.show(frames[at]!);
    else sendFlights(frames[at - 1]!, session.moves[at - 1]!, town);
    const acted = forward && town ? town.play(eventsOf(frames[at - 1]!, session.moves[at - 1]!).events, frames[at]!) : Promise.resolve();
    let left = false;
    void acted.then(() => wait(PACE)).then(() => {
      if (left || !playing) return;
      if (at < end) go(at + 1);
      else setPlaying(false);
    });
    return () => { left = true; };
  }, [at, playing, stageOn]);

  const jump = (to: number) => {
    setPlaying(false);
    go(Math.min(end, Math.max(0, to)));
  };
  return (
    <footer class="replay plate" aria-label="Replay">
      <p class="replay-text">
        {last ? <><Pennant seat={last.by} /><b>{seatName(session.seats, last.by)}</b> {last.text}</> : cap('the deal')}
      </p>
      <input type="range" min={0} max={end} value={at} aria-label="Move" aria-valuetext={`Move ${at} of ${end}`}
        onInput={(e) => jump(Number(e.currentTarget.value))} />
      <div class="replay-buttons">
        <button type="button" aria-label="One move back" title="One move back" disabled={at === 0} onClick={() => jump(at - 1)}><Icon name="back" /></button>
        <button type="button" class="primary" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}
          onClick={() => {
            if (!playing && at === end) go(0);
            setPlaying(!playing);
          }}><Icon name={playing ? 'pause' : 'play'} /></button>
        <button type="button" aria-label="One move on" title="One move on" disabled={at === end} onClick={() => jump(at + 1)}><Icon name="next" /></button>
        <span class="muted">{at} of {end}</span>
        {frames[at]!.phase === 'over' ? null : <button type="button" onClick={onPlay}>Play from here</button>}
        <button type="button" onClick={onDone}>Done</button>
      </div>
    </footer>
  );
}
