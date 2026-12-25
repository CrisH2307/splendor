import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLECTORS } from './collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES } from './content.ts';
import {
  EMPTY, RULES, SLOT_TIER, canMake, clone, glazesOf, held, isPleased, leaders, legalMoves, newGame, play, price, redeal, shortfall,
  type Game, type GameEvent,
} from './game.ts';
import { BACK, MAKE, MAKE_RESERVED, PAIR, PASS, RESERVE, RESERVE_TOP, REST, WELCOME, readMove, taking } from './moves.ts';
import { Rng } from './rng.ts';

const total = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const kinds = (game: Game) => new Set(legalMoves(game).map((move) => readMove(move).kind));
const takes = (game: Game) => legalMoves(game).filter((move) => move < RESERVE);
/** The first potter has these pots, as far as prices and collectors are concerned. */
const skilled = (game: Game, mastery: number[]) => { game.players[0]!.mastery = mastery; };
const cheapest = (game: Game) => game.table.map((id, slot) => ({ id, slot })).sort((a, b) => total(SKETCHES[a.id]!.cost) - total(SKETCHES[b.id]!.cost))[0]!;

/** Whole games of random moves, with every position on the way. */
function* wander(games: number): Generator<{ before: Game; move: number; after: Game; log: GameEvent[] }> {
  const rng = new Rng(11);
  for (let seed = 0; seed < games; seed++) {
    let game = newGame(2 + (seed % 3), seed);
    for (let i = 0; i < 1500 && game.phase !== 'over'; i++) {
      const legal = legalMoves(game);
      // Making pots more often than not brings games to an end.
      const making = legal.filter((move) => move >= MAKE && move < BACK);
      const from = making.length > 0 && rng.next() < 0.7 ? making : legal;
      const move = from[rng.int(from.length)]!;
      const log: GameEvent[] = [];
      const after = play(game, move, log);
      yield { before: game, move, after, log };
      game = after;
    }
  }
}

test('the deck has 40, 30 and 20 sketches, and every glaze has the same prices and renown', () => {
  assert.deepEqual([0, 1, 2].map((tier) => SKETCHES.filter((s) => s.tier === tier).length), [40, 30, 20]);
  assert.equal(new Set(SKETCHES.map(({ glaze, renown, cost }) => `${glaze} ${renown} ${cost}`)).size, 90);
  for (const tier of [0, 1, 2]) {
    const shapes = GLAZES.map((_, glaze) => SKETCHES.filter((s) => s.tier === tier && s.glaze === glaze)
      .map(({ renown, cost }) => `${renown}: ${cost.filter((n) => n > 0).sort()}`).sort());
    for (const shape of shapes) assert.deepEqual(shape, shapes[0]);
    for (let g = 0; g < 5; g++) {
      const asked = SKETCHES.filter((s) => s.tier === tier).reduce((sum, { cost }) => sum + cost[g]!, 0);
      assert.equal(asked, SKETCHES.filter((s) => s.tier === tier).reduce((sum, { cost }) => sum + total(cost), 0) / 5, `${GLAZES[g]} is asked for as often as the others`);
    }
    FORMS.forEach((_, form) => assert.equal(SKETCHES.filter((s) => s.tier === tier && s.form === form).length, [8, 6, 4][tier]));
  }
});

test('ten collectors bring 3 renown each, for four pots in two glazes or three in three', () => {
  assert.equal(COLLECTORS.length, 10);
  assert.equal(new Set(COLLECTORS.map(({ wants }) => String(wants))).size, 10);
  for (const { wants, renown } of COLLECTORS) {
    assert.equal(renown, 3);
    assert.ok(['4,4', '3,3,3'].includes(String(wants.filter((n) => n > 0))));
  }
  for (let g = 0; g < 5; g++) assert.equal(COLLECTORS.reduce((sum, { wants }) => sum + wants[g]!, 0), 17);
});

