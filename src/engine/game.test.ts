import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLECTORS } from './collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES } from './content.ts';
import {
  EMPTY, READY, RULES, SLOT_TIER, clone, held, kilnSize, leader, legalMoves, newGame, play, price, step,
  type Game, type GameEvent,
} from './game.ts';
import { LOAD, PIN, RINSE, gather, load, loadPinned, pin } from './moves.ts';
import { Rng } from './rng.ts';

const total = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** Everything that must stay true after every single move. */
function checkInvariants(game: Game): void {
  const seats = game.players.length;
  for (let g = 0; g < 5; g++) {
    const benched = total(game.players.map((p) => p.dabs[g]!));
    assert.equal(game.bag[g]! + game.jars[g]! + benched, game.rules.dabs[seats], `glaze ${g} leaked`);
  }
  assert.equal(game.gold + total(game.players.map((p) => p.dabs[GOLD]!)), game.rules.gold, 'gold leaked');

  const shelves = game.players.flatMap((p) => [...p.pins, ...p.pots]);
  const seen = [...game.decks.flat(), ...game.table, ...game.kiln, ...shelves].filter((id) => id !== EMPTY);
  assert.equal(seen.length, SKETCHES.length);
  assert.equal(new Set(seen).size, SKETCHES.length, 'a sketch is in two places');
  assert.equal(game.kilnSeats.length, game.kiln.length);
  assert.equal(game.kilnSeams.length, game.kiln.length);

  for (const p of game.players) {
    assert.ok(p.dabs.every((n) => n >= 0));
    assert.ok(p.pins.length <= game.rules.pins);
    assert.equal(p.seams.length, p.pots.length);
    assert.equal(total(p.mastery), p.pots.length - p.mended);
    assert.equal(total(p.forms), p.pots.length);
    assert.equal(p.mended, p.seams.filter((n) => n > 0).length);
    const pots = total(p.pots.map((id) => SKETCHES[id]!.renown));
    const visits = total(p.visits.map((id) => COLLECTORS[id]!.renown));
    assert.equal(p.renown, pots + p.mended * game.rules.mend + visits);
  }
  if (game.phase === 'act') {
    assert.ok(game.kiln.length < kilnSize(game), 'a full kiln stayed shut');
    assert.ok(game.players.every((p) => held(p) <= game.rules.bench));
    assert.equal(total(game.jars), READY, 'the jars were left short');
  }
}

/** Puts dabs on a bench without breaking the count in the bag. */
function give(game: Game, seat: number, dabs: number[]): void {
  const player = game.players[seat]!;
  dabs.forEach((n, g) => {
    player.dabs[g]! += n;
    if (g === GOLD) game.gold -= n;
    else game.bag[g]! -= n;
  });
}

test('the deck gives every glaze and every form the same share of each tier', () => {
  assert.deepEqual([0, 1, 2].map((t) => SKETCHES.filter((s) => s.tier === t).length), [50, 25, 25]);
  SKETCHES.forEach((s, i) => assert.equal(s.id, i));
  for (let tier = 0; tier < 3; tier++) {
    const row = SKETCHES.filter((s) => s.tier === tier);
    for (let glaze = 0; glaze < GLAZES.length; glaze++) {
      for (let form = 0; form < FORMS.length; form++) {
        const n = row.filter((s) => s.glaze === glaze && s.form === form).length;
        assert.equal(n, row.length / 25, `tier ${tier} glaze ${glaze} form ${form}`);
      }
      const demand = total(row.map((s) => s.cost[glaze]!));
      assert.equal(demand, total(row.map((s) => s.cost[0]!)), 'one glaze is asked for more than another');
    }
  }
});

test('collectors want every glaze equally often and every form equally often', () => {
  for (const want of ['glazes', 'forms'] as const) {
    const asked = [0, 1, 2, 3, 4].map((i) => total(COLLECTORS.map((c) => c[want][i]!)));
    assert.ok(asked.every((n) => n === asked[0]), `${want} ${asked}`);
  }
});

