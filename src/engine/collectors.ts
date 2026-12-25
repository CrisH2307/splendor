import type { Collector } from './content.ts';

/**
 * Celadon, cobalt, oxblood, tenmoku, shino. Five collectors want four pots in each of two glazes, and five want
 * three in each of three, always neighbours in the circle shino, cobalt, celadon, oxblood, tenmoku.
 */
export const COLLECTORS: readonly Collector[] = [
  { name: 'The Ferry Keeper', wants: [4, 4, 0, 0, 0] },
  { name: 'The Night Baker', wants: [0, 0, 4, 4, 0] },
  { name: 'The Bell Tuner', wants: [0, 4, 0, 0, 4] },
  { name: 'The Orchard Widow', wants: [4, 0, 4, 0, 0] },
  { name: 'The Salt Doctor', wants: [0, 0, 0, 4, 4] },
  { name: 'The Soup Vendor', wants: [3, 0, 3, 3, 0] },
  { name: 'The Florist', wants: [3, 3, 3, 0, 0] },
  { name: 'The Pickle Merchant', wants: [3, 3, 0, 0, 3] },
  { name: 'The Tea Teacher', wants: [0, 3, 0, 3, 3] },
  { name: 'The Innkeeper', wants: [0, 0, 3, 3, 3] },
].map((collector, id) => ({ id, renown: 3, ...collector }));
