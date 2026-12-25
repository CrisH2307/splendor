import { glazesOf, legalMoves, type Game } from '../engine/game.ts';
import { RESERVE } from '../engine/moves.ts';

/** Dabs chosen for this turn, one glaze number each. They are not in the engine until the take is made. */
export type Hand = readonly number[];

const takes = (game: Game): number[] => legalMoves(game).filter((move) => move < RESERVE);

const count = (glazes: Hand, glaze: number): number => glazes.filter((g) => g === glaze).length;

/** Whether every dab of `part` is also in `whole`. */
const within = (part: Hand, whole: Hand): boolean => part.every((g) => count(part, g) <= count(whole, g));

/** Whether one more dab of this glaze still leads to a legal take. */
export const mayAdd = (game: Game, hand: Hand, glaze: number): boolean =>
  takes(game).some((move) => within([...hand, glaze], glazesOf(game, move)));

/** The take that these dabs make exactly, or undefined while the hand is not a whole take. */
export const moveOf = (game: Game, hand: Hand): number | undefined =>
  takes(game).find((move) => {
    const glazes = glazesOf(game, move);
    return glazes.length === hand.length && within(hand, glazes);
  });

/** Why a jar is closed for this hand, in words a person can read. */
export function whyNot(game: Game, hand: Hand, glaze: number): string {
  if (game.jars[glaze] === 0) return 'This jar is empty.';
  if (hand.length >= 3) return 'Three is the most.';
  if (hand.length === 2 && hand[0] === hand[1]) return 'Two of one is the most.';
  if (hand.length === 1) return 'Two of one need four in the jar.';
  return moveOf(game, hand) === undefined ? 'Three must be different glazes.' : 'You have one of each glaze that is left.';
}
