/**
 * What is a habit worth? One master with a habit plays against masters without. With `--simple` it is the
 * simple player with a habit against apprentices.
 *
 *   node tools/habits.ts [--simple] [--seats 3] [--games 3000] [--threads 5] [--only pins]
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
import { GOLD, SKETCHES } from '../src/engine/content.ts';
import { clone, fits, kilnSize, legalMoves, newGame, shortfall, step, type Game, type GameEvent } from '../src/engine/game.ts';
import { LOAD, LOAD_PINNED, PIN, RINSE } from '../src/engine/moves.ts';
import { Rng } from '../src/engine/rng.ts';
import { margin, share } from './pool.ts';

interface Habit {
  /** Moves this potter would make. If none of them is possible, every legal move is. */
  may?(game: Game, move: number): boolean;
  /** The game as this potter sees it. */
  sees?(game: Game): Game;
}

const isPin = (move: number): boolean => move >= PIN && move < LOAD;
const isLoad = (move: number): boolean => move >= LOAD && move < RINSE;
const sketchOf = (game: Game, move: number) => SKETCHES[move < LOAD_PINNED ? game.table[move - LOAD]! : game.players[game.seat]!.pins[move - LOAD_PINNED]!]!;
const mends = (game: Game, move: number): boolean => isLoad(move) && shortfall(game.players[game.seat]!, sketchOf(game, move).id) > 0;
const isWhole = (game: Game, move: number): boolean => isLoad(move) && !mends(game, move);
const holds = (game: Game): number => game.players[game.seat]!.dabs.reduce((a, b) => a + b);
const opens = (game: Game, move: number): boolean => isLoad(move) && game.kiln.length === kilnSize(game) - 1;
const most = (game: Game): number => Math.max(...game.jars.map((_, glaze) => fits(game, game.seat, glaze)));

/** Loads nothing below this renown as long as three more dabs fit on the bench. */
const waitsFor = (renown: number): Habit => ({
  may: (game, move) => !isLoad(move) || sketchOf(game, move).renown >= renown || holds(game) > game.rules.bench - 3,
});

/** The rivals' glaze goes back to the bag, and what they pinned is gone. */
function alone(game: Game): Game {
  const seen = clone(game);
  for (const [seat, player] of seen.players.entries()) {
    if (seat === seen.seat) continue;
    player.dabs.forEach((n, glaze) => { if (glaze === GOLD) seen.gold += n; else seen.bag[glaze]! += n; });
    player.dabs.fill(0);
    player.pins = [];
  }
  return seen;
}

const HABITS: Record<string, Habit> = {
  'plays as always': {},
  'waits for 1 renown': waitsFor(1),
  'waits for 2 renown': waitsFor(2),
  'waits for 3 renown': waitsFor(3),
  'never pins': { may: (_, move) => !isPin(move) },
  'pins whenever it can': { may: (game, move) => isPin(move) || !legalMoves(game).some(isPin) },
  'never pays with gold': { may: (game, move) => !mends(game, move) },
  'never mends earthenware': { may: (game, move) => !mends(game, move) || sketchOf(game, move).tier > 0 },
  'never makes porcelain': { may: (game, move) => !isLoad(move) || sketchOf(game, move).tier < 2 },
  'does not see what rivals hold': { sees: alone },
  'does not see the collectors': { sees: (game) => ({ ...clone(game), collectors: [] }) },
  'always takes the most glaze': { may: (game, move) => move >= PIN || fits(game, game.seat, move) === most(game) },
  'loads whenever it can': { may: (game, move) => isLoad(move) || !legalMoves(game).some(isLoad) },
  'loads whole whenever it can': { may: (game, move) => isWhole(game, move) || !legalMoves(game).some((other) => isWhole(game, other)) },
  'opens the kiln whenever it can': { may: (game, move) => opens(game, move) || !legalMoves(game).some((other) => opens(game, other)) },
  'leaves the opening to others': { may: (game, move) => !opens(game, move) },
};

const COUNTED = ['games', 'wins', 'turns', 'gathers', 'dabs', 'pins', 'pots', 'mended', 'porcelain', 'openings', 'visits', 'renown'] as const;
type Tally = Record<(typeof COUNTED)[number], number>;
interface Job { habit?: string; simple?: boolean; level: Level; seats: number; first: number; deals: number }

/** The hero sits in every seat once per deal. Without a habit everybody is a hero. */
function meet({ habit, simple, level, seats, first, deals }: Job): Tally {
  const w = loadWeights();
  const { may, sees } = HABITS[habit ?? 'plays as always']!;
  const tally = Object.fromEntries(COUNTED.map((key) => [key, 0])) as Tally;
  const decide = (game: Game, rng: Rng): number => {
    const seen = sees?.(game) ?? game;
    const moves = legalMoves(seen);
    const among = may ? moves.filter((move) => may(game, move)) : moves;
    const open = among.length > 0 ? among : moves;
    // The same thinking as in `consider(game, 'master')`.
    return simple ? simpleMove(seen, rng, open) : search(seen, w, rng, { rounds: 24, millis: 500, among: open }).move;
  };
  for (let deal = first; deal < first + deals; deal++) {
    for (let hero = 0; hero < (habit ? seats : 1); hero++) {
      const rng = new Rng(deal * 8 + hero);
      const game = newGame(seats, deal);
      const counts = (seat: number): boolean => !habit || seat === hero;
      while (game.phase !== 'over') {
        const { seat } = game;
        const log: GameEvent[] = [];
        step(game, habit && seat === hero ? decide(game, rng) : consider(game, level, w, rng).move, log);
        if (!counts(seat)) continue;
        tally.turns++;
        for (const event of log) {
          if (event.t === 'gather') { tally.gathers++; tally.dabs += event.count; }
          if (event.t === 'pin') tally.pins++;
          if (event.t === 'open') tally.openings++;
        }
      }
      game.players.forEach((player, seat) => {
        if (!counts(seat)) return;
        tally.games++;
        if (game.winner === seat) tally.wins++;
        tally.pots += player.pots.length;
        tally.mended += player.mended;
        tally.porcelain += player.pots.filter((id) => SKETCHES[id]!.tier === 2).length;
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
    return `turns ${per(tally.turns, tally.games)}  takes ${per(tally.gathers, tally.games)} of ${per(tally.dabs, tally.gathers, 2)} dabs  pins ${per(tally.pins, tally.games)}  `
      + `pots ${per(tally.pots, tally.games)}, mended ${per(tally.mended, tally.games)}, porcelain ${per(tally.porcelain, tally.games, 2)}  `
      + `opens ${per(tally.openings, tally.games)}  visits ${per(tally.visits, tally.games, 2)}  renown ${per(tally.renown, tally.games)}`;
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
