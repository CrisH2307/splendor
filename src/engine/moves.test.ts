import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as m from './moves.ts';

test('every move code has exactly one meaning', () => {
  const codes: number[] = [];
  for (let dish = 0; dish < 5; dish++) codes.push(m.gather(dish));
  for (let tier = 0; tier < 3; tier++) for (let slot = 0; slot < 4; slot++) codes.push(m.pin(tier, slot));
  for (let tier = 0; tier < 3; tier++) codes.push(m.pinDeck(tier));
  for (let tier = 0; tier < 3; tier++) for (let slot = 0; slot < 4; slot++) codes.push(m.fire(tier, slot));
  for (let index = 0; index < 3; index++) codes.push(m.firePinned(index));
  for (let glaze = 0; glaze < 6; glaze++) codes.push(m.giveBack(glaze));
  assert.deepEqual(codes, Array.from({ length: m.MOVE_COUNT }, (_, i) => i));
});

test('reading a code gives back its parts', () => {
  assert.deepEqual(m.readMove(m.pin(2, 3)), { kind: 'pin', tier: 2, slot: 3 });
  assert.deepEqual(m.readMove(m.fire(1, 0)), { kind: 'fire', tier: 1, slot: 0 });
  assert.deepEqual(m.readMove(m.pinDeck(2)), { kind: 'pinDeck', tier: 2 });
  assert.deepEqual(m.readMove(m.firePinned(2)), { kind: 'firePinned', index: 2 });
  assert.deepEqual(m.readMove(m.giveBack(5)), { kind: 'giveBack', glaze: 5 });
});
