import { COLLECTORS } from '../engine/collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, bringHome, canLoad, clone, fits, guestOf, held, isPleased, legalMoves, play, shortfall, type Game, type GameEvent, type Player } from '../engine/game.ts';
import { load, loadPinned, readMove } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { search } from './search.ts';

/** What a reason is about. Taken out of the game, it shows how much the reason weighs. */
interface Cause {
  readonly sketches?: readonly number[];
  readonly collector?: number;
  readonly gold?: true;
  /** The limit of the bench. It is the same for everybody, so the rivals get more room as well. */
  readonly room?: true;
}

/** Something true that speaks for a move. */
export interface Reason {
  readonly text: string;
  readonly cause: Cause;
  /** It makes this move better, or it makes the other moves worse. Without this it can do both. */
  readonly only?: 'move' | 'others';
  /** It speaks of what a rival wants, not of what you want. */
  readonly rival?: boolean;
  /** Less exact than the rest, so it has to weigh twice as much. */
  readonly vague?: boolean;
  /** A rival wins with their next move if nobody stops them. Nothing else matters then. */
  readonly urgent?: boolean;
  /** You get something. That can be told even when it is not what decides the move. */
  readonly gift?: boolean;
}

const nameOf = (sketch: number): string => `${GLAZES[SKETCHES[sketch]!.glaze]} ${FORMS[SKETCHES[sketch]!.form]}`;
const count = (n: number, one: string): string => (n === 1 ? `one ${one}` : `${n} ${one}s`);
const calledIn = (collector: number): string => COLLECTORS[collector]!.name.replace('The', 'the');
const listed = (parts: readonly string[], last = 'and'): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${last} ${parts.at(-1)!}`);
/** "load the shino jar, worth 5, and open the kiln" */
const then = (what: string, deeds: readonly string[]): string => (deeds.length === 1 && what.includes(',') ? `${what}, and ${deeds[0]}` : listed([what, ...deeds]));

/** This potter once the kiln has opened, perhaps with one more pot in it. */
function later(game: Game, seat: number, extra?: number): Player {
  const potter = clone(game).players[seat]!;
  game.kiln.forEach((sketch, i) => { if (game.kilnSeats[i] === seat) bringHome(potter, sketch, game.kilnSeams[i]!, game.rules); });
  if (extra !== undefined) bringHome(potter, extra, shortfall(game.players[seat]!, extra), game.rules);
  return potter;
}

/** How many more pots this collector wants to see before they visit. */
function wanting(collector: number, { mastery, forms, mended }: Player): number {
  const wish = COLLECTORS[collector]!;
  const missing = (want: readonly number[], have: readonly number[]) => want.reduce((sum, n, i) => sum + Math.max(0, n - have[i]!), 0);
  return Math.max(missing(wish.glazes, mastery), missing(wish.forms, forms), wish.mended - mended);
}

/** The collector who visits this potter because of this pot. Nobody, if somebody as generous would come without it. */
function pleases(game: Game, seat: number, sketch: number): number | undefined {
  const guest = guestOf(game, later(game, seat, sketch));
  return guest === undefined || isPleased(COLLECTORS[guest]!, later(game, seat)) ? undefined : guest;
}

/** "the shino plate or the oxblood jar", and "one of the shino plates" when two go by the same name. */
function choice(ids: readonly number[]): string {
  const names = ids.map(nameOf);
  return listed([...new Set(names)].map((name) => (names.indexOf(name) === names.lastIndexOf(name) ? `the ${name}` : `one of the ${name}s`)), 'or');
}

/** What else happens when this potter loads this sketch next. */
function loading(game: Game, seat: number, sketch: number): { deeds: readonly string[]; guest: number | undefined; opens: boolean; wins: boolean } {
  const slot = game.table.indexOf(sketch);
  const next = play({ ...game, seat }, slot < 0 ? loadPinned(game.players[seat]!.pins.indexOf(sketch)) : load(slot));
  const opens = next.kiln.length === 0;
  const wins = next.phase === 'over' && next.winner === seat;
  const guest = pleases(game, seat, sketch);
  return { deeds: [...(opens ? ['open the kiln'] : []), ...(wins ? ['win'] : guest === undefined ? [] : [`please ${calledIn(guest)}`])], guest, opens, wins };
}

/** What a legal move does, in one plain sentence, and everything true that may be the reason to do it. */
export function facts(game: Game, move: number, names: readonly string[]): { first: string; reasons: readonly Reason[] } {
  const seat = game.seat;
  const was = game.players[seat]!;
  const log: GameEvent[] = [];
  const after = play(game, move, log);
  const is = after.players[seat]!;
  const info = readMove(move);

  if (after.phase === 'over') return { first: `It opens the kiln and ${after.winner === seat ? 'wins' : 'ends'} the game.`, reasons: [] };
  if (info.kind === 'rinse') return { first: 'Your bench and board are full and you can load nothing, so this starts your bench over.', reasons: [] };

  const reasons: Reason[] = [];
  const sketch = info.kind === 'gather' ? undefined : info.kind === 'loadPinned' ? was.pins[info.index]! : game.table[info.slot]!;
  const room = (player: Player): number => game.rules.bench - held(player);
  const opening = log.find((e) => e.t === 'open');
  const lack = (player: Player, id: number): number => Math.max(0, shortfall(player, id) - player.dabs[GOLD]!);
  const worth = (id: number, mended = false): string => {
    const renown = SKETCHES[id]!.renown + (mended ? game.rules.mend : 0);
    return renown > 0 ? `, worth ${renown}${mended ? ' with its gold' : ''}` : '';
  };
  // Whoever moves next comes first.
  const rivals = game.players.slice(1).map((_, i) => (seat + 1 + i) % game.players.length).map((other) => ({ player: game.players[other]!, other, name: names[other]! }));

  // The sketch that will be dealt into a gap is not told, because it is still hidden.
  const mine = [...game.table, ...was.pins].filter((id) => id !== EMPTY && (after.table.includes(id) || is.pins.includes(id)))
    .sort((a, b) => lack(is, a) - lack(is, b) || SKETCHES[b]!.renown - SKETCHES[a]!.renown);
  const ready: { id: number; opens: boolean; wins: boolean }[] = [];
  const guests = new Set<number>();
  for (const id of mine) {
    const [before, now] = [lack(was, id), lack(is, id)];
    const only = id === sketch ? 'move' as const : undefined;
    const it = id === sketch ? 'it' : `the ${nameOf(id)}`;
    if (now === 0) {
      const { deeds, guest, opens, wins } = loading(after, seat, id);
      if (before === 0 && deeds.length <= loading(game, seat, id).deeds.length) continue;
      if (before > 0) ready.push({ id, opens, wins });
      if (guest !== undefined) guests.add(guest);
      reasons.push({ text: `Then you can load ${then(`${it}${worth(id, shortfall(is, id) > 0)}`, deeds)}.`, cause: { sketches: [id] }, only, gift: true });
    } else if (now < before && (id === sketch || info.kind === 'gather')) {
      reasons.push({ text: `Then you lack ${count(now, 'dab')} for ${it}${worth(id)}.`, cause: { sketches: [id] }, only, vague: true, gift: now < 4 });
    }
  }
  if (ready.length > 1) {
    const end = ready.every(({ wins }) => wins) ? ['win', 'wins'] : ready.every(({ opens }) => opens) ? ['open the kiln', 'opens the kiln'] : undefined;
    reasons.push({
      text: ready.length < 4 ? `Then you can load ${choice(ready.map(({ id }) => id))}${end ? ` and ${end[0]}` : ''}.`
        : `Then you can load ${ready.length} more sketches than now${end ? `, and any of them ${end[1]}` : ''}.`,
      cause: { sketches: ready.map(({ id }) => id) },
      vague: end?.[0] !== 'win',
    });
  }
  for (const guest of guests) reasons.push({ text: `Then you can load a pot that pleases ${calledIn(guest)}.`, cause: { collector: guest }, vague: true });

  if (info.kind === 'gather') {
    const taken = fits(game, seat, info.glaze);
    const left = game.jars[info.glaze]! - taken;
    for (const { player, other, name } of rivals) {
      const lackWith = (id: number, jar: number) => lack({ ...player, dabs: player.dabs.with(info.glaze, player.dabs[info.glaze]! + Math.min(jar, room(player))) }, id);
      for (const id of [...player.pins, ...game.table]) {
        // They need this glaze, and what is left of it does not do. On the hillside only what they could load at once is theirs.
        if (id === EMPTY || lackWith(id, left) <= lackWith(id, left + taken) || (!player.pins.includes(id) && lackWith(id, left + taken) > 0)) continue;
        const guest = pleases(game, other, id);
        reasons.push({ text: `${name} needs ${then(`it for the ${nameOf(id)}${worth(id)}`, guest === undefined ? [] : [`to please ${calledIn(guest)}`])}.`, cause: { sketches: [id] }, rival: true });
      }
    }
    return { first: `It gives you ${taken} ${GLAZES[info.glaze]}.`, reasons };
  }

  if (info.kind !== 'loadPinned') {
    for (const { player, other, name } of rivals) {
      if (!canLoad(player, sketch!)) continue;
      const { deeds, wins } = loading(game, other, sketch!);
      reasons.push({ text: `Otherwise ${name} could ${listed(['load it next turn', ...deeds])}.`, cause: { sketches: [sketch!] }, only: 'others', urgent: wins && !opening });
    }
  }
  if (info.kind === 'pin') {
    const gold = after.gold < game.gold;
    if (gold) reasons.push({ text: 'The gold matters most, because it can stand in for any glaze.', cause: { gold: true }, vague: true });
    return { first: `It saves the ${nameOf(sketch!)} for you${gold ? ' and gives you a gold' : ''}.`, reasons };
  }

  const cleared = room(is) - room(was);
  if (cleared > 0 && Math.max(...game.jars) > room(was)) reasons.push({ text: `It clears ${count(cleared, 'place')} on your bench, and you need the room.`, cause: { room: true }, only: 'others' });

  if (opening) {
    for (const e of log) {
      if (e.t !== 'visit' || e.seat !== seat) continue;
      const { name, renown } = COLLECTORS[e.collector]!;
      const also = rivals.filter(({ other }) => isPleased(COLLECTORS[e.collector]!, later(game, other))).map((rival) => rival.name);
      reasons.push({ text: `${name} comes to you with ${renown} renown${also.length > 0 ? `, and not to ${listed(also, 'or')}` : ''}.`, cause: { collector: e.collector }, gift: true });
    }
    const home = opening.pots.filter((pot) => pot.seat === seat).length;
    return { first: `It opens the kiln, and ${count(home, 'pot')} of yours ${home === 1 ? 'comes' : 'come'} home.`, reasons };
  }

  const guest = pleases(game, seat, sketch!);
  const [before, afterwards] = [later(game, seat), later(game, seat, sketch)];
  for (const c of game.collectors) {
    const who = `${calledIn(c)}, who brings ${COLLECTORS[c]!.renown} renown`;
    if (c === guest) reasons.push({ text: `It pleases ${who}.`, cause: { collector: c }, gift: true });
    if (wanting(c, before) > 1 && wanting(c, afterwards) === 1) reasons.push({ text: `Then you lack only one pot for ${who}.`, cause: { collector: c }, gift: true });
  }
  const mended = shortfall(was, sketch!) > 0;
  const renown = SKETCHES[sketch!]!.renown + (mended ? game.rules.mend : 0);
  const value = renown > 0 ? `It is worth ${renown} renown` : '';
  const lesson = mended ? '' : `${value ? ' and' : 'It'} makes ${GLAZES[SKETCHES[sketch!]!.glaze]} cheaper for you`;
  return { first: `${value}${lesson} when the kiln opens.`, reasons };
}

/** The same game, as if the cause did not exist. A sketch that nobody can pay for takes the place of a sketch. */
function without(game: Game, { sketches = [], collector, gold, room }: Cause): Game {
  const there = clone(room ? { ...game, rules: { ...game.rules, bench: 2 * game.rules.bench } } : game);
  if (gold) there.gold = 0;
  there.collectors = there.collectors.filter((id) => id !== collector);
  for (const id of sketches) {
    const reach = (sketch: number) => Math.min(...there.players.map((player) => shortfall(player, sketch)));
    const far = there.decks.flat().sort((a, b) => reach(b) - reach(a) || a - b)[0] ?? EMPTY;
    const swap = (sketch: number) => (sketch === id ? far : sketch);
    there.table = there.table.map(swap);
    for (const player of there.players) player.pins = player.pins.map(swap).filter((sketch) => sketch !== EMPTY);
    there.decks = there.decks.map((deck) => deck.filter((sketch) => sketch !== far));
  }
  return there;
}

const LOOK = { rounds: 150, millis: 100 };
/** A reason that weighs less than this does not decide anything. */
export const LEAST = 0.02;

/** A reason with its weight: how much of the lead over the other moves is gone without its cause. */
export type Weighed = Reason & { readonly weight: number };

/**
 * Finds out which of the true things is the reason for a move. Each cause is taken out of the game in turn. Then the
 * search looks again, once at the move and once at the others, or at the one that was played instead.
 */
export function weigh(game: Game, move: number, reasons: readonly Reason[], w: Float32Array, instead?: number, budget = LOOK): Weighed[] {
  const look = (position: Game) => {
    const legal = legalMoves(position);
    const chance = (among: readonly number[]) => (among.length > 0 ? search(position, w, new Rng(1), { ...budget, among }).ranked[0]!.win : undefined);
    return {
      mine: chance(legal.filter((m) => m === move)),
      other: chance(legal.filter((m) => (instead === undefined ? m !== move : m === instead))),
    };
  };
  const here = look(game);
  const looks = new Map<string, { loss: number; gain: number }>();
  // On a slow phone the last causes are left out, so that nobody waits much longer than a second.
  const end = performance.now() + 10 * budget.millis;
  const lookWithout = (cause: Cause) => {
    if (performance.now() > end) return { loss: 0, gain: 0 };
    const now = look(without(game, cause));
    return { loss: here.mine! - (now.mine ?? here.mine!), gain: (now.other ?? here.other ?? 0) - (here.other ?? 0) };
  };
  return reasons.map((reason) => {
    const key = JSON.stringify(reason.cause);
    const { loss, gain } = looks.get(key) ?? lookWithout(reason.cause);
    looks.set(key, { loss, gain });
    const weight = reason.only === 'move' ? loss : reason.only === 'others' ? gain : loss + gain;
    // One sketch can be good for you and for a rival. If it spoils the other moves more than it helps this one, the rival is the point.
    const beside = !reason.only && (reason.rival ? gain < loss : loss < gain);
    return { ...reason, weight: weight / (reason.vague ? 2 : 1) / (beside ? 2 : 1) };
  }).sort((a, b) => Number(b.urgent ?? false) - Number(a.urgent ?? false) || b.weight - a.weight);
}

/** Says in one or two plain sentences what a legal move is good for. */
export function explain(game: Game, move: number, names: readonly string[], w: Float32Array, instead?: number): string {
  const { first, reasons } = facts(game, move, names);
  const [best] = reasons.length > 0 ? weigh(game, move, reasons, w, instead) : [];
  const told = best && (best.urgent || best.weight > LEAST) ? best : reasons.find((reason) => reason.gift);
  return told ? `${first} ${told.text}` : first;
}
