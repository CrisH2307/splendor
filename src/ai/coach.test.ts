import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLECTORS } from '../engine/collectors.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, canMake, legalMoves, newGame, play, redeal, type Game, type GameEvent } from '../engine/game.ts';
import { BACK, MAKE, MAKE_RESERVED, PAIR, RESERVE, RESERVE_TOP, REST, WELCOME, taking } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { explain, facts, weigh } from './coach.ts';
import { rank } from './policy.ts';
import { loadWeights } from './weights.ts';

const w = loadWeights();
const NAMES = ['You', 'Rook', 'Wren', 'Sable'];
const namesFor = (game: Game) => game.players.map((_, seat) => NAMES[(seat - game.seat + game.players.length) % game.players.length]!);
const first = (game: Game, move: number) => facts(game, move, namesFor(game)).first;
const texts = (game: Game, move: number) => facts(game, move, namesFor(game)).reasons.map((reason) => reason.text);

/** Games as the network plays them, with now and then a move from the hat, so that everything happens once. */
function* positions(games: number): Generator<Game> {
  const rng = new Rng(8);
  for (let seed = 0; seed < games; seed++) {
    let game = newGame(2 + (seed % 3), seed);
    while (game.phase !== 'over' && game.turn < 150) {
      yield game;
      const legal = legalMoves(game);
      game = play(game, rng.next() < 0.2 ? legal[rng.int(legal.length)]! : rank(game, w, rng)[0]!.move);
    }
  }
}

/** The first potter can pay for the sketch in this slot. */
function ready(slot: number): Game {
  const game = newGame(2, 4);
  game.collectors = [];
  game.players[0]!.dabs = [...SKETCHES[game.table[slot]!]!.cost, 0];
  return game;
}

test('the coach says what a move does', () => {
  const game = newGame(2, 4);
  assert.equal(first(game, taking([0, 1, 4])!), 'It gives you celadon, cobalt and shino.');
  assert.equal(first(game, PAIR + 1), 'It gives you two cobalt.');
  assert.match(first(game, RESERVE + 7), /^It reserves the [a-z]+ [a-z]+ for you and gives you a gold\.$/);
  assert.equal(first(game, RESERVE_TOP + 2), 'It reserves an unseen porcelain sketch for you and gives you a gold.');
  game.jars[GOLD] = 0;
  assert.match(first(game, RESERVE + 7), /^It reserves the [a-z]+ [a-z]+ for you\.$/);
  game.players[0]!.dabs = [2, 2, 2, 2, 1, 0];
  assert.equal(first(game, taking([0, 1, 4])!), 'It gives you celadon, cobalt and shino, and you give 2 dabs back.');
  assert.equal(first(play(game, taking([0, 1, 4])!), BACK), 'You hold 12 dabs and can keep 10.');

  const slot = game.table.findIndex((id) => SKETCHES[id]!.renown === 2);
  const rich = ready(slot);
  assert.match(first(rich, MAKE + slot), /^It is worth 2 renown and makes [a-z]+ one dab cheaper for you\.$/);
  const { glaze } = SKETCHES[rich.table[slot]!]!;
  const fan = COLLECTORS.find(({ wants }) => wants[glaze] === 4)!;
  rich.collectors = [fan.id];
  rich.players[0]!.mastery = fan.wants.with(glaze, 2);
  assert.ok(texts(rich, MAKE + slot).includes(`Then you lack only one pot for ${fan.name.replace('The', 'the')}, who brings 3 renown.`));
  rich.players[0]!.mastery = fan.wants.with(glaze, 3);
  assert.ok(texts(rich, MAKE + slot).includes(`${fan.name} visits you for it and brings 3 renown.`));
  rich.players[1]!.mastery = fan.wants.with(glaze, 3);
  assert.ok(texts(rich, MAKE + slot).includes(`${fan.name} visits you for it and brings 3 renown. Rook lacked only one pot.`));
  rich.players[0]!.renown = 10;
  assert.equal(first(rich, MAKE + slot), 'It brings you to 15 renown, and the game ends with this round.');
  rich.last = true;
  rich.seat = 1;
  rich.players.reverse();
  assert.equal(first(rich, MAKE + slot), 'It wins the game with 15 renown.');
  rich.players[0]!.renown = 40;
  assert.equal(first(rich, MAKE + slot), 'It ends the game with 15 renown.');
});

test('of two collectors who come at once the coach knows which one a rival is close to', () => {
  const game = newGame(2, 4);
  const [a, b] = [COLLECTORS[0]!, COLLECTORS[1]!];
  game.collectors = [a.id, b.id];
  game.players[0]!.mastery = a.wants.map((n, g) => Math.max(n, b.wants[g]!));
  game.players[1]!.mastery = b.wants.with(b.wants.indexOf(4), 3);
  const choosing = play(game, taking([0, 1, 2])!);
  assert.deepEqual(texts(choosing, WELCOME), []);
  assert.equal(explain(choosing, WELCOME + 1, NAMES, w), `${b.name} brings you 3 renown now, and the others can still come later. Rook lacks only one pot for ${b.name.replace('The', 'the')}.`);
});

