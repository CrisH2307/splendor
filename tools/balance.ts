/**
 * Seats the trained network in every chair, plays many games and reports how fair and how
 * lively the game is, and how far the network's chances to win can be trusted.
 *
 *   node tools/balance.ts [--games 2000] [--seats 2] [--threads 4]
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { judge } from '../src/ai/net.ts';
import { rank, slipping } from '../src/ai/policy.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { COLLECTORS } from '../src/engine/collectors.ts';
import { GLAZES, SKETCHES, TIERS } from '../src/engine/content.ts';
import { DECK } from '../src/engine/deck.ts';
import { EMPTY, newGame, step, type Game, type GameEvent } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';
import { margin, share } from './pool.ts';

const TURN_LIMIT = 600;
/** With this little randomness the network sometimes picks between near equals, as people do. */
const SLIP = 0.01;

interface Job { readonly seats: number; readonly games: number; readonly first: number }

/** Every number is a sum over games, so that the reports of all threads can be added up. */
interface Report {
  games: number;
  unfinished: number;
  turns: number;
  seatWins: number[];
  shared: number;
  /** Games with a clear leader halfway, and how many of them that leader won. */
  halfway: number;
  halfwayWon: number;
  leadChanges: number;
  gap: number;
  /** Turns by what was done: three different dabs, two alike, fewer because the jars were low, reserving, making. */
  deeds: number[];
  backs: number;
  /** Renown of the winner from pots and from collectors. */
  sources: number[];
  winnerPots: number[];
  winnerGlazes: number[];
  /** Per price: turns on the table, pots made, pots made by the winner. */
  shown: number[];
  made: number[];
  madeByWinner: number[];
  offered: number[];
  visited: number[];
  /** Per tenth of the scale: how often the network gave a chance like that, their sum, and how often it came true. */
  told: number[];
  toldSum: number[];
  cameTrue: number[];
}

/** Every glaze has the same prices, only in other glazes. This numbers them through the tiers. */
const PRICES = DECK.map((glazes) => glazes[0]!.split(' '));
const priceOf = (sketch: number): number => {
  const { id, tier } = SKETCHES[sketch]!;
  const before = PRICES.slice(0, tier).reduce((sum, row) => sum + row.length, 0);
  return before + ((id - before * 5) % PRICES[tier]!.length);
};

const zeros = (n: number): number[] => Array<number>(n).fill(0);

function measure({ seats, games, first }: Job): Report {
  const w = loadWeights();
  const prices = PRICES.flat().length;
  const r: Report = {
    games: 0, unfinished: 0, turns: 0, seatWins: zeros(seats), shared: 0, halfway: 0, halfwayWon: 0, leadChanges: 0, gap: 0,
    deeds: zeros(5), backs: 0, sources: zeros(2), winnerPots: zeros(3), winnerGlazes: zeros(5),
    shown: zeros(prices), made: zeros(prices), madeByWinner: zeros(prices),
    offered: zeros(COLLECTORS.length), visited: zeros(COLLECTORS.length), told: zeros(10), toldSum: zeros(10), cameTrue: zeros(10),
  };
  for (let seed = first; seed < first + games; seed++) {
    const rng = new Rng(seed);
    const game: Game = newGame(seats, seed);
    const guests = [...game.collectors];
    /** Who has the most renown after each round, or -1. */
    const leads: number[] = [];
    const log: GameEvent[] = [];
    const told: number[][] = [];
    const win = new Float64Array(seats);
    while (game.phase !== 'over' && game.turn < TURN_LIMIT) {
      if (game.phase === 'act') {
        for (const id of game.table) if (id !== EMPTY) r.shown[priceOf(id)]!++;
        judge(game, w, win);
        told.push(Array.from(win));
        if (game.seat === 0 && game.turn > 0) {
          const order = game.players.map(({ renown }, seat) => ({ seat, renown })).sort((a, b) => b.renown - a.renown);
          leads.push(order[0]!.renown > order[1]!.renown ? order[0]!.seat : -1);
        }
      }
      step(game, slipping(rank(game, w, rng), SLIP, rng), log);
    }
    if (game.phase !== 'over') {
      r.unfinished++;
      continue;
    }
    for (const e of log) {
      if (e.t === 'take') r.deeds[e.glazes.length === 3 ? 0 : e.glazes[0] === e.glazes[1] ? 1 : 2]!++;
      else if (e.t === 'reserve') r.deeds[3]!++;
      else if (e.t === 'make') r.deeds[4]!++;
      else if (e.t === 'back') r.backs++;
    }
    const { winners, players } = game;
    r.games++;
    r.turns += game.turn + 1;
    if (winners.length > 1) r.shared++;
    for (const seat of winners) r.seatWins[seat]! += 1 / winners.length;
    for (const row of told) {
      row.forEach((chance, seat) => {
        const tenth = Math.min(9, Math.floor(chance * 10));
        r.told[tenth]!++;
        r.toldSum[tenth]! += chance;
        if (winners.includes(seat)) r.cameTrue[tenth]! += 1 / winners.length;
      });
    }
    for (const id of guests) r.offered[id]!++;
    const middle = leads[leads.length >> 1] ?? -1;
    if (middle >= 0) {
      r.halfway++;
      if (winners.includes(middle)) r.halfwayWon += 1 / winners.length;
    }
    const clear = leads.filter((seat) => seat >= 0);
    r.leadChanges += clear.filter((seat, i) => i > 0 && seat !== clear[i - 1]).length;
    const renowns = players.map((p) => p.renown).sort((a, b) => b - a);
    r.gap += renowns[0]! - renowns[1]!;
    players.forEach((player, seat) => {
      for (const id of player.visits) r.visited[id]!++;
      for (const id of player.pots) {
        r.made[priceOf(id)]!++;
        if (seat === winners[0]) r.madeByWinner[priceOf(id)]!++;
      }
    });
    const best = players[winners[0]!]!;
    r.sources[1]! += best.visits.reduce((sum, id) => sum + COLLECTORS[id]!.renown, 0);
    for (const id of best.pots) {
      const { glaze, tier, renown } = SKETCHES[id]!;
      r.sources[0]! += renown;
      r.winnerPots[tier]!++;
      r.winnerGlazes[glaze]!++;
    }
  }
  return r;
}

