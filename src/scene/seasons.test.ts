import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { landOn } from './seasons.ts';

describe('seasons', () => {
  it('has four in a year, and snow falls from December to February', () => {
    const year = Array.from({ length: 12 }, (_, month) => landOn(new Date(2026, month, 1)));
    assert.equal(new Set(year).size, 4);
    assert.deepEqual(year.flatMap((land, month) => (land.falling ? [month] : [])), [0, 1, 11]);
  });
});
