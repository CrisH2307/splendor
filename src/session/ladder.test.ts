import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Level } from '../ai/levels.ts';
import { FIRST, LADDER, climb, rungOf } from './ladder.ts';
import { PERSON, type Seat } from './session.ts';

const against = (...levels: readonly Level[]): Seat[] => [PERSON, ...levels.map((level) => ({ kind: 'computer' as const, level, name: 'Rook' }))];

test('a win brings the next rivals and a loss the ones before, and the ladder has two ends', () => {
  LADDER.forEach((levels, rung) => {
    for (const winners of [[0], [0, 1]]) assert.equal(climb(rung, against(...levels), winners), Math.min(rung + 1, LADDER.length - 1));
    for (const winners of [[1], [1, 2]]) assert.equal(climb(rung, against(...levels), winners), Math.max(rung - 1, 0));
  });
});

test('games against other rivals do not count', () => {
  assert.equal(climb(FIRST, against('elder', 'elder'), [0]), null);
  assert.equal(climb(FIRST, against('apprentice'), [0]), null);
  assert.equal(climb(FIRST, [...against('apprentice', 'apprentice'), PERSON], [0]), null);
  assert.equal(climb(FIRST, [PERSON, PERSON, PERSON], [0]), null);
});

test('a rung nobody remembers, or that does not exist, is that of the first game', () => {
  LADDER.forEach((_, rung) => assert.equal(rungOf(String(rung)), rung));
  for (const text of [null, '', '8', '-1', '1.5', 'x']) assert.equal(rungOf(text), FIRST);
});