test('two, three and four potters get 4, 5 and 7 dabs of each glaze, always 5 gold, and one collector more than potters', () => {
  for (const [seats, dabs] of [[2, 4], [3, 5], [4, 7]] as const) {
    const game = newGame(seats, 7);
    assert.deepEqual(game.jars, [dabs, dabs, dabs, dabs, dabs, 5]);
    assert.equal(new Set(game.collectors).size, seats + 1);
    assert.deepEqual(game.table.map((id) => SKETCHES[id]!.tier), [...SLOT_TIER]);
    assert.deepEqual([0, 1, 2].map((tier) => SLOT_TIER.filter((t) => t === tier).length), [4, 4, 4]);
    assert.deepEqual(game.decks.map((deck) => deck.length), [36, 26, 16]);
    assert.ok(game.players.every((p) => held(p) === 0 && p.pots.length === 0));
  }
  for (const seats of [0, 1, 5, 2.5]) assert.throws(() => newGame(seats, 1));
});

test('a turn takes three different glazes, one dab of each', () => {
  const game = newGame(2, 1);
  const after = play(game, taking([0, 2, 4])!);
  assert.deepEqual(after.players[0]!.dabs, [1, 0, 1, 0, 1, 0]);
  assert.deepEqual(after.jars, [3, 4, 3, 4, 3, 5]);
  assert.equal(after.seat, 1);
});

test('no turn ever takes three dabs of one glaze, or gold', () => {
  for (const { log } of wander(12)) {
    for (const e of log) {
      if (e.t !== 'take') continue;
      assert.ok(!e.glazes.includes(GOLD));
      const most = Math.max(...e.glazes.map((g) => e.glazes.filter((other) => other === g).length));
      assert.ok(e.glazes.length === most ? most <= 2 : most === 1, `took ${e.glazes}`);
      assert.ok(e.glazes.length <= 3);
    }
  }
});

test('two of one glaze need four in the jar before they are taken', () => {
  const game = newGame(4, 1);
  game.jars = [7, 4, 3, 2, 0, 5];
  assert.deepEqual([0, 1, 2, 3, 4].filter((g) => legalMoves(game).includes(PAIR + g)), [0, 1]);
  const after = play(game, PAIR + 1);
  assert.equal(after.players[0]!.dabs[1], 2);
  assert.equal(after.jars[1], 2);
  // With two potters there are only four, so nobody can do it again before a dab comes back.
  assert.ok(!legalMoves(after).includes(PAIR + 1));
});

test('an empty jar is left out, and with fewer than three glazes left a turn takes one of each', () => {
  const game = newGame(3, 1);
  game.jars = [1, 0, 1, 1, 2, 5];
  assert.deepEqual(takes(game).map((move) => glazesOf(game, move)), [[0, 2, 3], [0, 2, 4], [0, 3, 4], [2, 3, 4]]);
  game.jars = [0, 0, 1, 0, 2, 5];
  assert.deepEqual(takes(game), [REST]);
  assert.deepEqual(play(game, REST).players[0]!.dabs, [0, 0, 1, 0, 1, 0]);
  game.jars = [0, 0, 0, 5, 0, 5];
  assert.deepEqual(takes(game), [REST, PAIR + 3]);
  assert.deepEqual(play(game, REST).players[0]!.dabs, [0, 0, 0, 1, 0, 0]);
  game.jars = [0, 0, 0, 0, 0, 5];
  assert.deepEqual(takes(game), []);
});

test('nobody keeps more than ten dabs: the rest goes back, whatever the potter likes, gold and new ones too', () => {
  const game = newGame(3, 1);
  game.players[0]!.dabs = [3, 3, 2, 0, 0, 1];
  let after = play(game, taking([2, 3, 4])!);
  assert.equal(after.phase, 'back');
  assert.equal(after.seat, 0, 'it is still the same turn');
  assert.deepEqual(legalMoves(after), [0, 1, 2, 3, 4, 5].map((g) => BACK + g));
  const jars = after.jars.slice();
  after = play(after, BACK + 4);
  assert.equal(after.phase, 'back');
  after = play(after, BACK + GOLD);
  assert.deepEqual(after.players[0]!.dabs, [3, 3, 3, 1, 0, 0]);
  assert.deepEqual(after.jars, jars.map((n, g) => n + (g >= 4 ? 1 : 0)));
  assert.deepEqual([after.phase, after.seat], ['act', 1]);

  game.players[0]!.dabs = [3, 3, 1, 0, 0, 0];
  assert.equal(play(game, taking([2, 3, 4])!).seat, 1, 'exactly ten is fine');
});

