import { PLATE, SPIRAL, wellOf, type Well } from '../art/marks.ts';
import { CLAY, GLAZE_TONES, type Tones } from '../art/palette.ts';
import type { PotRecipe } from '../art/recipe.ts';
import { ease, fbm, hash, valueNoise } from './noise.ts';
import type { BodyProfile } from './potShape.ts';

type RGB = [number, number, number];

const TURN = Math.PI * 2;
const toRgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

type Hues = Record<'thin' | 'body' | 'pool' | 'light', RGB>;
const HUES: readonly Hues[] = GLAZE_TONES.map((t: Tones) => ({ thin: toRgb(t.thin), body: toRgb(t.body), pool: toRgb(t.pool), light: toRgb(t.light) }));
const CLAY_RGB = CLAY.map(toRgb);
const SCORCH = CLAY_RGB[0]!;

function blend(c: RGB, to: RGB, amount: number): void {
  if (amount <= 0) return;
  c[0] += (to[0] - c[0]) * amount;
  c[1] += (to[1] - c[1]) * amount;
  c[2] += (to[2] - c[2]) * amount;
}

/** 1 on a line of this half width and 0 beside it, with an edge one pixel soft. */
const line = (distance: number, half: number, px: number): number => 1 - ease(half - px / 2, half + px / 2, Math.abs(distance));

/** A place on the pot in its own units. `length` is once round it, or 0 on the flat face of a plate. */
interface Place {
  readonly x: number;
  readonly y: number;
  readonly length: number;
}

/** Noise that has no join at the back: near the end of the turn it fades into its own beginning. */
function noise(p: Place, sx: number, sy: number, seed: number, grain = valueNoise): number {
  const here = grain(p.x * sx, p.y * sy, seed);
  const w = p.length > 0 ? ease(0.8, 1, p.x / p.length) : 0;
  return w > 0 ? here + (grain((p.x - p.length) * sx, p.y * sy, seed) - here) * w : here;
}

/** Scattered points, about `size` apart: how far the nearest two are, in sizes, and a number that belongs to the nearest. */
function scatter(p: Place, size: number, seed: number): [near: number, next: number, id: number] {
  const round = p.length > 0 ? Math.max(3, Math.round(p.length / size)) : 0;
  const x = round ? (p.x / p.length) * round : p.x / size;
  const y = p.y / size;
  let [near, next, id] = [9, 9, 0];
  for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
    const cell = round ? (i + round) % round : i;
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      const d = Math.hypot(i + hash(cell, j, seed) - x, j + hash(cell, j, seed + 1) - y);
      if (d < near) [near, next, id] = [d, near, hash(cell, j, seed + 2)];
      else if (d < next) next = d;
    }
  }
  return [near, next, id];
}

/** How each glaze takes the fire. `thin` is 1 where the coat is thinnest, on edges. Gives how rough the glaze is. */
const COATS: readonly ((c: RGB, h: Hues, p: Place, thin: number, seed: number) => number)[] = [
  // Celadon: a net of fine cracks below the surface.
  (c, h, p, thin, seed) => {
    const [near, next] = scatter(p, 0.11, seed);
    blend(c, h.thin, thin * 0.8);
    blend(c, h.pool, (1 - ease(0.015, 0.07, next - near)) * 0.42);
    return 0.1;
  },
  // Cobalt: the brush leaves lighter strokes.
  (c, h, p, thin, seed) => {
    const stroke = noise(p, 5, 44, seed + 9);
    blend(c, h.thin, thin * 0.7);
    blend(c, h.light, ease(0.6, 0.78, stroke) * (0.1 + 0.55 * noise(p, 11, 210, seed + 4)));
    return 0.12;
  },
  // Oxblood: clouds in the red, and a pale edge.
  (c, h, p, thin, seed) => {
    blend(c, h.pool, ease(0.45, 0.75, noise(p, 5, 4, seed + 2, fbm)) * 0.6);
    blend(c, h.light, thin * 0.85);
    return 0.08;
  },
  // Tenmoku: the black breaks to rust in fine runs where it is thin.
  (c, h, p, thin, seed) => {
    const fur = noise(p, 80, 5, seed + 5);
    const rust = Math.min(1, thin * (0.45 + fur));
    blend(c, h.thin, rust);
    return 0.12 + 0.3 * rust;
  },
  // Shino: orange scorch, and pinholes.
  (c, h, p, thin, seed) => {
    blend(c, SCORCH, ease(0.54, 0.68, noise(p, 5, 7, seed + 2, fbm)) * 0.55 + thin * 0.3);
    const [near, , id] = scatter(p, 0.055, seed + 7);
    if (id > 0.45) blend(c, h.pool, (1 - ease(0.05, 0.13, near)) * 0.9);
    return 0.22;
  },
];

