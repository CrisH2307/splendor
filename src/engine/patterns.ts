/**
 * Prices, written relative to the sketch's own glaze: cost[0] is its own glaze,
 * cost[1] the next glaze, and so on. Written by tools/forge.ts. Do not edit by hand.
 */
export interface Pattern {
  readonly renown: number;
  readonly cost: readonly [number, number, number, number, number];
}

export const PATTERNS: readonly (readonly Pattern[])[] = [
  [
    { renown: 0, cost: [0, 1, 1, 0, 1] },
    { renown: 0, cost: [0, 0, 1, 2, 0] },
    { renown: 0, cost: [1, 1, 0, 1, 1] },
    { renown: 0, cost: [0, 2, 0, 0, 2] },
    { renown: 0, cost: [0, 0, 0, 1, 2] },
    { renown: 0, cost: [0, 1, 2, 1, 0] },
    { renown: 0, cost: [2, 0, 1, 0, 1] },
    { renown: 0, cost: [0, 0, 3, 0, 0] },
    { renown: 1, cost: [0, 3, 0, 2, 0] },
    { renown: 1, cost: [0, 1, 2, 0, 2] },
  ],
  [
    { renown: 1, cost: [0, 2, 1, 0, 3] },
    { renown: 2, cost: [2, 0, 0, 4, 1] },
    { renown: 2, cost: [0, 0, 3, 3, 1] },
    { renown: 2, cost: [1, 4, 0, 2, 0] },
    { renown: 3, cost: [0, 0, 5, 0, 3] },
  ],
  [
    { renown: 3, cost: [0, 3, 2, 3, 2] },
    { renown: 4, cost: [2, 0, 4, 0, 5] },
    { renown: 4, cost: [0, 4, 0, 5, 2] },
    { renown: 5, cost: [3, 0, 6, 3, 0] },
    { renown: 5, cost: [0, 6, 2, 0, 4] },
  ],
];
