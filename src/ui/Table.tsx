import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Dab, GlazeJar, Icon, KilnDrawing, Lettering, SeamMark, Wordmark } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, SLOT_TIER, canLoad, fits, held, isPleased, kilnSize, price, shortfall, type Game, type Player } from '../engine/game.ts';
import { LOAD, LOAD_PINNED, PIN, RINSE } from '../engine/moves.ts';
import { LOAD_SECONDS } from '../scene/timeline.ts';
import type { Session } from '../session/session.ts';
import { CollectorCard, Pennant, PotShelf, SketchCard, alsoLoad, needs, range, type Finished, type Rival } from './parts.tsx';
import { GLAZE_NAME, TIER_NAME, amounts, cap, isYou, plural, potName, seatName } from './text.ts';
import type { Mark } from './traces.ts';

export interface TableProps {
  session: Session;
  game: Game;
  /** Whose workshop lies open at the bottom, and whose it is without a visit next door. */
  viewSeat: number;
  homeSeat: number;
  legal: ReadonlySet<number>;
  /** Set while something is acted out that can be skipped. */
  skip: (() => void) | null;
  deeds: readonly (string | null)[];
  marks: readonly Mark[];
  /** Nobody is to move, because a puzzle is solved or waits for another try. */
  resting: boolean;
  /** The sketch somebody is looking at. */
  picked: number | null;
  /** What a hint or a tip is about, for example 'jar:2', 'slot:7' or 'kiln'. */
  point: string | null;
  message: ComponentChildren;
  /** The town is not drawn in 3D, so the kiln needs a drawing. */
  flat: boolean;
  /** The part of the window that belongs to the kiln. */
  viewRef: { current: HTMLElement | null };
  tools: ComponentChildren;
  /** Takes the place of the workshop, for a replay. */
  footer?: ComponentChildren;
  act(move: number): void;
  pick(sketch: number | null): void;
  look(seat: number): void;
  onPot(pot: Finished): void;
}

const seatStyle = (seat: number) => ({ '--seat': SEAT_COLORS[seat] });

