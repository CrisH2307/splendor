/**
 * Finds puzzles, and proves the ones in the game: positions in which one move is clearly the best.
 *
 *   node tools/puzzles.ts find [--games 450] [--from 0] [--threads 5] > candidates.jsonl
 *   node tools/puzzles.ts check [--threads 5]
 *
 * `find` lets the network play against itself and looks for turns on which a short search disagrees with
 * a beginner or with a first glance, and by a lot. Every candidate then has to pass the same proof
 * that `check` repeats for the puzzles in the game.
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { consider, type Mind } from '../src/ai/levels.ts';
import { imagine, rank, slipping } from '../src/ai/policy.ts';
import { search } from '../src/ai/search.ts';
import { simpleMove } from '../src/ai/simple.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { legalMoves, newGame, step, type Game } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';
import { decode, encode, states } from '../src/session/code.ts';
import { PUZZLES } from '../src/session/puzzles.data.ts';
import { share } from './pool.ts';

const w = loadWeights();
const rounds = (n: number) => ({ rounds: n, millis: Infinity });

/** The best move has to be this much better than every other one. */
const GAP = 0.2;
/** And the difference has to be this many standard errors away from nothing. */
const SURE = 4;

interface Weighed {
  readonly move: number;
  readonly win: number;
  /** How far behind the best move it is, in standard errors. */
  readonly sure: number;
}

/** What the end of this game is worth to a seat. A shared win is worth its share. */
const prize = ({ winners }: Game, seat: number): number => (winners.includes(seat) ? 1 / winners.length : 0);

/** The chance to win after each move. The hidden draws are the same for all of them, so luck cancels out. */
function weigh(game: Game, moves: readonly number[], deals: number, value: (after: Game, rng: Rng) => number): Weighed[] {
  const all = moves.map((move) => {
    const wins = Array.from({ length: deals }, (_, deal) => {
      const rng = new Rng(deal + 1);
      const after = imagine(game, move, rng);
      return after.phase === 'over' ? prize(after, game.seat) : value(after, rng);
    });
    return { move, wins, win: wins.reduce((a, b) => a + b) / deals };
  }).sort((a, b) => b.win - a.win);
  const best = all[0]!;
  return all.map(({ move, wins, win }) => {
    const gap = best.win - win;
    const spread = wins.reduce((sum, x, deal) => sum + (best.wins[deal]! - x - gap) ** 2, 0) / (deals - 1);
    return { move, win, sure: gap === 0 ? 0 : gap / Math.sqrt(spread / deals || 1e-9) };
  });
}

const bySearch = (seat: number, n: number) => (after: Game, rng: Rng): number => search(after, w, rng, rounds(n)).win[seat]!;

/** Masters play the game to its end. */
const byPlaying = (seat: number) => (after: Game, rng: Rng): number => {
  while (after.phase !== 'over' && after.turn < 500) step(after, search(after, w, rng, rounds(24)).move);
  return prize(after, seat);
};

const clear = ([best, next]: readonly Weighed[]): boolean => best!.win - next!.win >= GAP && next!.sure >= SURE;

interface Proof {
  readonly code: string;
  readonly ok: boolean;
  /** Every legal move, best first: the chance to win by a long search. */
  readonly weighed: readonly Weighed[];
  /** The best move and its four closest rivals: the share of games that masters won from there. */
  readonly played: readonly Weighed[];
  /** What a puzzle says: the chance after every legal move in percent, in the order of `legalMoves`. */
  readonly chances: readonly number[];
  /** How often a beginner, a journeyman and a master find the move. */
  readonly solved: readonly number[];
}

/** Only what never or always happened is 0% or 100%. */
const percent = (x: number): number => (x === 0 || x === 1 ? 100 * x : Math.min(99, Math.max(1, Math.round(100 * x))));

