/**
 * Seats the trained network in every chair, plays many games and reports how fair and how
 * lively the game is, and how far the network's chances to win can be trusted.
 *
 *   node tools/balance.ts [--games 2000] [--seats 2] [--threads 4]
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { judge } from '../src/ai/net.ts';
import { rank } from '../src/ai/policy.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { COLLECTORS } from '../src/engine/collectors.ts';
import { FORMS, GLAZES, SKETCHES, TIERS } from '../src/engine/content.ts';
import { newGame, step, type Game, type GameEvent } from '../src/engine/game.ts';
import { PATTERNS, type Pattern } from '../src/engine/patterns.ts';
import { Rng } from '../src/engine/rng.ts';
import { margin, share } from './pool.ts';

const TURN_LIMIT = 500;
/** With this little randomness the network sometimes picks between near equals, as people do. */
const SLIP = 0.01;

export type Deck = readonly (readonly Pattern[])[];

export interface Job { seats: number; games: number; first: number; deck?: Deck }

export interface Report {
  games: number;
  unfinished: number;
  turns: number;
  openings: number;
  seatWins: number[];
  /** Games with a clear leader halfway through the openings, and how many of them that leader won. */
  halfway: number;
  halfwayWon: number;
  leadChanges: number;
  gap: number;
  gathers: number;
  pins: number;
  loads: number;
  rinses: number;
  /** Renown of the winner by source: pots, seams, collectors. */
  sources: number[];
  winnerPots: number[];
  winnerGlazes: number[];
  winnerForms: number[];
  /** Per price pattern, numbered through the tiers: turns on the table, loads, loads by the winner. */
  shown: number[];
  loaded: number[];
  loadedByWinner: number[];
  offered: number[];
  visited: number[];
  /** Per tenth of the scale: how often the network gave a chance like that, their sum, and how often it came true. */
  told: number[];
  toldSum: number[];
  cameTrue: number[];
}

/** The number of the price pattern a sketch was made from. */
export const patternOf = (sketch: number): number => Math.floor(sketch / 5);

/** Rewrites the prices of the running game. Only tools that search for a better deck do this. */
export function useDeck(deck: Deck): void {
  deck.flat().forEach(({ cost, renown }, p) => {
    for (let glaze = 0; glaze < 5; glaze++) {
      const sketch = SKETCHES.find((s) => patternOf(s.id) === p && s.glaze === glaze)!;
      Object.assign(sketch, { renown, cost: GLAZES.map((_, g) => cost[(g - glaze + 5) % 5]!) });
    }
  });
}

const zeros = (n: number): number[] => Array<number>(n).fill(0);

export function measure({ seats, games, first, deck }: Job): Report {
  if (deck) useDeck(deck);
  const w = loadWeights();
  const patterns = PATTERNS.flat().length;
  const r: Report = {
    games: 0, unfinished: 0, turns: 0, openings: 0, seatWins: zeros(seats), halfway: 0, halfwayWon: 0, leadChanges: 0, gap: 0,
    gathers: 0, pins: 0, loads: 0, rinses: 0, sources: zeros(3), winnerPots: zeros(3), winnerGlazes: zeros(5), winnerForms: zeros(5),
    shown: zeros(patterns), loaded: zeros(patterns), loadedByWinner: zeros(patterns),
    offered: zeros(COLLECTORS.length), visited: zeros(COLLECTORS.length), told: zeros(10), toldSum: zeros(10), cameTrue: zeros(10),
  };
  for (let seed = first; seed < first + games; seed++) {
    const rng = new Rng(seed);
    const game: Game = newGame(seats, seed);
    const guests = [...game.collectors];
    const leads: number[] = [];
    const log: GameEvent[] = [];
    const told: number[][] = [];
    const win = new Float64Array(seats);
    while (game.phase !== 'over' && game.turn < TURN_LIMIT) {
      for (const id of game.table) if (id >= 0) r.shown[patternOf(id)]!++;
      judge(game, w, win);
      told.push(Array.from(win));
      const ranked = rank(game, w, rng).map(({ move, win }) => ({ move, score: win - SLIP * Math.log(-Math.log(rng.next() || 0.5)) }));
      step(game, ranked.reduce((a, b) => (b.score > a.score ? b : a)).move, log);
      if (log.some((e) => e.t === 'open')) {
        const order = game.players.map((p, seat) => ({ seat, renown: p.renown })).sort((a, b) => b.renown - a.renown);
        leads.push(order[0]!.renown > order[1]!.renown ? order[0]!.seat : -1);
      }
      for (const e of log) {
        if (e.t === 'gather') r.gathers++;
        else if (e.t === 'pin') r.pins++;
        else if (e.t === 'load') r.loads++;
        else if (e.t === 'rinse') r.rinses++;
      }
      log.length = 0;
    }
    if (game.phase !== 'over') {
      r.unfinished++;
      continue;
    }
    r.games++;
    r.turns += game.turn + 1;
    r.openings += leads.length;
    r.seatWins[game.winner]!++;
    for (const row of told) {
      row.forEach((chance, seat) => {
        const tenth = Math.min(9, Math.floor(chance * 10));
        r.told[tenth]!++;
        r.toldSum[tenth]! += chance;
        if (seat === game.winner) r.cameTrue[tenth]!++;
      });
    }
    for (const id of guests) r.offered[id]!++;
    const middle = leads[Math.floor(leads.length / 2) - 1] ?? -1;
    if (middle >= 0) {
      r.halfway++;
      if (middle === game.winner) r.halfwayWon++;
    }
    const clear = leads.filter((seat) => seat >= 0);
    r.leadChanges += clear.filter((seat, i) => i > 0 && seat !== clear[i - 1]).length;
    const renowns = game.players.map((p) => p.renown).sort((a, b) => b - a);
    r.gap += renowns[0]! - renowns[1]!;
    game.players.forEach((player, seat) => {
      for (const id of player.visits) r.visited[id]!++;
      for (const id of player.pots) {
        r.loaded[patternOf(id)]!++;
        if (seat === game.winner) r.loadedByWinner[patternOf(id)]!++;
      }
    });
    const best = game.players[game.winner]!;
    r.sources[1]! += best.mended * game.rules.mend;
    r.sources[2]! += best.visits.reduce((sum, id) => sum + COLLECTORS[id]!.renown, 0);
    for (const id of best.pots) {
      const { glaze, form, tier, renown } = SKETCHES[id]!;
      r.sources[0]! += renown;
      r.winnerPots[tier]!++;
      r.winnerGlazes[glaze]!++;
      r.winnerForms[form]!++;
    }
  }
  return r;
}

