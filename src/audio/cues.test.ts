import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../engine/game.ts';
import { cuesAfter, cuesDuring } from './cues.ts';

const move: GameEvent[] = [
  { t: 'make', seat: 0, sketch: 3, paid: [1, 1, 0, 0, 0, 1] },
  { t: 'deal', slot: 2, sketch: 7 },
  { t: 'visit', seat: 1, collector: 4 },
  { t: 'over', winners: [1] },
];

test('a make is heard in the order the fire is seen, and the fire is timed to the scene', () => {
  const cues = cuesDuring(move, true);
  assert.deepEqual(cues.map((c) => c.sound), ['gold', 'kiln-roar', 'kiln-open', 'pot-home']);
  assert.deepEqual(cues.map((c) => c.at), cues.map((c) => c.at).sort((a, b) => a - b));
  assert.deepEqual(cuesDuring(move, false).map((c) => c.sound), ['gold']);
});

test('taking and reserving have their own sounds', () => {
  assert.deepEqual(cuesDuring([{ t: 'take', seat: 0, glazes: [0, 1, 2] }, { t: 'back', seat: 0, glaze: 3 }], true).map((c) => c.sound), ['gather', 'rinse']);
  assert.deepEqual(cuesDuring([{ t: 'reserve', seat: 0, sketch: 1, slot: null, gold: true }], true).map((c) => c.sound), ['pin', 'gold']);
});

test('the last round rings once, then visitors come before the end, and the end depends on who won', () => {
  assert.deepEqual(cuesAfter([{ t: 'last', seat: 0 }, ...move], true).map((c) => c.sound), ['turn', 'visit', 'win']);
  assert.deepEqual(cuesAfter(move, false).map((c) => c.sound), ['visit', 'lose']);
  assert.deepEqual(cuesAfter([{ t: 'take', seat: 0, glazes: [0, 1, 2] }], true), []);
});
