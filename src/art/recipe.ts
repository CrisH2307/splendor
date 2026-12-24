import { SKETCHES } from '../engine/content.ts';
import { Rng } from '../engine/rng.ts';

/**
 * One description of a pot, read by both the flat drawing and the 3D model, so a sketch
 * always looks like the pot it becomes. The tallest vase is 1 unit high.
 */
export type Point = readonly [radius: number, height: number];

/** A spout, handle or lug: a tube along a centre line in the plane that faces the viewer. */
export interface Limb {
  readonly path: readonly (readonly [x: number, y: number])[];
  readonly from: number;
  readonly to: number;
  readonly spout: boolean;
}

export type MotifKind = 'plain' | 'bands' | 'dots' | 'waves' | 'combed' | 'leaves';

export interface PotRecipe {
  readonly id: number;
  readonly glaze: number;
  readonly form: number;
  readonly tier: number;
  readonly seed: number;
  /** Outer wall from the foot up to the lip, already smooth. */
  readonly wall: readonly Point[];
  /** Inside, from the lip down to the middle of the floor. Empty when a lid hides it. */
  readonly inner: readonly Point[];
  /** Lid and knob, from the rim up to the top. */
  readonly lid: readonly Point[];
  readonly limbs: readonly Limb[];
  /** Height of the whole pot, and its largest radius without limbs. */
  readonly height: number;
  readonly radius: number;
  /** Bare clay shows below this height. */
  readonly bare: number;
  /** How far the glaze runs below that line, at 32 steps round the pot. */
  readonly runs: readonly number[];
  readonly motif: { readonly kind: MotifKind; readonly rows: readonly number[]; readonly count: number };
}

interface Shape {
  wall: Point[];
  lid?: Point[];
  limbs?: Limb[];
}

const tube = (path: [number, number][], from: number, to = from, spout = false): Limb => ({ path, from, to, spout });
const mirror = (path: [number, number][]): [number, number][] => path.map(([x, y]) => [-x, y]);

const bottleLugs: [number, number][] = [[0.09, 0.8], [0.17, 0.79], [0.18, 0.7], [0.12, 0.66]];
const jarLugs: [number, number][] = [[0.29, 0.6], [0.4, 0.62], [0.44, 0.52], [0.37, 0.45]];

