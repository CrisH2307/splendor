import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, type Game } from '../engine/game.ts';
import { PAIR, REST, TRIPLES } from '../engine/moves.ts';
import { mayAdd, moveOf, whyNot } from './hand.ts';

/** A game where the five glazes hold these dabs, and gold stays as it was dealt. */
function jars(glazes: number[]): Game {
  const game = newGame(2, 1);
  game.jars = [...glazes, game.jars[5]!];
  return game;
}

test('three different glazes are one take, and a third dab of a glaze already chosen is closed', () => {
  const game = jars([1, 1, 1, 0, 0]);
  assert.equal(mayAdd(game, [], 0), true);
  assert.equal(moveOf(game, [0, 1]), undefined, 'two dabs are not a take yet');
  assert.equal(moveOf(game, [1, 0, 2]), TRIPLES.findIndex((t) => t.join() === '0,1,2'));
  assert.equal(mayAdd(game, [0, 1], 0), false);
  assert.equal(whyNot(game, [0, 1], 0), 'Three must be different glazes.');
  assert.equal(mayAdd(game, [0, 1], 3), false, 'an empty jar gives nothing');
  assert.equal(whyNot(game, [0, 1], 3), 'This jar is empty.');
});

test('two of one glaze need four in the jar, and nothing comes after the pair', () => {
  const short = jars([3, 1, 1, 0, 0]);
  assert.equal(mayAdd(short, [0], 0), false);
  assert.equal(whyNot(short, [0], 0), 'Two of one need four in the jar.');
  const full = jars([4, 1, 1, 0, 0]);
  assert.equal(mayAdd(full, [0], 0), true);
  assert.equal(moveOf(full, [0, 0]), PAIR);
  assert.equal(mayAdd(full, [0, 0], 1), false);
  assert.equal(whyNot(full, [0, 0], 1), 'Two of one is the most.');
});

test('with fewer than three glazes left, the take is what is left', () => {
  assert.equal(moveOf(jars([1, 0, 0, 0, 0]), [0]), REST);
  const two = jars([2, 1, 0, 0, 0]);
  assert.equal(moveOf(two, [0]), undefined);
  assert.equal(moveOf(two, [1, 0]), REST);
  assert.equal(mayAdd(two, [1, 0], 0), false);
  assert.equal(whyNot(two, [1, 0], 0), 'You have one of each glaze that is left.');
});

test('no dabs can be chosen while the bench gives dabs back', () => {
  const game = jars([2, 2, 2, 2, 2]);
  game.phase = 'back';
  assert.equal(mayAdd(game, [], 0), false);
  assert.equal(moveOf(game, []), undefined);
});
