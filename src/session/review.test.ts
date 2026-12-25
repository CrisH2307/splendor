import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Thinker } from '../ai/client.ts';
import { rank } from '../ai/policy.ts';
import { loadWeights } from '../ai/weights.ts';
import { SKETCHES } from '../engine/content.ts';
import { legalMoves, type Game } from '../engine/game.ts';
import { MAKE, MAKE_RESERVED, PAIR, RESERVE } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { habitOf, review } from './review.ts';
import { PERSON, newSession, positions, present, withMove, type Session } from './session.ts';

/** A coach with one opinion: the first legal move is best, and each one after it is worse by `gap`. */
const coach = (gap: number, asked: string[] = []): Thinker => ({
  async think(game, level) {
    asked.push(level);
    const ranked = legalMoves(game).map((move, i) => ({ move, win: 0.9 - gap * i }));
    return { move: ranked[0]!.move, win: [], ranked };
  },
  explain: async (_, move, names, __, instead) => `${names.join(' and ')}: ${move}, not ${instead}`,
});

/** Two people and a computer in the second chair. Each pick counts through the legal moves. */
function played(picks: readonly number[]): Session {
  const seats = [PERSON, { kind: 'computer', level: 'master', name: 'Rook' } as const, PERSON];
  return picks.reduce((session, pick) => withMove(session, legalMoves(present(session))[pick]!), newSession(seats, 5));
}

test('finds the turns that cost a person most, in the order they were played', async () => {
  const session = played([2, 4, 1, 4, 4, 0]);
  const frames = positions(session);
  const asked: string[] = [];
  const lapses = await review(session, frames, ['Ann', 'Rook', 'Ben'], coach(0.1, asked), new AbortController().signal, 2);
  assert.deepEqual(lapses.map(({ at, seat }) => [at, seat]), [[0, 0], [3, 0]]);
  assert.equal(lapses[1]!.better, legalMoves(frames[3]!)[0]);
  assert.ok(Math.abs(lapses[1]!.could - lapses[1]!.played - 0.4) < 1e-9);
  assert.equal(lapses[1]!.why, `Ann and Rook and Ben: ${lapses[1]!.better}, not ${session.moves[3]}`);
  assert.equal(asked.filter((mind) => mind === 'coach').length, 4, 'the computer needs no coach');
  assert.equal(asked.filter((mind) => mind === 'elder').length, 3, 'only doubtful turns get a long look');
});

test('stays silent about small differences', async () => {
  const session = played([2, 4, 1]);
  assert.deepEqual(await review(session, positions(session), [], coach(0.01), new AbortController().signal), []);
});

test('names the habit of somebody who takes pairs or skips the small pots, and none of a good player', () => {
  const [w, rng] = [loadWeights(), new Rng(3)];
  const habit = (pick: (game: Game) => number) => {
    let session = newSession([PERSON, PERSON], 1);
    while (present(session).phase !== 'over') session = withMove(session, pick(present(session)));
    return habitOf(session, positions(session), 0);
  };
  const good = (game: Game) => rank(game, w, rng)[0]!.move;
  /** Plays well, but the first potter makes one kind of move whenever it is there, or never. */
  const but = (is: (move: number, game: Game) => boolean, always: boolean) => (game: Game) => {
    const best = rank(game, w, rng).map(({ move }) => move);
    return (game.seat === 0 && best.find((move) => is(move, game) === always)) || best[0]!;
  };
  assert.equal(habit(good), null);
  assert.match(habit(but((move) => move >= PAIR && move < RESERVE, true))!, /^You took two dabs of one glaze \d+ times\. /);
  assert.match(habit(but((move, game) => move >= MAKE && move < MAKE_RESERVED && SKETCHES[game.table[move - MAKE]!]!.tier === 0, false))!, /^You made hardly any earthenware\. /);
});
