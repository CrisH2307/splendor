import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOAD } from '../engine/moves.ts';
import { kilnSize, legalMoves } from '../engine/game.ts';
import { createThinker } from '../ai/client.ts';
import { scheduleComputer } from './driver.ts';
import {
  PERSON, canUndo, clearSession, eventsOf, fromRecord, loadSession, newSession, present, saveSession, todaySeed, toRecord,
  undo, whileFiring, withMove, type KeyValue, type Session,
} from './session.ts';

function memory(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const bot = { kind: 'computer' as const, level: 'journeyman' as const, name: 'Rook' };

function playRounds(session: Session, rounds: number): Session {
  let next = session;
  for (let i = 0; i < rounds; i++) {
    const game = present(next);
    if (game.phase === 'over') break;
    const move = legalMoves(game)[0]!;
    next = withMove(next, move);
  }
  return next;
}

test('undo goes back to the last human choice and drops the computer moves after it', () => {
  const session = newSession([PERSON, bot], 7);
  const after = playRounds(session, 6);
  const back = undo(after);
  const game = present(back);
  assert.equal(session.seats[game.seat]!.kind, 'person', 'the human is to move again');
  assert.ok(back.moves.length < after.moves.length);
  assert.equal(undo(session).moves.length, 0, 'nothing to undo at the start');
});

test('undo is not offered when nobody is a person', () => {
  const bots = newSession([bot, bot], 3);
  assert.equal(canUndo(withMove(bots, legalMoves(present(bots))[0]!)), false);
});

test('a game survives the save and the link, and damaged saves are ignored', () => {
  const store = memory();
  const session = playRounds(newSession([PERSON, PERSON, bot], 42), 15);
  saveSession(store, session);
  assert.deepEqual(loadSession(store), session);
  assert.deepEqual(fromRecord(toRecord(session)).moves, session.moves);
  store.setItem('goldseam.game', '{"seats":[{"kind":"person"},{"kind":"person"}],"seed":1,"moves":[99]}');
  assert.equal(loadSession(store), null, 'a move that does not exist is refused');
  saveSession(store, { ...session, seats: [PERSON, PERSON, { ...bot, level: 'wizard' as never }] });
  assert.equal(loadSession(store), null, 'a rival nobody knows is refused');
  store.setItem('goldseam.game', 'not json');
  assert.equal(loadSession(store), null);
  clearSession(store);
  assert.equal(loadSession(store), null);
});

test("today's kiln is the same deal for everyone on one day", () => {
  assert.equal(todaySeed(new Date(2026, 11, 23, 9)), todaySeed(new Date(2026, 11, 23, 22)));
  assert.notEqual(todaySeed(new Date(2026, 11, 23)), todaySeed(new Date(2026, 11, 24)));
});

test('a computer seat moves once after its pause, and a cancelled one never moves', async () => {
  const thinker = createThinker();
  const session = newSession([bot, PERSON], 5);
  const game = present(session);
  const moves: number[] = [];
  scheduleComputer(session, game, thinker, 0, (m) => moves.push(m));
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(moves.length, 1);
  const cancel = scheduleComputer(session, game, thinker, 0, (m) => moves.push(m));
  cancel();
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(moves.length, 1, 'cancelled before its pause ended');
  let asked = false;
  scheduleComputer(newSession([PERSON, PERSON], 5), present(newSession([PERSON, PERSON], 5)), thinker, 0, () => {
    asked = true;
  });
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(asked, false, 'a person is never moved for');
});

test('while the kiln fires the table shows the last pot in, and gives no result away', () => {
  let session = newSession([PERSON, PERSON], 5);
  for (let i = 0; i < 400; i++) {
    const before = present(session);
    const moves = legalMoves(before);
    const move = moves.findLast((m) => m >= LOAD) ?? moves[0]!;
    const { after, events } = eventsOf(before, move);
    if (events.some((e) => e.t === 'open')) {
      const firing = whileFiring(before, after, events);
      assert.equal(firing.kiln.length, kilnSize(before));
      assert.deepEqual(firing.players.map((p) => p.renown), before.players.map((p) => p.renown));
      assert.deepEqual(firing.players.map((p) => p.pots.length), before.players.map((p) => p.pots.length));
      assert.deepEqual(firing.players.map((p) => p.dabs), after.players.map((p) => p.dabs), 'the last pot is paid for');
      assert.deepEqual(firing.collectors, before.collectors);
      return;
    }
    session = withMove(session, move);
  }
  assert.fail('the kiln never opened');
});