test('a reserved sketch comes with one gold, leaves no gap, and nobody else can make it', () => {
  const game = newGame(2, 3);
  const wanted = game.table[5]!;
  const log: GameEvent[] = [];
  const after = play(game, RESERVE + 5, log);
  assert.deepEqual(after.players[0]!.reserved, [wanted]);
  assert.deepEqual(after.players[0]!.unseen, []);
  assert.deepEqual([after.players[0]!.dabs[GOLD], after.jars[GOLD]], [1, 4]);
  assert.equal(SKETCHES[after.table[5]!]!.tier, 1);
  assert.ok(!after.table.includes(wanted));
  assert.deepEqual(log.map((e) => e.t), ['reserve', 'deal']);
});

test('the top sketch of a deck can be reserved unseen', () => {
  const game = newGame(2, 3);
  const log: GameEvent[] = [];
  const after = play(game, RESERVE_TOP + 2, log);
  const [sketch] = after.players[0]!.reserved;
  assert.equal(SKETCHES[sketch!]!.tier, 2);
  assert.deepEqual(after.players[0]!.unseen, [sketch]);
  assert.deepEqual(after.table, game.table);
  assert.equal(after.decks[2]!.length, game.decks[2]!.length - 1);
  assert.ok(!after.decks[2]!.includes(sketch!));
  assert.deepEqual(log, [{ t: 'reserve', seat: 0, sketch, slot: null, gold: true }]);
  game.decks[2] = [];
  assert.ok(!legalMoves(game).includes(RESERVE_TOP + 2));
});

test('reserving goes on without gold, brings a full bench over ten, and stops at three sketches', () => {
  const game = newGame(2, 3);
  game.jars[GOLD] = 0;
  assert.equal(play(game, RESERVE).players[0]!.dabs[GOLD], 0);
  game.jars[GOLD] = 1;
  game.players[0]!.dabs = [2, 2, 2, 2, 2, 0];
  assert.equal(play(game, RESERVE).phase, 'back');
  game.players[0]!.reserved = [game.decks[0]!.pop()!, game.decks[0]!.pop()!, game.decks[0]!.pop()!];
  assert.ok(legalMoves(game).every((move) => move < RESERVE || move >= MAKE));
});

test('a pot costs its price less the pots of each glaze, and the dabs go back to the jars', () => {
  const game = newGame(2, 5);
  const { id, slot } = cheapest(game);
  const { cost, glaze, renown } = SKETCHES[id]!;
  const g = cost.findIndex((n) => n > 0);
  skilled(game, [0, 0, 0, 0, 0].with(g, 1));
  game.players[0]!.dabs = [...cost.with(g, cost[g]! - 1), 0];
  assert.equal(shortfall(game.players[0]!, id), 0);
  const after = play(game, MAKE + slot);
  const me = after.players[0]!;
  assert.equal(held(me), 0);
  assert.deepEqual(after.jars.slice(0, 5), game.jars.slice(0, 5).map((n, i) => n + cost[i]! - (i === g ? 1 : 0)));
  assert.deepEqual([me.pots, me.seams, me.renown], [[id], [0], renown]);
  assert.equal(me.mastery[glaze], 1 + (glaze === g ? 1 : 0));
  assert.ok(!after.table.includes(id));
});

