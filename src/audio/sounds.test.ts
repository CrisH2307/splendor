import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rngFrom } from './dsp.ts';
import { renderSound, type Sound } from './sounds.ts';

const SOUNDS: Sound[] = [
  'tap', 'gather', 'return', 'pin', 'load', 'gold', 'turn', 'deny',
  'kiln-shut', 'kiln-roar', 'kiln-open', 'pot-home', 'visit', 'win', 'lose',
];

test('every sound renders finite samples, audible and below 0.9 peak', () => {
  for (const sound of SOUNDS) {
    const data = renderSound(sound, 22050, rngFrom(7));
    let peak = 0;
    for (const v of data) {
      assert.ok(Number.isFinite(v), `${sound} has a non-finite sample`);
      peak = Math.max(peak, Math.abs(v));
    }
    assert.ok(peak > 0.05, `${sound} is silent`);
    assert.ok(peak < 0.9, `${sound} peaks at ${peak.toFixed(2)}`);
  }
});

test('a sound repeats exactly for the same random source and differs for another', () => {
  assert.deepEqual(renderSound('pot-home', 22050, rngFrom(3)), renderSound('pot-home', 22050, rngFrom(3)));
  assert.notDeepEqual(renderSound('pot-home', 22050, rngFrom(3)), renderSound('pot-home', 22050, rngFrom(4)));
});