export function combine(parts: readonly Report[]): Report {
  const add = (a: number | number[], b: number | number[]) =>
    Array.isArray(a) ? a.map((n, i) => n + (b as number[])[i]!) : a + (b as number);
  return parts.reduce((a, b) => Object.fromEntries(Object.entries(a).map(([key, value]) => [key, add(value, b[key as keyof Report])])) as unknown as Report);
}

function print(r: Report, seats: number): void {
  const each = (n: number) => (n / r.games).toFixed(1);
  const pc = (n: number) => `${(100 * n).toFixed(1)}%`;
  const spread = (names: readonly string[], counts: number[]) => {
    const all = counts.reduce((a, b) => a + b);
    return names.map((name, i) => `${name} ${pc(counts[i]! / all)}`).join('  ');
  };
  console.log(`${seats} seats, ${r.games} games, ${r.unfinished} unfinished`);
  console.log(`seats     ${r.seatWins.map((n) => pc(n / r.games)).join('  ')}  (+-${pc(margin(1 / seats, r.games))})`);
  console.log(`length    ${(r.turns / r.games / seats).toFixed(1)} turns per potter, ${each(r.openings)} openings`);
  console.log(`drama     the leader halfway wins ${pc(r.halfwayWon / r.halfway)}, the lead changes ${each(r.leadChanges)} times, won by ${each(r.gap)}`);
  console.log(`moves     ${spread(['gather', 'pin', 'load'], [r.gathers, r.pins, r.loads])}, ${each(r.rinses)} benches rinsed`);
  console.log(`winner    renown from pots ${each(r.sources[0]!)}, seams ${each(r.sources[1]!)}, collectors ${each(r.sources[2]!)}`);
  console.log(`          ${TIERS.map((name, t) => `${name} ${each(r.winnerPots[t]!)}`).join('  ')}`);
  console.log(`          ${spread(GLAZES, r.winnerGlazes)}`);
  console.log(`          ${spread(FORMS, r.winnerForms)}`);
  const trust = r.told.map((n, i) => `${pc(r.toldSum[i]! / n)} came true ${pc(r.cameTrue[i]! / n)}`);
  console.log(`chances   ${trust.slice(0, 5).join(', ')}`);
  console.log(`          ${trust.slice(5).join(', ')}`);
  console.log('sketches  renown and price, loads per 100 turns on the table, share of its loads made by the winner');
  PATTERNS.flat().forEach(({ renown, cost }, p) => {
    console.log(`          ${renown}  ${cost.join(' ')}   ${((100 * r.loaded[p]!) / r.shown[p]!).toFixed(1).padStart(5)}   ${pc(r.loadedByWinner[p]! / r.loaded[p]!)}`);
  });
  console.log('collectors, share of games in which someone pleased them');
  COLLECTORS.forEach(({ name, renown }, i) => console.log(`          ${renown}  ${name.padEnd(20)} ${pc(r.visited[i]! / r.offered[i]!)}`));
}

export const jobs = (seats: number, games: number, threads: number, deck?: Deck): Job[] =>
  Array.from({ length: threads }, (_, t) => ({ seats, games: Math.ceil(games / threads), first: 1_000_000 + t * 100_000, deck }));

if (!isMainThread) {
  parentPort!.postMessage(measure(workerData));
} else if (import.meta.main) {
  const { values } = parseArgs({
    options: { games: { type: 'string', default: '2000' }, seats: { type: 'string', default: '2' }, threads: { type: 'string', default: '4' } },
  });
  const seats = Number(values.seats);
  print(combine(await share<Job, Report>(import.meta.url, jobs(seats, Number(values.games), Number(values.threads)))), seats);
}

