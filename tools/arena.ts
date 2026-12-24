/**
 * Lets two kinds of player meet many times and says who is stronger, and how sure that is.
 *
 *   node tools/arena.ts elder master [--games 400] [--seats 2] [--threads 5]
 *
 * A player is a level name, `random`, `simple`, `net[:<slip>]` (one turn ahead, with mistakes of
 * that size) or `search:<rounds>[:<curiosity>[:<doubt>]]`. The first player takes one seat, copies of the
 * second take the rest. Every deal is played once from each seat, so luck of the deal and of
 * the seat cancels out.
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS, consider, glance, type Level } from '../src/ai/levels.ts';
import { search } from '../src/ai/search.ts';
import { simpleMove } from '../src/ai/simple.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { legalMoves, newGame, step, type Game } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';
import { margin, share } from './pool.ts';

type Player = (game: Game, rng: Rng) => number;

const TURN_LIMIT = 500;

function player(name: string): Player {
  const w = loadWeights();
  const [kind, amount, curiosity, doubt] = name.split(':');
  if (kind === 'random') return (game, rng) => { const moves = legalMoves(game); return moves[rng.int(moves.length)]!; };
  if (kind === 'simple') return simpleMove;
  if (kind === 'net') return (game, rng) => glance(game, w, rng, Number(amount ?? 0)).move;
  if (kind === 'search') {
    const budget = { rounds: Number(amount), millis: Infinity, curiosity: curiosity ? Number(curiosity) : undefined, doubt: doubt ? Number(doubt) : undefined };
    return (game, rng) => search(game, w, rng, budget).move;
  }
  if (LEVELS.includes(kind as Level)) return (game, rng) => consider(game, kind as Level, w, rng).move;
  throw new Error(`Nobody is called ${name}`);
}

interface Job { a: string; b: string; seats: number; first: number; deals: number }
interface Tally { wins: number; games: number; unfinished: number; turns: number }

function meet({ a, b, seats, first, deals }: Job): Tally {
  const [hero, rival] = [player(a), player(b)];
  const tally = { wins: 0, games: 0, unfinished: 0, turns: 0 };
  for (let deal = first; deal < first + deals; deal++) {
    for (let seat = 0; seat < seats; seat++) {
      const rng = new Rng(deal * 8 + seat);
      const game = newGame(seats, deal);
      while (game.phase !== 'over' && game.turn < TURN_LIMIT) step(game, (game.seat === seat ? hero : rival)(game, rng));
      if (game.phase !== 'over') {
        tally.unfinished++;
        continue;
      }
      tally.games++;
      tally.turns += game.turn;
      if (game.winner === seat) tally.wins++;
    }
  }
  return tally;
}

if (!isMainThread) {
  parentPort!.postMessage(meet(workerData));
} else {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      games: { type: 'string', default: '400' },
      seats: { type: 'string', default: '2' },
      threads: { type: 'string', default: '5' },
    },
  });
  const [a, b] = positionals;
  if (!a || !b) throw new Error('Name two players, for example: node tools/arena.ts master journeyman');
  player(a);
  player(b);
  const [seats, threads] = [Number(values.seats), Number(values.threads)];
  const deals = Math.ceil(Number(values.games) / seats / threads);
  const parts = await share<Job, Tally>(import.meta.url, Array.from({ length: threads }, (_, t) => ({ a, b, seats, deals, first: 500000 + t * 10000 })));
  const all = parts.reduce((x, y) => ({ wins: x.wins + y.wins, games: x.games + y.games, unfinished: x.unfinished + y.unfinished, turns: x.turns + y.turns }));
  const won = all.wins / all.games;
  console.log(
    `${a} against ${b}, ${seats} seats: wins ${(100 * won).toFixed(1)}% (+-${(100 * margin(won, all.games)).toFixed(1)}), `
    + `even would be ${(100 / seats).toFixed(0)}%, ${all.games} games, ${(all.turns / all.games).toFixed(0)} turns each, ${all.unfinished} unfinished`,
  );
}