test('setup fills the table for every number of seats', () => {
  for (const seats of [2, 3, 4]) {
    const game = newGame(seats, 1);
    assert.deepEqual(game.table.map((id) => SKETCHES[id]!.tier), [...SLOT_TIER]);
    assert.deepEqual(game.decks.map((d) => d.length), [45, 21, 22]);
    assert.equal(new Set(game.collectors).size, seats + 2);
    assert.deepEqual(game.players.map(held), [0, 1, 2, 3].slice(0, seats), 'a later seat starts with one more dab');
    checkInvariants(game);
  }
  assert.throws(() => newGame(1, 1));
  assert.throws(() => newGame(5, 1));
  assert.throws(() => newGame(2.5, 1));
});

test('random games always end by the rules and never break an invariant', () => {
  for (let seed = 0; seed < 60; seed++) {
    const seats = 2 + (seed % 3);
    const rng = new Rng(1000 + seed);
    const game = newGame(seats, seed);
    let moves = 0;
    while (game.phase !== 'over') {
      const legal = legalMoves(game);
      assert.ok(legal.length > 0, 'a potter had nothing to do');
      assert.equal(new Set(legal).size, legal.length);
      // Load when possible, or random play almost never finishes.
      const loads = legal.filter((m) => m >= LOAD && m < RINSE);
      const from = loads.length > 0 && rng.next() < 0.8 ? loads : legal;
      step(game, from[rng.int(from.length)]!);
      checkInvariants(game);
      assert.ok(++moves < 5000, 'the game did not end');
    }
    assert.ok(game.players.some((p) => p.renown >= game.rules.target));
    assert.equal(game.kiln.length, 0, 'the game ended with a pot still in the kiln');
    assert.deepEqual(legalMoves(game), []);
  }
});

test('the same seed and moves always give the same game', () => {
  const run = () => {
    const rng = new Rng(5);
    let game = newGame(3, 42);
    for (let i = 0; i < 80 && game.phase !== 'over'; i++) {
      const legal = legalMoves(game);
      game = play(game, legal[rng.int(legal.length)]!);
    }
    return game;
  };
  assert.deepEqual(run(), run());
});

test('replacing the hidden number changes the draws and nothing else', () => {
  const game = newGame(2, 7);
  const other = clone(game);
  other.rng = 12345;
  const [a, b] = [play(game, pin(0)), play(other, pin(0))];
  assert.notEqual(a.table[0], b.table[0]);
  assert.deepEqual(a.players, b.players);
  assert.deepEqual(a.table.slice(1), b.table.slice(1));
});

test('play works on a copy and refuses a move that is not legal', () => {
  const game = newGame(2, 1);
  const before = structuredClone(game);
  const next = play(game, gather(0));
  assert.deepEqual(game, before);
  assert.notDeepEqual(next, before);
  assert.throws(() => play(game, loadPinned(0)));
  assert.throws(() => play(game, RINSE));
  assert.deepEqual(clone(next), next);
});

test('gathering empties one jar and the supplier pours the same number of dabs', () => {
  const game = newGame(2, 3);
  const glaze = game.jars.findIndex((n) => n > 1);
  const count = game.jars[glaze]!;
  const log: GameEvent[] = [];
  const next = play(game, gather(glaze), log);
  assert.equal(next.players[0]!.dabs[glaze], count);
  assert.equal(held(next.players[0]!), count);
  assert.equal(next.seat, 1);
  assert.deepEqual(log.map((e) => e.t), ['gather', 'pour']);
  const poured = log[1]!.t === 'pour' ? log[1]!.dabs : [];
  assert.equal(poured.length, count);
  for (let g = 0; g < 5; g++) {
    const kept = g === glaze ? 0 : game.jars[g]!;
    assert.equal(next.jars[g], kept + poured.filter((d) => d === g).length, 'a jar nobody touched lost dabs');
  }
  game.jars[glaze] = 0;
  assert.ok(!legalMoves(game).includes(gather(glaze)), 'an empty jar was offered');
});

