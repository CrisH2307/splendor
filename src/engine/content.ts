import { PATTERNS } from './patterns.ts';

export const GLAZES = ['celadon', 'cobalt', 'oxblood', 'tenmoku', 'shino'] as const;
export const FORMS = ['bowl', 'vase', 'jar', 'teapot', 'plate'] as const;
export const TIERS = ['earthenware', 'stoneware', 'porcelain'] as const;

/** Gold sits after the five glazes in every list of dabs. */
export const GOLD = 5;

/** A pot a potter may make. Once fired it is a pot. */
export interface Sketch {
  readonly id: number;
  readonly tier: number;
  readonly glaze: number;
  readonly form: number;
  readonly renown: number;
  readonly cost: readonly number[];
}

/**
 * Each cost pattern is written relative to the sketch's own glaze and then turned
 * through all five glazes, so no glaze can be cheaper or more useful than another.
 * Forms follow a Latin square: inside a tier every glaze meets every form, and no
 * form is tied to one price.
 */
export const SKETCHES: readonly Sketch[] = PATTERNS.flatMap((patterns, tier) =>
  patterns.flatMap((pattern, p) =>
    GLAZES.map((_, glaze) => ({
      tier,
      glaze,
      form: (p + glaze) % 5,
      renown: pattern.renown,
      cost: GLAZES.map((__, c) => pattern.cost[(c - glaze + 5) % 5]!),
    })),
  ),
).map((sketch, id) => ({ id, ...sketch }));

export interface Collector {
  readonly id: number;
  readonly name: string;
  /** Pots wanted by glaze, pots wanted by form, and mended pots wanted. */
  readonly glazes: readonly number[];
  readonly forms: readonly number[];
  readonly mended: number;
  readonly renown: number;
}
