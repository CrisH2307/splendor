import { newGame, play, type Game } from '../engine/game.ts';
import { MOVE_COUNT } from '../engine/moves.ts';

/** A whole game: the seats, the seed and every move. Everything else can be worked out again. */
export interface GameRecord {
  readonly seats: number;
  readonly seed: number;
  readonly moves: readonly number[];
}

const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VERSION = '2';
const SEED_LENGTH = 6;

/** One character per move, safe inside a link. */
export function encode({ seats, seed, moves }: GameRecord): string {
  let rest = seed >>> 0;
  let head = '';
  for (let i = 0; i < SEED_LENGTH; i++) {
    head += SIGNS[rest % 64];
    rest = Math.floor(rest / 64);
  }
  return VERSION + seats + head + moves.map((m) => SIGNS[m]).join('');
}

/** Links come from strangers, so every move is checked by the rules before it is accepted. */
export function decode(code: string): GameRecord {
  const seats = Number(code[1]);
  if (code[0] !== VERSION || !(seats >= 2 && seats <= 4) || code.length > 4000) throw new Error('This is not a Goldseam game code');
  const values = [...code.slice(2)].map((sign) => SIGNS.indexOf(sign));
  if (values.length < SEED_LENGTH || values.includes(-1)) throw new Error('This game code is damaged');
  const seed = values.slice(0, SEED_LENGTH).reduceRight((sum, v) => sum * 64 + v, 0) >>> 0;
  const record = { seats, seed, moves: values.slice(SEED_LENGTH) };
  if (record.moves.some((m) => m >= MOVE_COUNT)) throw new Error('This game code is damaged');
  states(record);
  return record;
}

/** Every position of the game, from the deal to the last move. Throws if a move breaks the rules. */
export function states({ seats, seed, moves }: GameRecord): Game[] {
  const all = [newGame(seats, seed)];
  for (const move of moves) all.push(play(all.at(-1)!, move));
  return all;
}
