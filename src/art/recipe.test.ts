import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKETCHES } from '../engine/content.ts';
import { recipeOf, smooth } from './recipe.ts';

test('every sketch has a pot that can really be drawn', () => {
  for (const { id, glaze, form, tier } of SKETCHES) {
    const pot = recipeOf(id);
    assert.deepEqual([pot.glaze, pot.form, pot.tier], [glaze, form, tier]);
    const numbers = [...pot.wall, ...pot.inner, ...pot.lid, ...pot.limbs.flatMap((l) => l.path)].flat();
    assert.ok(numbers.every(Number.isFinite), `sketch ${id} has a broken point`);
    assert.ok(pot.wall.every(([r]) => r > 0.05), `sketch ${id} pinches shut`);
    assert.equal(pot.wall[0]![1], 0, 'the pot stands on the ground');
    assert.ok(pot.height > 0.1 && pot.height < 1.1);
    assert.ok(pot.bare < pot.wall.at(-1)![1]);
    assert.ok(pot.runs.every((n) => n >= 0 && n <= pot.bare * 1.01), 'glaze ran off the pot');
    assert.equal(pot.lid.length > 0, form === 2 || form === 3, 'only jars and teapots have lids');
    assert.equal(pot.limbs.some((l) => l.spout), form === 3, 'only teapots pour');
  }
});

test('a recipe is always the same for the same sketch', () => {
  assert.equal(recipeOf(12), recipeOf(12));
  assert.notDeepEqual(recipeOf(3).wall, recipeOf(28).wall);
});

test('the smooth curve passes through every point it was given', () => {
  const points = [[0, 0], [1, 2], [3, 1], [4, 4]] as const;
  const curve = smooth(points, 5);
  points.forEach((p, i) => assert.deepEqual(curve[i * 5]!.map((n) => +n.toFixed(9)), [...p]));
});
