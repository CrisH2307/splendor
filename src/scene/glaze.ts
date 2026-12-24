import { CLAY, GLAZE_TONES, type Tones } from '../art/palette.ts';
import type { PotRecipe } from '../art/recipe.ts';
import { ease, fbm, hash, valueNoise } from './noise.ts';
import { type Profile } from './potShape.ts';

type RGB = [number, number, number];

const toRgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

interface Hues {
  readonly thin: RGB;
  readonly body: RGB;
  readonly pool: RGB;
  readonly light: RGB;
}

const HUES: readonly Hues[] = GLAZE_TONES.map((t: Tones) => ({
  thin: toRgb(t.thin), body: toRgb(t.body), pool: toRgb(t.pool), light: toRgb(t.light),
}));
const CLAY_RGB = CLAY.map(toRgb);

/** Interpolates the 32 run lengths round the pot. */
function runAt(runs: readonly number[], theta: number): number {
  const f = (((theta / (Math.PI * 2)) % 1) + 1) % 1 * runs.length;
  const i = Math.floor(f);
  const t = f - i;
  return runs[i % runs.length]! * (1 - t) + runs[(i + 1) % runs.length]! * t;
}

/**
 * Paints the colour and the roughness of a pot onto a size by size grid. Across the grid is the
 * way round the pot, and up it is the profile from the foot to the floor of the inside.
 * Glazed parts are glossy, bare clay is matte.
 */
export function paintGlaze(recipe: PotRecipe, profile: Profile, size = 256): { colour: Uint8ClampedArray; rough: Uint8ClampedArray } {
  const colour = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  const hues = HUES[recipe.glaze]!;
  const clay = CLAY_RGB[recipe.tier]!;
  const lip = recipe.wall.at(-1)![1];
  const outer = recipe.wall.length;
  const ys: number[] = [];
  const rs: number[] = [];
  for (let py = 0; py < size; py++) {
    const v = 1 - (py + 0.5) / size;
    const f = v * (profile.length - 1);
    const j = Math.min(profile.length - 2, Math.floor(f));
    const t = f - j;
    const [r0, y0] = profile[j]!;
    const [r1, y1] = profile[j + 1]!;
    ys.push(y0 + (y1 - y0) * t);
    rs.push(r0 + (r1 - r0) * t);
  }
  const rowInside = (py: number) => py >= 0 && Math.floor(((1 - (py + 0.5) / size) * (profile.length - 1))) >= outer - 1;
  const seed = recipe.seed;
  const count = recipe.motif.count;
  const rows = recipe.motif.rows;
  const kind = recipe.motif.kind;

  for (let py = 0; py < size; py++) {
    const y = ys[py]!;
    const r = rs[py]!;
    const inside = rowInside(py);
    for (let px = 0; px < size; px++) {
      const theta = ((px + 0.5) / size) * Math.PI * 2;
      const edge = recipe.bare - runAt(recipe.runs, theta);
      const wobble = (valueNoise(theta * 6, y * 30, seed) - 0.5) * lip * 0.04;
      const i = (py * size + px) * 4;
      let c: RGB;
      let roughness: number;
      if (inside) {
        c = mix(hues.body, hues.pool, 0.35);
        roughness = 0.14;
      } else if (y < edge + wobble) {
        const speck = valueNoise(theta * 40, y * 80, seed + 3);
        c = mix(clay, [clay[0] * 0.7, clay[1] * 0.7, clay[2] * 0.7], speck > 0.78 ? 0.6 : 0);
        roughness = 0.9;
      } else {
        c = glazeAt(recipe.glaze, hues, { theta, y, r, lip, edge, seed, kind, count, rows });
        if (recipe.glaze === 4 && hash(px, py, seed + 7) > 0.985) c = hues.pool;
        roughness = recipe.glaze === 3 && (y - edge < lip * 0.08) ? 0.7 : 0.12;
      }
      colour[i] = c[0];
      colour[i + 1] = c[1];
      colour[i + 2] = c[2];
      colour[i + 3] = 255;
      const g = Math.round(roughness * 255);
      rough[i] = g;
      rough[i + 1] = g;
      rough[i + 2] = g;
      rough[i + 3] = 255;
    }
  }
  return { colour, rough };
}

