import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, play, type Game } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { simpleMove } from '../ai/simple.ts';
import { swings, winLines } from './story.ts';

function wholeGame(seats: number, seed: number): Game[] {
  const rng = new Rng(seed);
  const frames = [newGame(seats, seed)];
  while (frames.at(-1)!.phase !== 'over') frames.push(play(frames.at(-1)!, simpleMove(frames.at(-1)!, rng)));
  return frames;
}

test('the chances of all potters add up to one and end with the winner', () => {
  const frames = wholeGame(3, 5);
  const lines = winLines(frames);
  assert.equal(lines.length, frames.length);
  for (const line of lines) assert.ok(Math.abs(line.reduce((a, b) => a + b) - 1) < 1e-6);
  const { winners } = frames.at(-1)!;
  assert.equal(lines.at(-1)![winners[0]!], 1 / winners.length);
});

test('the turning points are the biggest changes, in order and apart from each other', () => {
  const frames = wholeGame(2, 11);
  const [winner] = frames.at(-1)!.winners;
  const lines = frames.map((_, i) => [0.5, 0.5].map((_, seat) => (i < 10 ? 0.5 : (seat === winner) === i >= 20 ? 0.9 : 0.1)));
  const found = swings(frames, lines);
  assert.deepEqual(found.map(({ at }) => at), [9, 19], 'quiet moves are not turning points');
  assert.ok(found[0]!.after < found[0]!.before && found[1]!.after > found[1]!.before);
  assert.deepEqual(swings(frames.slice(0, 5), lines.slice(0, 5)), [], 'an open game has no story yet');
});
