/**
 * Plays the built page the way people do, each time in a fresh browser. Fails when the page
 * complains or a step takes too long.
 *
 *   npm run playtest
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { preview, type PreviewServer } from 'vite';
import type { Level } from '../src/ai/levels.ts';
import { rank } from '../src/ai/policy.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { SLOT_TIER, legalMoves, newGame, play, type Game } from '../src/engine/game.ts';
import { PIN, readMove } from '../src/engine/moves.ts';
import { Rng } from '../src/engine/rng.ts';
import { encode } from '../src/session/code.ts';
import { PUZZLES } from '../src/session/puzzles.data.ts';
import { answerTo, idOf, puzzleSession } from '../src/session/puzzles.ts';
import { PERSON, present, toRecord, type Seat, type Session } from '../src/session/session.ts';
import { openPage, type Look, type Page } from './chrome.ts';

const DESK = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** Buttons are found by what they say, and only on the plate on top, as a person would. */
const HELPERS = `
  window.until = async (what, test, ms = 20000) => {
    for (const start = Date.now(); Date.now() - start < ms;) {
      const found = test();
      if (found) return found;
      await new Promise((done) => setTimeout(done, 40));
    }
    throw new Error('Waited too long for ' + what);
  };
  window.button = (name) => {
    const root = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document;
    return [...root.querySelectorAll('button')].find((b) => !b.disabled && (b.ariaLabel ?? b.textContent).trim().startsWith(name));
  };
  window.press = async (name) => (await until('the button ' + name, () => button(name))).click();
  window.saved = () => JSON.parse(localStorage.getItem('goldseam.game'));
`;

/** One turn on the coach's advice. Ends when it is this person's turn again, or when the game is over. */
const TURN = `
  await press('Hint');
  await press('Do it');
  await until('the next turn', () => {
    (button('Skip') ?? button('Go on') ?? button('See the result'))?.click();
    return button('Hint') || document.querySelector('dialog.end');
  });
`;

/** A game played by the network, up to the first turn of the first potter that is wanted. On turn `slip` it plays its worst move. */
function played(seats: readonly Seat[], wanted: (now: Game, next: Game) => boolean, slip?: number): Session {
  const [w, rng] = [loadWeights(), new Rng(1)];
  for (let seed = 1; ; seed++) {
    const moves: number[] = [];
    for (let game = newGame(seats.length, seed); game.phase !== 'over';) {
      const { move } = rank(game, w, rng).at(game.turn === slip ? -1 : 0)!;
      const next = play(game, move);
      if (game.seat === 0 && wanted(game, next)) return { seats, seed, moves };
      game = next;
      moves.push(move);
    }
  }
}
const rival = (level: Level, name: string): Seat => ({ kind: 'computer', level, name });
const nearlyWon = () => played([PERSON, rival('apprentice', 'Rook')], (_, next) => next.phase === 'over', 10);
const quickGame = () => played([PERSON, rival('apprentice', 'Rook'), rival('apprentice', 'Wren')], (_, next) => next.phase === 'over' && next.winner === 0);
const fullTable = () => played([PERSON, PERSON, PERSON, PERSON], ({ players }) => players[0]!.pins.length === 3 && players.every(({ renown }) => renown > 9));

/** What covers something else on the table, or is cut off. */
const CROWDED = `
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const parts = [...document.querySelectorAll('.potter, .tools, .kiln > .sign, .collector, .slot, .terrace .sign, .jar, .workshop, .tray, .lesson, .pins > *')]
    .map((el) => ({ el, box: el.getBoundingClientRect() })).filter(({ box }) => box.width > 0);
  const name = (el) => '.' + el.className.split(' ')[0] + ' (' + el.textContent.trim().slice(0, 20) + ')';
  const covered = parts.flatMap((a, i) => parts.slice(i + 1)
    .filter((b) => !a.el.contains(b.el) && Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 && Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1)
    .map((b) => name(a.el) + ' and ' + name(b.el)));
  const outside = parts.filter(({ el, box }) => box.bottom > innerHeight || (box.right > innerWidth && !el.closest('.people'))).map(({ el }) => name(el) + ' leaves the window');
  const cut = [...document.querySelectorAll('.potter b')].filter((b) => b.scrollWidth > b.clientWidth).map((b) => name(b.parentElement) + ' is cut');
  const high = [...document.querySelectorAll('.potter-renown')].filter((n) => n.getBoundingClientRect().top < n.parentElement.getBoundingClientRect().top + 4).map((n) => name(n.parentElement) + ' has its renown on the frame');
  return [...covered, ...outside, ...cut, ...high];
`;

