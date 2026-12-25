import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Dab, Icon, KilnDrawing, Lettering, Pile, PotDrawing, Wordmark } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, RULES, SLOT_TIER, canMake, glazesOf, held, price, shortfall, type Game, type Player } from '../engine/game.ts';
import { BACK, MAKE, MAKE_RESERVED, PASS, RESERVE, RESERVE_TOP, WELCOME, readMove } from '../engine/moves.ts';
import type { Session } from '../session/session.ts';
import { CollectorCard, DeckCard, Pennant, Pip, PotShelf, SketchCard, Tag, alsoMake, needs, range, type Finished, type Rival } from './parts.tsx';
import { mayAdd, moveOf, whyNot, type Hand } from './hand.ts';
import { GLAZE_NAME, TIER_NAME, amounts, cap, deed, isYou, plural, potName, seatName, taken } from './text.ts';
import type { Deed, Mark } from './traces.ts';

/** What the page has open: a sketch on the table or on a board, or the top sketch of a pile. */
export type Pick = { readonly sketch: number } | { readonly tier: number };

const sameAs = (pick: Pick | null, other: Pick) =>
  pick !== null && ('sketch' in pick && 'sketch' in other ? pick.sketch === other.sketch : 'tier' in pick && 'tier' in other && pick.tier === other.tier);

export interface TableProps {
  session: Session;
  game: Game;
  /** Whose workshop lies open at the bottom, and whose it is without a visit next door. */
  viewSeat: number;
  homeSeat: number;
  legal: ReadonlySet<number>;
  deeds: readonly (Deed | null)[];
  marks: readonly Mark[];
  /** Nobody is to move, because a puzzle is solved or waits for another try. */
  resting: boolean;
  /** The sketch or pile somebody is looking at. */
  picked: Pick | null;
  /** Unseen sketches that a person at this screen has pressed. */
  seen: readonly number[];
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
  pick(pick: Pick | null): void;
  see(sketch: number): void;
  look(seat: number): void;
  onPot(pot: Finished): void;
}

const seatStyle = (seat: number) => ({ '--seat': SEAT_COLORS[seat] });

