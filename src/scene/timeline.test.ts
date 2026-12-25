import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doorAt, DUSK_SECONDS, FIRING_SECONDS, flameAt, glintAt, heatAt, ironAt, LOAD_SECONDS, rawAt, seamsAt } from './timeline.ts';

test('a firing lasts about two seconds, and the pot is in before the fire catches', () => {
  assert.ok(FIRING_SECONDS >= 2 && FIRING_SECONDS <= 2.4);
  assert.ok(LOAD_SECONDS < FIRING_SECONDS);
  assert.equal(flameAt(0), 0);
  assert.equal(flameAt(FIRING_SECONDS), 0);
  assert.ok(flameAt(1.2) > 0.9);
});

test('the door is open at rest, shut while the fire passes, and up again at the end', () => {
  assert.equal(doorAt(0), 1);
  assert.equal(doorAt(1.1), 0);
  assert.equal(doorAt(FIRING_SECONDS), 1);
});

test('a pot is raw before the fire, glows as it comes out, and cools to nothing', () => {
  assert.equal(rawAt(0), 1);
  assert.equal(rawAt(2), 0);
  assert.equal(ironAt(1.3), 1);
  let last = 1;
  for (let t = 1.3; t <= FIRING_SECONDS; t += 0.05) {
    const h = heatAt(t);
    assert.ok(h <= last + 1e-9, `heat rose at ${t}`);
    last = h;
  }
  assert.equal(heatAt(1.3), 1);
  assert.equal(heatAt(FIRING_SECONDS), 0);
});

test('gold runs in only as the pot cools', () => {
  assert.equal(seamsAt(1.3), 0);
  assert.equal(seamsAt(FIRING_SECONDS), 1);
});

test('dusk takes a moment to fall, and is not long', () => {
  assert.ok(DUSK_SECONDS > 0 && DUSK_SECONDS <= 2);
});

test('the glint runs now and then and is off the rest of the time', () => {
  assert.ok(glintAt(0) === 0);
  assert.equal(glintAt(4), -1);
  assert.ok(glintAt(9.5) >= 0 && glintAt(9.5) <= 1);
});