/** Three ways to throw each form, in the order bowl, vase, jar, teapot, plate. */
const SHAPES: readonly (readonly Shape[])[] = [
  [
    { wall: [[0.17, 0], [0.175, 0.03], [0.155, 0.06], [0.24, 0.1], [0.315, 0.21], [0.335, 0.34], [0.335, 0.46]] },
    { wall: [[0.18, 0], [0.185, 0.035], [0.165, 0.065], [0.3, 0.12], [0.42, 0.24], [0.475, 0.38]] },
    { wall: [[0.13, 0], [0.14, 0.05], [0.12, 0.085], [0.2, 0.13], [0.3, 0.23], [0.37, 0.34], [0.46, 0.43]] },
  ],
  [
    { wall: [[0.17, 0], [0.18, 0.02], [0.21, 0.08], [0.3, 0.25], [0.31, 0.37], [0.22, 0.54], [0.105, 0.68], [0.08, 0.82], [0.1, 0.94], [0.14, 1]] },
    {
      wall: [[0.16, 0], [0.165, 0.03], [0.175, 0.16], [0.235, 0.4], [0.315, 0.64], [0.305, 0.76], [0.19, 0.86], [0.105, 0.89], [0.105, 0.93], [0.14, 0.96]],
    },
    {
      wall: [[0.17, 0], [0.18, 0.02], [0.27, 0.12], [0.3, 0.26], [0.24, 0.41], [0.135, 0.51], [0.185, 0.62], [0.195, 0.7], [0.13, 0.81], [0.075, 0.88], [0.08, 0.95], [0.1, 0.99]],
      limbs: [tube(bottleLugs, 0.016), tube(mirror(bottleLugs), 0.016)],
    },
  ],
  [
    {
      wall: [[0.2, 0], [0.21, 0.02], [0.28, 0.12], [0.365, 0.31], [0.37, 0.44], [0.29, 0.58], [0.225, 0.63], [0.225, 0.67]],
      lid: [[0.255, 0.67], [0.26, 0.695], [0.2, 0.745], [0.08, 0.785], [0.042, 0.8], [0.048, 0.83], [0.072, 0.86], [0.055, 0.9], [0, 0.915]],
      limbs: [tube(jarLugs, 0.022), tube(mirror(jarLugs), 0.022)],
    },
    {
      wall: [[0.19, 0], [0.195, 0.03], [0.24, 0.14], [0.35, 0.37], [0.375, 0.52], [0.31, 0.66], [0.2, 0.71], [0.2, 0.75]],
      lid: [[0.235, 0.735], [0.24, 0.77], [0.225, 0.84], [0.12, 0.895], [0.045, 0.915], [0.052, 0.945], [0.04, 0.975], [0, 0.985]],
    },
    {
      wall: [[0.25, 0], [0.265, 0.02], [0.29, 0.09], [0.305, 0.28], [0.3, 0.44], [0.255, 0.54], [0.205, 0.565], [0.205, 0.6]],
      lid: [[0.235, 0.595], [0.24, 0.625], [0.2, 0.655], [0.07, 0.665], [0.05, 0.68], [0.055, 0.715], [0.035, 0.74], [0, 0.745]],
    },
  ],
  [
    {
      wall: [[0.16, 0], [0.17, 0.02], [0.2, 0.05], [0.325, 0.16], [0.35, 0.27], [0.29, 0.39], [0.18, 0.45], [0.155, 0.46], [0.155, 0.48]],
      lid: [[0.18, 0.47], [0.175, 0.5], [0.1, 0.545], [0.034, 0.56], [0.05, 0.6], [0.034, 0.632], [0, 0.64]],
      limbs: [
        tube([[0.29, 0.17], [0.42, 0.22], [0.48, 0.35], [0.575, 0.46]], 0.075, 0.032, true),
        tube([[-0.26, 0.4], [-0.42, 0.47], [-0.54, 0.36], [-0.48, 0.18], [-0.31, 0.15]], 0.027),
      ],
    },
    {
      wall: [[0.18, 0], [0.19, 0.02], [0.23, 0.05], [0.36, 0.14], [0.38, 0.23], [0.3, 0.34], [0.19, 0.385], [0.17, 0.39], [0.17, 0.405]],
      lid: [[0.195, 0.4], [0.19, 0.43], [0.1, 0.465], [0.034, 0.475], [0.048, 0.51], [0.03, 0.54], [0, 0.545]],
      limbs: [
        tube([[0.32, 0.15], [0.44, 0.2], [0.49, 0.3], [0.56, 0.38]], 0.07, 0.032, true),
        tube([[-0.24, 0.36], [-0.31, 0.6], [-0.16, 0.77], [0.16, 0.77], [0.31, 0.6], [0.24, 0.36]], 0.022),
      ],
    },
    {
      wall: [[0.19, 0], [0.2, 0.02], [0.26, 0.09], [0.285, 0.24], [0.27, 0.4], [0.2, 0.55], [0.145, 0.61], [0.145, 0.635]],
      lid: [[0.17, 0.625], [0.165, 0.655], [0.09, 0.7], [0.034, 0.715], [0.05, 0.75], [0.034, 0.782], [0, 0.79]],
      limbs: [
        tube([[0.25, 0.22], [0.36, 0.28], [0.4, 0.45], [0.49, 0.6]], 0.065, 0.028, true),
        tube([[-0.19, 0.56], [-0.36, 0.63], [-0.48, 0.48], [-0.43, 0.24], [-0.26, 0.17]], 0.026),
      ],
    },
  ],
  [
    { wall: [[0.24, 0], [0.25, 0.03], [0.235, 0.045], [0.36, 0.06], [0.42, 0.075], [0.52, 0.12]] },
    { wall: [[0.22, 0], [0.23, 0.03], [0.215, 0.045], [0.34, 0.07], [0.46, 0.12], [0.5, 0.17]] },
    { wall: [[0.22, 0], [0.215, 0.03], [0.1, 0.08], [0.075, 0.17], [0.12, 0.215], [0.32, 0.24], [0.45, 0.28], [0.48, 0.33]] },
  ],
];

