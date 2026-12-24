import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CollectorPortrait, Icon, Lettering, PotDrawing, SeamMark, Square, type IconName } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { SKETCHES } from '../engine/content.ts';
import { READY, RULES, type Game } from '../engine/game.ts';
import type { Turntable } from '../scene/api.ts';
import { createTurntable } from '../scene/index.ts';
import type { Lapse } from '../session/review.ts';
import type { Session } from '../session/session.ts';
import { Cup, Pennant, PotShelf, Ready, Shield, type Finished } from './parts.tsx';
import { Story } from './Story.tsx';
import { GLAZE_NAME, TIER_NAME, potName, seatName, winsText } from './text.ts';
import type { Opening } from './useGame.ts';

/** A plate above everything else. The browser keeps the focus inside, closes it with Escape and gives the focus back. */
export function Dialog({ title, kind, onClose, children }: { title: string; kind: string; onClose?: () => void; children: ComponentChildren }) {
  const el = useRef<HTMLDialogElement>(null);
  // An ordinary effect is cleaned up after the plate has left the page, too late to give anything back.
  useLayoutEffect(() => {
    const plate = el.current!;
    plate.showModal();
    return () => plate.close();
  }, []);
  return (
    <dialog ref={el} class={`plate ${kind}`} aria-label={title}
      // A plate that is already gone still says that it was closed.
      onClose={() => { if (el.current) onClose?.(); }}
      onCancel={(e) => { if (!onClose) e.preventDefault(); }} onClick={(e) => { if (onClose && e.target === el.current) onClose(); }}>
      <div class="dialog-body">
        <h2><Lettering text={title} /></h2>
        {children}
      </div>
    </dialog>
  );
}

/** One pot, large, to turn around and look at from all sides. */
export function PotPlate({ pot: { sketch, seams }, onClose }: { pot: Finished; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [flat, setFlat] = useState(false);
  const { tier, glaze, renown } = SKETCHES[sketch]!;
  useEffect(() => {
    let closed = false;
    let wheel: Turntable | null = null;
    void createTurntable(canvas.current!).then((made) => {
      if (closed) return made?.dispose();
      wheel = made;
      if (made) made.show(sketch, seams);
      else setFlat(true);
    });
    return () => {
      closed = true;
      wheel?.dispose();
    };
  }, []);
  const total = renown + (seams > 0 ? RULES.mend : 0);
  return (
    <Dialog title={potName(sketch)} kind="pot" onClose={onClose}>
      <p>{TIER_NAME(tier)}, {total > 0 ? `${total} renown` : 'no renown'}. {seams > 0
        ? <><SeamMark size={18} /> Mended with {seams} gold.</>
        : `Whole, so it taught ${GLAZE_NAME(glaze).toLowerCase()}.`}</p>
      {flat ? <div class="pot-view"><PotDrawing id={sketch} seams={seams} size={320} /></div>
        : <canvas class="pot-view" ref={canvas} tabIndex={0} role="img" aria-label={`${potName(sketch)}. Drag it or use the arrow keys to turn it.`} />}
      <button type="button" class="primary" onClick={onClose}>Close</button>
    </Dialog>
  );
}

const Gain = ({ renown }: { renown: number }) =>
  renown > 0 ? <span class="gain"><Lettering text={`+${renown}`} weight={10} /> renown</span> : null;

/** What came out of the kiln, and who came to look. It lies beside the kiln, so the town stays in view. */
export function OpeningPlate({ opening: { events }, session: { seats }, done, onDone }: { opening: Opening; session: Session; done: string; onDone: () => void }) {
  const pots = events.flatMap((e) => (e.t === 'open' ? e.pots : []));
  const visits = events.flatMap((e) => (e.t === 'visit' ? [e] : []));
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current!.focus({ preventScroll: true }), []);
  return (
    <section class="opening plate" aria-label="The kiln is open">
      <h2><Lettering text="Fresh from the kiln" /></h2>
      <div class="opening-news">
      <ul class="opening-pots">
        {pots.map(({ sketch, seat, seams }, i) => (
          <li key={i} style={{ '--i': i }}>
            <PotDrawing id={sketch} seams={seams} size={124} />
            <b><Pennant seat={seat} />{seatName(seats, seat)}</b>
            <span>{potName(sketch)}</span>
            {seams > 0
              ? <span class="lore"><SeamMark size={16} /> Mended</span>
              : <span class="lore">Teaches {GLAZE_NAME(SKETCHES[sketch]!.glaze).toLowerCase()}</span>}
            <Gain renown={SKETCHES[sketch]!.renown + (seams > 0 ? RULES.mend : 0)} />
          </li>
        ))}
      </ul>
      {visits.length > 0 ? (
        <ul class="opening-visits">
          {visits.map(({ seat, collector }, i) => (
            <li key={i} style={{ '--i': pots.length + i }}>
              <span class="window"><Square /><CollectorPortrait id={collector} size={64} /></span>
              <span><b>{COLLECTORS[collector]!.name}</b><br />{`visits ${seatName(seats, seat).replace('You', 'you')}`}</span>
              <Gain renown={COLLECTORS[collector]!.renown} />
            </li>
          ))}
        </ul>
      ) : <p class="muted">No collector found what they were looking for.</p>}
      </div>
      <button type="button" class="primary" ref={go} onClick={onDone}>{done}</button>
    </section>
  );
}

/** Told in the help, and once more when it has decided a game. */
const TIE = 'In a tie the potter with fewer pots wins, and after that the later seat.';

