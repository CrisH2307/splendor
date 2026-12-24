import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { landOn } from './seasons.ts';

describe('seasons', () => {
  it('has four in a year, and the snow lies deepest from December to February', () => {
    const year = Array.from({ length: 12 }, (_, month) => landOn(new Date(2026, month, 1)));
    assert.equal(new Set(year).size, 4);
    const deepest = Math.max(...year.map((land) => land.snow));
    assert.deepEqual(year.flatMap((land, month) => (land.snow === deepest ? [month] : [])), [0, 1, 11]);
  });
});
