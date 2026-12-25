import { COLLECTORS } from './collectors.ts';
import { GOLD, SKETCHES, type Collector } from './content.ts';
import { BACK, MAKE, MAKE_RESERVED, PAIR, PASS, RESERVE, RESERVE_TOP, REST, TRIPLES, WELCOME } from './moves.ts';
import { advance, mix, unit } from './rng.ts';

export interface Rules {
  /** Once someone has this much renown, the round is finished and the game ends. */
  readonly target: number;
  /** Most dabs a potter can keep at the end of a turn, gold included. */
  readonly bench: number;
  /** Most sketches a potter can have in reserve. */
  readonly board: number;
  readonly gold: number;
  /** Dabs of each glaze, by number of seats. */
  readonly dabs: readonly number[];
  /** Two of one glaze can only be taken from a jar that holds this many. */
  readonly pair: number;
}

export const RULES: Rules = { target: 15, bench: 10, board: 3, gold: 5, dabs: [0, 0, 4, 5, 7], pair: 4 };

/** The table is a hillside: four earthenware sketches, four stoneware, four porcelain. */
export const SLOT_TIER = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2] as const;
export const EMPTY = -1;

export interface Player {
  /** Five glazes, then gold. */
  dabs: number[];
  /** Pots on the shelf, by glaze. Each one lowers later prices in that glaze by one. */
  mastery: number[];
  renown: number;
  reserved: number[];
  /** Those of the reserved sketches that came unseen from a deck. Only this potter knows them. */
  unseen: number[];
  pots: number[];
  /** The gold that was paid for each pot. It shows as seams and has no other meaning. */
  seams: number[];
  visits: number[];
}

/** A turn is one act. After it a potter may have to give dabs back, or to choose between collectors. */
export type Phase = 'act' | 'back' | 'choose' | 'over';

export interface Game {
  readonly rules: Rules;
  players: Player[];
  /** Dabs ready to take: five glazes, then gold. */
  jars: number[];
  table: number[];
  /** Sketches still to come, in no order. */
  decks: number[][];
  collectors: number[];
  seat: number;
  phase: Phase;
  turn: number;
  /** Somebody has enough renown, so the game ends with this round. */
  last: boolean;
  /** Nobody until the game is over. More than one only if they are equal in renown and in pots. */
  winners: number[];
  /**
   * Every draw from the decks comes from this one number. It is hidden, and so are the sketches others
   * reserved unseen. A player that must not cheat replaces both with `redeal`.
   */
  rng: number;
}

export type GameEvent =
  | { t: 'take'; seat: number; glazes: readonly number[] }
  | { t: 'back'; seat: number; glaze: number }
  /** `slot` is null for the top sketch of a deck. */
  | { t: 'reserve'; seat: number; sketch: number; slot: number | null; gold: boolean }
  | { t: 'deal'; slot: number; sketch: number }
  | { t: 'make'; seat: number; sketch: number; paid: number[] }
  | { t: 'pass'; seat: number }
  | { t: 'visit'; seat: number; collector: number }
  /** This potter has enough renown, and the others still get their turn. */
  | { t: 'last'; seat: number }
  | { t: 'over'; winners: number[] };

export function held({ dabs }: Player): number {
  let total = 0;
  for (let g = 0; g < dabs.length; g++) total += dabs[g]!;
  return total;
}

export function newGame(seats: number, seed: number, rules: Rules = RULES): Game {
  if (!Number.isInteger(seats) || seats < 2 || seats > 4) throw new Error('Goldseam seats 2 to 4 potters');
  const game: Game = {
    rules,
    players: Array.from({ length: seats }, () => ({
      dabs: [0, 0, 0, 0, 0, 0],
      mastery: [0, 0, 0, 0, 0],
      renown: 0,
      reserved: [],
      unseen: [],
      pots: [],
      seams: [],
      visits: [],
    })),
    jars: [...Array<number>(5).fill(rules.dabs[seats]!), rules.gold],
    table: SLOT_TIER.map(() => EMPTY),
    decks: [0, 1, 2].map((tier) => SKETCHES.filter((s) => s.tier === tier).map((s) => s.id)),
    collectors: [],
    seat: 0,
    phase: 'act',
    turn: 0,
    last: false,
    winners: [],
    rng: mix(seed),
  };
  const waiting = COLLECTORS.map((c) => c.id);
  for (let i = 0; i <= seats; i++) game.collectors.push(draw(game, waiting));
  for (let slot = 0; slot < SLOT_TIER.length; slot++) deal(game, slot);
  return game;
}

