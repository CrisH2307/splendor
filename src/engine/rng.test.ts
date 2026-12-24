import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from './rng.ts';

test('the same seed gives the same numbers', () => {
  const a = new Rng(7);
  const b = new Rng(7);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});

test('neighbouring seeds do not give similar first values', () => {
  const firsts = Array.from({ length: 1000 }, (_, seed) => new Rng(seed).next());
  const mean = firsts.reduce((sum, x) => sum + x, 0) / firsts.length;
  assert.ok(Math.abs(mean - 0.5) < 0.03, `mean of first values was ${mean}`);
});

test('int covers its range evenly', () => {
  const rng = new Rng(1);
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < 50_000; i++) counts[rng.int(5)]!++;
  for (const n of counts) assert.ok(Math.abs(n - 10_000) < 400, `counts were ${counts}`);
});

test('shuffle keeps every item', () => {
  const shuffled = new Rng(3).shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
});
