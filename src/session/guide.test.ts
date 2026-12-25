import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank } from '../ai/policy.ts';
import { loadWeights } from '../ai/weights.ts';
import { EMPTY, canMake, newGame, play, shortfall } from '../engine/game.ts';
import { taking } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { LESSON_IDS, tipFor } from './guide.ts';

test('a first game explains everything once, and always points at something that is there', () => {
  const w = loadWeights();
  const names = ['You', 'Rook', 'Wren'];
  const everTold = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    let game = newGame(names.length, seed);
    const rng = new Rng(seed);
    const told = new Set<string>();
    while (game.phase !== 'over') {
      const tip = game.seat === 0 ? tipFor(game, 0, names, told) : null;
      if (tip) {
        const me = game.players[0]!;
        assert.ok(!told.has(tip.id), `${tip.id} was told twice`);
        assert.doesNotMatch(tip.text, /undefined|NaN/);
        const [kind, n] = tip.point.split(':');
        if (kind === 'slot') assert.notEqual(game.table[Number(n)], EMPTY);
        if (kind === 'jar') assert.ok(game.jars[Number(n)]! > 0);
        if (kind === 'collector') assert.ok(game.collectors.includes(Number(n)));
        if (tip.id === 'take') assert.notEqual(taking(n!.split(',').map(Number)), undefined);
        if (tip.id === 'make') assert.equal(shortfall(me, game.table[Number(n)]!), 0);
        if (tip.id === 'gold') assert.ok(canMake(me, game.table[Number(n)]!) && shortfall(me, game.table[Number(n)]!) > 0);
        told.add(tip.id);
        everTold.add(tip.id);
      }
      game = play(game, rank(game, w, rng)[0]!.move);
    }
    assert.ok(told.size >= 6, `game ${seed} taught only ${[...told].join(', ')}`);
  }
  assert.deepEqual([...everTold].sort(), [...LESSON_IDS].sort());
});

test('the first thing a new potter hears is where glaze comes from', () => {
  assert.equal(tipFor(newGame(3, 4), 0, ['You', 'Rook', 'Wren'], new Set())?.id, 'take');
});
