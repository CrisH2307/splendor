import { DECK } from './deck.ts';

export const GLAZES = ['celadon', 'cobalt', 'oxblood', 'tenmoku', 'shino'] as const;
export const FORMS = ['bowl', 'vase', 'jar', 'teapot', 'plate'] as const;
export const TIERS = ['earthenware', 'stoneware', 'porcelain'] as const;

/** Gold sits after the five glazes in every list of dabs. */
export const GOLD = 5;

/** A pot a potter may make. */
export interface Sketch {
  readonly id: number;
  readonly tier: number;
  readonly glaze: number;
  /** Only the look of the pot depends on it. */
  readonly form: number;
  readonly renown: number;
  readonly cost: readonly number[];
}

export const SKETCHES: readonly Sketch[] = DECK.flatMap((glazes, tier) =>
  glazes.flatMap((line, glaze) =>
    line.split(' ').map((sketch, i) => {
      const [renown, price] = sketch.split(':');
      return { tier, glaze, form: (i + glaze) % 5, renown: Number(renown), cost: [...price!].map(Number) };
    }),
  ),
).map((sketch, id) => ({ id, ...sketch }));

export interface Collector {
  readonly id: number;
  readonly name: string;
  /** Pots wanted, by glaze. */
  readonly wants: readonly number[];
  readonly renown: number;
}
