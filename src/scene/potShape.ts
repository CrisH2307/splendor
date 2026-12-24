import * as THREE from 'three';
import { PLATE, seamsOf } from '../art/marks.ts';
import type { PotRecipe } from '../art/recipe.ts';

type V3 = readonly [number, number, number];
type Profile = readonly (readonly [number, number])[];

export interface Range {
  readonly start: number;
  readonly count: number;
  /** Which crack this piece belongs to, so all its pieces grow together. */
  readonly order: number;
}

export interface PotShape {
  readonly body: THREE.BufferGeometry;
  /** Spout, handles and lugs, in the plain glaze colour. */
  readonly limbs: THREE.BufferGeometry | null;
  readonly seams: THREE.BufferGeometry | null;
  readonly seamRanges: readonly Range[];
}

/** The line that is turned on the wheel. `lip` is the place in it where the outside wall ends. */
export interface BodyProfile {
  readonly points: Profile;
  readonly lip: number;
}

/** Longer steps would stretch the painted glaze. */
const STEP = 0.03;

/** The outside wall, then the inside down to the floor, or the lid that hides it. */
export function bodyProfile(recipe: PotRecipe): BodyProfile {
  const points: [number, number][] = [];
  const add = (part: Profile) => {
    for (const [r, y] of part) {
      const [r0, y0] = points.at(-1) ?? [r, y];
      const steps = Math.max(1, Math.ceil(Math.hypot(r - r0, y - y0) / STEP));
      for (let s = 1; s <= steps; s++) points.push([r0 + ((r - r0) * s) / steps, y0 + ((y - y0) * s) / steps]);
    }
  };
  add(recipe.wall);
  const lip = points.length - 1;
  add(recipe.lid.length > 0 ? recipe.lid : recipe.inner);
  return { points, lip };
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
      out.indices.push(a, a + 1, b, b, a + 1, b + 1);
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

/** Where a profile crosses `at`, read off its other coordinate. `by` is 0 to look up a radius, 1 to look up a height. */
function crossing(profile: Profile, at: number, by: 0 | 1): number {
  const other = by === 0 ? 1 : 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const [a, b] = [profile[i]!, profile[i + 1]!];
    if (a[by] !== b[by] && (at - a[by]) * (at - b[by]) <= 0) return a[other] + ((at - a[by]) / (b[by] - a[by])) * (b[other] - a[other]);
  }
  return profile.at(-1)![other];
}

const SEAM_WIDTH = 0.0085;
/** The gold stands a little proud of the glaze. */
const PROUD = 0.002;

/** Lays the gold on the side of the pot that faces the viewer, where the drawing has it. */
function layGold(recipe: PotRecipe, gold: number): { path: V3[]; order: number }[] {
  const { wall, inner } = recipe;
  const plate = recipe.form === PLATE;
  const rim = plate ? inner[0]![0] : 0;
  // Corners in flat coordinates first, so the lines between them bend the way the drawing's do.
  const flat = ([a, b]: readonly [number, number]): readonly [number, number] =>
    plate ? [Math.sin(a) * b * rim, -Math.cos(a) * b * rim] : [a, b];
  const lift = ([a, b]: readonly [number, number]): V3 => {
    if (plate) return [a, crossing(inner, Math.hypot(a, b), 0) + PROUD, b];
    const r = crossing(wall, b, 1) + PROUD;
    return [r * a, b, r * Math.sqrt(1 - a * a)];
  };
  return seamsOf(recipe, gold).flatMap((seam, order) => seam.map((line) => {
    const corners = line.map(flat);
    const path = corners.slice(1).flatMap(([a1, b1], i) => {
      const [a0, b0] = corners[i]!;
      return Array.from({ length: 6 }, (_, s) => lift([a0 + ((a1 - a0) * s) / 6, b0 + ((b1 - b0) * s) / 6]));
    });
    return { path: [...path, lift(corners.at(-1)!)], order };
  }));
}

/**
 * Builds the geometry of one pot from its recipe, with `segments` sides. `gold` is how many seams it has,
 * and `bold` how much wider than real they are, so that they still show on a pot seen from afar.
 */
export function buildPotShape(recipe: PotRecipe, gold: number, segments: number, bold: number): PotShape {
  const body = new THREE.LatheGeometry(bodyProfile(recipe).points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const limbs = recipe.limbs.length > 0
    ? join(recipe.limbs.map((limb) => sweep(limb.path.map(([x, y]) => [x, y, 0] as const), limb.from, limb.to, () => [0, 0, 1], 12))).geometry
    : null;
  const lines = layGold(recipe, gold);
  if (lines.length === 0) return { body, limbs, seams: null, seamRanges: [] };
  const up: V3 = [0, 1, 0];
  const { geometry, ranges } = join(lines.map(({ path }) =>
    sweep(path, SEAM_WIDTH * bold, SEAM_WIDTH * bold * 0.55, recipe.form === PLATE ? () => up : ([x, , z]) => [x, 0, z], 6)));
  return { body, limbs, seams: geometry, seamRanges: ranges.map((range, i) => ({ ...range, order: lines[i]!.order })) };
}