/** A full copy that shares nothing mutable with the original. */
export function clone(game: Game): Game {
  return {
    rules: game.rules,
    players: game.players.map((p) => ({
      dabs: p.dabs.slice(),
      mastery: p.mastery.slice(),
      renown: p.renown,
      reserved: p.reserved.slice(),
      unseen: p.unseen.slice(),
      pots: p.pots.slice(),
      seams: p.seams.slice(),
      visits: p.visits.slice(),
    })),
    jars: game.jars.slice(),
    table: game.table.slice(),
    decks: game.decks.map((deck) => deck.slice()),
    collectors: game.collectors.slice(),
    seat: game.seat,
    phase: game.phase,
    turn: game.turn,
    last: game.last,
    winners: game.winners.slice(),
    rng: game.rng,
  };
}

/** A copy in which everything this seat cannot know is dealt again, from a new number. */
export function redeal(game: Game, seat: number, rng: number): Game {
  const next = clone(game);
  next.rng = rng;
  const others = next.players.filter((player, i) => i !== seat && player.unseen.length > 0);
  const tiers = others.map(({ unseen }) => unseen.map((id) => SKETCHES[id]!.tier));
  for (const { unseen } of others) for (const id of unseen) next.decks[SKETCHES[id]!.tier]!.push(id);
  others.forEach((player, i) => {
    const drawn = tiers[i]!.map((tier) => draw(next, next.decks[tier]!));
    player.reserved = player.reserved.map((id) => drawn[player.unseen.indexOf(id)] ?? id);
    player.unseen = drawn;
  });
  return next;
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

export const canMake = (player: Player, sketch: number): boolean => shortfall(player, sketch) <= player.dabs[GOLD]!;

/** What a pot would cost right now: glaze first, gold for the rest. */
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

export function isPleased({ wants }: Collector, { mastery }: Player): boolean {
  for (let g = 0; g < 5; g++) if (mastery[g]! < wants[g]!) return false;
  return true;
}

/** The glazes a taking move brings, one entry per dab. */
export function glazesOf(game: Game, move: number): readonly number[] {
  if (move < REST) return TRIPLES[move]!;
  if (move >= PAIR) return [move - PAIR, move - PAIR];
  return [0, 1, 2, 3, 4].filter((g) => game.jars[g]! > 0);
}

export function legalMoves(game: Game): number[] {
  const moves: number[] = [];
  const { phase, jars, table, decks, rules } = game;
  const player = game.players[game.seat]!;
  if (phase === 'over') return moves;
  if (phase === 'back') {
    for (let g = 0; g <= GOLD; g++) if (player.dabs[g]! > 0) moves.push(BACK + g);
    return moves;
  }
  if (phase === 'choose') {
    for (let i = 0; i < game.collectors.length; i++) if (isPleased(COLLECTORS[game.collectors[i]!]!, player)) moves.push(WELCOME + i);
    return moves;
  }
  let kinds = 0;
  for (let g = 0; g < 5; g++) if (jars[g]! > 0) kinds++;
  if (kinds > 2) {
    for (let i = 0; i < TRIPLES.length; i++) {
      const [a, b, c] = TRIPLES[i]!;
      if (jars[a]! > 0 && jars[b]! > 0 && jars[c]! > 0) moves.push(i);
    }
  } else if (kinds > 0) moves.push(REST);
  for (let g = 0; g < 5; g++) if (jars[g]! >= rules.pair) moves.push(PAIR + g);
  if (player.reserved.length < rules.board) {
    for (let slot = 0; slot < table.length; slot++) if (table[slot] !== EMPTY) moves.push(RESERVE + slot);
    for (let tier = 0; tier < decks.length; tier++) if (decks[tier]!.length > 0) moves.push(RESERVE_TOP + tier);
  }
  for (let slot = 0; slot < table.length; slot++) if (table[slot] !== EMPTY && canMake(player, table[slot]!)) moves.push(MAKE + slot);
  for (let i = 0; i < player.reserved.length; i++) if (canMake(player, player.reserved[i]!)) moves.push(MAKE_RESERVED + i);
  if (moves.length === 0) moves.push(PASS);
  return moves;
}

/** Plays a legal move in place. The search calls this directly, so it does not check legality. */
export function step(game: Game, move: number, log?: GameEvent[]): void {
  const { seat, table, jars } = game;
  const player = game.players[seat]!;
  if (move < RESERVE) {
    const glazes = glazesOf(game, move);
    for (const g of glazes) {
      jars[g]!--;
      player.dabs[g]!++;
    }
    log?.push({ t: 'take', seat, glazes });
  } else if (move < RESERVE_TOP) {
    const slot = move - RESERVE;
    reserve(game, player, table[slot]!, slot, log);
    deal(game, slot, log);
  } else if (move < MAKE) {
    const sketch = draw(game, game.decks[move - RESERVE_TOP]!);
    player.unseen.push(sketch);
    reserve(game, player, sketch, null, log);
  } else if (move < MAKE_RESERVED) {
    const slot = move - MAKE;
    make(game, player, table[slot]!, log);
    deal(game, slot, log);
  } else if (move < BACK) {
    const [sketch] = player.reserved.splice(move - MAKE_RESERVED, 1);
    const at = player.unseen.indexOf(sketch!);
    if (at >= 0) player.unseen.splice(at, 1);
    make(game, player, sketch!, log);
  } else if (move < WELCOME) {
    const glaze = move - BACK;
    player.dabs[glaze]!--;
    jars[glaze]!++;
    log?.push({ t: 'back', seat, glaze });
  } else if (move < PASS) {
    welcome(game, player, game.collectors[move - WELCOME]!, log);
    return endTurn(game, player, log);
  } else {
    log?.push({ t: 'pass', seat });
    if (isStill(game)) return finish(game, log);
  }
  if (held(player) > game.rules.bench) game.phase = 'back';
  else receive(game, player, log);
}

/** Checks a move and plays it on a copy, so the caller can keep the old state. */
export function play(game: Game, move: number, log?: GameEvent[]): Game {
  if (!legalMoves(game).includes(move)) throw new Error(`Move ${move} is not legal now`);
  const next = clone(game);
  step(next, move, log);
  return next;
}

function draw(game: Game, from: number[]): number {
  if (from.length === 0) return EMPTY;
  game.rng = advance(game.rng);
  const at = Math.floor(unit(game.rng) * from.length);
  const drawn = from[at]!;
  from[at] = from[from.length - 1]!;
  from.pop();
  return drawn;
}

function deal(game: Game, slot: number, log?: GameEvent[]): void {
  const sketch = draw(game, game.decks[SLOT_TIER[slot]!]!);
  game.table[slot] = sketch;
  if (sketch !== EMPTY) log?.push({ t: 'deal', slot, sketch });
}

function reserve(game: Game, player: Player, sketch: number, slot: number | null, log?: GameEvent[]): void {
  player.reserved.push(sketch);
  const gold = game.jars[GOLD]! > 0;
  if (gold) {
    game.jars[GOLD]!--;
    player.dabs[GOLD]!++;
  }
  log?.push({ t: 'reserve', seat: game.seat, sketch, slot, gold });
}

function make(game: Game, player: Player, sketch: number, log?: GameEvent[]): void {
  const paid = price(player, sketch);
  for (let g = 0; g <= GOLD; g++) {
    player.dabs[g]! -= paid[g]!;
    game.jars[g]! += paid[g]!;
  }
  const { glaze, renown } = SKETCHES[sketch]!;
  player.pots.push(sketch);
  player.seams.push(paid[GOLD]!);
  player.mastery[glaze]!++;
  player.renown += renown;
  log?.push({ t: 'make', seat: game.seat, sketch, paid });
}

/** The bench is in order. Now a collector may come, one at most in a turn, and the potter chooses if several would. */
function receive(game: Game, player: Player, log?: GameEvent[]): void {
  let guest = EMPTY;
  for (const id of game.collectors) {
    if (!isPleased(COLLECTORS[id]!, player)) continue;
    if (guest !== EMPTY) {
      game.phase = 'choose';
      return;
    }
    guest = id;
  }
  if (guest !== EMPTY) welcome(game, player, guest, log);
  endTurn(game, player, log);
}

function welcome(game: Game, player: Player, collector: number, log?: GameEvent[]): void {
  game.collectors.splice(game.collectors.indexOf(collector), 1);
  player.visits.push(collector);
  player.renown += COLLECTORS[collector]!.renown;
  log?.push({ t: 'visit', seat: game.seat, collector });
}

function endTurn(game: Game, player: Player, log?: GameEvent[]): void {
  const { seat, players } = game;
  // The first potter always sits in seat 0, so a round is complete after the last seat.
  const complete = seat === players.length - 1;
  if (!game.last && player.renown >= game.rules.target) {
    game.last = true;
    if (!complete) log?.push({ t: 'last', seat });
  }
  if (game.last && complete) return finish(game, log);
  game.phase = 'act';
  game.seat = (seat + 1) % players.length;
  game.turn++;
}

/** Nobody can do anything but pass, and nobody waits for a collector. Passing changes nothing, so it would stay like this forever. */
const isStill = (game: Game): boolean => game.players.every((player, seat) =>
  legalMoves({ ...game, seat })[0] === PASS && !game.collectors.some((id) => isPleased(COLLECTORS[id]!, player)));

function finish(game: Game, log?: GameEvent[]): void {
  game.phase = 'over';
  game.winners = leaders(game);
  log?.push({ t: 'over', winners: game.winners });
}

/** Most renown, then fewest pots. Potters who are equal in both share the win. */
export function leaders({ players }: Game): number[] {
  const rank = ({ renown, pots }: Player) => 100 * renown - pots.length;
  const top = Math.max(...players.map(rank));
  return players.flatMap((player, seat) => (rank(player) === top ? [seat] : []));
}
