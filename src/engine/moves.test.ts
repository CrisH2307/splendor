import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as m from './moves.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

test('every move code has exactly one meaning', () => {
  const codes = [
    ...range(5).map(m.gather),
    ...range(12).map(m.pin),
    ...range(12).map(m.load),
    ...range(3).map(m.loadPinned),
    m.RINSE,
  ];
  assert.deepEqual(codes, range(m.MOVE_COUNT));
});

test('reading a code gives back its parts', () => {
  assert.deepEqual(m.readMove(m.gather(4)), { kind: 'gather', glaze: 4 });
  assert.deepEqual(m.readMove(m.pin(11)), { kind: 'pin', slot: 11 });
  assert.deepEqual(m.readMove(m.load(0)), { kind: 'load', slot: 0 });
  assert.deepEqual(m.readMove(m.loadPinned(2)), { kind: 'loadPinned', index: 2 });
  assert.deepEqual(m.readMove(m.RINSE), { kind: 'rinse' });
});
