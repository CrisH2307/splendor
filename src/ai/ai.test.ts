import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKETCHES } from '../engine/content.ts';
import { clone, kilnSize, legalMoves, newGame, play, type Game } from '../engine/game.ts';
import { load } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { chances } from './client.ts';
import { INPUTS, describe } from './features.ts';
import { LEVELS, consider } from './levels.ts';
import { HIDDEN, WEIGHTS, backward, score } from './net.ts';
import { rank } from './policy.ts';
import { search } from './search.ts';
import { loadWeights, packWeights } from './weights.ts';

const w = loadWeights();

/** Positions from random games, in every phase and for every number of seats. */
function* positions(count: number): Generator<Game> {
  const rng = new Rng(11);
  for (let seed = 0; count > 0; seed++) {
    let game = newGame(2 + (seed % 3), seed);
    while (game.phase !== 'over' && count > 0) {
      if (rng.next() < 0.15) {
        count--;
        yield game;
      }
      const legal = legalMoves(game);
      game = play(game, legal[rng.int(legal.length)]!);
    }
  }
}

test('the learned weights fit the network and survive packing', () => {
  assert.equal(w.length, WEIGHTS);
  assert.deepEqual(loadWeights(packWeights(w)), w);
});

test('every position can be described and judged', () => {
  const row = new Float32Array(INPUTS);
  for (const game of positions(200)) {
    game.players.forEach((_, seat) => {
      describe(game, seat, row, 0);
      assert.ok(row.every((n) => Number.isFinite(n) && Math.abs(n) < 6), `wild input ${row}`);
    });
    const win = chances(game);
    assert.ok(Math.abs(win.reduce((a, b) => a + b) - 1) < 1e-9);
  }
});

test('the gradient used in training matches the slope of the score', () => {
  const rng = new Rng(5);
  const weights = Float32Array.from({ length: WEIGHTS }, () => rng.normal() * 0.2);
  const x = Float32Array.from({ length: INPUTS }, () => rng.next());
  const hidden = new Float32Array(HIDDEN);
  const above = new Float32Array(HIDDEN);
  const below = new Float32Array(HIDDEN);
  const grad = new Float32Array(WEIGHTS);
  score(weights, x, 0, hidden);
  backward(weights, x, 0, hidden, 0, 1, grad);
  let checked = 0;
  for (let i = 0; i < 80; i++) {
    const at = rng.int(WEIGHTS);
    const kept = weights[at]!;
    weights[at] = kept + 0.01;
    const up = score(weights, x, 0, above);
    weights[at] = kept - 0.01;
    const down = score(weights, x, 0, below);
    weights[at] = kept;
    // The activation has a corner at zero, and a slope measured across a corner means nothing.
    if (above.some((y, h) => y > 0 !== below[h]! > 0)) continue;
    assert.ok(Math.abs((up - down) / 0.02 - grad[at]!) < 0.001, `weight ${at}`);
    checked++;
  }
  assert.ok(checked > 60);
});

test('every level answers every position with a legal move', () => {
  const rng = new Rng(2);
  for (const game of positions(15)) {
    for (const level of LEVELS) {
      const before = clone(game);
      const { move, ranked, win } = level === 'elder' ? search(game, w, rng, { rounds: 60, millis: 1e4 }) : consider(game, level, w, rng);
      assert.ok(legalMoves(game).includes(move), `${level} played ${move}`);
      assert.deepEqual(ranked.map((c) => c.move).sort((a, b) => a - b), legalMoves(game).sort((a, b) => a - b));
      assert.equal(win.length, game.players.length);
      assert.deepEqual(game, before, 'thinking changed the game');
    }
  }
});

test('nobody can peek at the hidden draws', () => {
  for (const game of positions(12)) {
    const other = clone(game);
    other.rng = 12345;
    const budget = { rounds: 80, millis: 1e4 };
    assert.deepEqual(search(game, w, new Rng(1), budget), search(other, w, new Rng(1), budget));
    assert.deepEqual(rank(game, w, new Rng(1)), rank(other, w, new Rng(1)));
  }
});

test('the search takes a win that is on the table', () => {
  const game = newGame(2, 21);
  game.kiln = Array.from({ length: kilnSize(game) - 1 }, () => game.decks[0]!.pop()!);
  game.kilnSeats = game.kiln.map(() => 0);
  game.kilnSeams = game.kiln.map(() => 0);
  game.players[0]!.renown = game.rules.target;
  game.players[1]!.renown = game.rules.target - 1;
  game.players[0]!.dabs = [...SKETCHES[game.table[0]!]!.cost, 0];
  const { move, win } = search(game, w, new Rng(1), { rounds: 200, millis: 1e4 });
  assert.equal(move, load(0));
  assert.ok(win[0]! > 0.9);
});
