import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GLAZES, SKETCHES } from '../engine/content.ts';
import { cabinetOf, shelfOf, withWords, wordOf } from './cabinet.ts';

describe('cabinet', () => {
  it('keeps the pot with more gold, the newest last, and overlooks words that are damaged', () => {
    const words = [wordOf(7, 0), wordOf(3, 1), wordOf(7, 2), wordOf(99, 0), wordOf(7, 1), wordOf(SKETCHES.length, 0), '3', '3+', '-1+0', 'x+1', '4+1e3'];
    assert.deepEqual([...cabinetOf(words)], [[3, 1], [99, 0], [7, 2]]);
  });

  it('moves a pot that is made again to the end', () => {
    const once = withWords([], [wordOf(7, 0), wordOf(3, 0)]);
    assert.deepEqual([...cabinetOf(withWords(once, [wordOf(7, 0)])).keys()], [3, 7]);
  });

  it('has a place for every pot, and every form once in five', () => {
    const shelves = GLAZES.map((_, glaze) => shelfOf(glaze));
    assert.equal(new Set(shelves.flat()).size, SKETCHES.length);
    for (const shelf of shelves) {
      assert.equal(shelf.length, 20);
      for (let i = 0; i < 20; i += 5) assert.deepEqual(shelf.slice(i, i + 5).map((id) => SKETCHES[id]!.form), [0, 1, 2, 3, 4]);
    }
  });
});
