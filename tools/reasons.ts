/**
 * How good are the reasons that the coach finds with a quick look? In positions of whole games every reason
 * is weighed again by a search that looks much longer.
 *
 *   node tools/reasons.ts [--positions 300] [--rounds 1500] [--threads 5]
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEAST, facts, weigh } from '../src/ai/coach.ts';
import { consider } from '../src/ai/levels.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { newGame, step } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';
import { share } from './pool.ts';

interface Job { readonly from: number; readonly positions: number; readonly rounds: number }
interface Found {
  /** The weight of the reason that is told, and how much the best of all reasons weighs. Both by the long search. */
  readonly told: number;
  readonly best: number;
  readonly same: boolean;
  readonly millis: number;
}

/** What the coach would tell somebody in one position of one game, or null when no reason decides. */
function look(seed: number, rounds: number): Found | null | undefined {
  const w = loadWeights();
  const rng = new Rng(seed);
  const game = newGame(2 + (seed % 3), seed);
  const at = 2 + rng.int(60);
  while (game.phase !== 'over' && game.turn < at) step(game, consider(game, 'journeyman', w, rng).move);
  if (game.phase === 'over') return undefined;
  const { move } = consider(game, 'coach', w, rng);
  const { reasons } = facts(game, move, game.players.map((_, seat) => `Potter ${seat + 1}`));
  const start = performance.now();
  const [quick] = weigh(game, move, reasons, w);
  const millis = performance.now() - start;
  if (!quick || quick.urgent || quick.weight <= LEAST) return null;
  const long = weigh(game, move, reasons, w, undefined, { rounds, millis: 60_000 });
  return { told: long.find((reason) => reason.text === quick.text)!.weight, best: long[0]!.weight, same: long[0]!.text === quick.text, millis };
}

if (!isMainThread) {
  const { from, positions, rounds } = workerData as Job;
  const found: (Found | null)[] = [];
  for (let seed = from; found.length < positions; seed++) {
    const one = look(seed, rounds);
    if (one !== undefined) found.push(one);
  }
  parentPort!.postMessage(found);
} else {
  const { values } = parseArgs({ options: { positions: { type: 'string', default: '300' }, rounds: { type: 'string', default: '1500' }, threads: { type: 'string', default: '5' } } });
  const [positions, rounds, threads] = [Number(values.positions), Number(values.rounds), Number(values.threads)];
  const jobs = Array.from({ length: threads }, (_, t): Job => ({ from: 9000000 + t * 100000, positions: Math.ceil(positions / threads), rounds }));
  const all = (await share<Job, (Found | null)[]>(import.meta.url, jobs)).flat();
  const found = all.filter((one) => one !== null);
  const part = (n: number, of: number) => `${n} of ${of} (${Math.round((100 * n) / of)}%)`;
  console.log(`A reason decides in ${part(found.length, all.length)} positions.`);
  console.log(`After ${rounds} rounds it still counts in ${part(found.filter(({ told }) => told > LEAST).length, found.length)}.`);
  console.log(`It is the one that counts most in ${part(found.filter(({ same }) => same).length, found.length)}, and at most 5 points behind it in ${part(found.filter(({ told, best }) => best - told <= 0.05).length, found.length)}.`);
  console.log(`One explanation takes ${Math.round(found.reduce((sum, { millis }) => sum + millis, 0) / found.length)} ms.`);
}
