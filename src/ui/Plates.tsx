import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Dab, Icon, Lettering, PotDrawing, SeamMark, type IconName } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { SKETCHES } from '../engine/content.ts';
import { RULES, type Game, type Player } from '../engine/game.ts';
import type { Turntable } from '../scene/api.ts';
import { createTurntable } from '../scene/index.ts';
import type { Lapse } from '../session/review.ts';
import type { Session } from '../session/session.ts';
import { Pennant, Pip, PotShelf, Ready, SketchCard, Tag, glazeStyle, type Finished } from './parts.tsx';
import { Story } from './Story.tsx';
import { GLAZE_NAME, TIER_NAME, potName, seatName, winsText } from './text.ts';

/** A plate above everything else. The browser keeps the focus inside, closes it with Escape and gives the focus back. */
export function Dialog({ title, kind, onClose, children }: { title: string; kind: string; onClose?: () => void; children: ComponentChildren }) {
  const el = useRef<HTMLDialogElement>(null);
  // An ordinary effect is cleaned up after the plate has left the page, too late to give anything back.
  useLayoutEffect(() => {
    const plate = el.current!;
    plate.showModal();
    // The focus goes to the first button, and on a small screen that is far down.
    plate.scrollTop = 0;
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
  return (
    <Dialog title={potName(sketch)} kind="pot" onClose={onClose}>
      <p>{TIER_NAME(tier)}, {renown > 0 ? `${renown} renown` : 'no renown'}. {seams > 0
        ? <><SeamMark size={18} /> Paid with {seams} gold.</>
        : `Makes ${GLAZE_NAME(glaze).toLowerCase()} one dab cheaper.`}</p>
      {flat ? <div class="pot-view"><PotDrawing id={sketch} seams={seams} size={320} /></div>
        : <canvas class="pot-view" ref={canvas} tabIndex={0} role="img" aria-label={`${potName(sketch)}. Drag it or use the arrow keys to turn it.`} />}
      <button type="button" class="primary" onClick={onClose}>Close</button>
    </Dialog>
  );
}

/** Told in the help, and once more when it has decided a game. */
const TIE = 'In a tie the potter with fewer pots wins.';

/** Where the renown came from, winners first, then best potter first. */
export function EndPlate({ session, frames, lapses, next, onAgain, onWatch, onCopy, onLeave, onPot }: {
  session: Session; frames: readonly Game[];
  /** What the coach found, or null while it is still looking. */
  lapses: readonly Lapse[] | null;
  /** What this result changes for the next game. */
  next: string | null;
  onAgain: () => void; onWatch: (at: number, lapse?: Lapse) => void; onCopy: () => void; onLeave: () => void; onPot: (pot: Finished) => void;
}) {
  const game = frames.at(-1)!;
  const top = Math.max(...game.players.map((p) => p.renown));
  const order = game.players.map((_, seat) => seat).sort((a, b) =>
    Number(game.winners.includes(b)) - Number(game.winners.includes(a)) || game.players[b]!.renown - game.players[a]!.renown);
  return (
    <Dialog title={winsText(session.seats, game.winners)} kind="end">
      <ol class="standings">
        {order.map((seat) => {
          const p = game.players[seat]!;
          const parts = [
            ['pots', p.pots.reduce((sum, id) => sum + SKETCHES[id]!.renown, 0)],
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
      {game.winners.length === 1 && game.players.filter((p) => p.renown === top).length > 1 ? <p>{TIE}</p> : null}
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

/** The sketch in the help, an oxblood plate, and somebody who holds all the cobalt for it. */
const EXAMPLE = 54;
const LEARNER: Player = { dabs: [0, 4, 0, 0, 0, 0], mastery: [1, 0, 0, 0, 0], renown: 0, reserved: [], unseen: [], pots: [], seams: [], visits: [] };
const COLOURS = ['green', 'blue', 'red', 'black', 'white', 'for any glaze'];

export function HelpPlate({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to play" kind="help" onClose={onClose}>
      <section>
        <p>Make pots and earn renown. Once somebody has {RULES.target}, the round is played to its end and the most renown wins. On your turn do one thing:</p>
        <dl>
          <dt><Icon name="gather" /> Take</dt>
          <dd>
            Three dabs of three different glazes, or two dabs of one glaze if its jar holds {RULES.pair} or more. When fewer than three
            glazes are left, take one dab of each of them. Press a jar once for each dab, then press Take.
          </dd>
          <dt><Icon name="pin" /> Reserve</dt>
          <dd>Keep a sketch from the table, or the hidden top sketch of a pile. You can keep {RULES.board}. A dab of gold comes with it if there is any.</dd>
          <dt><Icon name="load" /> Make</dt>
          <dd>Pay for a sketch, and the pot is yours. Glaze pays first, and gold covers what is missing. A pot makes its glaze one dab cheaper for every later sketch.</dd>
        </dl>
        <p>
          You can keep {RULES.bench} dabs. What is over at the end of your turn goes back into the jars. Every collector wants pots of certain
          glazes. Once you have them all, the collector visits you at the end of your turn and brings 3 renown. One can come in a turn. If several want to, you choose.
        </p>
        <p>{TIE} If that is a tie too, they share the win.</p>
        <h3>Playing well</h3>
        <ul class="advice">
          <li>Start with small pots. Each one makes its glaze cheaper for the rest of the game.</li>
          <li>Take three different dabs rather than two alike.</li>
          <li>Reserve a sketch when you know what for. It costs a turn.</li>
          <li>Look at the collectors before you choose a sketch.</li>
        </ul>
      </section>
      <section>
        <h3>What the signs say</h3>
        <div class="signs">
          <div class="slot" inert><SketchCard sketch={EXAMPLE} player={LEARNER} onPick={onClose} /></div>
          <ul>
            <li><span class="band" style={glazeStyle(2)}><Lettering text="2" weight={12} /></span> The renown it brings</li>
            <li><span class="band" style={glazeStyle(2)}><Dab glaze={2} /></span> The glaze of its pot, which gets one dab cheaper for you</li>
            <li><Pip glaze={1} n={4} met /> Its price for you now, with a tick where you hold enough</li>
            <li><span class="price"><b>Free</b></span> It costs you nothing now</li>
            <li><Ready how="whole" /> You can make it now</li>
            <li><Ready how="mended" /> You can make it now if gold helps out</li>
            <li><Tag glaze={1}>2</Tag> A potter has made 2 cobalt pots, so cobalt costs them 2 dabs less</li>
            <li><Tag glaze={3}>1<small>/4</small></Tag> A collector wants 4 tenmoku pots, and you have 1</li>
            <li><span><Pennant seat={1} /> <Pennant seat={2} /></span> A rival just took something from here</li>
          </ul>
        </div>
        <h3>The glazes</h3>
        <ul class="glazes">{COLOURS.map((colour, g) => <li key={g}><Dab glaze={g} size={30} /><span><b>{GLAZE_NAME(g)}</b> {colour}</span></li>)}</ul>
      </section>
      <button type="button" class="primary" onClick={onClose}>Close</button>
    </Dialog>
  );
}