test('what does not fit on the bench stays in the jar', () => {
  let game = newGame(2, 3);
  const glaze = game.jars.findIndex((n) => n > 1);
  const before = game.jars[glaze]!;
  const other = (glaze + 1) % 5;
  const dabs = [0, 0, 0, 0, 0, 1];
  for (let i = 0; i < RULES.bench - 2; i++) dabs[(other + (i % 3)) % 5]!++;
  give(game, 0, dabs);
  const log: GameEvent[] = [];
  game = play(game, gather(glaze), log);
  assert.deepEqual(log[0], { t: 'gather', seat: 0, glaze, count: 1 });
  assert.equal(held(game.players[0]!), RULES.bench);
  assert.ok(game.jars[glaze]! >= before - 1);
  checkInvariants(game);

  game.seat = 0;
  assert.ok(legalMoves(game).every((m) => m >= PIN), 'a full bench could still gather');
  const gold = game.gold;
  game = play(game, pin(0));
  assert.equal(game.gold, gold, 'gold went to a full bench');
  checkInvariants(game);
});

test('a potter with a full bench, a full board and nothing to load can only rinse', () => {
  let game = newGame(2, 3);
  game.table.fill(EMPTY);
  // Porcelain always asks for more than one glaze.
  game.players[0]!.pins = game.decks[2]!.slice(0, RULES.pins);
  game.players[0]!.dabs = [RULES.bench, 0, 0, 0, 0, 0];
  assert.deepEqual(legalMoves(game), [RINSE]);
  const log: GameEvent[] = [];
  const bag = game.bag[0]!;
  game = play(game, RINSE, log);
  assert.deepEqual(log, [{ t: 'rinse', seat: 0, dabs: [RULES.bench, 0, 0, 0, 0] }]);
  assert.equal(game.bag[0], bag + RULES.bench);
  assert.equal(held(game.players[0]!), 0);
  assert.equal(game.seat, 1);
});

test('pinning saves a sketch and takes one gold while there is any', () => {
  let game = newGame(2, 4);
  const sketch = game.table[7]!;
  game = play(game, pin(7));
  assert.deepEqual(game.players[0]!.pins, [sketch]);
  assert.equal(game.players[0]!.dabs[GOLD], 1);
  assert.notEqual(game.table[7], sketch);
  assert.equal(SKETCHES[game.table[7]!]!.tier, 1);

  game.gold = 0;
  game = play(game, pin(0));
  assert.equal(game.players[1]!.dabs[GOLD], 0);

  game.players[0]!.pins = [0, 1, 2];
  assert.ok(!legalMoves(game).some((m) => m >= PIN && m < LOAD), 'a fourth pin was allowed');
});

test('mastery lowers the cost, glaze is paid first and gold covers the rest', () => {
  const game = newGame(2, 9);
  const player = game.players[0]!;
  const id = game.table[5]!;
  const { cost } = SKETCHES[id]!;
  player.dabs = [...cost, 0];
  assert.deepEqual(price(player, id), [...cost, 0]);
  assert.ok(legalMoves(game).includes(load(5)));

  const short = cost.findIndex((n) => n > 0);
  player.dabs[short]!--;
  assert.ok(!legalMoves(game).includes(load(5)));
  player.mastery[short]!++;
  assert.ok(legalMoves(game).includes(load(5)), 'mastery did not lower the cost');
  player.mastery[short]!--;
  player.dabs[GOLD] = 2;
  game.kiln = [0];
  game.kilnSeats = [1];
  game.kilnSeams = [0];

  const next = play(game, load(5));
  assert.deepEqual(next.players[0]!.dabs, [0, 0, 0, 0, 0, 1], 'only the missing dab is paid in gold');
  assert.deepEqual(next.kiln, [0, id]);
  assert.deepEqual(next.kilnSeams, [0, 1]);
});

