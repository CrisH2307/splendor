import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OPEN_SECONDS, doorAt, firingOf, flightAt, heatAt, rawAt, seamsAt } from './timeline.ts';

test('every pot leaves the kiln before the opening ends, even with six chambers', () => {
  for (let spot = 0; spot < 6; spot++) {
    assert.ok(firingOf(spot).gone <= OPEN_SECONDS, `spot ${spot}`);
  }
});

test('fire climbs chamber to chamber, so each one lights after the last', () => {
  for (let spot = 1; spot < 6; spot++) {
    assert.ok(firingOf(spot).ignite > firingOf(spot - 1).ignite);
  }
});

test('a pot is raw before the fire, hottest near its peak, and cools to nothing', () => {
  const f = firingOf(2);
  assert.equal(rawAt(f, 0), 1);
  assert.equal(rawAt(f, f.ignite + 1), 0);
  assert.equal(heatAt(f, f.ignite - 0.1), 0);
  assert.ok(heatAt(f, f.ignite + 0.45) > 0.99);
  let last = 1;
  for (let t = f.ignite + 0.45; t <= f.cooled; t += 0.05) {
    const h = heatAt(f, t);
    assert.ok(h <= last + 1e-9, `heat rose at ${t}`);
    last = h;
  }
  assert.equal(heatAt(f, f.cooled + 0.01), 0);
});

test('doors open and gold runs in only as the pot cools', () => {
  const f = firingOf(0);
  assert.equal(doorAt(f, 0), 0);
  assert.equal(doorAt(f, f.ignite + 1), 1);
  assert.equal(seamsAt(f, f.ignite), 0);
  assert.equal(seamsAt(f, f.cooled), 1);
});

test('the flight starts slowly and ends at the potter', () => {
  const f = firingOf(1);
  assert.equal(flightAt(f, f.leave), 0);
  assert.equal(flightAt(f, f.gone), 1);
  assert.ok(flightAt(f, (f.leave + f.gone) / 2) < 0.5);
});
