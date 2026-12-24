import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit } from './forge.ts';

test('the forge finds the weights behind clean numbers', () => {
  const hidden = [2, -1, 0.5];
  const rows = Array.from({ length: 400 }, (_, i) => [1, (i * 7) % 11, (i * 5) % 13]);
  const found = fit(rows, rows.map((row) => row.reduce((sum, x, i) => sum + x * hidden[i]!, 0)));
  found.forEach((weight, i) => assert.ok(Math.abs(weight - hidden[i]!) < 0.02, `weight ${i} is ${weight}`));
});
