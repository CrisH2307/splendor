/**
 * Teaches the network by letting it play itself.
 *
 *   node tools/train.ts --minutes 5 [--threads 6] [--fresh] [--search 40] [--rate 0.002]
 *
 * Temporal difference learning, as in TD-Gammon: after each game every position is pulled
 * toward a mix of what the network thought one turn later and who really won. All threads
 * update one shared set of weights without locks, which is safe here because each step is tiny.
 *
 * With --search both sides think that many rounds before each move, and the network learns from
 * what the search concluded instead of from its own quick guess. Slower games, wiser teacher.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { INPUTS, describe } from '../src/ai/features.ts';
import { HIDDEN, WEIGHTS, backward, score, softmax } from '../src/ai/net.ts';
import { imagine, rank } from '../src/ai/policy.ts';
import { search } from '../src/ai/search.ts';
import { loadWeights, packWeights } from '../src/ai/weights.ts';
import { newGame, type Game } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';

const LAMBDA = 0.75;
const EXPLORE = 0.06;
const TURN_LIMIT = 600;

interface Shared {
  weights: SharedArrayBuffer;
  first: SharedArrayBuffer;
  second: SharedArrayBuffer;
  steps: SharedArrayBuffer;
}

interface Plan {
  readonly ends: number;
  readonly millis: number;
  /** Rounds of search before each training move, or 0 to trust the network at a glance. */
  readonly rounds: number;
  /** Size of the first steps. They shrink to a twentieth of it. */
  readonly rate: number;
}

function practice({ weights, first, second, steps }: Shared, thread: number, { ends, millis, rounds, rate }: Plan): void {
  const w = new Float32Array(weights);
  const m = new Float32Array(first);
  const v = new Float32Array(second);
  const count = new Int32Array(steps);
  const rng = new Rng(thread * 1000003 + (Date.now() % 1000000));
  const grad = new Float32Array(WEIGHTS);
  const hidden = new Float32Array(HIDDEN * 4);
  const guess = new Float64Array(4);
  let games = 0, turns = 0, loss = 0, seen = 0, firstWins = 0, pairs = 0, cut = 0;
  let said = Date.now();

  while (Date.now() < ends) {
    const seats = [2, 2, 3, 4][rng.int(4)]!;
    let game: Game = newGame(seats, rng.int(2 ** 31));
    const rows: Float32Array[] = [];
    const thoughts: (readonly number[])[] = [];
    while (game.phase !== 'over' && rows.length < TURN_LIMIT) {
      const row = new Float32Array(INPUTS * seats);
      for (let s = 0; s < seats; s++) describe(game, s, row, s * INPUTS);
      rows.push(row);
      const thought = rounds > 0 ? search(game, w, rng, { rounds, millis: Infinity }) : null;
      if (thought) thoughts.push(thought.win);
      const choices = thought?.ranked ?? rank(game, w, rng);
      const pick = rng.next() < EXPLORE ? choices[rng.int(Math.min(6, choices.length))]! : choices[0]!;
      game = imagine(game, pick.move, rng);
    }
    if (game.phase !== 'over') {
      cut++;
      continue;
    }

    grad.fill(0);
    const target = new Float64Array(4);
    for (const seat of game.winners) target[seat] = 1 / game.winners.length;
    for (let t = rows.length - 1; t >= 0; t--) {
      const row = rows[t]!;
      for (let s = 0; s < seats; s++) guess[s] = score(w, row, s * INPUTS, hidden, s * HIDDEN);
      softmax(guess, seats);
      for (let s = 0; s < seats; s++) {
        backward(w, row, s * INPUTS, hidden.subarray(s * HIDDEN), 0, (guess[s]! - target[s]!) / rows.length, grad);
      }
      if (seats === 2 && t === rows.length >> 1) {
        for (const seat of game.winners) loss -= Math.log(Math.max(1e-6, guess[seat]!)) / game.winners.length;
        seen++;
      }
      for (let s = 0; s < seats; s++) target[s] = (1 - LAMBDA) * (thoughts[t]?.[s] ?? guess[s]!) + LAMBDA * target[s]!;
    }
    const step = Atomics.add(count, 0, 1) + 1;
    const done = 1 - Math.max(0, ends - Date.now()) / millis;
    const size = rate * (0.05 + 0.95 * 0.5 * (1 + Math.cos(Math.PI * done)));
    const warm1 = 1 - 0.9 ** Math.min(step, 1000);
    const warm2 = 1 - 0.999 ** Math.min(step, 100000);
    for (let i = 0; i < WEIGHTS; i++) {
      const g = grad[i]!;
      m[i] = 0.9 * m[i]! + 0.1 * g;
      v[i] = 0.999 * v[i]! + 0.001 * g * g;
      w[i]! -= (size * (m[i]! / warm1)) / (Math.sqrt(v[i]! / warm2) + 1e-8);
    }
    games++;
    if (seats === 2) {
      turns += rows.length;
      pairs++;
      if (game.winners.includes(0)) firstWins += 1 / game.winners.length;
    }
    if (Date.now() - said > 5000) {
      parentPort!.postMessage({ games, turns, loss, seen, firstWins, pairs, cut });
      games = turns = loss = seen = firstWins = pairs = cut = 0;
      said = Date.now();
    }
  }
}