export function Table(p: TableProps) {
  const { game, session, viewSeat, legal } = p;
  const me = game.players[viewSeat]!;
  const spots = kilnSize(game);
  const left = spots - game.kiln.length;
  const [aim, setAim] = useState<number | null>(null);
  const pointed = (what: string) => (p.point === what ? ' is-advised' : '');
  const others = (test: (player: Player) => boolean) =>
    game.players.flatMap((other, seat) => (seat !== viewSeat && test(other) ? [{ seat, name: seatName(session.seats, seat) }] : []));
  const markOf = (kind: Mark['kind'], index: number) => p.marks.find((m) => m.kind === kind && m.index === index);
  const inKiln = game.kiln.map((sketch, i) => `${potName(sketch)} by ${seatName(session.seats, game.kilnSeats[i]!)}`);

  // Where not everything fits, the cheap sketches come first, unless a tip or a hint is about something further up.
  const hillside = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = hillside.current!;
    el.scrollTop = el.scrollHeight;
    el.querySelector('.is-advised')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [viewSeat, p.point]);

  // Once the last pot is in, a small screen belongs to the kiln until it has opened.
  const firing = p.skip !== null;
  const [close, setClose] = useState(false);
  useEffect(() => {
    if (!firing) return setClose(false);
    const t = setTimeout(() => setClose(true), LOAD_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [firing]);

  // The jar under the pointer is forgotten once the turn has passed, or its promise would stay on the bench.
  useEffect(() => setAim(null), [game]);

  return (
    <div class={`table${close ? ' is-close' : ''}`}>
      <header class="topbar">
        <Wordmark height={40} />
        <div class="potters" role="group" aria-label="Potters">
          {game.players.map((_, seat) => <PotterPlate key={seat} {...p} seat={seat} />)}
        </div>
        {p.tools}
      </header>

      <div class="hillside" ref={hillside}>
      <section class="kiln" aria-label="The kiln">
        <div class="kiln-view" ref={(el) => { p.viewRef.current = el; }} />
        {p.flat ? <KilnDrawing spots={spots} pots={game.kiln.map((sketch, i) => ({ sketch, seams: game.kilnSeams[i]!, seat: game.kilnSeats[i]! }))} /> : null}
        <p class="sr-only">{inKiln.length > 0 ? `In the kiln: ${inKiln.join(', ')}.` : 'The kiln is empty.'}</p>
        <div class={`sign${pointed('kiln')}`}><Lettering text={left === 0 ? 'The kiln is firing' : left === 1 ? 'Last spot' : `${left} of ${spots} spots left`} /></div>
        {p.skip ? <button type="button" class="skip" onClick={p.skip}>Skip</button> : null}
        <div role="status">{p.message}</div>
      </section>

      <div class="field">
        <ul class="people" aria-label="Collectors in town">
          {game.collectors.map((id) => <CollectorCard key={id} id={id} pointed={p.point === `collector:${id}`} player={me} rivals={others((other) => isPleased(COLLECTORS[id]!, other))} />)}
        </ul>

        <section class="sketches" aria-label="Sketches">
          {[2, 1, 0].map((tier) => (
            <div class="terrace" key={tier}>
              {SLOT_TIER.flatMap((t, slot) => (t === tier ? [slot] : [])).map((slot) => {
                const sketch = game.table[slot]!;
                if (sketch === EMPTY) return <span class="gap" key={slot} />;
                const selected = p.picked === sketch;
                const mark = markOf('slot', slot);
                const rivals = others((other) => canLoad(other, sketch));
                return (
                  <div class={`slot${mark ? ' is-marked' : ''}${pointed(`slot:${slot}`)}`} key={sketch} data-slot={slot} style={{ '--i': slot, ...(mark && seatStyle(mark.seat)) }}>
                    <SketchCard sketch={sketch} player={me} rivals={rivals} selected={selected}
                      onPick={() => p.pick(selected ? null : sketch)} />
                    {selected ? <Deal {...p} sketch={sketch} rivals={rivals} load={LOAD + slot} pin={PIN + slot} /> : null}
                  </div>
                );
              })}
              <span class="sign is-left"><Lettering text={TIER_NAME(tier)} /><span class="deck">{game.decks[tier]!.length} left</span></span>
            </div>
          ))}
        </section>
      </div>
      </div>

      <section class="jars" aria-label="Glaze jars">
        {game.jars.map((count, g) => {
          const mark = markOf('jar', g);
          const room = fits(game, viewSeat, g);
          const glaze = GLAZE_NAME(g).toLowerCase();
          const full = count > 0 && room === 0 ? 'The bench is full.' : undefined;
          return (
            <button type="button" key={g} data-jar={g} disabled={!legal.has(g)} onClick={() => p.act(g)}
              class={`jar${mark ? ' is-marked' : ''}${pointed(`jar:${g}`)}`} style={mark && seatStyle(mark.seat)}
              onPointerEnter={() => setAim(g)} onPointerLeave={() => setAim(null)} onFocus={() => setAim(g)} onBlur={() => setAim(null)}
              title={full} aria-label={count === 0 ? `No ${glaze}` : full ? `${count} ${glaze}. ${full}` : `Take ${room < count ? `${room} of ${count}` : count} ${glaze}`}>
              <GlazeJar glaze={g} count={count} />
              <span class="jar-text"><span class="bump" key={count}><Lettering text={`${count}`} /></span><span>{GLAZE_NAME(g)}</span></span>
            </button>
          );
        })}
      </section>

      {p.footer ?? <Workshop {...p} me={me} aim={aim !== null && legal.has(aim) ? aim : null} />}
    </div>
  );
}

function PotterPlate({ seat, session, game, deeds, resting, viewSeat, look, point }: TableProps & { seat: number }) {
  const player = game.players[seat]!;
  const chair = session.seats[seat]!;
  const name = seatName(session.seats, seat);
  const over = game.phase === 'over';
  const active = over ? game.winner === seat : game.seat === seat && !resting;
  const status = active ? (over ? 'Winner' : chair.kind === 'computer' ? 'Thinking' : 'Your turn') : deeds[seat] ?? (chair.kind === 'computer' ? cap(chair.level) : '');
  return (
    <button type="button" class={`potter${active ? ' is-active' : ''}${point === `potter:${seat}` ? ' is-advised' : ''}`} style={{ ...seatStyle(seat), '--share': Math.min(1, player.renown / game.rules.target) }}
      aria-pressed={viewSeat === seat} data-potter={seat} title={`Look at ${isYou(session.seats, seat) ? 'your' : `${name}'s`} workshop`} onClick={() => look(seat)}>
      <Pennant seat={seat} />
      <span class="potter-text"><b>{name}</b><span>{status}</span></span>
      <span class="sr-only">{`${player.renown} of ${game.rules.target} renown`}</span>
      <span class="potter-renown bump" key={player.renown} aria-hidden="true"><Lettering text={`${player.renown}`} weight={10} /></span>
    </button>
  );
}

/** What a selected sketch costs, what it brings, and the two things to do with it. */
function Deal({ game, viewSeat, session, legal, sketch, rivals = [], load, pin, act, pick }: TableProps & {
  sketch: number; rivals?: readonly Rival[]; load: number; pin: number | null;
}) {
  const me = game.players[viewSeat]!;
  const { glaze, tier, renown } = SKETCHES[sketch]!;
  const short = shortfall(me, sketch);
  const gold = me.dabs[GOLD]!;
  const name = GLAZE_NAME(glaze).toLowerCase();
  const paid = price(me, sketch);
  const missing = needs(me, sketch).map((need, g) => need - paid[g]!);
  const el = useRef<HTMLDivElement>(null);
  // Whoever closes this with a key goes on from its card.
  useLayoutEffect(() => () => {
    const deal = el.current!;
    if (deal.contains(document.activeElement)) deal.closest('.slot')!.querySelector('button')!.focus({ preventScroll: true });
  }, []);
  return (
    <div class="deal plate" role="group" aria-label={potName(sketch)} ref={el}>
      <h3><Lettering text={potName(sketch)} /></h3>
      <p class="muted">{TIER_NAME(tier)}, {renown === 0 ? 'no renown' : `${renown} renown`}</p>
      {short === 0 ? (
        <p>A whole pot. It teaches {isYou(session.seats, viewSeat) ? 'you' : 'its potter'} {name}: every sketch then costs one {name} less.</p>
      ) : short <= gold ? (
        <p><SeamMark size={18} /> Mended with {short} gold: {renown + game.rules.mend} renown, but it teaches nothing.</p>
      ) : (
        <p>Still missing {amounts(missing)}{gold > 0 ? `. Your ${gold} gold covers part of it` : ''}.</p>
      )}
      {rivals.length > 0 ? <p>{rivals.map(({ seat }) => <Pennant key={seat} seat={seat} />)} {alsoLoad(rivals)}</p> : null}
      <div class="deal-buttons">
        <button type="button" class="primary" disabled={!legal.has(load)} onClick={() => act(load)}><Icon name="load" /> Load</button>
        {pin === null ? null : <button type="button" disabled={!legal.has(pin)} onClick={() => act(pin)}><Icon name="pin" /> Pin</button>}
        <button type="button" class="quiet" aria-label="Close" onClick={() => pick(null)}><Icon name="close" /></button>
      </div>
      {viewSeat !== game.seat ? <p class="muted">{isYou(session.seats, viewSeat) ? 'You can do this on your turn.' : `${seatName(session.seats, viewSeat)} pays this much.`}</p>
        : pin !== null && me.pins.length === game.rules.pins ? <p class="muted">Your board is full.</p>
          : pin !== null && short > gold ? <p class="muted">Pin it to keep it safe{held(me) < game.rules.bench && game.gold > 0 ? ' and take one gold' : ''}.</p> : null}
    </div>
  );
}

function Workshop(p: TableProps & { me: Player; aim: number | null }) {
  const { game, me, legal, picked, aim, viewSeat, session } = p;
  const pointed = (what: string) => (p.point === what ? ' is-advised' : '');
  const bench = game.rules.bench;
  const visiting = viewSeat !== p.homeSeat;
  const chosen = picked !== null && (game.table.includes(picked) || me.pins.includes(picked)) ? picked : EMPTY;
  const spend = chosen !== EMPTY && canLoad(me, chosen) ? price(me, chosen) : null;
  const coming = aim === null ? 0 : fits(game, viewSeat, aim);
  // The dabs that were here before the last change, so the new ones can land on the bench.
  const seen = useRef({ seat: viewSeat, dabs: me.dabs, had: me.dabs });
  if (seen.current.dabs !== me.dabs || seen.current.seat !== viewSeat) {
    seen.current = { seat: viewSeat, dabs: me.dabs, had: seen.current.seat === viewSeat ? seen.current.dabs : me.dabs };
  }
  const { had } = seen.current;
  const lies = me.dabs.flatMap((n, g) => range(n).map((i) => ({ g, i, fresh: i >= had[g]!, spent: spend !== null && i >= n - spend[g]! })));
  const name = seatName(session.seats, viewSeat);

  return (
    <footer class={`workshop plate${visiting ? ' is-visit' : ''}`} style={seatStyle(viewSeat)} data-owner={viewSeat} aria-label={isYou(session.seats, viewSeat) ? 'Your workshop' : `${name}'s workshop`}>
      <PotShelf pots={me.pots} seams={me.seams} onPot={p.onPot} />

      <div class="own">
        <h2><Pennant seat={viewSeat} />{name}</h2>
        <p class="own-renown"><span class="bump" key={me.renown}><Lettering text={`${me.renown}`} weight={10.5} /></span><span>of {game.rules.target} renown</span></p>
        {visiting ? <button type="button" class="back" onClick={() => p.look(p.homeSeat)}>Back to mine</button> : null}
      </div>

      <div class={`bench${pointed('bench')}`}>
        <h3>
          Bench <span>{held(me)} of {bench}</span>
          {legal.has(RINSE) ? <>Nothing else is possible. <button type="button" class="primary" onClick={() => p.act(RINSE)}>Rinse the bench</button></>
            : aim !== null && coming < game.jars[aim]! ? <em>{plural(game.jars[aim]! - coming, 'dab')} will not fit and will stay in the jar.</em> : null}
        </h3>
        <div class="tray" data-tray>
          {lies.map(({ g, i, fresh, spent }) => <span class={`hole${spent ? ' is-spent' : ''}${fresh ? ' is-fresh' : ''}`} key={`${viewSeat}${g}${i}`} title={GLAZE_NAME(g)}><Dab glaze={g} /></span>)}
          {range(coming).map((i) => <span class="hole is-coming" key={`c${i}`}><Dab glaze={aim!} /></span>)}
          {range(bench - lies.length - coming).map((i) => <span class="hole" key={`e${i}`} />)}
        </div>
      </div>

      <div class={`learned${pointed('learned')}`} title="Every whole pot on the shelf makes its glaze one dab cheaper.">
        <h3>Learned</h3>
        <ul class="lessons">
          {me.mastery.map((n, g) => (
            <li class={`lesson${n > 0 ? '' : ' is-none'}`} key={g}><Dab glaze={g} empty={n === 0} /><b>{n > 0 ? `-${n}` : n}</b><span class="sr-only"> {GLAZE_NAME(g)}</span></li>
          ))}
        </ul>
      </div>

      <div class="board" data-board>
        <h3>Board <span>{me.pins.length} of {game.rules.pins}</span></h3>
        <div class="pins">
          {me.pins.map((sketch, i) => {
            const selected = picked === sketch;
            return (
              <div class={`slot${pointed(`pin:${i}`)}`} key={sketch} data-pin={i}>
                <SketchCard sketch={sketch} player={me} selected={selected} onPick={() => p.pick(selected ? null : sketch)} />
                {selected ? <Deal {...p} sketch={sketch} load={LOAD_PINNED + i} pin={null} /> : null}
              </div>
            );
          })}
          {range(game.rules.pins - me.pins.length).map((i) => <span class="gap" key={`e${i}`}><Icon name="pin" /></span>)}
        </div>
      </div>
    </footer>
  );
}