const MOTIFS: readonly (readonly MotifKind[])[] = [
  ['bands', 'dots', 'waves', 'plain'],
  ['combed', 'bands', 'plain', 'waves'],
  ['leaves', 'plain', 'bands', 'dots'],
];

const THICKNESS = [0.045, 0.034, 0.018];

/** A smooth curve through the points, by Catmull and Rom, with `steps` pieces between each pair. */
export function smooth<P extends readonly [number, number]>(points: readonly P[], steps = 8): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const at = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
          + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  const last = points[points.length - 1]!;
  out.push([last[0], last[1]]);
  return out;
}

const cache = new Map<number, PotRecipe>();

export function recipeOf(id: number): PotRecipe {
  let recipe = cache.get(id);
  if (!recipe) cache.set(id, (recipe = makeRecipe(id)));
  return recipe;
}

function makeRecipe(id: number): PotRecipe {
  const { glaze, form, tier } = SKETCHES[id]!;
  const rng = new Rng(id * 7919 + 17);
  const shape = SHAPES[form]![rng.int(3)]!;
  const wide = 0.94 + rng.next() * 0.12;
  const tall = 0.94 + rng.next() * 0.12;
  const scale = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => [x * wide, y * tall] as const);

  const wall = smooth(scale(shape.wall)).map(([r, y]) => [Math.max(0, r), Math.max(0, y)] as const);
  const lid = shape.lid ? smooth(scale(shape.lid), 6).map(([r, y]) => [Math.max(0, r), y] as const) : [];
  const lip = wall.at(-1)![1];
  const thick = THICKNESS[tier]!;
  const floor = (form === 4 ? lip * 0.55 : 0.09 * tall) + thick * 0.5;
  const inner = shape.lid
    ? []
    : [...wall.filter(([r, y]) => y > floor && r > thick).reverse().map(([r, y]) => [r - thick, y] as const), [0, floor] as const];

  const foot = tier === 0 ? 0.16 : tier === 1 ? 0.12 : 0.05;
  const bare = lip * foot * (0.8 + rng.next() * 0.5);
  const reach = bare * (tier === 2 ? 0.2 : 0.75);
  const phase = rng.next() * Math.PI * 2;
  const runs = Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return Math.max(0, reach * (0.35 + 0.3 * Math.sin(3 * a + phase) + 0.35 * Math.sin(7 * a - phase * 2)));
  });

  const kinds = MOTIFS[tier]!;
  const kind = kinds[rng.int(kinds.length)]!;
  const widest = wall.reduce((best, p) => (p[0] > best[0] ? p : best));
  const middle = form === 4 ? lip : widest[1];
  const spread = lip * (0.07 + rng.next() * 0.05);
  const rows = kind === 'plain' ? [] : kind === 'bands' ? [middle - spread, middle, middle + spread] : [middle];
  return {
    id, glaze, form, tier,
    seed: rng.int(2 ** 31),
    wall, inner, lid,
    limbs: (shape.limbs ?? []).map((limb) => ({ ...limb, path: smooth(scale(limb.path)) })),
    height: Math.max(lip, lid.at(-1)?.[1] ?? 0, ...(shape.limbs ?? []).flatMap((l) => l.path.map(([, y]) => y * tall + l.to))),
    radius: Math.max(...wall.map(([r]) => r)),
    bare, runs,
    motif: { kind, rows: rows.filter((y) => y > bare && y < lip), count: 8 + rng.int(9) },
  };
}
