import assert from 'node:assert/strict';
import { test } from 'node:test';
import { legalMoves, newGame, play } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { decode, encode, states } from './code.ts';

function someGame(seats: number, seed: number, length: number) {
  const rng = new Rng(seed);
  let game = newGame(seats, seed);
  const moves: number[] = [];
  for (let i = 0; i < length && game.phase !== 'over'; i++) {
    const legal = legalMoves(game);
    moves.push(legal[rng.int(legal.length)]!);
    game = play(game, moves.at(-1)!);
  }
  return { record: { seats, seed, moves }, game };
}

test('a game survives the trip through its code', () => {
  for (const seed of [0, 1, 63, 64, 123456789, 4294967295]) {
    const { record, game } = someGame(2 + (seed % 3), seed, 90);
    const code = encode(record);
    assert.match(code, /^[\w-]+$/);
    assert.equal(code.length, 8 + record.moves.length);
    assert.deepEqual(decode(code), record);
    assert.deepEqual(states(record).at(-1), game);
  }
});

test('a damaged or dishonest code is refused', () => {
  const code = encode(someGame(2, 5, 20).record);
  assert.throws(() => decode(''));
  assert.throws(() => decode(`1${code.slice(1)}`), 'the link of the old rules');
  assert.throws(() => decode(`29${code.slice(2)}`));
  assert.throws(() => decode(`${code}!`));
  assert.throws(() => decode(`${code}_`), 'a move that does not exist');
  const illegal = encode({ seats: 2, seed: 5, moves: [31] });
  assert.throws(() => decode(illegal), 'a reserved pot nobody has');
  assert.throws(() => decode(`2${'2'.repeat(5000)}`));
});
