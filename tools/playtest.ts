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
import { GOLD } from '../src/engine/content.ts';
import { RULES, SLOT_TIER, glazesOf, legalMoves, newGame, play, type Game } from '../src/engine/game.ts';
import { MAKE, PAIR, RESERVE, readMove } from '../src/engine/moves.ts';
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
  window.dab = async (glaze) => {
    const jar = document.querySelector('[data-jar="' + glaze + '"]');
    const before = document.querySelectorAll('.tray .is-coming').length;
    const open = !jar.classList.contains('is-closed');
    jar.click();
    if (open) await until('a dab on the bench', () => document.querySelectorAll('.tray .is-coming').length === before + 1);
    else await new Promise((done) => setTimeout(done, 40));
  };
  window.takeAll = async (glazes) => {
    await until('a jar that takes a dab', () => document.querySelector('button.jar:not(.is-closed)'));
    for (const glaze of glazes) await dab(glaze);
    (await until('the take', () => button('Take'))).click();
  };
  window.saved = () => JSON.parse(localStorage.getItem('goldseam.play'));
`;

/** One turn on the coach's advice. Ends when it is this person's turn again, or when the game is over. */
const TURN = `
  await press('Hint');
  await press('Do it');
  await until('the next turn', () => button('Hint') || document.querySelector('dialog.end'));
