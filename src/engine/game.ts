import { COLLECTORS } from './collectors.ts';
import { GOLD, SKETCHES, type Collector } from './content.ts';
import { LOAD, LOAD_PINNED, PIN, RINSE } from './moves.ts';
import { advance, mix, unit } from './rng.ts';

export interface Rules {
  /** The game ends when the kiln opens and someone has this much renown. */
  readonly target: number;
  /** Most dabs a potter can hold, gold included. What does not fit stays in the jar. */
  readonly bench: number;
  readonly pins: number;
  readonly gold: number;
  /** Extra renown for a pot mended with gold. */
  readonly mend: number;
  /**
   * Dabs of each glaze, by number of seats. Five times this number always covers full
   * benches plus the jars, so the bag can never run dry.
   */
  readonly dabs: readonly number[];
}

export const RULES: Rules = {
  target: 18,
  bench: 12,
  pins: 3,
  gold: 6,
  mend: 1,
  dabs: [0, 0, 8, 11, 13],
};

/** Dabs standing ready in the five jars together. The supplier pours up to this after every turn. */
export const READY = 15;
/** The table is a hillside: five earthenware sketches, four stoneware, three porcelain. */
export const SLOT_TIER = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2] as const;
export const EMPTY = -1;

export interface Player {
  /** Five glazes, then gold. */
  dabs: number[];
  /** Whole pots on the shelf, by glaze. Each one lowers later costs in that glaze by one. */
  mastery: number[];
  /** Pots on the shelf, by form. */
  forms: number[];
  mended: number;
  renown: number;
  pins: number[];
  /** Pots on the shelf, and how many gold seams each one has. */
  pots: number[];
  seams: number[];
  visits: number[];
}

export type Phase = 'act' | 'over';

export interface Game {
  readonly rules: Rules;
  players: Player[];
  bag: number[];
  /** Dabs ready to take, one jar per glaze. */
  jars: number[];
  gold: number;
  /** Pots waiting in the kiln, in loading order: the sketch, its potter and its gold seams. */
  kiln: number[];
  kilnSeats: number[];
  kilnSeams: number[];
  table: number[];
  /** Sketches still to come, in no order. */
  decks: number[][];
  collectors: number[];
  seat: number;
  phase: Phase;
  turn: number;
  winner: number;
  /**
   * Every draw from the bag and the decks comes from this one number. It is the only hidden
   * thing in the game, so a player that must not cheat only has to replace it.
   */
  rng: number;
}

export type GameEvent =
  | { t: 'gather'; seat: number; glaze: number; count: number }
  /** New dabs in the jars, one glaze number per dab, in the order they were poured. */
  | { t: 'pour'; dabs: number[] }
  | { t: 'pin'; seat: number; sketch: number; slot: number; gold: boolean }
  | { t: 'deal'; slot: number; sketch: number }
  | { t: 'load'; seat: number; sketch: number; spot: number; paid: number[] }
  | { t: 'open'; seat: number; pots: { sketch: number; seat: number; seams: number }[] }
  /** Dabs that went back to the bag, by glaze. */
  | { t: 'rinse'; seat: number; dabs: number[] }
  | { t: 'visit'; seat: number; collector: number }
  | { t: 'over'; winner: number };

const sum = (values: readonly number[]): number => {
  let total = 0;
  for (let i = 0; i < values.length; i++) total += values[i]!;
  return total;
};

export const held = (player: Player): number => sum(player.dabs);

/** How many dabs from this jar fit on this potter's bench. */
export const fits = (game: Game, seat: number, glaze: number): number =>
  Math.min(game.jars[glaze]!, game.rules.bench - held(game.players[seat]!));

/**
 * One spot more than there are potters, so the extra spot goes to someone else each time.
 * An even split per potter let one early lead decide the game (see docs/BALANCE.md).
 */
export const kilnSize = (game: Game): number => game.players.length + 1;

export function newGame(seats: number, seed: number, rules: Rules = RULES): Game {
  if (!Number.isInteger(seats) || seats < 2 || seats > 4) throw new Error('Goldseam seats 2 to 4 potters');
  const game: Game = {
    rules,
    players: Array.from({ length: seats }, () => ({
      dabs: [0, 0, 0, 0, 0, 0],
      mastery: [0, 0, 0, 0, 0],
      forms: [0, 0, 0, 0, 0],
      mended: 0,
      renown: 0,
      pins: [],
      pots: [],
      seams: [],
      visits: [],
    })),
    bag: Array<number>(5).fill(rules.dabs[seats]!),
    jars: [0, 0, 0, 0, 0],
    gold: rules.gold,
    kiln: [],
    kilnSeats: [],
    kilnSeams: [],
    table: SLOT_TIER.map(() => EMPTY),
    decks: [0, 1, 2].map((tier) => SKETCHES.filter((s) => s.tier === tier).map((s) => s.id)),
    collectors: [],
    seat: 0,
    phase: 'act',
    turn: 0,
    winner: EMPTY,
    rng: mix(seed),
  };
  const waiting = COLLECTORS.map((c) => c.id);
  for (let i = 0; i < seats + 2; i++) game.collectors.push(draw(game, waiting));
  for (let slot = 0; slot < SLOT_TIER.length; slot++) deal(game, slot);
  pour(game);
  // Going first is worth about one dab per seat (see docs/BALANCE.md).
  game.players.forEach((player, seat) => {
    for (let i = 0; i < seat; i++) player.dabs[drawDab(game)]!++;
  });
  return game;
}

