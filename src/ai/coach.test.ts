import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLECTORS } from '../engine/collectors.ts';
import { SKETCHES } from '../engine/content.ts';
import { kilnSize, legalMoves, newGame, play, type Game, type GameEvent } from '../engine/game.ts';
import { PIN, gather, load, loadPinned, pin } from '../engine/moves.ts';
import { Rng } from '../engine/rng.ts';
import { PUZZLES } from '../session/puzzles.data.ts';
import { answerTo, puzzleSession } from '../session/puzzles.ts';
import { present } from '../session/session.ts';
import { explain, facts } from './coach.ts';
import { rank } from './policy.ts';
import { loadWeights } from './weights.ts';

const w = loadWeights();
const NAMES = ['You', 'Rook', 'Wren', 'Sable'];
const namesFor = (game: Game) => game.players.map((_, seat) => NAMES[(seat - game.seat + game.players.length) % game.players.length]!);
const first = (game: Game, move: number) => facts(game, move, namesFor(game)).first;
const texts = (game: Game, move: number) => facts(game, move, namesFor(game)).reasons.map((reason) => reason.text);

/** Games as the network plays them, with now and then a move from the hat, so that everything happens once. */
function* positions(games: number): Generator<Game> {
  const rng = new Rng(8);
  for (let seed = 0; seed < games; seed++) {
    let game = newGame(2 + (seed % 3), seed);
    while (game.phase !== 'over' && game.turn < 150) {
      yield game;
      const legal = legalMoves(game);
      game = play(game, rng.next() < 0.2 ? legal[rng.int(legal.length)]! : rank(game, w, rng)[0]!.move);
    }
  }
}

/** One spot is left in the kiln, and the first potter can pay the first sketch on the hillside. */
function ready(): Game {
  const game = newGame(2, 4);
  game.collectors = [];
  game.players[0]!.dabs = [...SKETCHES[game.table[0]!]!.cost, 0];
  game.kiln = Array.from({ length: kilnSize(game) - 1 }, () => game.decks[0]!.pop()!);
  game.kilnSeats = [0, 1];
  game.kilnSeams = [0, 0];
  return game;
}

test('the coach says what a move does', () => {
  const game = newGame(2, 4);
  const glaze = game.jars.findIndex((n) => n > 0);
  assert.match(first(game, gather(glaze)), new RegExp(`^It gives you ${game.jars[glaze]} [a-z]+\\.$`));
  assert.match(first(game, pin(7)), /^It saves the [a-z]+ [a-z]+ for you and gives you a gold\.$/);
  game.gold = 0;
  assert.match(first(game, pin(7)), /^It saves the [a-z]+ [a-z]+ for you\.$/);

  const full = ready();
  assert.equal(first(full, load(0)), 'It opens the kiln, and 2 pots of yours come home.');
  assert.match(first({ ...full, kiln: [], kilnSeats: [], kilnSeams: [] }, load(0)), /when the kiln opens\.$/);
  const mender = COLLECTORS.find((c) => c.mended > 0 && c.forms.every((n) => n === 0))!;
  full.collectors = [mender.id];
  full.players[0]!.mended = mender.mended;
  assert.ok(texts(full, load(0)).includes(`${mender.name} comes to you with ${mender.renown} renown.`));
  full.players[1]!.mended = mender.mended;
  assert.ok(texts(full, load(0)).includes(`${mender.name} comes to you with ${mender.renown} renown, and not to Rook.`));
  full.players[0]!.renown = 40;
  assert.equal(first(full, load(0)), 'It opens the kiln and wins the game.');
});

test('a rival who could win with a sketch is named before anything else', () => {
  const game = ready();
  [game.players[0]!.dabs, game.players[1]!.dabs] = [[0, 0, 0, 0, 0, 0], game.players[0]!.dabs];
  assert.ok(texts(game, pin(0)).includes('Otherwise Rook could load it next turn and open the kiln.'));
  game.players[1]!.renown = 40;
  assert.ok(explain(game, pin(0), NAMES, w).endsWith('Otherwise Rook could load it next turn, open the kiln and win.'));
});