/** The marks a potter makes round a wall. Gives how much of the mark covers this place. */
function wallMotif(recipe: PotRecipe, theta: number, y: number, r: number, px: number): number {
  const { kind, rows, count } = recipe.motif;
  const lip = recipe.wall.at(-1)![1];
  const turn = (theta / TURN) * count;
  const across = ((turn - Math.floor(turn) - 0.5) / count) * TURN * r;
  let mark = 0;
  for (const row of rows) {
    const up = y - row;
    if (kind === 'bands') mark = Math.max(mark, line(up, 0.007, px));
    else if (kind === 'dots') mark = Math.max(mark, line(Math.hypot(across, up), 0.019, px));
    else if (kind === 'waves') mark = Math.max(mark, line(up - lip * 0.03 * Math.sin(turn * Math.PI * 2), 0.007, px));
    else if (kind === 'combed') mark = Math.max(mark, line(up, lip * 0.07, px) * line(across, 0.008, px));
    else if (kind === 'leaves') mark = Math.max(mark, line(Math.hypot(across / 0.022, up / 0.045) - 0.5, 0.5, px / 0.022));
  }
  return mark;
}

/** The marks on the rim of a plate. x and y run from its middle in shares of the radius, y down. */
function rimMotif(recipe: PotRecipe, x: number, y: number, px: number): number {
  const { kind } = recipe.motif;
  const r = Math.hypot(x, y);
  if (r < 0.64 || r > 0.9) return 0;
  if (kind === 'bands') return line(r - 0.77, 0.022, px);
  const step = TURN / (recipe.motif.count + 6);
  const slant = kind === 'waves' || kind === 'leaves' ? 0.16 * ((r - 0.69) / 0.17) : 0;
  const angle = Math.atan2(x, -y) - slant;
  const aside = (angle - Math.round(angle / step) * step) * r;
  if (kind === 'dots' || kind === 'plain') return line(Math.hypot(aside, r - 0.77), kind === 'dots' ? 0.042 : 0.022, px);
  return line(aside, kind === 'leaves' ? 0.04 : 0.02, px) * line(r - 0.775, 0.085, px);
}

/** How much of the painted well covers a place on the face of a plate. */
function wellMark({ spiral, sprig, patches }: Well, x: number, y: number, px: number): number {
  const r = Math.hypot(x, y);
  if (spiral !== null) {
    const { turns, from, to } = SPIRAL;
    if (r < from || r > to) return 0;
    const pitch = (to - from) / turns;
    const off = r - from - (pitch * (Math.atan2(x, -y) - spiral)) / TURN;
    return line(off - Math.round(off / pitch) * pitch, 0.034, px) * (0.5 + 0.5 * valueNoise(r * 130, x * 5, 6));
  }
  let mark = 0;
  for (const leaf of sprig) {
    const [dx, dy] = [x - leaf.x, y - leaf.y];
    const along = dx * Math.sin(leaf.angle) - dy * Math.cos(leaf.angle);
    if (along > 0 && along < leaf.length) mark = Math.max(mark, line(dx * Math.cos(leaf.angle) + dy * Math.sin(leaf.angle), 0.055 * Math.sin((along / leaf.length) * Math.PI), px));
  }
  patches.forEach(([ex, ey], i) => {
    mark = Math.max(mark, 1 - ease(0.8, 1.1, Math.hypot((x - ex) / (0.15 + (i % 3) * 0.05), (y - ey) / (0.1 + (i % 2) * 0.05))));
  });
  return mark;
}

/** Paint for a pot, both pictures `width` by `height` in RGBA. */
export interface Paint {
  readonly width: number;
  readonly height: number;
  readonly colour: Uint8ClampedArray<ArrayBuffer>;
  /** Red is how high the surface stands, green is how rough it is. */
  readonly relief: Uint8ClampedArray<ArrayBuffer>;
}