/** Where the renown came from, best potter first. */
export function EndPlate({ session, frames, lapses, next, onAgain, onWatch, onCopy, onLeave, onPot }: {
  session: Session; frames: readonly Game[];
  /** What the coach found, or null while it is still looking. */
  lapses: readonly Lapse[] | null;
  /** What this result changes for the next game. */
  next: string | null;
  onAgain: () => void; onWatch: (at: number, lapse?: Lapse) => void; onCopy: () => void; onLeave: () => void; onPot: (pot: Finished) => void;
}) {
  const game = frames.at(-1)!;
  const order = game.players.map((_, seat) => seat).sort((a, b) =>
    Number(b === game.winner) - Number(a === game.winner) || game.players[b]!.renown - game.players[a]!.renown);
  return (
    <Dialog title={winsText(session.seats, game.winner)} kind="end">
      <ol class="standings">
        {order.map((seat) => {
          const p = game.players[seat]!;
          const parts = [
            ['pots', p.pots.reduce((sum, id) => sum + SKETCHES[id]!.renown, 0)],
            ['mending', p.mended * game.rules.mend],
            ['visits', p.visits.reduce((sum, id) => sum + COLLECTORS[id]!.renown, 0)],
          ] as const;
          return (
            <li key={seat} style={{ '--seat': SEAT_COLORS[seat] }}>
              <span class="standing-renown"><Lettering text={`${p.renown}`} weight={10.5} /></span>
              <b><Pennant seat={seat} />{seatName(session.seats, seat)}</b>
              <span class="standing-parts">{parts.map(([name, n]) => <span key={name}><b>{n}</b> from {name}</span>)}</span>
              <PotShelf pots={p.pots} seams={p.seams} onPot={onPot} />
            </li>
          );
        })}
      </ol>
      {game.players.filter((p) => p.renown === game.players[game.winner]!.renown).length > 1 ? <p>{TIE}</p> : null}
      {next ? <p>{next}</p> : null}
      <Story session={session} frames={frames} lapses={lapses} onWatch={onWatch} />
      <div class="buttons">
        <button type="button" class="primary" onClick={onAgain}>Play again</button>
        <button type="button" onClick={() => onWatch(0)}><Icon name="play" /> Watch it again</button>
        <button type="button" onClick={onCopy}><Icon name="copy" /> Copy link</button>
        <button type="button" class="quiet" onClick={onLeave}>Back to start</button>
      </div>
    </Dialog>
  );
}

export function MenuPlate(p: {
  musicOn: boolean; onMusic: () => void; tipsOn: boolean; onTips: () => void; onHelp: () => void; onWatch: (() => void) | null; onCopy: (() => void) | null; onLeave: () => void; onClose: () => void;
}) {
  const row = (icon: IconName, text: string, act: () => void, on?: boolean) => (
    <button type="button" onClick={act} aria-pressed={on}><Icon name={icon} />{text}</button>
  );
  return (
    <Dialog title="Goldseam" kind="menu" onClose={p.onClose}>
      {row('music', p.musicOn ? 'Music is on' : 'Music is off', p.onMusic, p.musicOn)}
      {row('hint', p.tipsOn ? 'Tips are on' : 'Tips are off', p.onTips, p.tipsOn)}
      {row('help', 'How to play', p.onHelp)}
      {p.onWatch ? row('play', 'Watch this game from the start', p.onWatch) : null}
      {p.onCopy ? row('copy', 'Copy a link to this game', p.onCopy) : null}
      {row('back', 'Back to start', p.onLeave)}
      <button type="button" class="primary" onClick={p.onClose}>Go on</button>
    </Dialog>
  );
}

export function HelpPlate({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to play" kind="help" onClose={onClose}>
      <p>Everyone shares one kiln. When it opens and somebody has {RULES.target} renown, the most renown wins. On your turn, do one thing:</p>
      <dl>
        <dt><Icon name="gather" /> Gather</dt>
        <dd>Empty one glaze jar onto your bench. The bench holds {RULES.bench} dabs, and what does not fit stays in the jar.</dd>
        <dt><Icon name="pin" /> Pin</dt>
        <dd>Keep a sketch on your board, where nobody else can make it, and take one gold, if there is any left and it fits. The board holds {RULES.pins}.</dd>
        <dt><Icon name="load" /> Load</dt>
        <dd>Pay for a sketch and put the pot in the kiln. Gold stands in for any glaze.</dd>
      </dl>
      <p>
        After every turn new glaze is poured, until {READY} dabs stand ready again. When nothing else is possible, you rinse
        your bench: all its glaze goes back, and you keep your gold.
      </p>
      <p>The pot that fills the last spot opens the kiln, and every pot goes home to its potter:</p>
      <dl>
        <dt>Whole pots teach</dt>
        <dd>Every sketch costs you one dab less of that glaze from then on.</dd>
        <dt><SeamMark size={20} /> Mended pots shine</dt>
        <dd>A pot you paid for with gold brings {RULES.mend} more renown, but it teaches nothing.</dd>
        <dt>Collectors visit</dt>
        <dd>The marks below a collector are the pots they want. Each potter gets one visit at most, from the most generous collector they can please.</dd>
      </dl>
      <p>{TIE}</p>
      <h3>Marks on a sketch</h3>
      <ul class="marks">
        <li><Shield renown={2} /> Its renown</li>
        <li><Cup glaze={1} share={0.5} /> How much of its price you hold</li>
        <li><Ready how="whole" /> You can pay for it</li>
        <li><Ready how="mended" /> You can pay for it with gold</li>
        <li><Pennant seat={1} /> This potter can load it too</li>
      </ul>
      <h3>Playing well</h3>
      <ul class="advice">
        <li>Save for a bigger pot while your bench has room.</li>
        <li>Do not leave the opening of the kiln to the others.</li>
        <li>Take the glaze you need, not the fullest jar.</li>
        <li>Look at the collectors before you choose a sketch.</li>
      </ul>
      <button type="button" class="primary" onClick={onClose}>Close</button>
    </Dialog>
  );
}