function combine(parts: readonly Report[]): Report {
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
  console.log(`${seats} seats, ${r.games} games, ${r.unfinished} unfinished, ${r.shared} shared wins`);
  console.log(`seats     ${r.seatWins.map((n) => pc(n / r.games)).join('  ')}  (+-${pc(margin(1 / seats, r.games))})`);
  console.log(`length    ${(r.turns / r.games / seats).toFixed(1)} turns per potter`);
  console.log(`drama     the leader halfway wins ${pc(r.halfwayWon / r.halfway)}, the lead changes ${each(r.leadChanges)} times, won by ${each(r.gap)}`);
  console.log(`turns     ${spread(['three different', 'two alike', 'fewer', 'reserve', 'make'], r.deeds)}, ${each(r.backs)} dabs given back in a game`);
  console.log(`winner    renown from pots ${each(r.sources[0]!)}, from collectors ${each(r.sources[1]!)}`);
  console.log(`          ${TIERS.map((name, t) => `${name} ${each(r.winnerPots[t]!)}`).join('  ')}`);
  console.log(`          ${spread(GLAZES, r.winnerGlazes)}`);
  const trust = r.told.map((n, i) => `${pc(r.toldSum[i]! / n)} came true ${pc(r.cameTrue[i]! / n)}`);
  console.log(`chances   ${trust.slice(0, 5).join(', ')}`);
  console.log(`          ${trust.slice(5).join(', ')}`);
  console.log('sketches  renown and price, pots made per 100 turns on the table, share of them made by the winner');
  PRICES.flat().forEach((price, p) => {
    const [renown, cost] = price.split(':');
    console.log(`          ${renown}  ${[...cost!].filter((n) => n !== '0').sort().reverse().join(' ').padEnd(8)}  ${((100 * r.made[p]!) / r.shown[p]!).toFixed(1).padStart(5)}   ${pc(r.madeByWinner[p]! / r.made[p]!)}`);
  });
  console.log('collectors, share of games in which someone pleased them');
  COLLECTORS.forEach(({ name }, i) => console.log(`          ${name.padEnd(20)} ${pc(r.visited[i]! / r.offered[i]!)}`));
}

if (!isMainThread) {
  parentPort!.postMessage(measure(workerData));
} else {
  const { values } = parseArgs({
    options: { games: { type: 'string', default: '2000' }, seats: { type: 'string', default: '2' }, threads: { type: 'string', default: '4' } },
  });
  const [seats, games, threads] = [Number(values.seats), Number(values.games), Number(values.threads)];
  const jobs = Array.from({ length: threads }, (_, t): Job => ({ seats, games: Math.ceil(games / threads), first: 1_000_000 + t * 100_000 }));
  print(combine(await share<Job, Report>(import.meta.url, jobs)), seats);
}