test('gold stands in for any glaze, and only for what is missing', () => {
  const game = newGame(2, 5);
  const { id, slot } = cheapest(game);
  const { cost } = SKETCHES[id]!;
  const me = game.players[0]!;
  me.dabs = [...cost.map((n) => Math.max(0, n - 1)), 0];
  const missing = cost.filter((n) => n > 0).length;
  assert.ok(!canMake(me, id));
  me.dabs[GOLD] = missing - 1;
  assert.ok(!legalMoves(game).includes(MAKE + slot));
  me.dabs[GOLD] = missing + 1;
  assert.equal(price(me, id)[GOLD], missing);
  const after = play(game, MAKE + slot);
  assert.equal(after.players[0]!.dabs[GOLD], 1);
  assert.equal(after.jars[GOLD], game.jars[GOLD]! + missing);
  assert.deepEqual(after.players[0]!.seams, [missing]);
  assert.equal(after.players[0]!.mastery[SKETCHES[id]!.glaze], 1, 'gold changes nothing about the pot');
  assert.equal(after.players[0]!.renown, SKETCHES[id]!.renown);
});

test('enough pots make a sketch free, and more than enough gives nothing back', () => {
  const game = newGame(2, 5);
  skilled(game, [9, 9, 9, 9, 9]);
  game.collectors = [];
  const after = play(game, MAKE + 11);
  assert.deepEqual(after.jars, game.jars);
  assert.equal(held(after.players[0]!), 0);
});

test('a reserved sketch is made from the board, in a later turn', () => {
  let game = newGame(2, 3);
  const { id, slot } = cheapest(game);
  game.players[0]!.dabs = [...SKETCHES[id]!.cost, 0];
  game = play(game, RESERVE + slot);
  assert.equal(game.seat, 1, 'reserving was the whole turn');
  game = play(game, taking([0, 1, 2])!);
  const table = game.table.slice();
  assert.ok(legalMoves(game).includes(MAKE_RESERVED));
  game = play(game, MAKE_RESERVED);
  assert.deepEqual([game.players[0]!.reserved, game.players[0]!.pots], [[], [id]]);
  assert.deepEqual(game.table, table, 'nothing is dealt for it');
});

test('when a deck is empty the gap stays', () => {
  const game = newGame(2, 3);
  game.decks[0] = [];
  const log: GameEvent[] = [];
  const after = play(game, RESERVE + 1, log);
  assert.equal(after.table[1], EMPTY);
  assert.ok(!legalMoves(after).includes(RESERVE + 1));
  assert.deepEqual(log.map((e) => e.t), ['reserve']);
});

test('a collector comes at the end of the turn, by pots alone, and costs nothing', () => {
  const game = newGame(2, 3);
  game.collectors = [0, 1, 2];
  const wish = COLLECTORS[0]!.wants;
  game.players[0]!.dabs = [2, 2, 2, 0, 0, 1];
  assert.ok(!isPleased(COLLECTORS[0]!, game.players[0]!), 'dabs do not count');
  skilled(game, [...wish]);
  const log: GameEvent[] = [];
  const after = play(game, taking([0, 1, 2])!, log);
  assert.deepEqual(log.map((e) => e.t), ['take', 'visit']);
  assert.deepEqual([after.players[0]!.visits, after.players[0]!.renown], [[0], 3]);
  assert.deepEqual(after.players[0]!.mastery, wish);
  assert.deepEqual(after.collectors, [1, 2], 'and nobody takes their place');
});

test('of several collectors one comes, whom the potter chooses, and the other a turn later', () => {
  let game = newGame(2, 3);
  game.collectors = [0, 1, 3];
  skilled(game, [4, 4, 4, 0, 0]);
  game = play(game, taking([0, 1, 2])!);
  assert.deepEqual([game.phase, game.seat], ['choose', 0]);
  assert.deepEqual(legalMoves(game), [WELCOME, WELCOME + 2]);
  game = play(game, WELCOME + 2);
  assert.deepEqual([game.players[0]!.visits, game.collectors, game.seat, game.phase], [[3], [0, 1], 1, 'act']);
  game = play(game, taking([0, 1, 2])!);
  game = play(game, taking([2, 3, 4])!);
  assert.deepEqual([game.players[0]!.visits, game.players[0]!.renown], [[3, 0], 6]);
});

