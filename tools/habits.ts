/**
 * What is a habit worth? One master with a habit plays against masters without. With `--simple` it is the
 * simple player with a habit against apprentices.
 *
 *   node tools/habits.ts [--simple] [--seats 3] [--games 3000] [--threads 5] [--only reserves]
 *
 * Every deal is played once from each seat, so luck of the deal and of the seat cancels out. After that it
 * counts what each level does in games among its equals.
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { consider, type Level } from '../src/ai/levels.ts';
import { search } from '../src/ai/search.ts';
import { simpleMove } from '../src/ai/simple.ts';
import { loadWeights } from '../src/ai/weights.ts';
import { SKETCHES } from '../src/engine/content.ts';
import { clone, held, legalMoves, newGame, shortfall, step, type Game, type GameEvent } from '../src/engine/game.ts';
import { BACK, MAKE, MAKE_RESERVED, PAIR, RESERVE } from '../src/engine/moves.ts';
import { Rng } from '../src/engine/rng.ts';
import { margin, share } from './pool.ts';

interface Habit {
  /** Moves this potter would make. If none of them is possible, every legal move is. */
  may?(game: Game, move: number): boolean;
  /** The game as this potter sees it. */
  sees?(game: Game): Game;
}

const isTake = (move: number): boolean => move < RESERVE;
const isPair = (move: number): boolean => move >= PAIR && move < RESERVE;
const isReserve = (move: number): boolean => move >= RESERVE && move < MAKE;
const isMake = (move: number): boolean => move >= MAKE && move < BACK;
const sketchOf = (game: Game, move: number) => SKETCHES[move < MAKE_RESERVED ? game.table[move - MAKE]! : game.players[game.seat]!.reserved[move - MAKE_RESERVED]!]!;
const takesGold = (game: Game, move: number): boolean => isMake(move) && shortfall(game.players[game.seat]!, sketchOf(game, move).id) > 0;
/** Does it whenever it can. */
const always = (is: (move: number) => boolean): Habit => ({ may: (game, move) => is(move) || !legalMoves(game).some(is) });

/** Makes nothing below this renown as long as three more dabs fit on the bench. */
const waitsFor = (renown: number): Habit => ({
  may: (game, move) => !isMake(move) || sketchOf(game, move).renown >= renown || held(game.players[game.seat]!) > game.rules.bench - 3,
});

/** What the rivals hold and what they reserved is not there. */
function alone(game: Game): Game {
  const seen = clone(game);
  for (const [seat, player] of seen.players.entries()) if (seat !== seen.seat) Object.assign(player, { dabs: [0, 0, 0, 0, 0, 0], reserved: [], unseen: [] });
  return seen;
}

const HABITS: Record<string, Habit> = {
  'plays as always': {},
  'makes a pot whenever it can': always(isMake),
  'waits for 1 renown': waitsFor(1),
  'waits for 2 renown': waitsFor(2),
  'waits for 3 renown': waitsFor(3),
  'never makes earthenware': { may: (game, move) => !isMake(move) || sketchOf(game, move).tier > 0 },
  'never makes stoneware': { may: (game, move) => !isMake(move) || sketchOf(game, move).tier !== 1 },
  'never makes porcelain': { may: (game, move) => !isMake(move) || sketchOf(game, move).tier < 2 },
  'never reserves': { may: (_, move) => !isReserve(move) },
  'reserves whenever it can': always(isReserve),
  'never pays with gold': { may: (game, move) => !takesGold(game, move) },
  'never takes two alike': { may: (_, move) => !isPair(move) },
  'takes two alike whenever it can': { may: (game, move) => !isTake(move) || isPair(move) || !legalMoves(game).some(isPair) },
  'does not see what rivals hold': { sees: alone },
  'does not see the collectors': { sees: (game) => ({ ...clone(game), collectors: [] }) },
};

const COUNTED = ['games', 'wins', 'turns', 'takes', 'pairs', 'reserves', 'backs', 'pots', 'golden', 'earthenware', 'stoneware', 'porcelain', 'visits', 'renown'] as const;
type Tally = Record<(typeof COUNTED)[number], number>;
interface Job { habit?: string; simple?: boolean; level: Level; seats: number; first: number; deals: number }