test('what the coach promises comes true when the rivals only take glaze', () => {
  let kept = 0;
  for (const game of positions(12)) {
    for (const move of legalMoves(game)) {
      for (const { text, cause } of facts(game, move, namesFor(game)).reasons) {
        if (!text.startsWith('Then you can load') || cause.sketches?.length !== 1) continue;
        const id = cause.sketches[0]!;
        let now = play(game, move);
        while (now.phase !== 'over' && now.seat !== game.seat) {
          const glaze = legalMoves(now).find((m) => m < PIN);
          if (glaze === undefined) break;
          now = play(now, glaze);
        }
        if (now.seat !== game.seat) continue;
        const slot = now.table.indexOf(id);
        const log: GameEvent[] = [];
        const paid = slot < 0 ? loadPinned(now.players[now.seat]!.pins.indexOf(id)) : load(slot);
        assert.ok(legalMoves(now).includes(paid), text);
        const then = play(now, paid, log);
        assert.equal(log.some((e) => e.t === 'open'), text.includes('open the kiln'), text);
        assert.equal(then.phase === 'over' && then.winner === game.seat, text.endsWith('win.'), text);
        const visit = log.find((e) => e.t === 'visit' && e.seat === game.seat);
        const guest = COLLECTORS.findIndex(({ name }) => text.endsWith(` please ${name.replace('The', 'the')}.`));
        if (guest >= 0 && text.includes('open the kiln')) assert.equal(visit?.t === 'visit' && visit.collector, guest, text);
        const renown = SKETCHES[id]!.renown + (log.some((e) => e.t === 'load' && e.paid.at(-1)! > 0) ? game.rules.mend : 0);
        assert.equal(Number(/worth (\d)/.exec(text)?.[1] ?? 0), renown, text);
        kept++;
      }
    }
  }
  assert.ok(kept > 1000, `only ${kept} promises`);
});

test('every fact about every legal move of whole games is clean text', () => {
  for (const game of positions(9)) {
    for (const move of legalMoves(game)) {
      for (const text of [first(game, move), ...texts(game, move)]) {
        assert.match(text, /^[A-Z][A-Za-z0-9 ,.]+[a-z0-9]\.$/);
        assert.doesNotMatch(text, /undefined|NaN| {2}|,,| ,/);
      }
    }
  }
});

test('the coach never tells what will be dealt next', () => {
  for (let seed = 0; seed < 30; seed++) {
    const game = newGame(2 + (seed % 3), seed);
    game.players[0]!.dabs = [2, 2, 2, 2, 2, 1];
    const legal = legalMoves(game);
    for (const move of legal) assert.deepEqual(facts({ ...game, rng: 1 }, move, NAMES), facts({ ...game, rng: 2 }, move, NAMES));
    const move = legal[seed % legal.length]!;
    if (seed < 4) assert.equal(explain({ ...game, rng: 1 }, move, NAMES, w), explain({ ...game, rng: 2 }, move, NAMES, w));
  }
});

test('the coach finds the reason that decides a puzzle', () => {
  const reasons: Record<string, string> = {
    XDgCUcAR: 'Rook needs it for the shino jar, worth 5.',
    EEDeeAAB: 'Otherwise Rook could load it next turn, open the kiln and win.',
    adOAPDWa: 'Then you can load 4 more sketches than now, and any of them wins.',
    YbDPCLAO: 'It clears 5 places on your bench, and you need the room.',
    YffRBXUD: 'The Archivist comes to you with 4 renown, and not to Rook.',
    EDCfdPFA: 'Then you can load the tenmoku jar, worth 6 with its gold, and please the Pickle Merchant.',
    PCeAOSCC: 'Then you lack only one pot for the Pickle Merchant, who brings 3 renown.',
  };
  for (const [end, reason] of Object.entries(reasons)) {
    const puzzle = PUZZLES.find(({ code }) => code.endsWith(end))!;
    const game = present(puzzleSession(puzzle, NAMES.slice(1)));
    const text = explain(game, answerTo(puzzle, game), namesFor(game), w);
    assert.ok(text.endsWith(` ${reason}`), text);
  }
});