test('a rival who could win with a sketch is named before anything else', () => {
  const slot = 5;
  const game = ready(slot);
  [game.players[0]!.dabs, game.players[1]!.dabs] = [[0, 0, 0, 0, 0, 0], game.players[0]!.dabs];
  assert.ok(texts(game, RESERVE + slot).includes('Otherwise Rook could make it next turn.'));
  game.players[1]!.renown = 14;
  assert.ok(explain(game, RESERVE + slot, NAMES, w).endsWith('Otherwise Rook could make it next turn and win.'));
});

test('a rival who needs the last dabs of a jar is named, unless nobody can know it', () => {
  const game = newGame(2, 4);
  const id = game.table[5]!;
  const { cost } = SKETCHES[id]!;
  const g = cost.findIndex((n) => n > 0);
  game.jars = [0, 0, 0, 0, 0, 5].with(g, 1);
  game.players[1]!.dabs = [...cost.with(g, cost[g]! - 1), 0];
  assert.ok(texts(game, REST).some((text) => text.startsWith('Rook needs ')));
  game.table[5] = EMPTY;
  game.players[1]!.reserved = [id];
  assert.ok(texts(game, REST).some((text) => text.startsWith('Rook needs ')));
  game.players[1]!.unseen = [id];
  assert.ok(!texts(game, REST).some((text) => text.startsWith('Rook needs ')));
});

test('what the coach promises comes true when the rivals only take glaze', () => {
  let kept = 0;
  for (const game of positions(9)) {
    const { seat } = game;
    for (const move of legalMoves(game)) {
      for (const { text, cause } of facts(game, move, namesFor(game)).reasons) {
        if (!text.startsWith('Then you can make') || cause.sketches?.length !== 1) continue;
        const id = cause.sketches[0]!;
        let now = play(game, move);
        const { collectors } = now;
        while (now.phase !== 'over' && (now.seat !== seat || now.phase !== 'act')) {
          const wanted = legalMoves(now).find((m) => (now.seat !== seat ? now.phase !== 'act' || m < RESERVE : now.phase === 'choose' || canMake(play(now, m).players[seat]!, id)));
          if (wanted === undefined) break;
          now = play(now, wanted);
        }
        if (now.phase !== 'act' || now.seat !== seat || String(now.collectors) !== String(collectors)) continue;
        const slot = now.table.indexOf(id);
        const make = slot < 0 ? MAKE_RESERVED + now.players[seat]!.reserved.indexOf(id) : MAKE + slot;
        assert.ok(legalMoves(now).includes(make), text);
        const log: GameEvent[] = [];
        const after = play(now, make, log);
        assert.equal(after.phase === 'over' && after.winners.includes(seat), text.endsWith('win.'), text);
        const guest = COLLECTORS.find(({ name }) => text.includes(` please ${name.replace('The', 'the')}`));
        if (guest) assert.ok(after.phase === 'choose' || log.some((e) => e.t === 'visit' && e.collector === guest.id), text);
        const reached = /reach (\d+) renown/.exec(text)?.[1];
        if (reached) assert.equal(after.players[seat]!.renown, Number(reached), text);
        assert.equal(Number(/worth (\d)/.exec(text)?.[1] ?? 0), SKETCHES[id]!.renown, text);
        kept++;
      }
    }
  }
  assert.ok(kept > 1000, `only ${kept} promises`);
});

test('every fact about every legal move of whole games is clean text', () => {
  for (const game of positions(6)) {
    for (const move of legalMoves(game)) {
      for (const text of [first(game, move), ...texts(game, move)]) {
        assert.match(text, /^[A-Z][A-Za-z0-9 ,.]+[a-z0-9]\.$/);
        assert.doesNotMatch(text, /undefined|NaN| {2}|,,| ,/);
      }
    }
  }
});

test('the coach never tells what will be dealt next, or what a rival reserved unseen', () => {
  for (let seed = 0; seed < 30; seed++) {
    let game = newGame(2 + (seed % 3), seed);
    for (let i = 0; i < game.players.length; i++) game = play(game, RESERVE_TOP + (i % 3));
    for (const player of game.players) player.dabs = [2, 2, 2, 2, 1, 1];
    const legal = legalMoves(game);
    const [one, two] = [redeal(game, game.seat, 1), redeal(game, game.seat, 2)];
    for (const move of legal) assert.deepEqual(facts(one, move, NAMES), facts(two, move, NAMES));
    if (seed > 3) continue;
    const move = legal[seed % legal.length]!;
    const told = (rng: number) => weigh({ ...game, rng }, move, facts(game, move, NAMES).reasons, w, undefined, { rounds: 40, millis: 1e5 });
    assert.deepEqual(told(1), told(2));
  }
});