describe('playtest', { concurrency: 3 }, () => {
  let server: PreviewServer;
  let url = '';
  before(async () => {
    server = await preview({ logLevel: 'error', preview: { port: 0 } });
    url = server.resolvedUrls!.local[0]!;
  });
  after(() => server.close());

  const visit = (name: string, look: Look, steps: (page: Page) => Promise<void>, session?: Session, solved: readonly string[] = []) => it(name, async () => {
    const save = session ? `localStorage.setItem('goldseam.game', ${JSON.stringify(JSON.stringify(session))});` : '';
    const page = await openPage(url, { ...look, before: `${HELPERS}${save} localStorage.setItem('goldseam.solved', '${solved.join(' ')}');` });
    try {
      await steps(page);
      assert.deepEqual(page.errors, []);
    } finally {
      await page.close();
    }
  });

  visit('a first game: tips, three turns, one taken back, and on from the start page', DESK, async (page) => {
    await page.run(`await press('First game'); await press('Got it');`);
    for (let turn = 0; turn < 3; turn++) await page.run(TURN);
    assert.equal(await page.run('return saved().moves.length'), 9);
    assert.equal(await page.run(`await press('Undo'); await until('a hint', () => button('Hint')); return saved().moves.length`), 6);
    await page.run(`
      await press('Menu');
      await press('Back to start');
      await until('the saved game', () => button('Continue'));
      localStorage.removeItem('goldseam.game');
      await press('Continue');
      await until('the notice', () => document.querySelector('.notice')?.textContent.includes('not saved') && button('New game'));
    `);
  });

  visit('the end of a game on a phone: the result, the coach, and on from an older turn', PHONE, async (page) => {
    await page.run(`await press('Continue'); await press('Got it'); ${TURN}`);
    assert.equal(await page.run('return saved()'), null, 'a finished game is not saved');
    await page.run(`
      await until('the coach', () => !document.querySelector('.story [role=status]')?.textContent.includes('going over'));
      [...document.querySelectorAll('.moments button')].find((b) => b.textContent.includes('Better:')).click();
      await until('the replay', () => document.querySelector('.replay') && document.querySelector('.message .primary'));
      for (const b of document.querySelectorAll('.replay button')) {
        const { x, y, width, height } = b.getBoundingClientRect();
        if (!b.contains(document.elementFromPoint(x + width / 2, y + height / 2))) throw new Error('Something covers ' + (b.ariaLabel ?? b.textContent));
      }
      document.querySelector('.message .primary').click();
      await until('the table', () => !document.querySelector('.replay') && saved());
    `);
  }, nearlyWon());

  visit('a quick game is won, so a stronger rival comes to the next one', DESK, async (page) => {
    await page.run(`
      await press('Continue'); await press('Got it'); ${TURN}
      await until('who comes', () => document.querySelector('.end')?.textContent.includes('The next game is harder: Rook is a journeyman, Wren is an apprentice.'));
      await press('Play again');
      await until('the next game', () => saved() && button('Hint'));
    `);
    assert.deepEqual((await page.run('return saved()')).seats, [PERSON, rival('journeyman', 'Rook'), rival('apprentice', 'Wren')]);
  }, quickGame());

  visit('your pots: those of a game, and one of them taken down', PHONE, async (page) => {
    const mine = new Set(present(nearlyWon()).players[0]!.pots).size;
    const pots = await page.run(`
      await press('Continue'); await press('Menu'); await press('Back to start');
      await press('Your pots, ${mine} of ');
      const pots = document.querySelectorAll('.cabinet li button');
      pots[0].click();
      await until('the pot', () => document.querySelector('.pot-view'));
      return pots.length;
    `);
    assert.equal(pots, mine);
  }, nearlyWon());

  visit('a link to a game: the saved game stays, even after an undo, and a damaged link says so', DESK, async (page) => {
    const [mine, link] = [nearlyWon(), encode(toRecord(nearlyWon()))];
    await page.run(`location.hash = 'game=${link}'; await until('the second move', () => document.querySelector('.replay input')?.value === '2');`);
    assert.deepEqual(await page.run('return saved()'), mine);
    await page.run(`await press('Done'); await press('Undo'); await until('the turn before', () => button('Hint'));`);
    assert.deepEqual(await page.run('return saved()'), mine, 'a shared game can be tried out without losing your own');
    await page.run(`location.hash = 'game=${link.slice(0, 5)}'; await until('the notice', () => document.querySelector('.notice')?.textContent.includes('damaged'));`);
  }, nearlyWon());

  const puzzle = (at: number) => present(puzzleSession(PUZZLES[at]!, ['Rook', 'Wren', 'Sable']));
  const solved = (at: number) => answerTo(PUZZLES[at]!, puzzle(at));
  const hear = (verdict: string) => `await until('the verdict', () => { (button('Skip') ?? button('Go on'))?.click(); return document.querySelector('.message')?.textContent.includes('${verdict}'); });`;
  /** Solved by taking a jar, and the answer to the next one ends the game. */
  const byJar = PUZZLES.findIndex((_, at) => solved(at) < PIN && play(puzzle(at + 1), solved(at + 1)).phase === 'over');
  visit('puzzles: a wrong jar, the right one, an answer that ends the game, and the saved game stays', PHONE, async (page) => {
    const best = solved(byJar);
    const wrong = legalMoves(puzzle(byJar)).find((move) => move < PIN && move !== best)!;
    const mine = await page.run('return saved()');
    const take = (glaze: number, verdict: string) => `document.querySelectorAll('.jar')[${glaze}].click(); ${hear(verdict)}`;
    await page.run(`
      await press('Puzzles');
      await until('the one that is left', () => button('Hint') && document.querySelector('.message')?.textContent.startsWith('Puzzle ${byJar + 1} of ${PUZZLES.length}.'));
      ${take(wrong, 'There is a better move')}
      await press('Try again');
      await until('the same turn', () => button('Hint'));
      ${take(best, 'No other move')}
      await press('Next puzzle'); await press('Hint'); await press('Do it'); ${hear('No other move')}
    `);
    assert.deepEqual(new Set((await page.run(`return localStorage.getItem('goldseam.solved')`)).split(' ')), new Set(PUZZLES.map(idOf)));
    assert.deepEqual(await page.run('return saved()'), mine);
    assert.equal(await page.run(`return localStorage.getItem('goldseam.pots')`), null, 'the pots of a puzzle are not yours');
  }, nearlyWon(), PUZZLES.filter((_, at) => at !== byJar).map(idOf));

  /** One puzzle for each kind of place a hint can point at: a jar, the three rows of sketches, the board. */
  const kinds = new Map(PUZZLES.map((_, at) => {
    const move = readMove(solved(at));
    return ['slot' in move ? SLOT_TIER[move.slot] : move.kind, at] as const;
  }));
  visit('hints on a phone, either way up: none hides what it points at', { ...PHONE, still: true }, async (page) => {
    await page.run(`await press('Puzzles');`);
    for (let left = kinds.size; left > 0; left--) {
      await page.run(`await press('Hint'); await until('the hint', () => button('Do it'));`);
      for (const [width, height] of [[390, 844], [375, 667], [844, 390]] as const) {
        await page.resize(width, height);
        assert.equal(await page.run(`
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const message = document.querySelector('.message'), [m, a] = [message, document.querySelector('.is-advised')].map((el) => el.getBoundingClientRect());
          return Math.min(a.right, m.right) - Math.max(a.left, m.left) > 1 && Math.min(a.bottom, m.bottom) - Math.max(a.top, m.top) > 1 ? message.textContent : null;
        `), null, `${width} by ${height}`);
      }
      await page.run(`await press('Do it'); ${hear('No other move')} ${left > 1 ? "await press('Next puzzle');" : ''}`);
    }
  }, undefined, PUZZLES.filter((_, at) => ![...kinds.values()].includes(at)).map(idOf));

  visit('only keys: start a game, put a tip away, look at a sketch, read the rules, take a jar', { width: 1280, height: 720 }, async (page) => {
    const tabTo = async (selector: string) => {
      for (let i = 0; i < 60; i++) {
        if (await page.run(`return document.activeElement.matches(${JSON.stringify(selector)})`)) return;
        await page.press('Tab');
      }
      assert.fail(`Tab never reaches ${selector}`);
    };
    await tabTo('.sign.is-main');
    await page.press('Enter');
    await page.run(`await until('a turn', () => button('Hint'));`);
    await tabTo('.message button');
    await page.press('Enter');
    assert.ok(await page.run(`await until('no tip', () => !document.querySelector('.message')); return document.activeElement.matches('.kiln');`), 'the focus stays where the tip was');
    await tabTo('.sketch');
    await page.press('Enter');
    await tabTo('.deal button');
    await page.press('Escape');
    assert.ok(await page.run(`await until('the sketch alone', () => !document.querySelector('.deal')); return document.activeElement.matches('.sketch');`), 'the focus goes back to the sketch');
    await tabTo('[aria-label=Menu]');
    await page.press('Enter');
    await page.run(`await press('How to play'); await press('Close');`);
    assert.ok(await page.run(`await until('no plate', () => !document.querySelector('dialog')); return document.activeElement.ariaLabel === 'Menu';`), 'the focus goes back to the menu button');
    await tabTo('.jar');
    await page.press('Enter');
    assert.ok(await page.run(`await until('the move', () => saved().moves.length > 0); return document.activeElement.matches('.jars');`), 'the focus stays with the jars');
  });

  visit('two friends on a tablet that cannot draw 3D', { width: 820, height: 1180, flat: true }, async (page) => {
    await page.run(`
      await press('New game');
      const [first, second] = document.querySelectorAll('select');
      for (const [select, value] of [[first, 'friend'], [second, 'nobody']]) {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await until('the name they have in the game', () => first.closest('label').textContent.startsWith('Potter 2'));
      await press('Start');
      for (const potter of [1, 2]) {
        await until('potter ' + potter, () => document.querySelector('.potter.is-active')?.textContent.includes('Potter ' + potter) && button('Take'));
        await press('Take');
      }
      await until('two moves', () => saved().moves.length === 2);
    `);
  });

  // With less motion nothing is still on its way to its place when it is measured.
  visit('a full table in windows of ten sizes', { ...DESK, still: true }, async (page) => {
    await page.run(`await press('Continue'); await until('a turn', () => button('Hint'));`);
    for (const [width, height] of [[1920, 950], [1440, 900], [1440, 789], [1280, 720], [1366, 625], [1180, 820], [1024, 600], [820, 1180], [390, 844], [844, 390]] as const) {
      await page.resize(width, height);
      assert.deepEqual(await page.run(CROWDED), [], `${width} by ${height}`);
    }
  }, fullTable());

  visit("today's kiln with less motion", { ...DESK, still: true }, async (page) => {
    await page.run(`await press("Today's kiln"); ${TURN}`);
    const now = new Date();
    assert.equal(await page.run('return saved().seed'), now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate());
  });
});