/** The hero sits in every seat once per deal. Without a habit everybody is a hero. */
function meet({ habit, simple, level, seats, first, deals }: Job): Tally {
  const w = loadWeights();
  const { may, sees } = HABITS[habit ?? 'plays as always']!;
  const tally = Object.fromEntries(COUNTED.map((key) => [key, 0])) as Tally;
  const decide = (game: Game, rng: Rng): number => {
    // Giving back and choosing a collector are not a matter of habit.
    const seen = (game.phase === 'act' && sees?.(game)) || game;
    const moves = legalMoves(seen);
    const among = may && game.phase === 'act' ? moves.filter((move) => may(game, move)) : moves;
    const open = among.length > 0 ? among : moves;
    // The same thinking as in `consider(game, 'master')`.
    return simple ? simpleMove(seen, rng, open) : search(seen, w, rng, { rounds: 24, millis: 500, among: open }).move;
  };
  for (let deal = first; deal < first + deals; deal++) {
    for (let hero = 0; hero < (habit ? seats : 1); hero++) {
      const rng = new Rng(deal * 8 + hero);
      const game = newGame(seats, deal);
      const counts = (seat: number): boolean => !habit || seat === hero;
      while (game.phase !== 'over' && game.turn < 600) {
        const { seat, phase } = game;
        const log: GameEvent[] = [];
        step(game, habit && seat === hero ? decide(game, rng) : consider(game, level, w, rng).move, log);
        if (!counts(seat)) continue;
        if (phase === 'act') tally.turns++;
        for (const event of log) {
          if (event.t === 'take') { tally.takes++; if (event.glazes.length === 2 && event.glazes[0] === event.glazes[1]) tally.pairs++; }
          if (event.t === 'reserve') tally.reserves++;
          if (event.t === 'back') tally.backs++;
        }
      }
      game.players.forEach((player, seat) => {
        if (!counts(seat)) return;
        tally.games++;
        if (game.winners.includes(seat)) tally.wins += 1 / game.winners.length;
        tally.pots += player.pots.length;
        tally.golden += player.seams.filter((gold) => gold > 0).length;
        for (const id of player.pots) tally[(['earthenware', 'stoneware', 'porcelain'] as const)[SKETCHES[id]!.tier]!]++;
        tally.visits += player.visits.length;
        tally.renown += player.renown;
      });
    }
  }
  return tally;
}

if (!isMainThread) {
  parentPort!.postMessage(meet(workerData));
} else {
  const { values } = parseArgs({
    options: {
      simple: { type: 'boolean', default: false }, seats: { type: 'string', default: '3' }, games: { type: 'string', default: '3000' },
      threads: { type: 'string', default: '5' }, only: { type: 'string', default: '' },
    },
  });
  const [seats, games, threads] = [Number(values.seats), Number(values.games), Number(values.threads)];
  const run = async (job: Pick<Job, 'habit' | 'level' | 'simple'>): Promise<Tally> => {
    const deals = Math.ceil(games / seats / threads);
    const parts = await share<Job, Tally>(import.meta.url, Array.from({ length: threads }, (_, t) => ({ ...job, seats, deals, first: 700000 + t * 10000 })));
    return Object.fromEntries(COUNTED.map((key) => [key, parts.reduce((sum, part) => sum + part[key], 0)])) as Tally;
  };
  const each = (tally: Tally): string => {
    const per = (n: number, of: number, digits = 1) => (n / of).toFixed(digits).padStart(5);
    return `turns ${per(tally.turns, tally.games)}  takes ${per(tally.takes, tally.games)}, two alike ${per(tally.pairs, tally.games)}  reserves ${per(tally.reserves, tally.games)}  gives back ${per(tally.backs, tally.games)}  `
      + `pots ${per(tally.pots, tally.games)} = ${per(tally.earthenware, tally.games)} + ${per(tally.stoneware, tally.games)} + ${per(tally.porcelain, tally.games)}, with gold ${per(tally.golden, tally.games)}  `
      + `visits ${per(tally.visits, tally.games, 2)}  renown ${per(tally.renown, tally.games)}`;
  };
  const hero = values.simple ? { simple: true, level: 'apprentice' as const } : { level: 'master' as const };
  console.log(`${values.simple ? 'The simple player' : 'A master'} with a habit against ${seats - 1} times ${hero.level}. Even would be ${(100 / seats).toFixed(1)}%.`);
  for (const habit of Object.keys(HABITS)) {
    // The simple player never looks at rivals or collectors.
    if (!habit.includes(values.only) || (values.simple && HABITS[habit]!.sees)) continue;
    const tally = await run({ habit, ...hero });
    const won = tally.wins / tally.games;
    console.log(`${habit.padEnd(31)} wins ${(100 * won).toFixed(1).padStart(5)}% (+-${(100 * margin(won, tally.games)).toFixed(1)})  ${each(tally)}`);
  }
  if (!values.simple && !values.only) console.log('Among equals, per potter and game:');
  for (const level of values.simple || values.only ? [] : ['apprentice', 'journeyman', 'master'] as const) console.log(`${level.padEnd(31)} ${each(await run({ level }))}`);
}