test('dabs go back before a collector comes', () => {
  let game = newGame(2, 3);
  game.collectors = [0];
  skilled(game, [4, 4, 0, 0, 0]);
  game.players[0]!.dabs = [2, 2, 2, 2, 0, 0];
  game = play(game, taking([0, 1, 2])!);
  assert.deepEqual([game.phase, game.players[0]!.visits.length], ['back', 0]);
  const log: GameEvent[] = [];
  game = play(game, BACK, log);
  assert.deepEqual(log.map((e) => e.t), ['back', 'visit']);
});

test('fifteen renown ends the game after the round, so everybody has the same number of turns', () => {
  for (const seats of [2, 3, 4]) {
    for (let first = 0; first < seats; first++) {
      let game = newGame(seats, 9);
      game.collectors = [];
      for (let i = 0; i < first; i++) game = play(game, taking([0, 1, 2])!);
      game.players[first]!.renown = RULES.target;
      const log: GameEvent[] = [];
      game = play(game, taking([2, 3, 4])!, log);
      assert.equal(log.some((e) => e.t === 'last'), first < seats - 1);
      for (let i = first + 1; i < seats; i++) {
        assert.equal(game.phase, 'act');
        assert.equal(game.last, true);
        game = play(game, taking([2, 3, 4]) ?? REST);
      }
      assert.equal(game.phase, 'over');
      assert.equal(game.turn, seats - 1);
      assert.deepEqual(game.winners, [first]);
      assert.deepEqual(legalMoves(game), []);
    }
  }
});

test('the three renown of a collector can end the game', () => {
  const game = newGame(2, 9);
  game.collectors = [0];
  game.players[0]!.renown = 12;
  skilled(game, [4, 4, 0, 0, 0]);
  assert.equal(play(game, taking([0, 1, 2])!).last, true);
});

test('the most renown wins, then the fewest pots, and after that the win is shared', () => {
  const game = newGame(4, 9);
  const stand = (...rows: [renown: number, pots: number][]) => {
    rows.forEach(([renown, pots], seat) => Object.assign(game.players[seat]!, { renown, pots: Array<number>(pots).fill(0) }));
    return leaders(game);
  };
  assert.deepEqual(stand([15, 9], [17, 20], [16, 5], [3, 1]), [1]);
  assert.deepEqual(stand([16, 12], [16, 11], [15, 5], [16, 12]), [1]);
  assert.deepEqual(stand([16, 11], [15, 3], [16, 11], [16, 12]), [0, 2]);
});

test('passing is only possible when nothing else is', () => {
  const game = newGame(2, 9);
  assert.ok(!legalMoves(game).includes(PASS));
  game.jars = [0, 0, 0, 0, 0, 0];
  game.players[0]!.reserved = [89, 88, 87];
  assert.deepEqual(legalMoves(game), [PASS]);
  const log: GameEvent[] = [];
  assert.equal(play(game, PASS, log).seat, 1);
  assert.deepEqual(log, [{ t: 'pass', seat: 0 }]);
});

test('when nobody can do anything any more the game is over, and the most renown wins', () => {
  const game = newGame(3, 9);
  game.jars = [0, 0, 0, 0, 0, 5];
  for (const player of game.players) player.reserved = [89, 88, 87];
  game.players[1]!.renown = 7;
  const log: GameEvent[] = [];
  const after = play(game, PASS, log);
  assert.equal(after.phase, 'over');
  assert.deepEqual(after.winners, [1]);
  assert.deepEqual(log, [{ t: 'pass', seat: 0 }, { t: 'over', winners: [1] }]);

  const { reserved } = game.players[2]!;
  game.players[2]!.reserved = [89];
  assert.equal(play(game, PASS).phase, 'act', 'the third potter can still reserve');
  game.players[2]!.reserved = reserved;
  game.players[2]!.mastery = COLLECTORS[game.collectors[0]!]!.wants.slice();
  assert.equal(play(game, PASS).phase, 'act', 'a collector is still on the way to the third potter');
});