test('a pot in the kiln is worth nothing until the kiln opens', () => {
  let game = newGame(2, 9);
  const id = game.table[0]!;
  give(game, 0, [...SKETCHES[id]!.cost, 0]);
  const log: GameEvent[] = [];
  game = play(game, load(0), log);
  assert.equal(game.players[0]!.pots.length, 0);
  assert.equal(total(game.players[0]!.mastery), 0);
  assert.deepEqual(log.map((e) => e.t), ['load', 'deal']);
});

test('filling the kiln sends every pot home to its own potter', () => {
  const game = newGame(2, 9);
  const id = game.table[0]!;
  const waiting = [game.decks[2]!.pop()!, game.decks[1]!.pop()!];
  assert.equal(kilnSize(game), 3);
  game.kiln = [...waiting];
  game.kilnSeats = [1, 1];
  game.kilnSeams = [2, 0];
  give(game, 0, [...SKETCHES[id]!.cost, 0]);
  const log: GameEvent[] = [];
  const next = play(game, load(0), log);
  assert.equal(next.kiln.length, 0);
  assert.deepEqual(next.players[0]!.pots, [id]);
  assert.deepEqual(next.players[1]!.pots, waiting);
  assert.deepEqual(next.players[1]!.seams, [2, 0]);
  assert.equal(next.players[1]!.mended, 1);
  const taught = [0, 0, 0, 0, 0];
  taught[SKETCHES[waiting[1]!]!.glaze]!++;
  assert.deepEqual(next.players[1]!.mastery, taught, 'only the whole pot teaches its glaze');
  const plain = SKETCHES[waiting[0]!]!.renown + SKETCHES[waiting[1]!]!.renown;
  assert.equal(next.players[1]!.renown, plain + RULES.mend, 'two seams on one pot still count once');
  assert.ok(log.some((e) => e.t === 'open' && e.seat === 0 && e.pots.length === 3));
  checkInvariants(next);
});

/** One pot short of an opening, with seat 0 holding the exact price of the first sketch. */
function almostFull(seats: number, seed: number): Game {
  const game = newGame(seats, seed);
  const n = kilnSize(game) - 1;
  game.kiln = Array.from({ length: n }, () => game.decks[0]!.pop()!);
  game.kilnSeats = game.kiln.map(() => 1);
  game.kilnSeams = game.kiln.map(() => 0);
  game.players[0]!.dabs = [...SKETCHES[game.table[0]!]!.cost, 0];
  return game;
}

test('collectors come only when the kiln opens, and the opener is served first', () => {
  const game = almostFull(2, 1);
  const [small, big] = [COLLECTORS.find((c) => c.renown === 3)!, COLLECTORS.find((c) => c.renown === 4)!];
  game.collectors = [small.id, big.id];
  for (const p of game.players) Object.assign(p, { mastery: [9, 9, 9, 9, 9], forms: [9, 9, 9, 9, 9], mended: 9 });
  game.players[0]!.dabs = [0, 0, 0, 0, 0, 0];
  assert.deepEqual(play(game, gather(0)).players[0]!.visits, [], 'a collector came to a closed kiln');
  const next = play(game, load(0));
  assert.deepEqual(next.players[0]!.visits, [big.id]);
  assert.deepEqual(next.players[1]!.visits, [small.id]);
  assert.deepEqual(next.collectors, []);
});

test('the game ends only when the kiln opens', () => {
  const game = almostFull(3, 1);
  game.players[2]!.renown = RULES.target;
  assert.equal(play(game, gather(0)).phase, 'act');
  const next = play(game, load(0));
  assert.equal(next.phase, 'over');
  assert.equal(next.winner, 2);
  assert.throws(() => play(next, gather(0)));
});

test('ties go to fewer pots, then to the later seat', () => {
  const game = newGame(3, 1);
  for (const p of game.players) p.renown = 18;
  assert.equal(leader(game), 2);
  game.players[1]!.pots = [1];
  game.players[2]!.pots = [2, 3];
  assert.equal(leader(game), 0);
  game.players[0]!.pots = [4];
  assert.equal(leader(game), 1);
});
