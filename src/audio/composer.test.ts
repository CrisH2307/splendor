import assert from 'node:assert/strict';
import { test } from 'node:test';
import { composeBar, keyOf, type Note } from './composer.ts';

const SEED = 4242;
const BARS = 64;
const SECTION_BARS = 12;
const melody = (notes: Note[]) => notes.filter((n) => n.voice !== 'pulse' && n.voice !== 'pad' && !n.move);
const all = (heat: number, seed = SEED) => Array.from({ length: BARS }, (_, bar) => composeBar(seed, bar, heat));

test('the same seed and bar give the same notes', () => {
  assert.deepEqual(composeBar(SEED, 17, 0.6), composeBar(SEED, 17, 0.6));
  assert.notDeepEqual(composeBar(SEED, 17, 0), composeBar(SEED + 1, 17, 0));
});

test('every note is in its section key and within range', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    for (let bar = 0; bar < BARS; bar++) {
      const { root, scale } = keyOf(seed, Math.floor(bar / SECTION_BARS));
      const pitchClasses = scale.map((s) => (s % 12 + 12) % 12);
      for (const n of composeBar(seed, bar, 1)) {
        assert.ok(n.midi >= 40 && n.midi <= 92, `midi ${n.midi} out of range`);
        const inKey = pitchClasses.includes((((n.midi - root) % 12) + 12) % 12);
        assert.ok(inKey, `note ${n.midi} is off the key of root ${root} at bar ${bar}`);
      }
    }
  }
});

test('phrases have rests and never repeat the same bar four times', () => {
  const bars = all(0);
  const silent = bars.filter((notes) => melody(notes).length === 0).length;
  assert.ok(silent > 0, 'expected some bars without melody');
  assert.ok(silent < BARS / 2, 'melody should sound most of the time');
  for (let b = 0; b + 3 < BARS; b++) {
    const run = bars.slice(b, b + 4).map((notes) => JSON.stringify(notes));
    assert.ok(!run.every((x) => x === run[0]), `bars ${b} to ${b + 3} repeat`);
  }
});

test('heat adds a low pulse and passing tones and leaves the melody as it was', () => {
  for (let bar = 0; bar < BARS; bar++) {
    const cool = composeBar(SEED, bar, 0);
    const hot = composeBar(SEED, bar, 1);
    assert.equal(cool.some((n) => n.voice === 'pulse'), false, 'no pulse when cool');
    assert.ok(hot.some((n) => n.voice === 'pulse'), 'pulse when hot');
    assert.deepEqual(melody(hot), melody(cool), `melody changed at bar ${bar}`);
    assert.deepEqual(hot.filter((n) => n.voice === 'pad'), cool.filter((n) => n.voice === 'pad'));
  }
  assert.ok(all(0.5).some((notes) => notes.some((n) => n.move)), 'a hot kiln adds passing tones');
  assert.ok(all(0.4).every((notes) => notes.every((n) => !n.move)), 'a warm kiln adds none');
});
