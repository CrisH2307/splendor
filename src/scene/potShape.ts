import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PotRecipe } from '../art/recipe.ts';
import { Rng } from '../engine/rng.ts';

export type V3 = readonly [number, number, number];
export type Profile = readonly (readonly [number, number])[];

export interface Range {
  readonly start: number;
  readonly count: number;
  /** Which crack this piece belongs to, so all its pieces grow together. */
  readonly order: number;
}

export interface PotShape {
  readonly body: THREE.BufferGeometry;
  /** Lid and limbs, one mesh in the plain glaze colour. */
  readonly plain: THREE.BufferGeometry | null;
  readonly seams: THREE.BufferGeometry | null;
  readonly seamRanges: readonly Range[];
  readonly lip: number;
}

/** The outside wall, then the inside down to the floor. A lid hides the inside, so it is left out there. */
export function bodyProfile(recipe: PotRecipe): Profile {
  return [...recipe.wall, ...recipe.inner];
}

export function latheOf(profile: Profile, segments = 48): THREE.LatheGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

interface Mesh {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function unit(a: V3): V3 {
  const len = Math.hypot(a[0], a[1], a[2]);
  return len < 1e-9 ? [1, 0, 0] : [a[0] / len, a[1] / len, a[2] / len];
}

/**
 * A thin tube along a path, with its radius going from r0 to r1. `ref` picks the side each
 * ring turns from, so a crack on the pot stays on the pot's face and a limb stays in its plane.
 */
function sweep(path: readonly V3[], r0: number, r1: number, ref: (p: V3) => V3, sides: number): Mesh {
  const out: Mesh = { positions: [], normals: [], uvs: [], indices: [] };
  const n = path.length;
  for (let i = 0; i < n; i++) {
    const p = path[i]!;
    const t = unit(sub(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
    const s = unit(cross(t, ref(p)));
    const u = cross(t, s);
    const r = r0 + (r1 - r0) * (i / (n - 1));
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const d = Math.sin(a);
      const nx = s[0] * c + u[0] * d;
      const ny = s[1] * c + u[1] * d;
      const nz = s[2] * c + u[2] * d;
      out.positions.push(p[0] + r * nx, p[1] + r * ny, p[2] + r * nz);
      out.normals.push(nx, ny, nz);
      out.uvs.push(k / sides, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * (sides + 1) + k;
      const b = a + sides + 1;
      out.indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return out;
}

/** Joins meshes into one geometry, keeping each piece's index range. */
function join(meshes: readonly Mesh[]): { geometry: THREE.BufferGeometry; ranges: { start: number; count: number }[] } {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ranges: { start: number; count: number }[] = [];
  for (const mesh of meshes) {
    const base = positions.length / 3;
    ranges.push({ start: indices.length, count: mesh.indices.length });
    positions.push(...mesh.positions);
    normals.push(...mesh.normals);
    uvs.push(...mesh.uvs);
    for (const i of mesh.indices) indices.push(i + base);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return { geometry, ranges };
}

/** Radius of the outer wall at a height, from the first wall piece that reaches it. */
export function radiusAt(wall: Profile, y: number): number {
  for (let i = 0; i < wall.length - 1; i++) {
    const [r0, y0] = wall[i]!;
    const [r1, y1] = wall[i + 1]!;
    if (y0 !== y1 && (y - y0) * (y - y1) <= 0) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return wall.at(-1)![0];
}

const SEAM_RADIUS = 0.0065;
const SEAM_SIDES = 5;
const CRACK_STEPS = 18;

/** Gold cracks: a main line down from the lip with a branch off it, each on the outside of the pot. */
export function seamPaths(recipe: PotRecipe, cracks: number): { path: V3[]; order: number }[] {
  const rng = new Rng(recipe.seed + 401);
  const wall = recipe.wall;
  const lip = wall.at(-1)![1];
  const pieces: { path: V3[]; order: number }[] = [];
  const point = (theta: number, y: number): V3 => {
    const r = radiusAt(wall, y) + 0.004;
    return [r * Math.sin(theta), y, r * Math.cos(theta)];
  };
  for (let c = 0; c < cracks; c++) {
    const start = rng.next() * Math.PI * 2;
    const phase = rng.next() * 6;
    const depth = lip * (0.55 + rng.next() * 0.35);
    const theta = (t: number) => start + 0.22 * Math.sin(t * 4 + phase);
    const main: V3[] = [];
    for (let s = 0; s <= CRACK_STEPS; s++) {
      const t = s / CRACK_STEPS;
      main.push(point(theta(t), lip * 0.97 - depth * t));
    }
    pieces.push({ path: main, order: c });
    const fork = Math.floor(CRACK_STEPS * (0.4 + rng.next() * 0.2));
    const side = rng.next() < 0.5 ? -0.5 : 0.5;
    const forkY = lip * 0.97 - depth * (fork / CRACK_STEPS);
    const branch: V3[] = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      branch.push(point(theta(fork / CRACK_STEPS) + side * t, forkY - lip * 0.22 * t));
    }
    pieces.push({ path: branch, order: c });
  }
  return pieces;
}

/** Builds the geometry of one pot, from its recipe. `cracks` is how many gold seams it has (0 to 4). */
export function buildPotShape(recipe: PotRecipe, cracks: number): PotShape {
  const wall = recipe.wall;
  const lip = wall.at(-1)![1];
  const body = latheOf(bodyProfile(recipe));
  const plainParts: THREE.BufferGeometry[] = [];
  if (recipe.lid.length > 1) plainParts.push(latheOf(recipe.lid, 48));
  if (recipe.limbs.length) {
    const tubes = recipe.limbs.map((limb) => sweep(limb.path.map(([x, y]) => [x, y, 0] as const), limb.from, limb.to, () => [0, 0, 1], 10));
    plainParts.push(join(tubes).geometry);
  }
  const plain = plainParts.length ? mergeGeometries(plainParts) : null;

  const pieces = seamPaths(recipe, cracks);
  let seams: THREE.BufferGeometry | null = null;
  let seamRanges: Range[] = [];
  if (pieces.length) {
    const meshes = pieces.map((p) => sweep(p.path, SEAM_RADIUS, SEAM_RADIUS, (q) => [q[0], 0, q[2]], SEAM_SIDES));
    const joined = join(meshes);
    seams = joined.geometry;
    seamRanges = joined.ranges.map((r, i) => ({ ...r, order: pieces[i]!.order }));
  }
  return { body, plain, seams, seamRanges, lip };
}
