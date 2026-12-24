import { CollectorPortrait, PotDrawing } from '../art/index.tsx';
import { COLLECTORS } from '../engine/collectors.ts';
import { SKETCHES } from '../engine/content.ts';
import { READY, RULES, kilnSize, newGame, type Game, type GameEvent } from '../engine/game.ts';
import { SEAT_COLORS } from '../art/palette.ts';
import type { Session } from '../session/session.ts';
import { GLAZE_NAME, cap, seatName } from './text.ts';

type Open = Extract<GameEvent, { t: 'open' }>;
type Visit = Extract<GameEvent, { t: 'visit' }>;

export function ResultPlate({ events, after, session, onDone }: {
  events: readonly GameEvent[]; after: Game; session: Session; onDone: () => void;
}) {
  const opened = events.find((e): e is Open => e.t === 'open');
  const visits = events.filter((e): e is Visit => e.t === 'visit');
  if (!opened) return null;
  return (
    <section class="result plate" aria-labelledby="result-title">
      <h2 id="result-title">The kiln opens</h2>
      <ul class="result-pots">
        {opened.pots.map((pot, i) => {
          const sk = SKETCHES[pot.sketch]!;
          return (
            <li class="result-pot" key={i} style={{ '--seat': SEAT_COLORS[pot.seat] }}>
              <PotDrawing id={pot.sketch} seams={pot.seams} size={80} />
              <span class="result-text">
                <b>{seatName(session.seats, pot.seat)}</b>
                <span>{sk.renown} renown{pot.seams > 0 ? `, mended, +${RULES.mend}` : ''}</span>
                <span class="muted">{cap(GLAZE_NAME(sk.glaze).toLowerCase())} mastery {after.players[pot.seat]!.mastery[sk.glaze]}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <div class="result-visits">
        {visits.length === 0 ? <p class="muted">No collectors came.</p> : visits.map((v, i) => (
          <div class="result-visit" key={i} style={{ '--seat': SEAT_COLORS[v.seat] }}>
            <CollectorPortrait id={v.collector} size={44} />
            <span><b>{COLLECTORS[v.collector]!.name}</b> visits {seatName(session.seats, v.seat)}, {COLLECTORS[v.collector]!.renown} renown</span>
          </div>
        ))}
      </div>
      <div class="totals">
        {after.players.map((p, i) => (
          <span class="total" key={i} style={{ '--seat': SEAT_COLORS[i] }}>
            <span class="pennant" aria-hidden="true" />{seatName(session.seats, i)} <b class="renown">{p.renown}</b>
          </span>
        ))}
      </div>
      <button type="button" class="primary" ref={(el) => el?.focus()} onClick={onDone}>Continue</button>
    </section>
  );
}

export function EndPlate({ session, game, onAgain, onReplay, onCopy }: {
  session: Session; game: Game; onAgain: () => void; onReplay: () => void; onCopy: () => void;
}) {
  const order = game.players.map((_, i) => i).sort((a, b) => (a === game.winner ? -1 : b === game.winner ? 1 : game.players[b]!.renown - game.players[a]!.renown));
  return (
    <section class="end plate" aria-labelledby="end-title">
      <h2 id="end-title">{seatName(session.seats, game.winner)} wins</h2>
      <ol class="standings">
        {order.map((seat) => {
          const p = game.players[seat]!;
          const fromPots = p.pots.reduce((sum, sketch) => sum + SKETCHES[sketch]!.renown, 0);
          const fromSeams = p.mended * game.rules.mend;
          const fromVisits = p.visits.reduce((sum, c) => sum + COLLECTORS[c]!.renown, 0);
          return (
            <li class="standing" key={seat} style={{ '--seat': SEAT_COLORS[seat] }}>
              <span class="standing-head">
                <span class="pennant" aria-hidden="true" />
                <b>{seatName(session.seats, seat)}</b>
                <b class="renown big">{p.renown}</b>
              </span>
              <span class="standing-parts muted">
                {p.pots.length} pots, {fromPots} renown · seams {fromSeams} · collectors {fromVisits}
              </span>
              <span class="shelf-row">
                {p.pots.map((sketch, i) => <PotDrawing key={i} id={sketch} seams={p.seams[i]} size={40} />)}
              </span>
            </li>
          );
        })}
      </ol>
      <div class="end-actions">
        <button type="button" class="primary" onClick={onAgain}>Play again</button>
        <button type="button" onClick={onReplay}>Watch the replay</button>
        <button type="button" onClick={onCopy}>Copy link</button>
      </div>
    </section>
  );
}

export function HelpPlate({ onClose }: { onClose: () => void }) {
  const spots = [2, 3, 4].map((seats) => kilnSize(newGame(seats, 0)));
  return (
    <section class="help plate" aria-labelledby="help-title">
      <h2 id="help-title">How to play</h2>
      <p>Two to four potters share one kiln. On your turn, do one thing.</p>
      <ul>
        <li><b>Gather.</b> Take all the dabs of one glaze from its jar. The jars hold up to {READY} dabs.</li>
        <li><b>Pin.</b> Save a sketch on your board, up to {RULES.pins}, and take a gold.</li>
        <li><b>Load.</b> Pay a sketch and put its pot in the kiln. Gold covers missing glaze.</li>
      </ul>
      <p>
        The pot that fills the kiln opens it, and every pot goes home to its potter. A pot paid with any gold is mended and adds {RULES.mend} renown. Each pot on your shelf makes that glaze
        cheaper for you. Then collectors visit, one each at most.
      </p>
      <p>
        The kiln has {Math.min(...spots)} to {Math.max(...spots)} spots. Your bench holds {RULES.bench} dabs. When a kiln
        opens and someone has {RULES.target} renown, the game ends.
      </p>
      <p class="muted">There are no secrets between potters, so friends can share one screen.</p>
      <button type="button" class="primary" onClick={onClose} ref={(el) => el?.focus()}>Close</button>
    </section>
  );
}