if (!isMainThread) {
  practice(workerData.shared, workerData.thread, workerData.plan);
} else {
  const { values } = parseArgs({
    options: {
      minutes: { type: 'string', default: '3' },
      threads: { type: 'string', default: '6' },
      fresh: { type: 'boolean', default: false },
      search: { type: 'string', default: '0' },
      rate: { type: 'string', default: '0.002' },
    },
  });
  const file = new URL('../src/ai/weights.data.ts', import.meta.url);
  const bytes = WEIGHTS * 4;
  const shared: Shared = {
    weights: new SharedArrayBuffer(bytes), first: new SharedArrayBuffer(bytes),
    second: new SharedArrayBuffer(bytes), steps: new SharedArrayBuffer(4),
  };
  const w = new Float32Array(shared.weights);
  const known = !values.fresh && existsSync(file) ? loadWeights() : null;
  if (known?.length === WEIGHTS) w.set(known);
  else {
    const rng = new Rng(20261223);
    for (let i = 0; i < WEIGHTS; i++) w[i] = rng.normal() * (i < INPUTS * HIDDEN ? Math.sqrt(1 / INPUTS) : 0.05);
  }
  const millis = Number(values.minutes) * 60_000;
  const start = Date.now();
  const plan: Plan = { ends: start + millis, millis, rounds: Number(values.search), rate: Number(values.rate) };
  let total = 0;
  const sums = { games: 0, turns: 0, loss: 0, seen: 0, firstWins: 0, pairs: 0, cut: 0 };
  const show = setInterval(() => {
    total += sums.games;
    console.log(
      `${((Date.now() - start) / 60000).toFixed(1)} min  ${total} games  turns per 2 seat game ${(sums.turns / sums.pairs).toFixed(1)}`
      + `  mid game loss ${(sums.loss / sums.seen).toFixed(4)}  first seat wins ${((100 * sums.firstWins) / sums.pairs).toFixed(1)}%  cut ${sums.cut}`,
    );
    for (const key of Object.keys(sums) as (keyof typeof sums)[]) sums[key] = 0;
  }, 20_000);
  await Promise.all(Array.from({ length: Number(values.threads) }, (_, thread) => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { shared, thread, plan } });
    worker.on('message', (part) => {
      for (const key of Object.keys(sums) as (keyof typeof sums)[]) sums[key] += part[key];
    });
    worker.on('error', fail);
    worker.on('exit', () => done());
  })));
  clearInterval(show);
  if (!w.every(Number.isFinite)) throw new Error('training blew up, the old weights were kept');
  writeFileSync(file, `/** Learned by tools/train.ts. Do not edit by hand. */\nexport const DATA =\n  '${packWeights(w)}';\n`);
  console.log('saved');
}