function prove(code: string): Proof {
  const game = states(decode(code)).at(-1)!;
  const legal = legalMoves(game);
  const weighed = weigh(game, legal, 24, bySearch(game.seat, 200));
  const best = weighed[0]!.move;
  if (!clear(weighed)) return { code, ok: false, weighed, played: [], chances: [], solved: [] };
  const played = weigh(game, weighed.slice(0, 5).map((x) => x.move), 200, byPlaying(game.seat));
  const tries = 40;
  const rate = (pick: (rng: Rng) => number) => Array.from({ length: tries }, (_, i) => pick(new Rng(i + 1))).filter((move) => move === best).length / tries;
  const level = (mind: Mind) => rate((rng) => consider(game, mind, w, rng).move);
  // Games that masters really played say more than a search, so they come first.
  const win = (move: number) => (played.find((x) => x.move === move) ?? weighed.find((x) => x.move === move)!).win;
  const alone = legal.every((move) => move === best || win(best) - win(move) >= GAP);
  return {
    code, ok: played[0]!.move === best && clear(played) && alone, weighed, played,
    chances: legal.map((move) => percent(win(move))),
    solved: [rate((rng) => simpleMove(game, rng)), level('journeyman'), level('master')],
  };
}

/** The sharpest turn of one game, if it has one. */
function sharpest(seed: number): string | null {
  const seats = 2 + (seed % 3);
  const rng = new Rng(seed);
  const game = newGame(seats, seed);
  const moves: number[] = [];
  let top = GAP;
  let code: string | null = null;
  while (game.phase !== 'over') {
    const ranked = rank(game, w, rng, 2);
    if (game.phase === 'act' && game.turn >= 3 * seats && ranked.length >= 5) {
      const quick = search(game, w, rng, rounds(200)).ranked;
      const best = quick[0]!.move;
      if (quick[0]!.win - quick[1]!.win >= 0.15 && quick[0]!.win >= 0.35 && (ranked[0]!.move !== best || simpleMove(game, rng) !== best)) {
        const [first, second] = weigh(game, quick.slice(0, 5).map((x) => x.move), 12, bySearch(game.seat, 48));
        if (first!.move === best && first!.win - second!.win > top) {
          top = first!.win - second!.win;
          code = encode({ seats, seed, moves });
        }
      }
    }
    const move = slipping(ranked, 0.012, rng);
    moves.push(move);
    step(game, move);
  }
  return code;
}

type Job = { readonly find: number; readonly games: number } | { readonly check: readonly string[] };

if (!isMainThread) {
  const job = workerData as Job;
  const codes = 'check' in job ? job.check : Array.from({ length: job.games }, (_, i) => sharpest(job.find + i)).filter((code) => code !== null);
  parentPort!.postMessage(codes.map(prove));
} else {
  const { values, positionals: [what] } = parseArgs({
    allowPositionals: true,
    options: { games: { type: 'string', default: '450' }, from: { type: 'string', default: '0' }, threads: { type: 'string', default: '5' } },
  });
  const [games, threads] = [Number(values.games), Number(values.threads)];
  if (what !== 'find' && what !== 'check') throw new Error('Say what to do: node tools/puzzles.ts find, or node tools/puzzles.ts check');
  const jobs = Array.from({ length: threads }, (_, t): Job => (what === 'find'
    ? { find: 3000000 + t * 100000 + Math.ceil(Number(values.from) / threads), games: Math.ceil(games / threads) }
    : { check: PUZZLES.filter((_, i) => i % threads === t).map((p) => p.code) }));
  const proofs = (await share<Job, Proof[]>(import.meta.url, jobs)).flat();
  if (what === 'find') {
    for (const proof of proofs.filter((p) => p.ok)) console.log(JSON.stringify(proof));
    console.error(`${Math.ceil(games / threads) * threads} games, ${proofs.length} sharp turns, ${proofs.filter((p) => p.ok).length} proven`);
  } else {
    const text = (x: number) => `${percent(x)}%`.padStart(4);
    for (const { code, ok, weighed, played, solved } of PUZZLES.map((p) => proofs.find((proof) => proof.code === p.code)!)) {
      console.log(`${ok ? 'ok    ' : 'FAILED'} search ${text(weighed[0]!.win)} against ${text(weighed[1]!.win)}, masters ${played.length ? `${text(played[0]!.win)} against ${text(played[1]!.win)}` : 'did not play'}, found by ${solved.map(text).join(' ')}  ${code.slice(0, 12)}`);
    }
    const failed = proofs.filter((p) => !p.ok).length;
    console.log(`${proofs.length} puzzles, ${failed} failed`);
    if (failed > 0) process.exitCode = 1;
  }
}