`;

/** A game played by the network, up to the first turn of the first potter that is wanted. */
function played(seats: readonly Seat[], wanted: (now: Game) => boolean): Session {
  const [w, rng] = [loadWeights(), new Rng(1)];
  for (let seed = 1; ; seed++) {
    const moves: number[] = [];
    for (let game = newGame(seats.length, seed); game.phase !== 'over';) {
      if (game.seat === 0 && wanted(game)) return { seats, seed, moves };
      const { move } = rank(game, w, rng)[0]!;
      game = play(game, move);
      moves.push(move);
    }
  }
}
const rival = (level: Level, name: string): Seat => ({ kind: 'computer', level, name });
/**
 * A whole game, cut at the person's last turn, so the page can finish it. Lost by the person, or won whatever the
 * rivals do then: one turn brings 8 renown at most, a pot of 5 and a visit of 3. With a slip, the person once plays
 * the worst move, on the first turn where it costs 25 points or more, so the coach has something to say.
 */
function lastTurn(seats: readonly Seat[], won: boolean, slip = false): Session {
  const [w, rng] = [loadWeights(), new Rng(1)];
  for (let seed = 1; ; seed++) {
    const moves: number[] = [];
    let at = -1;
    let safe = false;
    let slipped = !slip;
    let game = newGame(seats.length, seed);
    while (game.phase !== 'over') {
      if (game.seat === 0) {
        at = moves.length;
        safe = game.players.slice(1).every((p) => p.renown + 8 < game.rules.target);
      }
      const ranked = rank(game, w, rng);
      const slips = !slipped && game.seat === 0 && ranked[0]!.win - ranked.at(-1)!.win >= 0.25;
      slipped ||= slips;
      const { move } = ranked.at(slips ? -1 : 0)!;
      game = play(game, move);
      moves.push(move);
    }
    if (!slipped) continue;
    if (won ? safe && game.winners.includes(0) : !game.winners.includes(0)) return { seats, seed, moves: moves.slice(0, at) };
  }
}
const nearlyWon = () => lastTurn([PERSON, rival('apprentice', 'Rook')], true, true);
const quickGame = () => lastTurn([PERSON, rival('apprentice', 'Rook'), rival('apprentice', 'Wren')], true);
/** The first game where a take of the person goes over the bench: the moves before that take, and its glazes. */
function overfull() {
  const [w, rng] = [loadWeights(), new Rng(1)];
  for (let seed = 1; ; seed++) {
    const moves: number[] = [];
    for (let game = newGame(2, seed); game.phase !== 'over' && moves.length < 40;) {
      const takes = legalMoves(game).filter((move) => move < RESERVE);
      const over = game.seat === 0 ? takes.find((move) => play(game, move).phase === 'back') : undefined;
      if (over !== undefined) return { session: { seats: [PERSON, rival('apprentice', 'Rook')], seed, moves } as Session, glazes: [...glazesOf(game, over)] };
      const move = game.seat === 0 && takes.length > 0 ? takes[0]! : rank(game, w, rng).at(0)!.move;
      game = play(game, move);
      moves.push(move);
    }
  }
}
const fullTable = () => played([PERSON, PERSON, PERSON, PERSON], ({ players }) => players[0]!.reserved.length === 3 && players.every(({ renown }) => renown > 9));

/** What covers something else on the table, or is cut off. */
const CROWDED = `
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const parts = [...document.querySelectorAll('.potter, .tools, .kiln > .sign, .collector, .slot, .jar, .workshop, .workshop > .shelf, .workshop > h2, .line, .take, .tray, .pins > *, .potter-name, .deed, .potter-tags, .potter-renown, .band, .price, .ready, .wishes .tag, .pieces, .held, .well > .tag')]
    .map((el) => ({ el, box: el.getBoundingClientRect() })).filter(({ box }) => box.width > 0);
  const name = (el) => '.' + el.className.split(' ')[0] + ' (' + el.textContent.trim().slice(0, 20) + ')' + (el.closest('.slot, .collector, .potter')?.textContent.trim().slice(0, 14) ?? '');
  const covered = parts.flatMap((a, i) => parts.slice(i + 1)
    .filter((b) => !a.el.contains(b.el) && !(a.el.matches('.tools') && b.el.matches('.workshop')) && Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 && Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1)
    .map((b) => name(a.el) + ' and ' + name(b.el)));
  const outside = parts.filter(({ el, box }) => box.bottom > innerHeight || (box.right > innerWidth && !el.closest('.people'))).map(({ el }) => name(el) + ' leaves the window');
  const cut = [...document.querySelectorAll('.potter-name b, .potter-now, .workshop h2, .tag:not(:has(svg + b + svg)), .jar')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => name(b) + ' is cut');
  const loose = parts.filter(({ el, box }) => el.closest('.well') && (box.left < el.closest('.well').getBoundingClientRect().left - 1 || box.right > el.closest('.well').getBoundingClientRect().right + 1)).map(({ el }) => name(el) + ' leaves its well');
  const high = [...document.querySelectorAll('.potter-renown')].filter((n) => n.getBoundingClientRect().top < n.parentElement.getBoundingClientRect().top + 4).map((n) => name(n.parentElement) + ' has its renown on the frame');
  return [...covered, ...outside, ...cut, ...loose, ...high];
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
    const save = session ? `localStorage.setItem('goldseam.play', ${JSON.stringify(JSON.stringify(session))});` : '';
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
      localStorage.removeItem('goldseam.play');
      await press('Continue');
      await until('the notice', () => document.querySelector('.notice')?.textContent.includes('not saved') && button('New game'));
    `);
  });

  visit('a take is built one dab at a time: three glazes, a fourth is closed, and a pair blocks a third of its glaze', DESK, async (page) => {
    await page.run(`
      await press('First game'); await press('Got it');
      const jar = (glaze) => document.querySelector('[data-jar="' + glaze + '"]');
      const ghosts = () => document.querySelectorAll('.tray .is-coming').length;
      for (const glaze of [0, 1, 2]) await dab(glaze);
      await until('the take of three', () => button('Take'));
      if (!jar(3).classList.contains('is-closed') || jar(3).title !== 'Three is the most.') throw new Error('A fourth dab is closed for: ' + jar(3).title);
      await dab(3);
      if (ghosts() !== 3) throw new Error('A closed jar takes no dab');
      for (let n = ghosts(); n > 0; n--) {
        document.querySelector('.tray .is-coming').click();
        await until('one dab back', () => ghosts() === n - 1);
      }
      await dab(0);
      document.querySelector('[data-potter="1"]').click();
      await until('the workshop of a rival', () => document.querySelector('.workshop').dataset.owner === '1');
      if (ghosts() > 0) throw new Error('My dab lies on the bench of somebody else');
      await press('Back to mine');
      await until('my dab again', () => ghosts() === 1);
      await dab(0);
      await until('a pair', () => button('Take') && ghosts() === 2);
      if (!jar(0).classList.contains('is-closed') || jar(0).title !== 'Two of one is the most.') throw new Error('A third dab of the glaze is closed for: ' + jar(0).title);
      await dab(0);
      if (ghosts() !== 2) throw new Error('A closed jar takes no dab');
      (await until('the take of two', () => button('Take'))).click();
      await until('the first move', () => saved().moves.length >= 1);
    `);
    assert.equal(await page.run('return saved().moves[0]'), PAIR);
  });

  const over = overfull();
  visit('a take over the bench: the bench says how many dabs go back, and each press gives one back', DESK, async (page) => {
    await page.run(`
      await press('Continue'); await press('Got it');
      await takeAll(${JSON.stringify(over.glazes)});
      await until('the bench asks for dabs back', () => document.querySelector('.line').textContent.startsWith('Give back'));
    `);
    const left = Number(await page.run(`return document.querySelector('.line').textContent.match(/\\d+/)[0]`));
    assert.ok(left > 0, 'some dabs go back');
    await page.run(`
      for (let i = 0; i < ${left}; i++) {
        const before = saved().moves.length;
        (await until('a dab to give back', () => document.querySelector('.is-giving'))).click();
        await until('the dab goes back', () => saved().moves.length > before);
      }
      await until('the bench is in order', () => !document.querySelector('.line').textContent.startsWith('Give back'));
    `);
  }, over.session);

  visit('the end of a game on a phone: the result, the coach, and on from an older turn', PHONE, async (page) => {
    await page.run(`await press('Continue'); await press('Got it'); while (saved()) { ${TURN} }`);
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
      await press('Continue'); await press('Got it');
      while (saved()) { ${TURN} }
      await until('who comes', () => document.querySelector('.end')?.textContent.includes('The next game is harder: Rook is a journeyman, Wren is an apprentice.'));
      await press('Play again');
      await until('the next game', () => saved() && button('Hint'));
    `);
    assert.deepEqual((await page.run('return saved()')).seats, [PERSON, rival('journeyman', 'Rook'), rival('apprentice', 'Wren')]);
  }, quickGame());

  visit('your pots: those of a finished game, and one of them can be opened', PHONE, async (page) => {
    const pots = await page.run(`
      await press('Continue'); await press('Got it');
      while (saved()) { ${TURN} }
      await press('Back to start');
      await press('Your pots, ');
      const pots = document.querySelectorAll('.cabinet li button');
      pots[0].click();
      await until('the pot', () => document.querySelector('.pot-view'));
      return pots.length;
    `);
    assert.ok(pots > 0, 'a finished game leaves a pot');
  }, nearlyWon());

  const makeIn = (game: Game) => legalMoves(game).map(readMove).find((move) => move.kind === 'make');
  const making = played([PERSON, PERSON], (now) => now.players[0]!.pots.length > 2 && makeIn(now) !== undefined);
  visit('a make: the fire burns on while the game goes on', { width: 1024, height: 700 }, async (page) => {
    const [before, during, flying] = await page.run(`
      const small = Object.assign(document.createElement('canvas'), { width: 256, height: 160 }).getContext('2d', { willReadFrequently: true });
      /** How many points of the town glow like fire. The picture can be read only in the frame in which it was drawn. */
      const glow = () => new Promise((done) => requestAnimationFrame(() => {
        small.drawImage(document.querySelector('.stage-canvas'), 0, 0, 256, 160);
        const { data } = small.getImageData(0, 0, 256, 160);
        let hot = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] > 225 && data[i + 1] > 90 && data[i + 1] < 200 && data[i + 2] < 90) hot++;
        done(hot);
      }));
      await press('Continue');
      await until('the town', () => document.querySelector('.app').dataset.town === 'on', 20000);
      document.querySelector('[data-slot="${makeIn(present(making))!.slot}"] button').click();
      await until('the open sketch', () => button('Make'));
      let before = 0, during = 0;
      for (let i = 0; i < 20; i++) before = Math.max(before, await glow());
      await press('Make');
      const flying = document.querySelectorAll('.flight').length;
      await until('the next turn', () => button('Hint'));
      // A slow computer draws few pictures, and the fire takes as many as ever.
      for (const start = performance.now(); during < before + 30 && performance.now() - start < 10000;) during = Math.max(during, await glow());
      return [before, during, flying];
    `) as [number, number, number];
    const [now, sum] = [present(making), (jars: readonly number[]) => jars.reduce((a, b) => a + b)];
    assert.equal(flying, 1 + sum(play(now, MAKE + makeIn(now)!.slot).jars) - sum(now.jars), 'the pot flies, and so does every dab it costs');
    assert.ok(during >= before + 30, `${before} points glow before the make, ${during} after it`);
  }, making);

  visit('a link to a game: the saved game stays, even after an undo, and a damaged or an old link says so', DESK, async (page) => {
    const [mine, link] = [nearlyWon(), encode(toRecord(nearlyWon()))];
    await page.run(`location.hash = 'game=${link}'; await until('the replay', () => document.querySelector('.replay input'));`);
    assert.deepEqual(await page.run('return saved()'), mine);
    await page.run(`await press('Done'); await press('Undo'); await until('the turn before', () => button('Hint'));`);
    assert.deepEqual(await page.run('return saved()'), mine, 'a shared game can be tried out without losing your own');
    await page.run(`location.hash = 'game=${link.slice(0, 5)}'; await until('the notice', () => document.querySelector('.notice')?.textContent.includes('damaged'));`);
    await page.run(`location.hash = 'game=1${link.slice(1)}'; await until('the other notice', () => document.querySelector('.notice')?.textContent.includes('older rules'));`);
  }, nearlyWon());

  const puzzle = (at: number) => present(puzzleSession(PUZZLES[at]!, ['Rook', 'Wren', 'Sable']));
  const solved = (at: number) => answerTo(PUZZLES[at]!, puzzle(at));
  const hear = (verdict: string) => `await until('the verdict', () => document.querySelector('.message')?.textContent.includes('${verdict}'));`;
  const byTake = PUZZLES.findIndex((_, at) => solved(at) < RESERVE);
  const ends = PUZZLES.findIndex((_, at) => play(puzzle(at), solved(at)).phase === 'over');
  visit('puzzles: the wrong dabs, the right ones, an answer that ends the game, and the saved game stays', PHONE, async (page) => {
    const best = solved(byTake);
    const wrong = legalMoves(puzzle(byTake)).find((move) => move < RESERVE && move !== best)!;
    const mine = await page.run('return saved()');
    const { slot } = readMove(solved(ends)) as { slot: number };
    const take = (move: number, verdict: string) => `await takeAll(${JSON.stringify(glazesOf(puzzle(byTake), move))}); ${hear(verdict)}`;
    const answers = new Map([
      [ends, `(await until('the sketch', () => document.querySelector('[data-slot="${slot}"] button'))).click(); await press('Make'); ${hear('No other move')}`],
      [byTake, `${take(wrong, 'There is a better move')} await press('Try again'); await until('the same turn', () => button('Hint')); ${take(best, 'No other move')}`],
    ]);
    await page.run(`await press('Puzzles'); ${[...answers.keys()].sort((a, b) => a - b).map((at) => `
      await until('puzzle ${at + 1}', () => button('Hint') && ['.message', '.line'].every((place) => document.querySelector(place)?.textContent.startsWith('Puzzle ${at + 1} of ${PUZZLES.length}.')));
      ${answers.get(at)}`).join(`await press('Next puzzle');`)}`);
    assert.deepEqual(new Set((await page.run(`return localStorage.getItem('goldseam.solved')`)).split(' ')), new Set(PUZZLES.map(idOf)));
    assert.deepEqual(await page.run('return saved()'), mine);
    assert.equal(await page.run(`return localStorage.getItem('goldseam.cabinet')`), null, 'the pots of a puzzle are not yours');
  }, nearlyWon(), PUZZLES.filter((_, at) => at !== byTake && at !== ends).map(idOf));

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

  visit('a sketch you reserve flies to the workshop, and so does its gold', DESK, async (page) => {
    await page.run(`await press('Continue'); await until('a turn', () => button('Hint')); document.querySelector('.slot .sketch:not(.is-back)').click(); await press('Reserve');`);
    assert.deepEqual(await page.run(`return [...document.querySelectorAll('.flight')].map((el) => Math.min(el.offsetWidth, el.offsetHeight) > 20)`), [true, true]);
  }, played([PERSON, PERSON], ({ jars, players, turn }) => turn > 8 && jars[GOLD]! > 0 && players[0]!.reserved.length < RULES.board));

  visit('two collectors want to come on a phone, either way up: nothing hides them', { ...PHONE, still: true }, async (page) => {
    await page.run(`await press('Continue'); await until('the choice', () => document.querySelector('.is-choice'));`);
    for (const [width, height] of [[390, 844], [390, 664], [844, 390]] as const) {
      await page.resize(width, height);
      assert.equal(await page.run(`
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const m = document.querySelector('.message').getBoundingClientRect();
        return [...document.querySelectorAll('.is-choice')].map((el) => el.getBoundingClientRect())
          .filter((c) => Math.min(c.right, m.right) - Math.max(c.left, m.left) > 1 && Math.min(c.bottom, m.bottom) - Math.max(c.top, m.top) > 1).length;
      `), 0, `${width} by ${height}`);
    }
    await page.run(`document.querySelector('.is-choice').click(); await until('the visit', () => !document.querySelector('.is-choice'));`);
  }, played([PERSON, PERSON, PERSON], ({ phase }) => phase === 'choose'));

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
    assert.equal(await page.run(`
      await press('How to play');
      await until('the rules', () => button('Close'));
      const { scrollTop } = document.querySelector('dialog[open].help');
      await press('Close');
      return scrollTop;
    `), 0, 'the rules open at their beginning');
    assert.ok(await page.run(`await until('no plate', () => !document.querySelector('dialog')); return document.activeElement.ariaLabel === 'Menu';`), 'the focus goes back to the menu button');
    await tabTo('[data-jar="0"]');
    for (let glaze = 0; glaze < 3; glaze++) {
      await page.press('Enter');
      await page.run(`await until('a dab on the bench', () => document.querySelectorAll('.tray .is-coming').length === ${glaze + 1});`);
      await page.press('Tab');
    }
    await tabTo('.take');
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
      await until('the name they have in the game', () => first.closest('label').textContent.startsWith('Potter 2'));
      await press('Start');
      for (const [potter, glazes] of [[1, [0, 1, 2]], [2, [2, 3, 4]]]) {
        await until('potter ' + potter, () => document.querySelector('.potter.is-active')?.textContent.includes('Potter ' + potter));
        await takeAll(glazes);
      }
      await until('two moves', () => saved().moves.length === 2);
    `);
  });

  // With less motion nothing is still on its way to its place when it is measured.
  visit('a full table in windows of twelve sizes, with long prices and every kind of Make', { ...DESK, still: true }, async (page) => {
    await page.run(`await press('Continue'); await until('a turn', () => button('Hint'));
      const [price, coin] = [document.querySelector('.price:has(.pip)'), document.querySelector('.band .dab')];
      document.querySelectorAll('.field .slot .sketch:not(.is-back)').forEach((card, i) => {
        card.querySelector('.ready')?.remove();
        card.querySelector('.price').replaceChildren(...Array.from({ length: 1 + i % 4 }, () => price.querySelector('.pip').cloneNode(true)));
        if (i % 3 === 0) return;
        const word = Object.assign(document.createElement('span'), { className: 'ready', textContent: 'Make' });
        if (i % 3 === 1) {
          word.append(coin.cloneNode(true));
          for (const side of ['width', 'height']) word.lastChild.setAttribute(side, 16);
        }
        card.append(word);
      });`);
    const found: string[] = [];
    for (const [width, height] of [[1920, 950], [1440, 900], [1440, 789], [1280, 720], [1366, 625], [1180, 820], [1024, 600], [820, 1180], [390, 844], [390, 664], [844, 390], [740, 360]] as const) {
      await page.resize(width, height);
      const crowded = await page.run(CROWDED) as string[];
      found.push(...crowded.map((what) => `${width} by ${height}: ${what}`));
    }
    assert.deepEqual(found, []);
  }, fullTable());

  visit("today's kiln with less motion", { ...DESK, still: true }, async (page) => {
    await page.run(`await press("Today's kiln"); ${TURN}`);
    const now = new Date();
    assert.equal(await page.run('return saved().seed'), now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate());
  });
});
