import { COLLECTORS } from '../engine/collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES, TIERS } from '../engine/content.ts';
import { EMPTY, clone, glazesOf, held, isPleased, legalMoves, play, shortfall, type Game, type Player } from '../engine/game.ts';
import { MAKE, MAKE_RESERVED, RESERVE, readMove } from '../engine/moves.ts';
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
const worth = (sketch: number): string => (SKETCHES[sketch]!.renown > 0 ? `, worth ${SKETCHES[sketch]!.renown}` : '');
const calledIn = (collector: number): string => COLLECTORS[collector]!.name.replace('The', 'the');
const listed = (parts: readonly string[], last = 'and'): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${last} ${parts.at(-1)!}`);
/** "make the shino jar, worth 5, and please the Florist" */
const then = (what: string, deeds: readonly string[]): string => (deeds.length === 1 && what.includes(',') ? `${what}, and ${deeds[0]}` : listed([what, ...deeds]));

/** "the shino plate or the oxblood jar", and "one of the shino plates" when two go by the same name. */
function choice(ids: readonly number[]): string {
  const names = ids.map(nameOf);
  return listed([...new Set(names)].map((name) => (names.indexOf(name) === names.lastIndexOf(name) ? `the ${name}` : `one of the ${name}s`)), 'or');
}

/** The dabs a potter still needs for a sketch. One that costs more than the bench holds is out of reach, whatever lies on it. */
function lack(player: Player, sketch: number, bench: number): number {
  const need = SKETCHES[sketch]!.cost.reduce((sum, n, g) => sum + Math.max(0, n - player.mastery[g]!), 0);
  return Math.max(0, shortfall(player, sketch) - player.dabs[GOLD]!, need - bench);
}

/** How many more pots this collector wants to see before they visit. */
const wanting = (collector: number, { mastery }: Player): number => COLLECTORS[collector]!.wants.reduce((sum, n, g) => sum + Math.max(0, n - mastery[g]!), 0);

/** The collectors who are pleased by this pot and were not before. */
function pleases({ collectors, players }: Game, seat: number, sketch: number): number[] {
  const { glaze } = SKETCHES[sketch]!;
  const potter = players[seat]!;
  const later = { ...potter, mastery: potter.mastery.with(glaze, potter.mastery[glaze]! + 1) };
  return collectors.filter((id) => !isPleased(COLLECTORS[id]!, potter) && isPleased(COLLECTORS[id]!, later));
}

/** What else happens when this potter makes this sketch in their next turn. */
function making(game: Game, seat: number, sketch: number): { deeds: readonly string[]; guest: number | undefined; wins: boolean } {
  const slot = game.table.indexOf(sketch);
  const next = play({ ...game, seat, phase: 'act' }, slot < 0 ? MAKE_RESERVED + game.players[seat]!.reserved.indexOf(sketch) : MAKE + slot);
  const [guest] = pleases(game, seat, sketch);
  const { renown } = next.players[seat]!;
  const wins = next.phase === 'over' && next.winners.includes(seat);
  return {
    deeds: wins ? ['win'] : [...(guest === undefined ? [] : [`please ${calledIn(guest)}`]), ...(renown >= game.rules.target ? [`reach ${renown} renown`] : [])],
    guest,
    wins,
  };
}

/** The sketches this potter could pay for after one more turn at the jars, but not yet. What nobody else has seen is left out. */
function near(game: Game, seat: number): Set<number> {
  const player = game.players[seat]!;
  const { bench } = game.rules;
  const ids = [...game.table, ...player.reserved].filter((id) => id !== EMPTY && !player.unseen.includes(id) && lack(player, id, bench) > 0);
  const found = new Set<number>();
  for (const move of legalMoves({ ...game, seat, phase: 'act' })) {
    if (move >= RESERVE) break;
    const dabs = player.dabs.slice();
    for (const g of glazesOf(game, move)) dabs[g]!++;
    for (const id of ids) if (lack({ ...player, dabs }, id, bench) === 0) found.add(id);
  }
  return found;
}

/** What a legal move does, in one plain sentence, and everything true that may be the reason to do it. */
export function facts(game: Game, move: number, names: readonly string[]): { first: string; reasons: readonly Reason[] } {
  const seat = game.seat;
  const was = game.players[seat]!;
  const { bench } = game.rules;
  const after = play(game, move);
  const is = after.players[seat]!;
  const info = readMove(move);

  if (after.phase === 'over') {
    const wins = after.winners.includes(seat);
    return { first: `It ${wins ? (after.winners.length > 1 ? 'shares the win' : 'wins the game') : 'ends the game'} with ${is.renown} renown.`, reasons: [] };
  }
  if (info.kind === 'pass') return { first: 'Nothing else is possible.', reasons: [] };

  const reasons: Reason[] = [];
  // Whoever moves next comes first.
  const rivals = game.players.slice(1).map((_, i) => (seat + 1 + i) % game.players.length).map((other) => ({ player: game.players[other]!, other, name: names[other]! }));

  if (info.kind === 'welcome') {
    const id = game.collectors[info.index]!;
    for (const { player, name } of rivals) {
      if (wanting(id, player) === 1) reasons.push({ text: `${name} lacks only one pot for ${calledIn(id)}.`, cause: {}, rival: true, gift: true });
    }
    return { first: `${COLLECTORS[id]!.name} brings you ${COLLECTORS[id]!.renown} renown now, and the others can still come later.`, reasons };
  }

  // A sketch that comes from a deck is not told, because it is still hidden.
  const mine = [...game.table, ...was.reserved].filter((id) => id !== EMPTY && (after.table.includes(id) || is.reserved.includes(id)))
    .sort((a, b) => lack(is, a, bench) - lack(is, b, bench) || SKETCHES[b]!.renown - SKETCHES[a]!.renown);

  if (info.kind === 'back') {
    for (const id of mine) {
      const now = lack(is, id, bench);
      const missed = was.dabs.some((n, g) => n > 0 && lack({ ...was, dabs: was.dabs.with(g, n - 1) }, id, bench) > now);
      if (now > 3 || now > lack(was, id, bench) || !missed) continue;
      reasons.push({ text: `${now === 0 ? 'Without it you can still make' : 'You do not need it for'} the ${nameOf(id)}${worth(id)}.`, cause: { sketches: [id] }, gift: true });
    }
    return { first: `You hold ${held(was)} dabs and can keep ${bench}.`, reasons };
  }

  const sketch = info.kind === 'make' || info.kind === 'reserve' ? game.table[info.slot]! : info.kind === 'makeReserved' ? was.reserved[info.index]! : undefined;
  const ready: { id: number; wins: boolean }[] = [];
  const guests = new Set<number>();
  for (const id of mine) {
    const [before, now] = [lack(was, id, bench), lack(is, id, bench)];
    const only = id === sketch ? 'move' as const : undefined;
    const it = id === sketch ? 'it' : `the ${nameOf(id)}`;
    if (now === 0) {
      const { deeds, guest, wins } = making(after, seat, id);
      if (before === 0 && deeds.length <= making(game, seat, id).deeds.length) continue;
      if (before > 0) ready.push({ id, wins });
      if (guest !== undefined) guests.add(guest);
      reasons.push({ text: `Then you can make ${then(`${it}${worth(id)}`, deeds)}.`, cause: { sketches: [id] }, only, gift: true });
    } else if (now < before && (id === sketch || info.kind === 'take')) {
      reasons.push({ text: `Then you lack ${count(now, 'dab')} for ${it}${worth(id)}.`, cause: { sketches: [id] }, only, vague: true, gift: now < 4 });
    }
  }
  if (ready.length > 1) {
    const win = ready.every(({ wins }) => wins);
    reasons.push({
      text: ready.length < 4 ? `Then you can make ${choice(ready.map(({ id }) => id))}${win ? ' and win' : ''}.`
        : `Then you can make ${ready.length} more sketches than now${win ? ', and any of them wins' : ''}.`,
      cause: { sketches: ready.map(({ id }) => id) },
      vague: !win,
    });
  }
  for (const guest of guests) reasons.push({ text: `Then you can make a pot that pleases ${calledIn(guest)}.`, cause: { collector: guest }, vague: true });

  if (info.kind === 'take') {
    const glazes = glazesOf(game, move);
    const kinds = [...new Set(glazes)];
    for (const { player, other, name } of rivals) {
      const still = near(after, other);
      for (const id of near(game, other)) {
        if (still.has(id)) continue;
        const missed = kinds.filter((g) => SKETCHES[id]!.cost[g]! - player.mastery[g]! > player.dabs[g]!);
        const [guest] = pleases(game, other, id);
        const what = then(`${listed(missed.map((g) => GLAZES[g]!))} for the ${nameOf(id)}${worth(id)}`, guest === undefined ? [] : [`to please ${calledIn(guest)}`]);
        reasons.push({ text: `${name} needs ${what}.`, cause: { sketches: [id] }, rival: true });
      }
    }
    const back = held(is) - bench;
    const gift = glazes.length > kinds.length ? `two ${GLAZES[kinds[0]!]}` : listed(kinds.map((g) => GLAZES[g]!));
    return { first: `It gives you ${gift}${back > 0 ? `, and you give ${count(back, 'dab')} back` : ''}.`, reasons };
  }

  if (sketch !== undefined && info.kind !== 'makeReserved') {
    for (const { player, other, name } of rivals) {
      if (lack(player, sketch, bench) > 0) continue;
      const { deeds, wins } = making(game, other, sketch);
      reasons.push({ text: `Otherwise ${name} could ${listed(['make it next turn', ...deeds])}.`, cause: { sketches: [sketch] }, only: 'others', urgent: wins });
    }
  }
  if (info.kind === 'reserve' || info.kind === 'reserveTop') {
    const gold = is.dabs[GOLD]! > was.dabs[GOLD]!;
    if (gold) reasons.push({ text: 'The gold matters most, because it can stand in for any glaze.', cause: { gold: true }, vague: true });
    const what = info.kind === 'reserve' ? `the ${nameOf(sketch!)}` : `an unseen ${TIERS[info.tier]} sketch`;
    return { first: `It reserves ${what} for you${gold ? ' and gives you a gold' : ''}.`, reasons };
  }

  const cleared = held(was) - held(is);
  if (cleared > 0 && held(was) > bench - 3) reasons.push({ text: `It clears ${count(cleared, 'place')} on your bench, and you need the room.`, cause: { room: true }, only: 'others' });

  for (const c of pleases(game, seat, sketch!)) {
    const { name, renown } = COLLECTORS[c]!;
    const also = rivals.filter(({ player }) => wanting(c, player) === 1).map((rival) => rival.name);
    const visit = is.visits.includes(c) ? 'visits' : 'wants to visit';
    reasons.push({ text: `${name} ${visit} you for it and brings ${renown} renown.${also.length > 0 ? ` ${listed(also)} lacked only one pot.` : ''}`, cause: { collector: c }, gift: true });
  }
  for (const c of after.collectors) {
    if (wanting(c, was) > 1 && wanting(c, is) === 1) reasons.push({ text: `Then you lack only one pot for ${calledIn(c)}, who brings ${COLLECTORS[c]!.renown} renown.`, cause: { collector: c }, gift: true });
  }
  if (after.last && !game.last) return { first: `It brings you to ${is.renown} renown, and the game ends with this round.`, reasons };
  const { renown, glaze } = SKETCHES[sketch!]!;
  return { first: `It ${renown > 0 ? `is worth ${renown} renown and ` : ''}makes ${GLAZES[glaze]} one dab cheaper for you.`, reasons };
}

/** The same game, as if the cause did not exist. A sketch that nobody can pay for takes the place of a sketch. */
function without(game: Game, { sketches = [], collector, gold, room }: Cause): Game {
  const there = clone(room ? { ...game, rules: { ...game.rules, bench: 2 * game.rules.bench } } : game);
  if (gold) there.jars[GOLD] = 0;
  there.collectors = there.collectors.filter((id) => id !== collector);
  for (const id of sketches) {
    const reach = (sketch: number) => Math.min(...there.players.map((player) => shortfall(player, sketch)));
    const far = there.decks.flat().sort((a, b) => reach(b) - reach(a) || a - b)[0] ?? EMPTY;
    const swap = (sketch: number) => (sketch === id ? far : sketch);
    there.table = there.table.map(swap);
    for (const player of there.players) {
      player.reserved = player.reserved.map(swap).filter((sketch) => sketch !== EMPTY);
      player.unseen = player.unseen.filter((sketch) => sketch !== id);
    }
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
