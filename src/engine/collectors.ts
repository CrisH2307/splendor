import type { Collector } from './content.ts';

const wants = (
  name: string,
  renown: number,
  want: { glazes?: number[]; forms?: number[]; mended?: number },
): Omit<Collector, 'id'> => ({
  name,
  renown,
  glazes: want.glazes ?? [0, 0, 0, 0, 0],
  forms: want.forms ?? [0, 0, 0, 0, 0],
  mended: want.mended ?? 0,
});

/** Glaze order: celadon, cobalt, oxblood, tenmoku, shino. Form order: bowl, vase, jar, teapot, plate. */
export const COLLECTORS: readonly Collector[] = [
  wants('The Ferry Keeper', 3, { glazes: [3, 3, 0, 0, 0] }),
  wants('The Night Baker', 3, { glazes: [0, 0, 3, 0, 3] }),
  wants('The Bell Tuner', 3, { glazes: [0, 3, 0, 3, 0] }),
  wants('The Orchard Widow', 3, { glazes: [3, 0, 3, 0, 0] }),
  wants('The Salt Doctor', 3, { glazes: [0, 0, 0, 3, 3] }),
  wants('The Soup Vendor', 3, { forms: [4, 0, 0, 0, 0] }),
  wants('The Florist', 3, { forms: [0, 4, 0, 0, 0] }),
  wants('The Pickle Merchant', 3, { forms: [0, 0, 4, 0, 0] }),
  wants('The Tea Teacher', 3, { forms: [0, 0, 0, 4, 0] }),
  wants('The Innkeeper', 3, { forms: [3, 0, 0, 0, 3] }),
  wants('The Wedding Host', 4, { forms: [2, 2, 2, 2, 2] }),
  wants('The Clock Mender', 3, { mended: 3 }),
  wants('The Beachcomber', 4, { mended: 5 }),
  wants('The Archivist', 3, { glazes: [2, 2, 2, 2, 2] }),
  wants('The Toy Maker', 3, { glazes: [0, 2, 2, 0, 0], mended: 2 }),
].map((collector, id) => ({ id, ...collector }));
