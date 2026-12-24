import { benchY, KILN } from './layout.ts';
import { fbm } from './noise.ts';

export type XZ = readonly [number, number];

/** Corners cut twice over: a few control points become a smooth road or river. */
function smooth(points: readonly XZ[], rounds = 3): XZ[] {
  let pts = [...points];
  for (let r = 0; r < rounds; r++) {
    const next: XZ[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i]!;
      const [bx, bz] = pts[i + 1]!;
      next.push([0.75 * ax + 0.25 * bx, 0.75 * az + 0.25 * bz], [0.25 * ax + 0.75 * bx, 0.25 * az + 0.75 * bz]);
    }
    next.push(pts[pts.length - 1]!);
    pts = next;
  }
  return pts;
}

/** The crack in the hill, from the front edge past the kiln and up toward the peaks. The gold road is laid in it. */
export const CRACK = smooth([[-12, 27], [-5, 19], [1, 12.5], [8, 8.5], [10, 3], [7, -2], [9, -9], [15, -15], [17.5, -22], [12, -32], [6, -44], [2, -56], [-2, -70], [-6, -84]]);
export const RIVER = smooth([[-31, 40], [-27, 26], [-24, 14], [-21, 2], [-20, -8], [-22, -26], [-25, -40]]);
export const SIDE_CRACKS = [smooth([[1, 12.5], [-1, 15], [-4, 17.5]], 2), smooth([[8.5, 8.5], [11, 11], [14.5, 12.5]], 2), smooth([[10, 3], [13, 1], [15.5, -2]], 2)];
export const PATH = smooth([[-17, 15], [-12, 8], [-8, 2], [-4, -4]]);
export const TRACK = smooth([[-34, 22], [-24, 14], [-16, 8], [-10, -1], [-8, -12], [-5, -22], [-2, -34], [1, -44]]);
export const LAKE = { x: -4, z: 2, r: 2.8 } as const;
/** The lake's water level. The ground around it rises above this. */
export const WATER = 1.6;

/** The ground grid, one sample every `STEP` units, so no height is worked out twice. */
export const GRID = { x0: -90, z0: -170, step: 0.6, cols: 301, rows: 368 } as const;

/** Points of a line sorted into square buckets, so a distance only looks at the nearby ones. */
const BUCKET = 6;
/** Anything farther than this reads as far: every use of a distance is well inside it. */
const FAR = 2 * BUCKET;
type Buckets = Map<number, XZ[]>;
const bucketKey = (bx: number, bz: number) => (bx + 1000) * 4000 + (bz + 1000);

function bucketize(points: readonly XZ[]): Buckets {
  const map: Buckets = new Map();
  for (const p of points) {
    const key = bucketKey(Math.floor(p[0] / BUCKET), Math.floor(p[1] / BUCKET));
    const list = map.get(key);
    if (list) list.push(p);
    else map.set(key, [p]);
  }
  return map;
}

function nearest(buckets: Buckets, x: number, z: number): number {
  const bx = Math.floor(x / BUCKET);
  const bz = Math.floor(z / BUCKET);
  let best = FAR * FAR;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (const [px, pz] of buckets.get(bucketKey(bx + i, bz + j)) ?? []) {
        const d = (px - x) * (px - x) + (pz - z) * (pz - z);
        if (d < best) best = d;
      }
    }
  }
  return Math.sqrt(best);
}

/** The height of the ground before the crack, river and lake are cut into it. */
function rawHeight(x: number, z: number): number {
  const dome = 0.5 + 6.5 * Math.exp(-((x - 4) ** 2) / (2 * 16 * 16) - ((z + 30) ** 2) / (2 * 20 * 20));
  const rolling = dome + 1.3 * fbm(x * 0.11 + 3, z * 0.11, 1) + 0.45 * fbm(x * 0.4 + 7, z * 0.4, 8);
  // In front of the kiln the ground falls away, so nothing hides the floor of a chamber.
  const front = Math.max(0, z - KILN.z);
  const bench = benchY(x) + 0.05 * (fbm(x * 0.5, z * 0.5, 2) - 0.5) - 0.1 * front;
  const flat = Math.exp(-((x - (KILN.x + 3.5)) ** 2) / (2 * 6 ** 2) - ((z - KILN.z) ** 2) / (2 * (front > 0 ? 4.5 : 2.6) ** 2));
  return rolling + (bench - rolling) * flat;
}

export interface Ground {
  /** Height in world units. */
  readonly h: Float32Array;
  /** Distance to the gold crack, the river and the track, per grid sample. */
  readonly crack: Float32Array;
  readonly river: Float32Array;
  readonly track: Float32Array;
  /** 0 on the lake, 1 on dry ground, for the water and the shore. */
  readonly lake: Float32Array;
}

let cache: Ground | null = null;

/** Built on first use, then kept: the whole hill is worked out once. */
export function ground(): Ground {
  if (cache) return cache;
  const { x0, z0, step, cols, rows } = GRID;
  const n = cols * rows;
  const h = new Float32Array(n);
  const crack = new Float32Array(n);
  const river = new Float32Array(n);
  const track = new Float32Array(n);
  const lake = new Float32Array(n);
  const crackB = bucketize(CRACK);
  const riverB = bucketize(RIVER);
  const trackB = bucketize(TRACK);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const x = x0 + i * step;
      const z = z0 + j * step;
      const c = nearest(crackB, x, z);
      const r = nearest(riverB, x, z);
      const d = Math.hypot(x - LAKE.x, z - LAKE.z);
      const shore = Math.min(1, Math.max(0, (d - LAKE.r) / 1.2));
      let y = rawHeight(x, z) - 0.7 * Math.exp(-(c * c) / (2 * 0.45 * 0.45)) - 0.5 * Math.exp(-(r * r) / (2 * 0.6 * 0.6));
      y = y + (WATER - 0.2 - y) * (1 - shore);
      h[k] = y;
      crack[k] = c;
      river[k] = r;
      track[k] = nearest(trackB, x, z);
      lake[k] = shore;
    }
  }
  cache = { h, crack, river, track, lake };
  return cache;
}

/** True when a point keeps these distances from the road, the crack and the river, and stands this far up the shore (0 to 1). */
export function isClear(x: number, z: number, track: number, crack: number, river: number, shore: number): boolean {
  const g = ground();
  const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
  return g.track[k]! >= track && g.crack[k]! >= crack && g.river[k]! >= river && g.lake[k]! >= shore;
}

/** Height of the ground at any point, bilinear from the grid. */
export function heightAt(x: number, z: number): number {
  const g = ground();
  const { x0, z0, step, cols, rows } = GRID;
  const fx = Math.min(cols - 1.001, Math.max(0, (x - x0) / step));
  const fz = Math.min(rows - 1.001, Math.max(0, (z - z0) / step));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const k = j * cols + i;
  const a = g.h[k]!;
  const b = g.h[k + 1]!;
  const c = g.h[k + cols]!;
  const d = g.h[k + cols + 1]!;
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