test('nothing gets lost and nobody breaks a limit, through whole games of random moves', () => {
  let ended = 0;
  const seen = new Set<string>();
  for (const { before, move, after, log } of wander(60)) {
    const { players, jars, table, decks, collectors, rules } = after;
    const n = players.length;
    for (let g = 0; g <= GOLD; g++) {
      assert.ok(jars[g]! >= 0 && players.every((p) => p.dabs[g]! >= 0));
      assert.equal(jars[g]! + total(players.map((p) => p.dabs[g]!)), g === GOLD ? 5 : rules.dabs[n]);
    }
    const everywhere = [...table.filter((id) => id !== EMPTY), ...decks.flat(), ...players.flatMap((p) => [...p.reserved, ...p.pots])];
    assert.deepEqual(everywhere.sort((a, b) => a - b), SKETCHES.map((s) => s.id));
    assert.equal(collectors.length + total(players.map((p) => p.visits.length)), n + 1);
    players.forEach((p, seat) => {
      assert.ok(p.reserved.length <= 3 && p.unseen.every((id) => p.reserved.includes(id)));
      assert.ok(held(p) <= 10 || (after.phase === 'back' && seat === after.seat && held(p) <= 13));
      assert.equal(p.renown, total(p.pots.map((id) => SKETCHES[id]!.renown)) + 3 * p.visits.length);
      assert.deepEqual(p.mastery, GLAZES.map((_, g) => p.pots.filter((id) => SKETCHES[id]!.glaze === g).length));
    });
    assert.ok(log.filter((e) => e.t === 'visit').length <= 1);
    for (const kind of kinds(before)) seen.add(kind);
    assert.ok(legalMoves(before).includes(move));
    if (after.phase === 'over') {
      ended++;
      assert.equal((after.turn + 1) % n, 0, 'everybody had the same number of turns');
      assert.ok(players.some((p) => p.renown >= 15));
      assert.deepEqual(after.winners, leaders(after));
    }
  }
  assert.ok(ended > 40, `only ${ended} of 60 games came to an end`);
  for (const kind of ['take', 'reserve', 'reserveTop', 'make', 'makeReserved', 'back']) assert.ok(seen.has(kind), kind);
});

test('a move is checked, and the old position stays as it was', () => {
  const game = newGame(2, 1);
  const copy = JSON.stringify(game);
  for (const move of [-1, 99, MAKE, PASS, BACK, WELCOME, REST]) assert.throws(() => play(game, move));
  play(game, RESERVE + 3);
  assert.equal(JSON.stringify(game), copy);
  assert.deepEqual(clone(game), game);
});

test('the same seed deals the same game, another seed another one', () => {
  assert.deepEqual(newGame(3, 42), newGame(3, 42));
  assert.notDeepEqual(newGame(3, 42).table, newGame(3, 43).table);
});

test('dealing again changes only what this potter cannot know', () => {
  let game = newGame(3, 12);
  for (const move of [RESERVE_TOP, RESERVE_TOP + 2, RESERVE + 3, RESERVE_TOP + 1, RESERVE_TOP + 2]) game = play(game, move);
  const before = JSON.stringify(game);
  const found = new Set<number>();
  for (let rng = 1; rng < 40; rng++) {
    const other = redeal(game, 0, rng);
    assert.deepEqual(other.players[0], game.players[0]);
    assert.deepEqual([other.table, other.jars, other.collectors, other.seat], [game.table, game.jars, game.collectors, game.seat]);
    assert.deepEqual(other.decks.map((d) => d.length), game.decks.map((d) => d.length));
    for (const seat of [1, 2]) {
      const [was, is] = [game.players[seat]!, other.players[seat]!];
      assert.deepEqual(is.reserved.map((id) => SKETCHES[id]!.tier), was.reserved.map((id) => SKETCHES[id]!.tier));
      was.reserved.forEach((id, i) => { if (!was.unseen.includes(id)) assert.equal(is.reserved[i], id); });
      assert.equal(is.unseen.length, was.unseen.length);
    }
    const all = [...other.decks.flat(), ...other.table, ...other.players.flatMap((p) => p.reserved)];
    assert.equal(new Set(all).size, 90);
    found.add(other.players[1]!.unseen[0]!);
  }
  assert.ok(found.size > 5, 'the hidden sketch can be any of its tier');
  assert.equal(JSON.stringify(game), before);
});
