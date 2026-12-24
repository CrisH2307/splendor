import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLECTORS } from '../engine/collectors.ts';
import { SKETCHES } from '../engine/content.ts';
import { kilnSize, legalMoves, newGame, step, type Game } from '../engine/game.ts';
import { gather, load, pin } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { explain } from './coach.ts';

function ready(): Game {
  const game = newGame(2, 4);
  game.collectors = [];
  game.players[0]!.dabs = [...SKETCHES[game.table[0]!]!.cost, 0];
  return game;
}

test('a hint names the glaze, the gold and the next pot', () => {
  const game = newGame(2, 4);
  const glaze = game.jars.findIndex((n) => n > 0);
  assert.match(explain(game, gather(glaze)), new RegExp(`^It gives you ${game.jars[glaze]} [a-z]+\\.`));
  assert.match(explain(game, pin(7)), /^It saves the [a-z]+ [a-z]+ for you and gives you a gold\./);
  game.gold = 0;
  assert.doesNotMatch(explain(game, pin(7)), /gold/);

  const { cost, glaze: own } = SKETCHES[game.table[0]!]!;
  const main = cost.findIndex((n) => n > 1);
  game.players[0]!.dabs = [...cost, 0];
  game.players[0]!.dabs[main] = 0;
  game.jars[main] = 5;
  assert.match(explain(game, gather(main)), /Then you can load the [a-z]+ [a-z]+\.$/);
  assert.ok(own >= 0);
});

test('a hint says when the kiln opens, who comes and who wins', () => {
  const game = ready();
  assert.match(explain(game, load(0)), /when the kiln opens\.$/);
  game.kiln = Array.from({ length: kilnSize(game) - 1 }, () => game.decks[0]!.pop()!);
  game.kilnSeats = [0, 1];
  game.kilnSeams = [0, 0];
  assert.equal(explain(game, load(0)), 'It opens the kiln, and 2 pots of yours come home.');
  const mender = COLLECTORS.find((c) => c.mended > 0 && c.forms.every((n) => n === 0))!;
  game.collectors = [mender.id];
  game.players[0]!.mended = mender.mended;
  assert.ok(explain(game, load(0)).endsWith(`${mender.name} comes to you.`));
  game.players[0]!.renown = 40;
  assert.equal(explain(game, load(0)), 'It opens the kiln and wins the game.');
});

test('a hint never tells what will be dealt next', () => {
  for (let seed = 0; seed < 40; seed++) {
    const game = newGame(2 + (seed % 3), seed);
    game.players[0]!.dabs = [2, 2, 2, 2, 2, 1];
    for (const move of legalMoves(game)) {
      const texts = new Set([1, 2, 3, 4, 5].map((rng) => explain({ ...game, rng }, move)));
      assert.equal(texts.size, 1, [...texts].join(' or '));
    }
  }
});

test('every legal move of whole games can be explained in clean text', () => {
  const rng = new Rng(8);
  for (let seed = 0; seed < 12; seed++) {
    const game = newGame(2 + (seed % 3), seed);
    for (let i = 0; i < 120 && game.phase !== 'over'; i++) {
      const legal = legalMoves(game);
      const move = legal[rng.int(legal.length)]!;
      assert.match(explain(game, move), /^[A-Z][A-Za-z0-9 ,.]+\.$/);
      assert.doesNotMatch(explain(game, move), /undefined|NaN| {2}/);
      step(game, move);
    }
  }
});
