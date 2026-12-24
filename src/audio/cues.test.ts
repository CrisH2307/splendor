import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../engine/game.ts';
import { cuesAfter, cuesDuring } from './cues.ts';

const firing: GameEvent[] = [
  { t: 'load', seat: 0, sketch: 3, spot: 2, paid: [1, 1, 0, 0, 0, 1] },
  { t: 'open', seat: 0, pots: [{ sketch: 1, seat: 0, seams: 0 }, { sketch: 2, seat: 1, seams: 0 }, { sketch: 3, seat: 0, seams: 1 }] },
  { t: 'visit', seat: 1, collector: 4 },
  { t: 'over', winner: 1 },
];

test('a firing is heard in the order it is seen', () => {
  const cues = cuesDuring(firing, true);
  assert.deepEqual(cues.map((c) => c.sound), ['gold', 'kiln-shut', 'kiln-roar', 'kiln-open', 'pot-home', 'pot-home', 'pot-home']);
  assert.deepEqual(cues.map((c) => c.at), cues.map((c) => c.at).sort((a, b) => a - b));
});

test('visitors come before the end, and the end depends on who won', () => {
  assert.deepEqual(cuesAfter(firing, true).map((c) => c.sound), ['visit', 'win']);
  assert.deepEqual(cuesAfter(firing, false).map((c) => c.sound), ['visit', 'lose']);
  assert.deepEqual(cuesAfter([{ t: 'gather', seat: 0, glaze: 1, count: 3 }], true), []);
});
