import { Rng } from '../engine/rng.ts';
import type { PotRecipe } from './recipe.ts';

/** Marks on the face of a pot, shared by the flat drawing and the 3D model, so both show the same pot. */

export const PLATE = 4;

/** More gold still mends a pot, but more lines than this hide it. */
const MOST_SEAMS = 4;

type Line = readonly (readonly [number, number])[];

/**
 * A gold seam: a crack, and a branch off it. A point on a plate is an angle clockwise from the top
 * and a share of the radius. On any other pot it is a place between the left edge (-1) and the
 * right edge (1), and a height.
 */
export type Seam = readonly [crack: Line, branch: Line];

export function seamsOf(pot: PotRecipe, gold: number): Seam[] {
  const rng = new Rng(pot.seed ^ 0x6013);
  const top = pot.wall.at(-1)![1];

  const plateSeam = (n: number): Seam => {
    let angle = n * 1.9 + rng.next() * 1.2;
    const crack: [number, number][] = [[angle, 1]];
    for (const r of [0.76, 0.52, 0.27, 0.08]) crack.push([(angle += (rng.next() - 0.5) * 0.7), r]);
    return [crack, [crack[2]!, [angle + 0.9, 0.72], [angle + 1.05, 1]]];
  };

  // Each crack starts at the lip in its own part of the front and zigzags down. Its branch runs out to the nearer side.
  const wallSeam = (n: number): Seam => {
    let across = [-0.3, 0.42, 0.05, -0.68][n]! + (rng.next() - 0.5) * 0.16;
    let height = top * 0.975;
    const step = (top * (0.5 + rng.next() * 0.22)) / 6;
    let lean = rng.next() < 0.5 ? 1 : -1;
    const crack: [number, number][] = [[across, height]];
    for (let i = 0; i < 6; i++) {
      height -= step * (0.75 + rng.next() * 0.5);
      across = Math.max(-0.92, Math.min(0.92, across + lean * (0.05 + rng.next() * 0.16)));
      if (rng.next() < 0.7) lean = -lean;
      crack.push([across, height]);
    }
    const fork = crack[2 + rng.int(2)]!;
    const out = fork[0] < 0 ? -1 : 1;
    const reach = 0.95 - Math.abs(fork[0]);
    const drop = step * (0.6 + rng.next());
    return [crack, [fork, [fork[0] + out * reach * 0.5, fork[1] - drop * 0.4], [out * 0.95, fork[1] - drop]]];
  };

  return Array.from({ length: Math.min(gold, MOST_SEAMS) }, (_, n) => (pot.form === PLATE ? plateSeam(n) : wallSeam(n)));
}

/** A leaf from its foot, in the direction it grows: clockwise from the top. */
export interface Leaf {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly length: number;
}

/** The brush spiral that a potter leaves in the well while the plate still turns. */
export const SPIRAL = { turns: 2.25, from: 0.06, to: 0.5 };

/** What is in the well of a plate, in shares of its radius from the middle, with y down. */
export interface Well {
  /** The angle at which the spiral starts. */
  readonly spiral: number | null;
  readonly sprig: readonly Leaf[];
  readonly patches: Line;
}

/** Shino scorches in patches, porcelain has a painted sprig, and everything else a spiral. */
export function wellOf(pot: PotRecipe): Well {
  const rng = new Rng(pot.seed ^ 0x91a7);
  if (pot.glaze === 4) {
    const patches = Array.from({ length: 4 }, () => {
      const angle = rng.next() * Math.PI * 2;
      const r = 0.25 + rng.next() * 0.5;
      return [Math.sin(angle) * r, -Math.cos(angle) * r] as const;
    });
    return { spiral: null, sprig: [], patches };
  }
  if (pot.tier < 2) return { spiral: rng.next() * Math.PI * 2, sprig: [], patches: [] };
  const sprig = Array.from({ length: 7 }, (_, i) => ({
    x: 0.05 * Math.sin(i), y: 0.34 - i * 0.11, length: 0.3 - i * 0.02, angle: i === 6 ? 0.1 : (i % 2 === 0 ? -1 : 1) * (0.85 + rng.next() * 0.25),
  }));
  return { spiral: null, sprig, patches: [] };
}