/** A full copy that shares nothing mutable with the original. */
export function clone(game: Game): Game {
  return {
    rules: game.rules,
    players: game.players.map((p) => ({
      dabs: p.dabs.slice(),
      mastery: p.mastery.slice(),
      forms: p.forms.slice(),
      mended: p.mended,
      renown: p.renown,
      pins: p.pins.slice(),
      pots: p.pots.slice(),
      seams: p.seams.slice(),
      visits: p.visits.slice(),
    })),
    bag: game.bag.slice(),
    jars: game.jars.slice(),
    gold: game.gold,
    kiln: game.kiln.slice(),
    kilnSeats: game.kilnSeats.slice(),
    kilnSeams: game.kilnSeams.slice(),
    table: game.table.slice(),
    decks: game.decks.map((deck) => deck.slice()),
    collectors: game.collectors.slice(),
    seat: game.seat,
    phase: game.phase,
    turn: game.turn,
    winner: game.winner,
    rng: game.rng,
  };
}

/** Gold needed to cover what a potter cannot pay in glaze. */
export function shortfall(player: Player, sketch: number): number {
  const cost = SKETCHES[sketch]!.cost;
  let missing = 0;
  for (let g = 0; g < 5; g++) {
    const gap = cost[g]! - player.mastery[g]! - player.dabs[g]!;
    if (gap > 0) missing += gap;
  }
  return missing;
}

export const canLoad = (player: Player, sketch: number): boolean => shortfall(player, sketch) <= player.dabs[GOLD]!;

/** What loading would cost right now: glaze first, gold for the rest. */
export function price(player: Player, sketch: number): number[] {
  const cost = SKETCHES[sketch]!.cost;
  const paid = [0, 0, 0, 0, 0, 0];
  for (let g = 0; g < 5; g++) {
    const need = Math.max(0, cost[g]! - player.mastery[g]!);
    paid[g] = Math.min(need, player.dabs[g]!);
    paid[GOLD]! += need - paid[g]!;
  }
  return paid;
}

export function isPleased(collector: Collector, player: Player): boolean {
  if (player.mended < collector.mended) return false;
  for (let i = 0; i < 5; i++) {
    if (player.mastery[i]! < collector.glazes[i]! || player.forms[i]! < collector.forms[i]!) return false;
  }
  return true;
}

export function legalMoves(game: Game): number[] {
  const moves: number[] = [];
  if (game.phase === 'over') return moves;
  const player = game.players[game.seat]!;
  for (let g = 0; g < 5; g++) if (fits(game, game.seat, g) > 0) moves.push(g);
  const canPin = player.pins.length < game.rules.pins;
  for (let slot = 0; slot < game.table.length; slot++) {
    const sketch = game.table[slot]!;
    if (sketch === EMPTY) continue;
    if (canPin) moves.push(PIN + slot);
    if (canLoad(player, sketch)) moves.push(LOAD + slot);
  }
  for (let i = 0; i < player.pins.length; i++) if (canLoad(player, player.pins[i]!)) moves.push(LOAD_PINNED + i);
  // Full bench, full board and nothing to load: without this a potter could be stuck for good.
  if (moves.length === 0) moves.push(RINSE);
  return moves;
}

/** Plays a legal move in place. The search calls this directly, so it does not check legality. */
export function step(game: Game, move: number, log?: GameEvent[]): void {
  const seat = game.seat;
  const player = game.players[seat]!;
  if (move < PIN) {
    const count = fits(game, seat, move);
    player.dabs[move]! += count;
    game.jars[move]! -= count;
    log?.push({ t: 'gather', seat, glaze: move, count });
  } else if (move < LOAD) {
    const slot = move - PIN;
    const sketch = game.table[slot]!;
    player.pins.push(sketch);
    const gold = takeGold(game, player);
    log?.push({ t: 'pin', seat, sketch, slot, gold });
    deal(game, slot, log);
  } else if (move < LOAD_PINNED) {
    const slot = move - LOAD;
    loadPot(game, player, game.table[slot]!, log);
    deal(game, slot, log);
  } else if (move < RINSE) {
    const [sketch] = player.pins.splice(move - LOAD_PINNED, 1);
    loadPot(game, player, sketch!, log);
  } else {
    const dabs = player.dabs.slice(0, GOLD);
    dabs.forEach((n, g) => {
      player.dabs[g]! -= n;
      game.bag[g]! += n;
    });
    log?.push({ t: 'rinse', seat, dabs });
  }
  endTurn(game, log);
}

/** Checks a move and plays it on a copy, so the caller can keep the old state. */
export function play(game: Game, move: number, log?: GameEvent[]): Game {
  if (!legalMoves(game).includes(move)) throw new Error(`Move ${move} is not legal now`);
  const next = clone(game);
  step(next, move, log);
  return next;
}

