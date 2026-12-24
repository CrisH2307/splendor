/**
 * Where things stand in the 3D town. The kiln is a row of chambers on one bench that climbs
 * the hill. The camera is fitted to the kiln, so these numbers are the whole layout.
 */
export const KILN = {
  x: 3,
  z: 0.6,
  /** Across the hill, from one chamber to the next. */
  gap: 1.95,
  /** How much higher each chamber sits than the one before. */
  rise: 0.44,
  /** Mouth of a chamber, from the floor to the top of its arch. */
  mouth: 1.7,
  width: 1.5,
} as const;

/** Height of the bench at x. The hill is flattened into it around the kiln. */
export function benchY(x: number): number {
  return 2.2 + ((x - KILN.x) * KILN.rise) / KILN.gap;
}

export function chamberX(spot: number): number {
  return KILN.x + spot * KILN.gap;
}

/** The floor of a chamber's mouth. */
export function chamberY(spot: number): number {
  return benchY(chamberX(spot));
}

/** The chambers and the chimney without the land around them: what the view leans in to when the kiln is fired. */
export function fireBox(spots: number): { min: [number, number, number]; max: [number, number, number] } {
  const front = KILN.z + 0.5;
  return {
    min: [chamberX(0) - KILN.gap / 2, chamberY(0) - 0.6, front],
    max: [chamberX(spots - 1) + KILN.gap * 1.2, chamberY(spots - 1) + KILN.mouth + 1.9, front],
  };
}

/** The box the kiln, its pots and their pennants fill, for fitting the camera. */
export function kilnBox(spots: number): { min: [number, number, number]; max: [number, number, number] } {
  return {
    min: [chamberX(0) - KILN.width, chamberY(0) - 0.3, KILN.z - 1.2],
    // The chimney stands past the last chamber, so the box takes it in too.
    max: [chamberX(spots - 1) + KILN.gap + 0.6, chamberY(spots - 1) + KILN.mouth + 3.4, KILN.z + 1.4],
  };
}
