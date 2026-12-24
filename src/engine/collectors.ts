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

/**
 * Glaze order: celadon, cobalt, oxblood, tenmoku, shino. Form order: bowl, vase, jar, teapot, plate.
 * Every glaze and every form is wanted by the same number of collectors. A wish for glazes asks for
 * fewer pots than a wish for forms, because only whole pots count for it.
 */
export const COLLECTORS: readonly Collector[] = [
  wants('The Ferry Keeper', 3, { glazes: [2, 1, 0, 0, 0] }),
  wants('The Night Baker', 3, { glazes: [0, 0, 2, 0, 1] }),
  wants('The Bell Tuner', 3, { glazes: [0, 2, 0, 1, 0] }),
  wants('The Orchard Widow', 3, { glazes: [1, 0, 0, 0, 2] }),
  wants('The Salt Doctor', 3, { glazes: [0, 0, 1, 2, 0] }),
  wants('The Soup Vendor', 3, { forms: [2, 0, 0, 0, 2] }),
  wants('The Florist', 3, { forms: [0, 2, 2, 0, 0] }),
  wants('The Pickle Merchant', 3, { forms: [0, 0, 2, 0, 2] }),
  wants('The Tea Teacher', 3, { forms: [2, 0, 0, 2, 0] }),
  wants('The Innkeeper', 3, { forms: [0, 2, 0, 2, 0] }),
  wants('The Wedding Host', 2, { forms: [1, 1, 1, 1, 1] }),
  wants('The Clock Mender', 2, { mended: 4 }),
  wants('The Beachcomber', 4, { mended: 5 }),
  wants('The Archivist', 4, { glazes: [1, 1, 1, 1, 1] }),
  wants('The Toy Maker', 3, { forms: [1, 1, 1, 1, 1], mended: 3 }),
].map((collector, id) => ({ id, ...collector }));
