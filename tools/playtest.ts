/**
 * Plays the built page the way people do, each time in a fresh browser. Fails when the page
 * complains or a step takes too long.
 *
 *   npm run playtest
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { preview, type PreviewServer } from 'vite';
import { rank } from '../src/ai/policy.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { newGame, play } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';
import { encode } from '../src/session/code.ts';
import { PERSON, toRecord, type Session } from '../src/session/session.ts';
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

/** A game against one computer, played by the network until the person's last move is next. */
function nearlyWon(): Session {
  const [w, rng] = [loadWeights(), new Rng(1)];
  for (let seed = 1; ; seed++) {
    const moves: number[] = [];
    let game = newGame(2, seed);
    for (;;) {
      const { move } = rank(game, w, rng)[0]!;
      const next = play(game, move);
      if (next.phase === 'over') {
        if (game.seat === 0) return { seats: [PERSON, { kind: 'computer', level: 'apprentice', name: 'Rook' }], seed, moves };
        break;
      }
      game = next;
      moves.push(move);
    }
  }
}

describe('playtest', { concurrency: 3 }, () => {
  let server: PreviewServer;
  let url = '';
  before(async () => {
    server = await preview({ logLevel: 'error', preview: { port: 0 } });
    url = server.resolvedUrls!.local[0]!;
  });
  after(() => server.close());

  const visit = (name: string, look: Look, steps: (page: Page) => Promise<void>, session?: Session) => it(name, async () => {
    const save = session ? `localStorage.setItem('goldseam.game', ${JSON.stringify(JSON.stringify(session))});` : '';
    const page = await openPage(url, { ...look, before: HELPERS + save });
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
      document.querySelector('.moments button').click();
      await until('the replay', () => document.querySelector('.replay'));
      (button('Play on from here') ?? button('Play from here')).click();
      await until('the table', () => !document.querySelector('.replay') && saved());
    `);
  }, nearlyWon());

  visit('a link to a game: the saved game stays, and a damaged link says so', DESK, async (page) => {
    const [mine, link] = [nearlyWon(), encode(toRecord(nearlyWon()))];
    await page.run(`location.hash = 'game=${link}'; await until('the second move', () => document.querySelector('.replay input')?.value === '2');`);
    assert.deepEqual(await page.run('return saved()'), mine);
    await page.run(`location.hash = 'game=${link.slice(0, 5)}'; await until('the notice', () => document.querySelector('.notice')?.textContent.includes('damaged'));`);
  }, nearlyWon());

  visit('only keys: start a game, look at a sketch, read the rules, take a jar', { width: 1280, height: 720 }, async (page) => {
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
    await page.run(`await until('the move', () => saved().moves.length > 0);`);
  });

  visit('two friends on a tablet that cannot draw 3D', { width: 820, height: 1180, flat: true }, async (page) => {
    await page.run(`
      await press('New game');
      const [first, second] = document.querySelectorAll('select');
      for (const [select, value] of [[first, 'friend'], [second, 'nobody']]) {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await press('Start');
      for (const potter of [1, 2]) {
        await until('potter ' + potter, () => document.querySelector('.potter.is-active')?.textContent.includes('Potter ' + potter) && button('Take'));
        await press('Take');
      }
      await until('two moves', () => saved().moves.length === 2);
    `);
  });

  visit("today's kiln with less motion", { ...DESK, still: true }, async (page) => {
    await page.run(`await press("Today's kiln"); ${TURN}`);
    const now = new Date();
    assert.equal(await page.run('return saved().seed'), now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate());
  });
});