export function Table(p: TableProps) {
  const { game, session, viewSeat, legal } = p;
  const me = game.players[viewSeat]!;
  const pointed = (what: string) => (p.point === what ? ' is-advised' : '');
  const jarPointed = (g: number) => (p.point === 'jars' || /^jars?:(.+)/.exec(p.point ?? '')?.[1]!.split(',').includes(`${g}`) ? ' is-advised' : '');
  const others = (test: (player: Player) => boolean) =>
    game.players.flatMap((other, seat) => (seat !== viewSeat && test(other) ? [{ seat, name: seatName(session.seats, seat) }] : []));
  /** A small flag of everybody who just took something from here. */
  const traces = (kind: Mark['kind'], index: number) => {
    const seats = p.marks.filter((m) => m.kind === kind && m.index === index).map((m) => m.seat);
    return seats.length > 0 ? <span class="traces">{seats.map((seat) => <Pennant key={seat} seat={seat} />)}</span> : null;
  };

  // The dabs chosen for this turn, and the jar under the pointer. The next turn starts without them.
  const [turn, setTurn] = useState<{ game: Game; hand: Hand; aim: number | null }>({ game, hand: [], aim: null });
  const { hand, aim }: Omit<typeof turn, 'game'> = turn.game === game ? turn : { hand: [], aim: null };
  const setHand = (next: Hand) => setTurn({ game, hand: next, aim });
  const setAim = (next: number | null) => setTurn({ game, hand, aim: next });
  const taking = game.phase === 'act' && legal.size > 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setTurn({ game, hand: [], aim: null });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [game]);

  const press = (glaze: number) => {
    if (taking && mayAdd(game, hand, glaze)) setHand([...hand, glaze]);
    else setAim(glaze);
  };

  // Where not everything fits, the cheap sketches come first, unless a tip or a hint is about something further up.
  const hillside = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = hillside.current!;
    el.scrollTop = el.scrollHeight;
    el.querySelector('.is-advised')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [viewSeat, p.point]);

  const choosing = game.phase === 'choose' && viewSeat === game.seat;

  return (
    <div class="table">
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
          {p.flat ? <KilnDrawing pots={game.players.map(({ pots, seams }) => (pots.length > 0 ? { sketch: pots.at(-1)!, seams: seams.at(-1)! } : null))} /> : null}
          {game.last ? <div class={`sign${pointed('kiln')}`}><Lettering text="Last round" /></div> : null}
          <div role="status">{p.message}</div>
        </section>

        <div class="field">
          <ul class="people" aria-label="Collectors in town">
            {game.collectors.map((id, i) => (
              <CollectorCard key={id} id={id} pointed={p.point === `collector:${id}` || p.point === `visitor:${i}`} player={me}
                choose={choosing && legal.has(WELCOME + i) ? () => p.act(WELCOME + i) : undefined} />
            ))}
          </ul>

          <section class="sketches" aria-label="Sketches">
            {[2, 1, 0].map((tier) => (
              <div class="terrace" key={tier}>
                {game.decks[tier]!.length === 0 ? <span class="gap" /> : (
                  <div class={`slot${pointed(`deck:${tier}`)}`}>
                    <DeckCard tier={tier} left={game.decks[tier]!.length} selected={sameAs(p.picked, { tier })} onPick={() => p.pick(sameAs(p.picked, { tier }) ? null : { tier })} />
                    {sameAs(p.picked, { tier }) ? <Deal {...p} card={{ tier }} make={null} reserve={RESERVE_TOP + tier} /> : null}
                  </div>
                )}
                {SLOT_TIER.flatMap((t, slot) => (t === tier ? [slot] : [])).map((slot) => {
                  const sketch = game.table[slot]!;
                  if (sketch === EMPTY) return <span class="gap" key={slot} />;
                  const selected = sameAs(p.picked, { sketch });
                  const rivals = others((other) => canMake(other, sketch));
                  return (
                    <div class={`slot${pointed(`slot:${slot}`)}`} key={sketch} data-slot={slot} style={{ '--i': slot }}>
                      <SketchCard sketch={sketch} player={me} rivals={rivals} selected={selected}
                        onPick={() => p.pick(selected ? null : { sketch })} />
                      {traces('slot', slot)}
                      {selected ? <Deal {...p} card={{ sketch }} make={MAKE + slot} reserve={RESERVE + slot} rivals={rivals} /> : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </section>
        </div>
      </div>

      <section class={`jars${taking ? ' is-open' : ''}`} aria-label="Glaze jars">
        {game.jars.slice(0, GOLD).map((count, g) => {
          const open = taking && count > 0 && mayAdd(game, hand, g);
          const glaze = GLAZE_NAME(g).toLowerCase();
          const closed = taking && !open ? whyNot(game, hand, g) : undefined;
          return (
            <button type="button" key={g} data-jar={g} aria-disabled={!open} class={`jar${hand.includes(g) ? ' is-chosen' : ''}${open ? '' : ' is-closed'}${jarPointed(g)}`} title={open ? `Add a ${glaze} dab` : closed}
              onClick={() => press(g)}
              onPointerEnter={() => setAim(g)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAim(null); }}
              onFocus={() => setAim(g)} onBlur={() => setAim(null)}
              aria-label={`${count} ${glaze}. ${open ? 'Add a dab.' : closed ?? ''}`}>
              <Pile glaze={g} count={count} most={RULES.dabs[game.players.length]!} />
              <span class="jar-text"><span class="bump" key={count}><Lettering text={`${count}`} weight={11} /></span><span>{GLAZE_NAME(g)}</span></span>
              {traces('jar', g)}
            </button>
          );
        })}
        <span class="jar is-gold" title="Gold comes with a reserved sketch." role="img" aria-label={`${game.jars[GOLD]} gold. Gold comes with a reserved sketch.`}>
          <Pile glaze={GOLD} count={game.jars[GOLD]!} most={RULES.gold} />
          <span class="jar-text"><span class="bump" key={game.jars[GOLD]}><Lettering text={`${game.jars[GOLD]}`} weight={11} /></span><span>Gold</span></span>
        </span>
      </section>

      {p.footer ?? <Workshop {...p} me={me} hand={viewSeat === game.seat ? hand : []} aim={aim} setHand={setHand} />}
    </div>
  );
}

/** What to do now, or what the last potter did while somebody else is thinking. */
function lineOf({ game, session, legal, deeds }: TableProps, hand: Hand, aim: number | null): string {
  const { seat, phase, players } = game;
  const over = held(players[seat]!) + hand.length - RULES.bench;
  const last = phase === 'act' ? (seat + players.length - 1) % players.length : seat;
  if (legal.size === 0) return deeds[last] ? `${seatName(session.seats, last)} ${deeds[last]}.` : '';
  if (phase === 'back') return `Give back ${plural(over, 'dab')}. Press ${over === 1 ? 'it' : 'them'} on your bench.`;
  if (phase === 'choose') return 'Press the collector who visits you.';
  if (legal.has(PASS)) return 'There is nothing you can do this turn.';
  if (aim !== null && !mayAdd(game, hand, aim)) return whyNot(game, hand, aim);
  if (hand.length === 0) {
    const full = game.jars.slice(0, GOLD).filter(Boolean).length;
    if (full === 0) return 'The jars are empty. Make a pot or reserve one.';
    return `Take ${full > 2 ? '3 different dabs' : 'a dab from every jar that has one'}, or 2 alike from a jar of ${RULES.pair} or more.`;
  }
  if (moveOf(game, hand) === undefined) return 'Pick more dabs, or press one on the bench to put it back.';
  return `${cap(taken(hand))}.${over > 0 ? ` You give back ${over} after that.` : ''}`;
}

/** The last move of a potter: the dabs they took, or the pot they made or reserved. */
function DeedSigns({ before, move }: Deed) {
  const info = readMove(move);
  const pot = (word: string, sketch: number) => <><i>{word}</i>{word === 'reserved' ? <Icon name="pin" size={15} /> : null}<PotDrawing id={sketch} size={22} /></>;
  const reserved = before.players[before.seat]!.reserved;
  return (
    <>
      <span class="sr-only">{deed(before, move)}</span>
      <span class="deed" aria-hidden="true">
        {info.kind === 'take' ? <><i>took</i> {glazesOf(before, move).map((g, i) => <Dab key={i} glaze={g} size={17} />)}</>
          : info.kind === 'make' ? pot('made', before.table[info.slot]!)
            : info.kind === 'makeReserved' ? pot('made', reserved[info.index]!)
              : info.kind === 'reserve' ? pot('reserved', before.table[info.slot]!)
                : info.kind === 'reserveTop' ? <><i>reserved unseen</i><Icon name="pin" size={15} /></> : 'passed'}
      </span>
    </>
  );
}

function PotterPlate({ seat, session, game, deeds, resting, viewSeat, look, point }: TableProps & { seat: number }) {
  const player = game.players[seat]!;
  const chair = session.seats[seat]!;
  const name = seatName(session.seats, seat);
  const over = game.phase === 'over';
  const active = over ? game.winners.includes(seat) : game.seat === seat && !resting;
  const last = deeds[seat];
  return (
    <button type="button" class={`potter${active ? ' is-active' : ''}${point === `potter:${seat}` ? ' is-advised' : ''}`} style={{ ...seatStyle(seat), '--share': Math.min(1, player.renown / RULES.target) }}
      aria-pressed={viewSeat === seat} data-potter={seat} title={`Look at ${isYou(session.seats, seat) ? 'your' : `${name}'s`} workshop`} onClick={() => look(seat)}>
      <span class="potter-name"><Pennant seat={seat} /><b>{name}</b></span>
      <span class="potter-now">{active ? (over ? 'Winner' : chair.kind === 'computer' ? 'Thinking' : 'Your turn') : last ? <DeedSigns {...last} /> : chair.kind === 'computer' ? cap(chair.level) : ''}</span>
      <span class="potter-tags" aria-hidden="true">{player.mastery.map((n, g) => <Tag key={g} glaze={g} off={n === 0}>{n}</Tag>)}</span>
      <span class="sr-only">{`${player.renown} of ${RULES.target} renown. ${player.pots.length > 0 ? `Pots: ${amounts(player.mastery)}` : 'No pots yet'}.`}</span>
      <span class="potter-renown bump" key={player.renown} aria-hidden="true"><Lettering text={`${player.renown}`} weight={11} /><small>/{RULES.target}</small></span>
    </button>
  );
}

/** A sketch or pile, what it costs, what it brings, and what can be done with it. `make` and `reserve` are the moves for that. */
function Deal({ game, viewSeat, session, legal, card, make, reserve, rivals = [], seen, act, pick }: TableProps & {
  card: Pick; make: number | null; reserve: number | null; rivals?: readonly Rival[];
}) {
  const me = game.players[viewSeat]!;
  const mine = viewSeat === game.seat;
  const name = seatName(session.seats, viewSeat);
  const el = useRef<HTMLDivElement>(null);
  // Whoever closes this with a key goes on from its card.
  useLayoutEffect(() => () => {
    const deal = el.current!;
    if (deal.contains(document.activeElement)) deal.closest('.slot')!.querySelector('button')!.focus({ preventScroll: true });
  }, []);
  const sketch = 'sketch' in card ? card.sketch : null;
  const hidden = sketch !== null && me.unseen.includes(sketch) && !isYou(session.seats, viewSeat) && !(session.seats[viewSeat]!.kind === 'person' && seen.includes(sketch));
  const body = (() => {
    if (sketch === null) {
      return (
        <>
          <h3><Lettering text="The top sketch" /></h3>
          <p class="muted">{TIER_NAME((card as { tier: number }).tier)}. Only you will see it.</p>
        </>
      );
    }
    if (hidden) {
      return (
        <>
          <h3><Lettering text="Unseen sketch" /></h3>
          <p class="muted">Only {name} knows what it is.</p>
        </>
      );
    }
    const { glaze, tier, renown } = SKETCHES[sketch]!;
    const cost = needs(me, sketch);
    const gap = cost.map((need, g) => need - Math.min(need, me.dabs[g]!));
    const short = shortfall(me, sketch);
    const gold = me.dabs[GOLD]!;
    const [who, whose] = isYou(session.seats, viewSeat) || mine ? ['You', 'Your'] : [name, `${name}'s`];
    const glazeName = GLAZE_NAME(glaze).toLowerCase();
    return (
      <>
        <h3><Lettering text={potName(sketch)} /></h3>
        <p class="muted">{TIER_NAME(tier)}, {renown === 0 ? 'no renown' : `${renown} renown`}</p>
        <div class="bill">
          {cost.flatMap((n, g) => (n > 0 ? [<Pip key={g} glaze={g} n={n} met={gap[g] === 0} />] : []))}
          <p>{short === 0 ? `${who} can make it${cost.some(Boolean) ? '' : ' for nothing'}.`
            : short <= gold ? `${who} can make it with ${short} gold.`
              : `Missing ${amounts(gap)}${gold > 0 ? `. ${whose} ${gold} gold covers part of it` : ''}.`}</p>
        </div>
        <p class="gives"><Tag glaze={glaze}>1 off</Tag> Later sketches cost 1 {glazeName} less.</p>
        {rivals.length > 0 ? <p>{rivals.map(({ seat }) => <Pennant key={seat} seat={seat} />)} {alsoMake(rivals)}</p> : null}
      </>
    );
  })();
  const withGold = game.jars[GOLD]! > 0;
  return (
    <div class="deal plate" role="group" aria-label={sketch === null ? 'The top sketch' : hidden ? 'Unseen sketch' : potName(sketch)} ref={el}>
      {body}
      {hidden ? null : (
        <div class="deal-buttons">
          {make !== null && legal.has(make) ? <button type="button" class="primary" onClick={() => act(make)}><Icon name="load" /> Make</button> : null}
          {reserve !== null && legal.has(reserve) ? (
            <button type="button" aria-label={`Reserve${withGold ? ' and take a gold' : ''}`} title={withGold ? 'You also get a gold.' : undefined} onClick={() => act(reserve)}>
              <Icon name="pin" /> Reserve {withGold ? <Dab glaze={GOLD} size={18} /> : null}
            </button>
          ) : null}
        </div>
      )}
      {!mine ? <p class="muted">{isYou(session.seats, viewSeat) ? 'You can do this on your turn.' : `${name} can do this on their turn.`}</p>
        : reserve !== null && me.reserved.length >= RULES.board ? <p class="muted">You can keep {RULES.board} reserved sketches, so you cannot take another.</p> : null}
      <button type="button" class="quiet deal-close" aria-label="Close" onClick={() => pick(null)}><Icon name="close" /></button>
    </div>
  );
}

function Workshop(p: TableProps & { me: Player; hand: Hand; aim: number | null; setHand: (hand: Hand) => void }) {
  const { game, me, legal, picked, viewSeat, session, hand } = p;
  const pointed = (what: string) => (p.point === what ? ' is-advised' : '');
  const bench = RULES.bench;
  const visiting = viewSeat !== p.homeSeat;
  const giving = game.phase === 'back' && viewSeat === game.seat;
  const name = seatName(session.seats, viewSeat);
  const passing = legal.has(PASS);
  const move = passing ? PASS : moveOf(game, hand);
  // Dabs that the open sketch would cost lift up from the bench.
  const open = picked !== null && 'sketch' in picked && [...game.table, ...me.reserved].includes(picked.sketch) ? picked.sketch : EMPTY;
  const spend = open !== EMPTY && canMake(me, open) ? price(me, open) : null;
  // The dabs that were here before the last change, so the new ones can land on the bench.
  const last = useRef({ seat: viewSeat, dabs: me.dabs, had: me.dabs });
  if (last.current.dabs !== me.dabs || last.current.seat !== viewSeat) {
    last.current = { seat: viewSeat, dabs: me.dabs, had: last.current.seat === viewSeat ? last.current.dabs : me.dabs };
  }
  const real = me.dabs.flatMap((n, g) => range(n).map((i) => ({
    g, key: `${viewSeat}-${g}-${i}`,
    look: `hole${spend !== null && i >= n - spend[g]! ? ' is-spent' : ''}${i >= last.current.had[g]! ? ' is-fresh' : ''}`,
  })));
  const ghosts = hand.map((g, i) => ({ g, key: `c${i}` }));
  const cells = Math.max(bench, real.length + ghosts.length);
  const unseen = (sketch: number) => me.unseen.includes(sketch) && !isYou(session.seats, viewSeat) && !(session.seats[viewSeat]!.kind === 'person' && p.seen.includes(sketch));

  return (
    <footer class={`workshop plate${visiting ? ' is-visit' : ''}`} style={seatStyle(viewSeat)} data-owner={viewSeat} aria-label={isYou(session.seats, viewSeat) ? 'Your workshop' : `${name}'s workshop`}>
      <PotShelf pots={me.pots} seams={me.seams} onPot={p.onPot} />

      <div class="own">
        <h2><Pennant seat={viewSeat} />{name}</h2>
        <p class="own-renown"><span class="bump" key={me.renown}><Lettering text={`${me.renown}`} weight={10.5} /></span><span>of {RULES.target} renown</span></p>
        {visiting ? <button type="button" class="back" onClick={() => p.look(p.homeSeat)}>Back to mine</button> : null}
      </div>

      <div class={`bench${pointed('bench')}`}>
        <h3>Bench <span>{held(me)} of {bench}</span></h3>
        {visiting ? null : (
          <>
            <p class="line" aria-live="polite">{lineOf(p, hand, p.aim)}</p>
            <button type="button" class="primary take" disabled={move === undefined || !legal.has(move)} onClick={() => p.act(move!)}>{passing ? 'Pass' : 'Take'}</button>
          </>
        )}
        <div class="tray" data-tray>
          {range(cells).map((i) => {
            const dab = real[i];
            const ghost = ghosts[i - real.length];
            if (dab) {
              const back = giving && legal.has(BACK + dab.g);
              return back ? (
                <button type="button" class="hole is-giving" key={dab.key} title={`Give back ${GLAZE_NAME(dab.g).toLowerCase()}`} aria-label={`Give back ${GLAZE_NAME(dab.g).toLowerCase()}`} onClick={() => p.act(BACK + dab.g)}>
                  <Dab glaze={dab.g} />
                </button>
              ) : <span class={dab.look} key={dab.key} title={GLAZE_NAME(dab.g)}><Dab glaze={dab.g} /></span>;
            }
            if (ghost) {
              return (
                <button type="button" class="hole is-coming" key={ghost.key} title="Put back" aria-label={`Put back ${GLAZE_NAME(ghost.g).toLowerCase()}`} onClick={() => p.setHand(hand.toSpliced(i - real.length, 1))}>
                  <Dab glaze={ghost.g} />
                </button>
              );
            }
            return <span class="hole" key={`e${i}`} />;
          })}
        </div>
      </div>

      <div class={`learned${pointed('learned')}`} title="Every pot on the shelf makes its glaze one dab cheaper.">
        <h3>Learned</h3>
        <ul class="lessons">
          {me.mastery.map((n, g) => (
            <li class={`lesson${n > 0 ? '' : ' is-none'}`} key={g}><Dab glaze={g} empty={n === 0} /><b>{n > 0 ? `-${n}` : n}</b><span class="sr-only"> {GLAZE_NAME(g)}</span></li>
          ))}
        </ul>
      </div>

      <div class="board" data-board>
        <h3>Board <span>{me.reserved.length} of {RULES.board}</span></h3>
        <div class="pins">
          {me.reserved.map((sketch, i) => {
            const selected = sameAs(picked, { sketch });
            const hidden = unseen(sketch);
            return (
              <div class={`slot${pointed(`reserved:${i}`)}`} key={sketch} data-reserved={i}>
                <SketchCard sketch={sketch} player={me} hidden={hidden} selected={selected}
                  onPick={() => {
                    if (hidden && session.seats[viewSeat]!.kind === 'person') p.see(sketch);
                    p.pick(selected ? null : { sketch });
                  }} />
                {selected ? <Deal {...p} card={{ sketch }} make={legal.has(MAKE_RESERVED + i) ? MAKE_RESERVED + i : null} reserve={null} /> : null}
              </div>
            );
          })}
          {range(RULES.board - me.reserved.length).map((i) => <span class="gap" key={`e${i}`}><Icon name="pin" /></span>)}
        </div>
      </div>
    </footer>
  );
}
