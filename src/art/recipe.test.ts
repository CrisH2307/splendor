import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKETCHES } from '../engine/content.ts';
import { PLATE, seamsOf, wellOf } from './marks.ts';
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

test('gold seams start at the rim and stay on the pot', () => {
  for (const { id } of SKETCHES) {
    const pot = recipeOf(id);
    const top = pot.wall.at(-1)![1];
    assert.equal(seamsOf(pot, 0).length, 0);
    assert.equal(seamsOf(pot, 3).length, 3);
    assert.deepEqual(seamsOf(pot, 2), seamsOf(pot, 3).slice(0, 2), 'more gold keeps the seams that were there');
    for (const [crack, branch] of seamsOf(pot, 9)) {
      const [, start] = crack[0]!;
      assert.ok(pot.form === PLATE ? start === 1 : start > top * 0.9, 'a crack starts at the rim');
      for (const [a, b] of [...crack, ...branch]) {
        if (pot.form === PLATE) assert.ok(b >= 0 && b <= 1, `sketch ${id}: gold past the edge of the plate`);
        else assert.ok(Math.abs(a) < 1 && b > 0 && b < top, `sketch ${id}: gold off the wall`);
      }
    }
  }
});

test('the well of a plate holds one kind of mark, inside the rim', () => {
  for (const { id, form } of SKETCHES) {
    if (form !== PLATE) continue;
    const well = wellOf(recipeOf(id));
    assert.equal([well.spiral !== null, well.sprig.length > 0, well.patches.length > 0].filter(Boolean).length, 1);
    for (const [x, y] of [...well.patches, ...well.sprig.map((l) => [l.x, l.y] as const)]) assert.ok(Math.hypot(x, y) < 0.8);
  }
});
