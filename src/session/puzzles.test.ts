import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { legalMoves } from '../engine/game.ts';
import { PUZZLES } from './puzzles.data.ts';
import { answerTo, idOf, judged, nextPuzzle, puzzleSession } from './puzzles.ts';
import { present } from './session.ts';

const NAMES = ['Rook', 'Wren', 'Sable'];

describe('puzzles', () => {
  it('each is a turn of the person at this screen, with one clearly best move and a reason', () => {
    for (const puzzle of PUZZLES) {
      const session = puzzleSession(puzzle, NAMES);
      const game = present(session);
      assert.equal(session.seats[game.seat]!.kind, 'person', idOf(puzzle));
      assert.equal(puzzle.chances.length, legalMoves(game).length, idOf(puzzle));
      const { mine, other } = judged(puzzle, game, answerTo(puzzle, game));
      assert.ok(mine - other >= 19, `${idOf(puzzle)}: ${mine} against ${other}`);
      assert.match(puzzle.why, /^[A-Z][^\u2013\u2014]{20,}\.$/, idOf(puzzle));
    }
  });

  it('none comes twice', () => {
    assert.equal(new Set(PUZZLES.map(idOf)).size, PUZZLES.length);
  });

  it('names the rivals in the order in which they play after you', () => {
    const { seats } = puzzleSession(PUZZLES.find(({ code }) => code[1] === '4')!, NAMES);
    const me = seats.findIndex((seat) => seat.kind === 'person');
    assert.deepEqual([1, 2, 3].map((n) => seats[(me + n) % 4]), NAMES.map((name) => ({ kind: 'computer', name, level: 'elder' })));
  });

  it('goes on to the next one that is not solved, and starts over once all are', () => {
    const three = PUZZLES.slice(0, 3);
    const [a, b] = three.map(idOf) as [string, string];
    assert.equal(nextPuzzle(three, 0, new Set()), 0);
    assert.equal(nextPuzzle(three, 1, new Set([b])), 2);
    assert.equal(nextPuzzle(three, 3, new Set([a])), 1);
    assert.equal(nextPuzzle(three, 2, new Set(three.map(idOf))), 2);
  });
});
