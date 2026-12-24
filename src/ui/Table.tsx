import { useState } from 'preact/hooks';
import { Dab, GlazeMark, Icon, PotDrawing, Wordmark } from '../art/index.tsx';
import { SKETCHES, GOLD } from '../engine/content.ts';
import { PIN, LOAD, LOAD_PINNED, GIVE_BACK } from '../engine/moves.ts';
import { EMPTY, SLOT_TIER, held, kilnSize, price, shortfall, type Game } from '../engine/game.ts';
import { SEAT_COLORS } from '../art/palette.ts';
import type { Session } from '../session/session.ts';
import { CollectorCard, SketchCard } from './parts.tsx';
import { GLAZE_NAME, TIER_NAME, seatName } from './text.ts';

/** The last move a rival made, kept on the table until the next potter acts. */
export interface Mark {
  readonly seat: number;
  readonly kind: 'jar' | 'slot' | 'kiln';
  readonly index: number;
  readonly text: string;
}

/** The sketch a potter has selected, from the table or from their own pins. */
export type Pick = { readonly from: 'table'; readonly slot: number } | { readonly from: 'pin'; readonly index: number };

export interface Replay {
  readonly index: number;
  readonly total: number;
  readonly playing: boolean;
  step(by: number): void;
  toggle(): void;
  scrub(to: number): void;
  finish(): void;
}

