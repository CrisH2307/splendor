import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closeAt, doorAt, firingOf, flameAt, flightAt, glintAt, heatAt, ironAt, nightAt, openSeconds, outAt, rawAt, seamsAt } from './timeline.ts';

test('the whole opening lasts six to eight seconds, for three to five chambers', () => {
  for (const spots of [3, 4, 5]) {
    const end = openSeconds(spots);
    assert.ok(end >= 6 && end <= 8, `${spots} chambers ends at ${end}`);
  }
});

test('fire climbs chamber to chamber, so each one lights after the last', () => {
  for (let spot = 1; spot < 5; spot++) assert.ok(firingOf(spot, 5).ignite > firingOf(spot - 1, 5).ignite);
});

test('doors open from the bottom up, after the fire has passed each chamber', () => {
  for (let spot = 1; spot < 5; spot++) assert.ok(firingOf(spot, 5).open > firingOf(spot - 1, 5).open);
  for (let spot = 0; spot < 5; spot++) {
    const f = firingOf(spot, 5);
    assert.equal(doorAt(f, 0), 1);
    assert.equal(doorAt(f, f.ignite + 0.3), 0);
    assert.equal(doorAt(f, f.open + 0.5), 1);
  }
});

test('it is dark until the last pot comes out glowing, and light when the first one leaves', () => {
  for (const spots of [3, 4, 5]) {
    assert.equal(nightAt(spots, 0), 0);
    assert.equal(nightAt(spots, 1.2), 1);
    assert.equal(nightAt(spots, firingOf(spots - 1, spots).open + 0.6), 1);
    assert.equal(nightAt(spots, firingOf(0, spots).leave), 0);
  }
});

test('the view leans in before the first door opens and is back when the last pot is home', () => {
  for (const spots of [3, 4, 5]) {
    assert.equal(closeAt(spots, 0), 0);
    for (let spot = 0; spot < spots; spot++) assert.equal(closeAt(spots, firingOf(spot, spots).open + 1), 1);
    assert.equal(closeAt(spots, openSeconds(spots)), 0);
  }
});

test('a pot comes out through an open door, still glowing', () => {
  for (let spot = 0; spot < 5; spot++) {
    const f = firingOf(spot, 5);
    assert.equal(ironAt(f, f.open), 1);
    for (let t = f.ignite; t <= f.leave; t += 0.05) if (outAt(f, t) > 0) assert.ok(doorAt(f, t) > 0.6, `spot ${spot} at ${t}`);
    assert.equal(outAt(f, f.open + 1), 1);
    assert.ok(heatAt(f, f.open + 1) > 0.5);
  }
});

test('a pot is raw before the fire, glows as it comes out, and cools to nothing', () => {
  const f = firingOf(2, 4);
  assert.equal(rawAt(f, 0), 1);
  assert.equal(rawAt(f, f.ignite + 1), 0);
  let last = 1;
  for (let t = f.open; t <= f.leave; t += 0.05) {
    const h = heatAt(f, t);
    assert.ok(h <= last + 1e-9, `heat rose at ${t}`);
    last = h;
  }
  assert.equal(heatAt(f, f.open), 1);
  assert.equal(heatAt(f, f.leave), 0);
});

test('gold runs in only as the pot cools', () => {
  const f = firingOf(0, 4);
  assert.equal(seamsAt(f, f.open), 0);
  assert.equal(seamsAt(f, f.leave), 1);
});

test('the flame lights before the fire reaches a chamber and dies down once the pot is out', () => {
  const f = firingOf(1, 4);
  assert.equal(flameAt(f, 0), 0);
  assert.equal(flameAt(f, f.ignite + 0.5), 1);
  assert.equal(flameAt(f, f.open + 1.4), 0);
});

test('the flight starts slowly and ends at the potter', () => {
  const f = firingOf(1, 4);
  assert.equal(flightAt(f, f.leave), 0);
  assert.equal(flightAt(f, f.gone), 1);
  assert.ok(flightAt(f, (f.leave + f.gone) / 2) < 0.5);
});

test('the glint runs now and then and is off the rest of the time', () => {
  assert.ok(glintAt(0) === 0);
  assert.equal(glintAt(4), -1);
  assert.ok(glintAt(9.5) >= 0 && glintAt(9.5) <= 1);
});