function random(game: Game, n: number): number {
  game.rng = advance(game.rng);
  return Math.floor(unit(game.rng) * n);
}

function draw(game: Game, from: number[]): number {
  if (from.length === 0) return EMPTY;
  const at = random(game, from.length);
  const drawn = from[at]!;
  from[at] = from[from.length - 1]!;
  from.pop();
  return drawn;
}

function deal(game: Game, slot: number, log?: GameEvent[]): void {
  const sketch = draw(game, game.decks[SLOT_TIER[slot]!]!);
  game.table[slot] = sketch;
  log?.push({ t: 'deal', slot, sketch });
}

function drawDab(game: Game): number {
  let at = random(game, sum(game.bag));
  let glaze = 0;
  while (at >= game.bag[glaze]!) at -= game.bag[glaze++]!;
  game.bag[glaze]!--;
  return glaze;
}

/** Fills the jars from the bag. A jar nobody wants keeps what it has, so it grows more tempting. */
function pour(game: Game, log?: GameEvent[]): void {
  const dabs: number[] = [];
  for (let ready = sum(game.jars); ready < READY; ready++) {
    const glaze = drawDab(game);
    game.jars[glaze]!++;
    dabs.push(glaze);
  }
  if (dabs.length > 0) log?.push({ t: 'pour', dabs });
}

function takeGold(game: Game, player: Player): boolean {
  if (game.gold === 0 || held(player) >= game.rules.bench) return false;
  game.gold--;
  player.dabs[GOLD]!++;
  return true;
}

function loadPot(game: Game, player: Player, sketch: number, log?: GameEvent[]): void {
  const paid = price(player, sketch);
  for (let g = 0; g < 5; g++) {
    player.dabs[g]! -= paid[g]!;
    game.bag[g]! += paid[g]!;
  }
  player.dabs[GOLD]! -= paid[GOLD]!;
  game.gold += paid[GOLD]!;
  log?.push({ t: 'load', seat: game.seat, sketch, spot: game.kiln.length, paid });
  game.kiln.push(sketch);
  game.kilnSeats.push(game.seat);
  game.kilnSeams.push(paid[GOLD]!);
}

function endTurn(game: Game, log?: GameEvent[]): void {
  pour(game, log);
  if (game.kiln.length >= kilnSize(game)) openKiln(game, log);
  if (game.phase === 'over') return;
  game.seat = (game.seat + 1) % game.players.length;
  game.turn++;
}

/** Puts a finished pot on its potter's shelf. */
export function bringHome(potter: Player, sketch: number, seams: number, rules: Rules): void {
  const { glaze, form, renown } = SKETCHES[sketch]!;
  potter.pots.push(sketch);
  potter.seams.push(seams);
  potter.forms[form]!++;
  potter.renown += renown;
  // Gold hides a glaze the potter did not have, so a mended pot shines but teaches nothing.
  if (seams > 0) {
    potter.mended++;
    potter.renown += rules.mend;
  } else {
    potter.mastery[glaze]!++;
  }
}

function openKiln(game: Game, log?: GameEvent[]): void {
  const seats = game.players.length;
  const pots = game.kiln.map((sketch, i) => ({ sketch, seat: game.kilnSeats[i]!, seams: game.kilnSeams[i]! }));
  for (const pot of pots) bringHome(game.players[pot.seat]!, pot.sketch, pot.seams, game.rules);
  game.kiln = [];
  game.kilnSeats = [];
  game.kilnSeams = [];
  log?.push({ t: 'open', seat: game.seat, pots });
  for (let i = 0; i < seats; i++) greetCollector(game, (game.seat + i) % seats, log);
  if (game.players.some((p) => p.renown >= game.rules.target)) {
    game.phase = 'over';
    game.winner = leader(game);
    log?.push({ t: 'over', winner: game.winner });
  }
}

/** One collector at most, the most generous one this potter can please. */
/** Who visits this potter: the most generous collector they please, and of two alike the first in the row. */
export function guestOf(game: Game, player: Player): number | undefined {
  let best: number | undefined;
  for (const id of game.collectors) {
    if (isPleased(COLLECTORS[id]!, player) && (best === undefined || COLLECTORS[id]!.renown > COLLECTORS[best]!.renown)) best = id;
  }
  return best;
}

function greetCollector(game: Game, seat: number, log?: GameEvent[]): void {
  const player = game.players[seat]!;
  const collector = guestOf(game, player);
  if (collector === undefined) return;
  game.collectors.splice(game.collectors.indexOf(collector), 1);
  player.visits.push(collector);
  player.renown += COLLECTORS[collector]!.renown;
  log?.push({ t: 'visit', seat, collector });
}

/** Most renown, then fewer pots, then the later seat. */
export function leader(game: Game): number {
  let best = 0;
  for (let i = 1; i < game.players.length; i++) {
    const a = game.players[i]!;
    const b = game.players[best]!;
    if (a.renown > b.renown || (a.renown === b.renown && a.pots.length <= b.pots.length)) best = i;
  }
  return best;
}
