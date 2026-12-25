import { legalMoves, redeal, step, type Game } from '../engine/game.ts';
import { BACK, MAKE, MAKE_RESERVED, PASS, RESERVE, RESERVE_TOP, WELCOME } from '../engine/moves.ts';
import type { Rng } from '../engine/rng.ts';
import { judge } from './net.ts';
import { imagine, type Choice } from './policy.ts';

/**
 * Monte Carlo tree search for a game with open boards and hidden draws.
 *
 * Every round deals the hidden draws again, so the tree learns what is good on average and
 * never what happens to lie on a deck or face down on a rival's board. The network replaces random playouts: a new
 * position is worth what it is worth after the best reply. With 2 to 4 rivals each seat
 * simply wants its own chance to be high, so whole rows of chances are passed up the tree.
 */
export interface Budget {
  readonly rounds: number;
  /** Stops early on a slow computer. */
  readonly millis: number;
  /** How hard to look at moves that seem worse. */
  readonly curiosity?: number;
  /** How much worse a move must seem before it is mostly ignored. */
  readonly doubt?: number;
  /** Starts with one of these moves, and leaves the others out. */
  readonly among?: readonly number[];
}

export interface Thought {
  readonly move: number;
  /** Chance to win for each seat, before the move. In a search it is an average, with the moves that were only tried. */
  readonly win: readonly number[];
  /** Every legal move, best first, with the chance to win of the seat that moves. */
  readonly ranked: readonly Choice[];
}

interface Edge {
  /** The network's first guess for the seat that moves, and its pull on the search. */
  readonly guess: number;
  readonly pull: number;
  /** Rounds in which this move was possible, and in which it was tried. */
  seen: number;
  visits: number;
  total: number;
  next: Node | null;
}
type Node = Map<number, Edge>;

/** Names a move by what it takes, not where it lies, so it stays the same after a new deal. */
function nameOf(game: Game, move: number): number {
  if (move >= RESERVE && move < RESERVE_TOP) return 1000 + game.table[move - RESERVE]!;
  if (move >= MAKE && move < MAKE_RESERVED) return 2000 + game.table[move - MAKE]!;
  if (move >= MAKE_RESERVED && move < BACK) return 2000 + game.players[game.seat]!.reserved[move - MAKE_RESERVED]!;
  if (move >= WELCOME && move < PASS) return 3000 + game.collectors[move - WELCOME]!;
  return move;
}

export function search(game: Game, w: Float32Array, rng: Rng, { rounds, millis, curiosity = 1.1, doubt = 0.05, among = legalMoves(game) }: Budget): Thought {
  const seats = game.players.length;
  const root: Node = new Map();
  const win = new Float64Array(seats);
  const value = new Float64Array(4);
  const reply = new Float64Array(4);
  const path: Edge[] = [];
  const movers: number[] = [];
  const ends = performance.now() + millis;
  let done = 0;

  while (done < rounds && (done % 16 > 0 || done === 0 || performance.now() < ends)) {
    const now = redeal(game, game.seat, Math.floor(rng.next() * 4294967296));
    path.length = movers.length = 0;
    let node = root;
    for (;;) {
      if (now.phase === 'over') {
        judge(now, w, value);
        break;
      }
      const seat = now.seat;
      const fresh = node.size === 0;
      const moves = node === root ? among : legalMoves(now);
      const edges: Edge[] = [];
      let pulls = 0;
      let top = -1;
      for (const move of moves) {
        const name = nameOf(now, move);
        let edge = node.get(name);
        if (!edge) {
          judge(imagine(now, move, rng), w, reply);
          const guess = reply[seat]!;
          edge = { guess, pull: Math.exp(guess / doubt), seen: 0, visits: 0, total: 0, next: null };
          node.set(name, edge);
          if (fresh && guess > top) {
            top = guess;
            value.set(reply);
          }
        }
        edges.push(edge);
        pulls += edge.pull;
      }
      if (fresh) break;

      let best = 0;
      let bestScore = -Infinity;
      for (let i = 0; i < edges.length; i++) {
        const { guess, pull, seen, visits, total } = edges[i]!;
        edges[i]!.seen = seen + 1;
        const score = (guess + total) / (1 + visits) + (curiosity * (pull / pulls) * Math.sqrt(seen + 1)) / (1 + visits);
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      }
      const edge = edges[best]!;
      path.push(edge);
      movers.push(seat);
      step(now, moves[best]!);
      node = edge.next ??= new Map();
    }
    for (let i = 0; i < path.length; i++) {
      path[i]!.visits++;
      path[i]!.total += value[movers[i]!]!;
    }
    for (let i = 0; i < seats; i++) win[i]! += value[i]!;
    done++;
  }

  const found = among.map((move) => {
    const { guess, total, visits } = root.get(nameOf(game, move))!;
    return { move, visits, win: (guess + total) / (1 + visits) };
  });
  // Rarely tried moves only have a guess behind them. Among the rest the best chance wins, so a sure win is not delayed.
  const enough = Math.max(...found.map(({ visits }) => visits)) / 2;
  const ranked = found
    .sort((a, b) => Number(b.visits >= enough) - Number(a.visits >= enough) || b.win - a.win)
    .map(({ move, win }) => ({ move, win }));
  return { move: ranked[0]!.move, win: Array.from(win, (sum) => sum / done), ranked };
}
