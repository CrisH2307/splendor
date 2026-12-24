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
    { renown: 0, cost: [2, 2, 0, 0, 0] },
    { renown: 0, cost: [2, 1, 1, 0, 0] },
    { renown: 0, cost: [0, 1, 1, 1, 1] },
    { renown: 0, cost: [1, 1, 1, 0, 0] },
    { renown: 0, cost: [2, 0, 0, 0, 2] },
    { renown: 0, cost: [0, 1, 3, 0, 0] },
    { renown: 0, cost: [2, 0, 1, 0, 1] },
    { renown: 0, cost: [4, 0, 0, 0, 0] },
    { renown: 1, cost: [2, 3, 0, 0, 0] },
    { renown: 1, cost: [2, 1, 1, 1, 0] },
  ],
  [
    { renown: 1, cost: [1, 4, 1, 0, 0] },
    { renown: 2, cost: [2, 2, 0, 3, 0] },
    { renown: 2, cost: [3, 4, 0, 0, 0] },
    { renown: 2, cost: [0, 4, 2, 1, 0] },
    { renown: 3, cost: [1, 0, 5, 0, 2] },
  ],
  [
    { renown: 3, cost: [1, 4, 3, 1, 0] },
    { renown: 4, cost: [2, 0, 4, 0, 4] },
    { renown: 4, cost: [0, 4, 1, 4, 1] },
    { renown: 5, cost: [1, 2, 6, 1, 0] },
    { renown: 5, cost: [6, 3, 1, 0, 0] },
  ],
];
