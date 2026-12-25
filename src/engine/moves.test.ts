import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOVE_COUNT, TRIPLES, readMove, taking } from './moves.ts';

test('every move number means one thing, and no two mean the same', () => {
  const all = Array.from({ length: MOVE_COUNT }, (_, move) => JSON.stringify(readMove(move)));
  assert.equal(new Set(all).size, MOVE_COUNT);
  assert.ok(MOVE_COUNT <= 64, 'a move has to fit into one character of a link');
});

test('three different glazes or two alike have a move, in any order', () => {
  assert.equal(TRIPLES.length, 10);
  for (let a = 0; a < 5; a++) {
    assert.deepEqual(readMove(taking([a, a])!), { kind: 'take', glazes: [a, a] });
    for (let b = 0; b < 5; b++) {
      for (let c = 0; c < 5; c++) {
        const move = taking([a, b, c]);
        if (new Set([a, b, c]).size < 3) assert.equal(move, undefined, `${[a, b, c]} is not a choice`);
        else assert.deepEqual(readMove(move!), { kind: 'take', glazes: [a, b, c].sort() });
      }
      if (a !== b) assert.equal(taking([a, b]), undefined);
    }
    assert.equal(taking([a]), undefined);
  }
});