interface Spot {
  readonly theta: number;
  readonly y: number;
  readonly r: number;
  readonly lip: number;
  readonly edge: number;
  readonly seed: number;
  readonly kind: string;
  readonly count: number;
  readonly rows: readonly number[];
}

/** The glaze colour at one point: the coat, then the way each glaze behaves, then the motif. */
function glazeAt(glaze: number, h: Hues, s: Spot): RGB {
  const { theta, y, lip, edge, seed } = s;
  const k = y / lip;
  const fromEdge = (y - edge) / Math.max(lip - edge, 1e-6);
  let c = mix(h.body, h.thin, ease(0.82, 0.98, k));
  c = mix(c, h.pool, ease(0.4, 0, fromEdge) * 0.8);

  if (glaze === 0) {
    // Celadon: a faint crackle, and grooves that gather darker where the glaze pools.
    const flow = fbm(theta * 2 + seed, y * 2, seed);
    const craze = Math.abs(Math.sin(theta * s.r * 60 + flow * 6) * Math.sin(y * 60 + flow * 4));
    if (craze < 0.05) c = mix(c, h.pool, 0.4);
  } else if (glaze === 1) {
    // Cobalt: brushed blue with lighter strokes that run up the pot.
    const streak = valueNoise(theta * 8, y * 90, seed + 9);
    c = mix(c, h.light, ease(0.7, 0.86, streak) * 0.45);
  } else if (glaze === 2) {
    // Oxblood: a pale lip, and a dark foot.
    c = mix(c, h.light, ease(0.9, 0.98, k) * 0.8);
    c = mix(c, h.pool, ease(0.3, 0.0, fromEdge) * 0.6);
  } else if (glaze === 3) {
    // Tenmoku: the coat breaks to rust on edges and at the lip.
    const break_ = valueNoise(theta * 12, y * 30, seed + 5);
    const edgeRust = ease(lip * 0.08, 0, y - edge) * (break_ > 0.45 ? 1 : 0);
    const lipRust = ease(0.96, 1.0, k) * (break_ > 0.5 ? 0.8 : 0);
    c = mix(c, h.thin, Math.max(edgeRust, lipRust));
  } else {
    // Shino: orange scorch in blotches, and pinholes.
    const blot = fbm(theta * 2.2 + seed, y * 5, seed + 2);
    const scorch = mix(h.body, CLAY_RGB[0]!, 0.7);
    c = mix(c, scorch, ease(0.58, 0.7, blot) * 0.7);
  }

  return motif(c, h, s);
}

function motif(c: RGB, h: Hues, s: Spot): RGB {
  const { theta, y, r, lip, count, rows } = s;
  if (s.kind === 'plain' || rows.length === 0) return c;
  const turn = (((theta / (Math.PI * 2)) * count) % count + count) % count;
  const frac = turn - Math.floor(turn);
  for (const row of rows) {
    if (s.kind === 'bands') {
      if (Math.abs(y - row) < lip * 0.011) return mix(c, h.pool, 0.85);
    } else if (s.kind === 'dots') {
      const centre = (Math.round(turn) / count) * Math.PI * 2;
      const dx = (theta - centre) * r;
      if (Math.hypot(dx, y - row) < lip * 0.022) return mix(c, h.light, 0.9);
    } else if (s.kind === 'waves') {
      const wave = row + lip * 0.025 * Math.sin(turn * Math.PI);
      if (Math.abs(y - wave) < lip * 0.008) return mix(c, h.light, 0.9);
    } else if (s.kind === 'combed') {
      if (Math.abs(y - row) < lip * 0.07 && frac < 0.22) return mix(c, h.pool, 0.7);
    } else if (s.kind === 'leaves') {
      const leaf = 1 - Math.abs(frac - 0.5) * 2;
      if (Math.abs(y - row) < lip * 0.08 * leaf && leaf > 0.05) return mix(c, h.light, 0.85);
    }
  }
  return c;
}
