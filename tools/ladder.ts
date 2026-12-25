/**
 * Do quick games fit the person who plays? Players of different strength go up and down the ladder, as on the page.
 *
 *   node tools/ladder.ts [--careers 60] [--games 30] [--threads 5] [simple journeyman ...]
 */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { newGame, step } from '../src/engine/game.ts';
import { Rng } from '../src/engine/rng.ts';
import { FIRST, LADDER, climb } from '../src/session/ladder.ts';
import { PERSON, type Seat } from '../src/session/session.ts';
import { player } from './players.ts';
import { margin, share } from './pool.ts';

interface Job { name: string; first: number; careers: number; games: number }
/** Wins by the number of the game in a career, and games by the rung they were played on. */
interface Report { wins: number[]; stood: number[] }

function live({ name, first, careers, games }: Job): Report {
  const me = player(name);
  const report = { wins: Array<number>(games).fill(0), stood: LADDER.map(() => 0) };
  for (let career = first; career < first + careers; career++) {
    for (let at = 0, rung = FIRST; at < games; at++) {
      const seats: Seat[] = [PERSON, ...LADDER[rung]!.map((level) => ({ kind: 'computer' as const, level, name: level }))];
      const table = [me, ...LADDER[rung]!.map(player)];
      const rng = new Rng(career * 1000 + at);
      const game = newGame(seats.length, career * 1000 + at);
      while (game.phase !== 'over') step(game, table[game.seat]!(game, rng));
      if (game.winners.includes(0)) report.wins[at]!++;
      report.stood[rung]!++;
      rung = climb(rung, seats, game.winners)!;
    }
  }
  return report;
}

if (!isMainThread) {
  parentPort!.postMessage(live(workerData));
} else {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { careers: { type: 'string', default: '60' }, games: { type: 'string', default: '30' }, threads: { type: 'string', default: '5' } },
  });
  const [careers, games, threads] = [Math.ceil(Number(values.careers) / Number(values.threads)), Number(values.games), Number(values.threads)];
  for (const name of positionals.length > 0 ? positionals : ['simple', 'apprentice', 'net:0.05', 'journeyman']) {
    const parts = await share<Job, Report>(import.meta.url, Array.from({ length: threads }, (_, t) => ({ name, careers, games, first: 5000 + t * 1000 })));
    const wins = Array.from({ length: games }, (_, at) => parts.reduce((sum, part) => sum + part.wins[at]!, 0));
    const stood = LADDER.map((_, rung) => parts.reduce((sum, part) => sum + part.stood[rung]!, 0));
    const all = careers * threads;
    const of = (from: number, to: number) => {
      const won = wins.slice(from, to).reduce((a, b) => a + b, 0) / (all * (to - from));
      return `${(100 * won).toFixed(1)}% (+-${(100 * margin(won, all * (to - from))).toFixed(1)})`;
    };
    console.log(`${name.padEnd(11)} wins game 1 ${of(0, 1)}, games 2 to 10 ${of(1, 10)}, ${games > 10 ? `later ${of(10, games)}, ` : ''}on the rungs ${stood.map((n) => `${Math.round((100 * n) / (all * games))}%`).join(' ')}`);
  }
}