export interface TableProps {
  session: Session;
  game: Game;
  viewSeat: number;
  legal: ReadonlySet<number>;
  busy: boolean;
  mark: Mark | null;
  picked: Pick | null;
  banner: string | null;
  hint: string | null;
  resultOpen: boolean;
  canUndo: boolean;
  soundOn: boolean;
  stageOn: boolean;
  kilnRef: { current: HTMLDivElement | null };
  chamberAt(spot: number): { x: number; y: number } | null;
  replay: Replay | null;
  act(move: number): void;
  pick(p: Pick | null): void;
  skip(): void;
  undo(): void;
  hintMe(): void;
  toggleSound(): void;
  help(): void;
  menu(): void;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function Table(p: TableProps) {
  const { game, session, viewSeat, legal } = p;
  const me = game.players[viewSeat]!;
  const size = kilnSize(game);
  const readOnly = p.replay !== null;
  const [preview, setPreview] = useState<number | null>(null);
  const turnSeat = game.phase === 'over' ? game.winner : game.seat;
  const turnColor = SEAT_COLORS[turnSeat] ?? SEAT_COLORS[0];
  const acting = game.players[game.seat]!;
  const overBench = Math.max(0, held(acting) - game.rules.bench);
  const isComputer = session.seats[game.seat]!.kind === 'computer';

  let turn: string;
  if (game.phase === 'over') turn = `${seatName(session.seats, game.winner)} wins`;
  else if (p.resultOpen) turn = 'The kiln has opened';
  else if (game.phase === 'return') turn = `${seatName(session.seats, game.seat)}: give back ${overBench} dab${overBench === 1 ? '' : 's'}`;
  else if (isComputer) turn = `${seatName(session.seats, game.seat)} is thinking`;
  else turn = `${seatName(session.seats, game.seat)}, your turn`;

  const tiers = [2, 1, 0];

  return (
    <div class={`table${readOnly ? ' is-replay' : ''}`}>
      <header class="topbar">
        <Wordmark height={30} />
        <div class="turn" style={{ '--seat': turnColor }} role="status" aria-live="polite">
          <span>{turn}</span>
          {p.busy ? <button type="button" class="pill" onClick={p.skip}>Skip</button> : null}
        </div>
        <nav class="tools" aria-label="Game">
          {readOnly ? null : (
            <>
              <button type="button" class="tool" aria-label="Hint" title="Hint" onClick={p.hintMe} disabled={p.busy || isComputer}><Icon name="hint" size={22} /></button>
              <button type="button" class="tool" aria-label="Undo" title="Undo" onClick={p.undo} disabled={p.busy || !p.canUndo}><Icon name="undo" size={22} /></button>
            </>
          )}
          <button type="button" class="tool" aria-label={p.soundOn ? 'Sound on' : 'Sound off'} title="Sound" aria-pressed={p.soundOn} onClick={p.toggleSound}>
            <Icon name={p.soundOn ? 'sound' : 'mute'} size={22} />
          </button>
          <button type="button" class="tool" aria-label="How to play" title="How to play" onClick={p.help}><Icon name="help" size={22} /></button>
          <button type="button" class="tool" aria-label="Menu" title="Menu" onClick={p.menu}><Icon name="menu" size={22} /></button>
        </nav>
      </header>

      {p.hint ? <div class="hint plate" role="status">{p.hint}</div> : null}
      {p.banner ? <div class="banner" role="status" aria-live="polite">{p.banner}</div> : null}

      <div class="main">
        <section class="left" aria-label="Sketches and glaze jars">
          {tiers.map((tier) => {
            const slots = SLOT_TIER.map((t, slot) => (t === tier ? slot : -1)).filter((s) => s >= 0);
            return (
              <div class="terrace plate" key={tier}>
                <div class="terrace-head">
                  <b>{TIER_NAME(tier)}</b>
                  <span class="deck">{game.decks[tier]!.length} in the deck</span>
                </div>
                <div class="row">
                  {slots.map((slot) => {
                    const sketch = game.table[slot]!;
                    if (sketch === EMPTY) return <div class="card is-empty" key={slot} aria-hidden="true" />;
                    const marked = p.mark?.kind === 'slot' && p.mark.index === slot;
                    const selected = p.picked?.from === 'table' && p.picked.slot === slot;
                    return (
                      <div class={`slot${marked ? ' marked' : ''}`} key={slot} style={{ '--mark': SEAT_COLORS[p.mark?.seat ?? 0] }}>
                        <SketchCard
                          sketch={sketch}
                          player={me}
                          selected={selected}
                          ready={legal.has(LOAD + slot)}
                          onPick={() => p.pick(selected ? null : { from: 'table', slot })}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div class="dishes plate" role="group" aria-label="Glaze jars">
            {range(5).map((g) => {
              const n = game.jars[g]!;
              const can = legal.has(g);
              const marked = p.mark?.kind === 'jar' && p.mark.index === g;
              return (
                <button
                  type="button"
                  key={g}
                  class={`dish${marked ? ' marked' : ''}`}
                  style={{ '--mark': SEAT_COLORS[p.mark?.seat ?? 0] }}
                  disabled={!can}
                  onClick={() => p.act(g)}
                  onMouseEnter={() => setPreview(g)}
                  onMouseLeave={() => setPreview(null)}
                  onFocus={() => setPreview(g)}
                  onBlur={() => setPreview(null)}
                  aria-label={`${GLAZE_NAME(g)} jar: ${n} dab${n === 1 ? '' : 's'}. Take all.`}
                >
                  <span class="dabs">{range(Math.min(n, 4)).map((i) => <Dab key={i} glaze={g} size={28} />)}</span>
                  <span class="dish-label">{GLAZE_NAME(g)} <span class="renown">{n}</span></span>
                </button>
              );
            })}
          </div>
        </section>

        <section class="right" aria-label="The kiln">
          <div class="collectors plate" aria-label="Collectors">
            {game.collectors.map((id) => <CollectorCard key={id} id={id} player={me} />)}
          </div>

          <div class="kiln-open" ref={p.kilnRef}>
            <div class="kiln-plates">
              {range(size).map((spot) => (
                <KilnSpot key={spot} spot={spot} game={game} session={session} mark={p.mark} compact={false} />
              ))}
            </div>
          </div>

          {p.stageOn
            ? range(size).map((spot) => {
                const at = p.chamberAt(spot);
                if (!at) return null;
                return (
                  <div class="sign-at" key={spot} style={{ left: `${at.x}px`, top: `${at.y}px` }}>
                    <KilnSpot spot={spot} game={game} session={session} mark={p.mark} compact />
                  </div>
                );
              })
            : null}

          <div class="rivals plate">
            <div class="kiln-status">
              <b class="renown">{size - game.kiln.length}</b>
              <span>of {size} kiln spots left</span>
            </div>
            <div class="rival-row">
              {game.players.map((other, seat) => {
                if (seat === viewSeat) return null;
                const mine = game.kilnSeats.filter((s) => s === seat).length;
                const said = p.mark && p.mark.seat === seat ? p.mark.text : null;
                return (
                  <div class="rival" key={seat} style={{ '--seat': SEAT_COLORS[seat] }}>
                    <span class="pennant" aria-hidden="true" />
                    <span class="rival-name"><b>{seatName(session.seats, seat)}</b>{said ? <em>{said}</em> : null}</span>
                    <span class="rival-stats">
                      <span>{other.renown} renown</span>
                      <span>{mine} in kiln</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {p.replay ? <ReplayBar replay={p.replay} /> : <Workshop {...p} me={me} preview={preview} viewSeat={viewSeat} />}
    </div>
  );
}

function KilnSpot({ spot, game, session, mark, compact }: {
  spot: number; game: Game; session: Session; mark: Mark | null; compact: boolean;
}) {
  const filled = spot < game.kiln.length;
  const seat = game.kilnSeats[spot];
  const marked = mark?.kind === 'kiln' && mark.index === spot;
  const who = filled ? seatName(session.seats, seat!) : 'Open';
  return (
    <div
      class={`spot${filled ? ' is-full' : ''}${marked ? ' marked' : ''}${compact ? ' is-compact' : ''}`}
      style={{ '--seat': SEAT_COLORS[seat ?? 0] }}
      aria-label={`Spot ${spot + 1}: ${who}`}
    >
      <span class="spot-no">Spot {spot + 1}</span>
      {filled && !compact ? <PotDrawing id={game.kiln[spot]!} size={40} /> : null}
      <span class="spot-who">{filled ? <><span class="pennant" aria-hidden="true" />{who}</> : who}</span>
    </div>
  );
}

function Workshop(p: TableProps & { me: Game['players'][number]; preview: number | null; viewSeat: number }) {
  const { game, me, legal, picked } = p;
  const bench = game.rules.bench;
  const ghost = p.preview !== null && legal.has(p.preview) ? Array.from({ length: game.jars[p.preview]! }, () => p.preview!) : [];
  const glazes: number[] = [];
  me.dabs.forEach((n, g) => range(n).forEach(() => glazes.push(g)));
  const returning = game.phase === 'return' && legal.size > 0 && game.seat === p.viewSeat;

  let pickedSketch = -1;
  let loadMove = -1;
  let pinMove = -1;
  if (picked?.from === 'table') {
    pickedSketch = game.table[picked.slot]!;
    loadMove = LOAD + picked.slot;
    pinMove = PIN + picked.slot;
  } else if (picked?.from === 'pin') {
    pickedSketch = me.pins[picked.index]!;
    loadMove = LOAD_PINNED + picked.index;
  }
  const paid = pickedSketch >= 0 ? price(me, pickedSketch) : null;
  const missing = pickedSketch >= 0 ? shortfall(me, pickedSketch) : 0;

  return (
    <footer class="workshop plate" aria-label="My workshop">
      <div class="work-bench">
        <h2><span class="pennant" style={{ '--seat': SEAT_COLORS[p.viewSeat] }} aria-hidden="true" /> {seatName(p.session.seats, p.viewSeat)}, bench <span class="renown">{held(me)}</span> of {bench}</h2>
        <div class="dabs-row">
          {glazes.map((g, i) => <Dab key={i} glaze={g} size={24} />)}
          {range(Math.max(0, bench - glazes.length)).map((i) => <Dab key={`e${i}`} glaze={0} size={24} empty />)}
          {ghost.map((g, i) => <span class="ghost" key={`g${i}`}><Dab glaze={g} size={24} /></span>)}
        </div>
        {returning ? (
          <div class="give-back" role="group" aria-label="Give back dabs">
            {me.dabs.map((n, g) =>
              n > 0 && legal.has(GIVE_BACK + g) ? (
                <button type="button" class="pill" key={g} onClick={() => p.act(GIVE_BACK + g)} aria-label={`Give back one ${g === GOLD ? 'gold' : GLAZE_NAME(g).toLowerCase()}`}>
                  <Dab glaze={g} size={18} /> Give back {n}
                </button>
              ) : null,
            )}
          </div>
        ) : null}
        {ghost.length > 0 && held(me) + ghost.length > bench ? <p class="note">Over by {held(me) + ghost.length - bench}. Give some back after.</p> : null}
      </div>

      <div class="work-mastery" aria-label="Mastery">
        <h2>Mastery</h2>
        <div class="mastery-row">
          {me.mastery.map((n, g) => (
            <span class="mastery" key={g}><GlazeMark glaze={g} size={14} /><b>{n}</b></span>
          ))}
          <span class="mastery"><Dab glaze={GOLD} size={18} /><b>{me.dabs[GOLD]}</b></span>
        </div>
      </div>

      <div class="work-pins" aria-label="Pinned sketches">
        <h2>Pinned {me.pins.length} of {game.rules.pins}</h2>
        <div class="pins-row">
          {me.pins.map((sketch, i) => (
            <SketchCard
              key={i}
              small
              sketch={sketch}
              player={me}
              ready={legal.has(LOAD_PINNED + i)}
              selected={picked?.from === 'pin' && picked.index === i}
              onPick={() => p.pick(picked?.from === 'pin' && picked.index === i ? null : { from: 'pin', index: i })}
            />
          ))}
        </div>
      </div>

      <div class="work-shelf" aria-label="My shelf">
        <h2>Shelf {me.pots.length}</h2>
        <div class="shelf-row">
          {me.pots.map((sketch, i) => <PotDrawing key={i} id={sketch} seams={me.seams[i]} size={44} />)}
        </div>
      </div>

      <div class="work-renown">
        <span>Renown</span>
        <b class="renown">{me.renown}</b>
        <small>of {game.rules.target}</small>
      </div>

      {picked && pickedSketch >= 0 ? (
        <div class="act" role="group" aria-label="Selected sketch">
          <div class="act-text">
            <b>{TIER_NAME(SKETCHES[pickedSketch]!.tier)} sketch</b>
            {paid && paid.some((n) => n > 0) ? (
              <span class="spend">Spends {paid.map((n, g) => (n > 0 ? <span class="spend-part" key={g}>{n}<Dab glaze={g} size={16} /></span> : null))}</span>
            ) : (
              <span class="spend">Nothing to pay</span>
            )}
          </div>
          <div class="act-buttons">
            <button type="button" class="primary" disabled={!legal.has(loadMove)} onClick={() => p.act(loadMove)}>Load</button>
            {picked.from === 'table' ? (
              <button type="button" disabled={!legal.has(pinMove)} onClick={() => p.act(pinMove)}>Pin</button>
            ) : null}
            <button type="button" class="quiet" onClick={() => p.pick(null)}>Clear</button>
          </div>
          {missing > 0 && !legal.has(loadMove) ? <p class="note">Not enough glaze or gold yet.</p> : null}
        </div>
      ) : null}
    </footer>
  );
}

function ReplayBar({ replay }: { replay: Replay }) {
  return (
    <footer class="workshop plate replay-bar" aria-label="Replay">
      <div class="replay-buttons">
        <button type="button" onClick={() => replay.scrub(0)} disabled={replay.index === 0}>Start</button>
        <button type="button" onClick={() => replay.step(-1)} disabled={replay.index === 0}>Back</button>
        <button type="button" class="primary" onClick={replay.toggle}>{replay.playing ? 'Pause' : 'Play'}</button>
        <button type="button" onClick={() => replay.step(1)} disabled={replay.index >= replay.total - 1}>Next</button>
        <button type="button" onClick={() => replay.scrub(replay.total - 1)} disabled={replay.index >= replay.total - 1}>End</button>
      </div>
      <label class="scrub">
        <span>Move {replay.index} of {replay.total - 1}</span>
        <input type="range" min="0" max={replay.total - 1} value={replay.index} onInput={(e) => replay.scrub(Number((e.target as HTMLInputElement).value))} />
      </label>
      <button type="button" onClick={replay.finish}>Back to results</button>
    </footer>
  );
}