/** Paints a pot from its recipe. Across a picture is the way round the pot, and up it is the way along the profile. */
export function paintGlaze(recipe: PotRecipe, profile: BodyProfile, width: number, height: number): Paint {
  const colour = new Uint8ClampedArray(width * height * 4);
  const relief = new Uint8ClampedArray(width * height * 4);
  const hues = HUES[recipe.glaze]!;
  const coat = COATS[recipe.glaze]!;
  const clay = CLAY_RGB[recipe.tier]!;
  const dusk: RGB = [clay[0] * 0.72, clay[1] * 0.72, clay[2] * 0.72];
  const ink = recipe.glaze === 2 || recipe.glaze === 3 ? hues.light : hues.pool;
  const { points, lip } = profile;
  const [rim, top] = points[lip]!;
  const { seed, runs, bare } = recipe;
  const well = wellOf(recipe);
  const brushed = recipe.glaze === 4 ? SCORCH : recipe.glaze === 3 ? hues.thin : hues.light;
  /** The brush and the runs go round a plate and out from its middle. Everything else lies flat on it. */
  const polar = recipe.glaze === 1 || recipe.glaze === 3;
  // One pixel is about this big on the pot.
  const px = Math.max((TURN * recipe.radius) / width, (points.length * 0.022) / height);
  const length = TURN * recipe.radius;

  /** The face of a plate: a rim with the motif, and a well where the glaze pools and the brush went. */
  const paintFace = (c: RGB, x: number, y: number): number => {
    const r = Math.hypot(x, y);
    const soft = px / rim;
    blend(c, hues.pool, (1 - ease(0.6, 0.64, r)) * 0.42);
    const angle = Math.atan2(x, y) + Math.PI;
    const place = polar ? { x: angle * recipe.radius, y: r * rim, length } : { x: x * rim, y: y * rim, length: 0 };
    const rough = coat(c, hues, place, ease(0.86, 0.97, r), seed);
    blend(c, brushed, wellMark(well, x, y, soft) * 0.6);
    blend(c, hues.pool, line(r - 0.62, 0.018, soft) * 0.75);
    blend(c, ink, rimMotif(recipe, x, y, soft) * 0.7);
    return rough;
  };

  const c: RGB = [0, 0, 0];
  for (let py = 0; py < height; py++) {
    const f = (1 - (py + 0.5) / height) * (points.length - 1);
    const j = Math.min(points.length - 2, Math.floor(f));
    const [r0, y0] = points[j]!;
    const [r1, y1] = points[j + 1]!;
    const r = r0 + (r1 - r0) * (f - j);
    const y = y0 + (y1 - y0) * (f - j);
    for (let col = 0; col < width; col++) {
      const theta = ((col + 0.5) / width) * TURN;
      const place: Place = { x: theta * recipe.radius, y, length };
      c[0] = hues.body[0];
      c[1] = hues.body[1];
      c[2] = hues.body[2];
      let rough: number;
      let high = 0.7;
      if (f <= lip) {
        // The outside. The glaze stops above the foot, in fingers that ran down in the fire.
        const at = (theta / TURN) * runs.length;
        const i = Math.floor(at) % runs.length;
        const run = runs[i]! + (runs[(i + 1) % runs.length]! - runs[i]!) * (at - Math.floor(at));
        const above = y - (bare - run) - (noise(place, 9, 30, seed) - 0.5) * 0.03;
        const share = above / Math.max(top - bare, 0.01);
        blend(c, hues.pool, ease(0.45, 0, share) * 0.75);
        rough = coat(c, hues, place, ease(0.88, 1, y / top), seed);
        const mark = wallMotif(recipe, theta, y, r, px);
        blend(c, ink, mark * 0.75);
        const glazed = ease(-px, px, above);
        high -= mark * 0.25;
        if (glazed < 1) {
          const speck = noise(place, 45, 80, seed + 3);
          blend(c, speck > 0.78 ? dusk : clay, 1 - glazed);
          rough += (0.92 - rough) * (1 - glazed);
        }
        // The coat ends in a thick roll, and bare clay keeps the rings of the wheel.
        high = glazed * (high + 0.3 * ease(0.035, 0.005, above)) + (1 - glazed) * (0.15 + 0.08 * Math.sin(y * 260));
      } else if (recipe.form === PLATE) {
        rough = paintFace(c, (Math.sin(theta) * r) / rim, (Math.cos(theta) * r) / rim);
      } else {
        // The inside is darker the deeper it goes. A lid is thin at its own edge.
        const lidded = recipe.lid.length > 0;
        blend(c, hues.pool, lidded ? 0 : 0.2 + 0.5 * (1 - y / top));
        rough = coat(c, hues, place, lidded ? ease(0.05, 0, y - top) * 0.8 : 0, seed);
      }
      const i = (py * width + col) * 4;
      colour[i] = c[0];
      colour[i + 1] = c[1];
      colour[i + 2] = c[2];
      relief[i] = high * 255;
      relief[i + 1] = rough * 255;
      colour[i + 3] = relief[i + 3] = 255;
    }
  }
  return { width, height, colour, relief };
}
