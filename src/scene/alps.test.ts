import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wear } from './alps.ts';

test('worn land drains to its edge and keeps no wall steeper than rock can stand', () => {
  const [cols, rows] = [60, 40];
  const h = wear(cols, rows, (i, j) => 0.2 + 2 * Math.exp(-((i - 30) ** 2 + (j - 20) ** 2) / 90), 40);
  assert.ok(Math.max(...h) > 8, 'a summit rose');
  let pits = 0;
  let steepest = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const here = h[j * cols + i]!;
      if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) {
        assert.equal(here, 0);
        continue;
      }
      const around = [-1, 0, 1].flatMap((dj) => [-1, 0, 1].map((di) => h[(j + dj) * cols + i + di]!));
      const lowest = Math.min(...around);
      if (lowest >= here) pits++;
      steepest = Math.max(steepest, here - lowest);
    }
  }
  assert.ok(pits < 5, `${pits} places hold their water`);
  // A neighbour can sink a little further in the last round, after the slide was measured.
  assert.ok(steepest < 1.5 * Math.SQRT2 * 1.25, `a step of ${steepest}`);
  assert.deepEqual(wear(8, 8, () => 1, 5), wear(8, 8, () => 1, 5));
});
