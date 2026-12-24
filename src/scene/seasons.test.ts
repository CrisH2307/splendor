import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AUTUMN, SPRING, SUMMER, WINTER, landOn } from './seasons.ts';

describe('seasons', () => {
  it('change on the first of March, June, September and December', () => {
    const year = Array.from({ length: 12 }, (_, month) => [landOn(new Date(2026, month, 1)), landOn(new Date(2026, month + 1, 0))]).flat();
    const three = (land: object) => Array.from({ length: 6 }, () => land);
    assert.deepEqual(year, [...three(WINTER).slice(2), ...three(SPRING), ...three(SUMMER), ...three(AUTUMN), WINTER, WINTER]);
  });
});
