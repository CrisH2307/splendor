import { useId } from 'preact/compat';
import { GOLD_TONES } from './palette.ts';

/**
 * The game's own sign lettering: every glyph is one or more clay coils of even thickness. Capitals stand from 8 to the
 * baseline at 53, small letters start at 24 and tails end at 67. One em is 64 units.
 */
const EM = 64;
const BASE = 53;
const HEIGHT = 74;

/** Room beside a glyph, measured from the middle of its coil: next to a stem, a curve, or an open or slanted side. */
const ROOM = { s: 8.4, r: 7, o: 4.6 } as const;
type Side = keyof typeof ROOM;
type Glyph = readonly [width: number, sides: `${Side}${Side}`, path: string];

const BOWL = 'C0 29.5 5 24 13 24C21 24 26 29.5 26 38.5C26 47.5 21 53 13 53C5 53 0 47.5 0 38.5';
const BOWL_BACK = 'C26 29.5 21 24 13 24C5 24 0 29.5 0 38.5C0 47.5 5 53 13 53C21 53 26 47.5 26 38.5';
const ARCH = 'M0 36.5C0 28.5 5 24 12.5 24C20 24 24 28.5 24 36.5V53';
const ROUND = 'M17.5 8C6 8 0 16 0 30.5C0 45 6 53 17.5 53C29 53 35 45 35 30.5C35 16 29 8 17.5 8Z';

const GLYPHS: Readonly<Record<string, Glyph>> = {
  A: [36, 'oo', 'M0 53L18 8L36 53M6.5 38H29.5'],
  B: [28, 'sr', 'M0 8V53H16C24 53 28 48.5 28 41.5C28 34.5 24 30 16 30H0M0 8H15C22 8 26 12.5 26 19C26 25.5 22 30 15 30'],
  C: [31, 'ro', 'M31 17C28.5 11 24 8 17.5 8C6 8 0 16 0 30.5C0 45 6 53 17.5 53C24 53 28.5 50 31 44'],
  D: [32, 'sr', 'M0 8V53H13C26 53 32 45 32 30.5C32 16 26 8 13 8Z'],
  E: [25, 'so', 'M25 8H0V53H25M0 30H22'],
  F: [24, 'so', 'M24 8H0V53M0 31H21'],
  G: [33, 'rs', 'M31 17C28.5 11 24 8 17.5 8C6 8 0 16 0 30.5C0 45 6 53 17.5 53C27.5 53 33 47 33 37V33H19'],
  H: [31, 'ss', 'M0 8V53M31 8V53M0 30H31'],
  I: [0, 'ss', 'M0 8V53'],
  J: [20, 'os', 'M20 8V39C20 48 16 53 9.5 53C4 53 0.5 50 0 44'],
  K: [30, 'so', 'M0 8V53M29 8L0 36M11 26L30 53'],
  L: [23, 'so', 'M0 8V53H23'],
  M: [38, 'ss', 'M0 53V8L19 38L38 8V53'],
  N: [32, 'ss', 'M0 53V8L32 53V8'],
  O: [35, 'rr', ROUND],
  P: [27, 'sr', 'M0 53V8H15C23 8 27 13.5 27 21C27 28.5 23 34 15 34H0'],
  Q: [35, 'rr', `${ROUND}M22 42L35 56`],
  R: [28, 'so', 'M0 53V8H15C23 8 27 13 27 20.5C27 28 23 33 15 33H0M15 33L28 53'],
  S: [28, 'rr', 'M27 16C25 11 20.5 8 14 8C6 8 1 12.5 1 19C1 26 6 28.5 14 30C22.5 31.5 28 34.5 28 41.5C28 48.5 22.5 53 14 53C6.5 53 1.5 49.5 0 43.5'],
  T: [30, 'oo', 'M0 8H30M15 8V53'],
  U: [31, 'ss', 'M0 8V36C0 47 5.5 53 15.5 53C25.5 53 31 47 31 36V8'],
  V: [34, 'oo', 'M0 8L17 53L34 8'],
  W: [50, 'oo', 'M0 8L12.5 53L25 14L37.5 53L50 8'],
  X: [32, 'oo', 'M0 8L32 53M32 8L0 53'],
  Y: [32, 'oo', 'M0 8L16 32L32 8M16 32V53'],
  Z: [28, 'oo', 'M1 8H28L0 53H28'],
  a: [26, 'rs', `M26 24V53M26 38.5${BOWL_BACK}`],
  b: [26, 'sr', `M0 8V53M0 38.5${BOWL}`],
  c: [23, 'ro', 'M23 29.5C21 26 17.5 24 13 24C5 24 0 29.5 0 38.5C0 47.5 5 53 13 53C17.5 53 21 51 23 47.5'],
  d: [26, 'rs', `M26 8V53M26 38.5${BOWL_BACK}`],
  e: [25.5, 'rr', 'M0 39H25.5C25.5 29.5 20.5 24 12.8 24C5 24 0 29.5 0 38.5C0 47.5 5 53 13 53C18 53 22 51 24 47.5'],
  f: [17, 'oo', 'M17 9.2C15.5 8.4 14 8 12 8C7.5 8 5 11 5 16.5V53M0 25H15'],
  g: [26, 'rs', `M26 24V56C26 63.5 21.5 67.5 13.5 67.5C8.5 67.5 4.5 66 2 63M26 38.5${BOWL_BACK}`],
  h: [24, 'ss', `M0 8V53${ARCH}`],
  i: [0, 'ss', 'M0 24V53M0 10.5V10.6'],
  j: [8, 'os', 'M8 24V58C8 64.5 5 67.5 0 67.5M8 10.5V10.6'],
  k: [23, 'so', 'M0 8V53M22 24L0 42.5M9 35L23 53'],
  l: [0, 'ss', 'M0 8V53'],
  m: [41, 'ss', 'M0 24V53M0 35.5C0 28 4.5 24 11 24C17 24 20.5 28 20.5 35.5V53M20.5 35.5C20.5 28 25 24 31 24C37.5 24 41 28 41 35.5V53'],
  n: [24, 'ss', `M0 24V53${ARCH}`],
  o: [26, 'rr', `M0 38.5${BOWL}Z`],
  p: [26, 'sr', `M0 24V67M0 38.5${BOWL}`],
  q: [26, 'rs', `M26 24V67M26 38.5${BOWL_BACK}`],
  r: [15, 'so', 'M0 24V53M0 37C0 28.5 5 24 11 24C12.5 24 14 24.3 15 25'],
  s: [23, 'rr', 'M22 29C20 25.5 16.5 24 11.5 24C5 24 0.5 27 0.5 31.5C0.5 36 5 37.7 11.5 38.5C18.5 39.4 23 41.5 23 46C23 50.5 18.5 53 11.5 53C6 53 2 51.5 0 48'],
  t: [16, 'oo', 'M5 12V44C5 50 8 53 13 53C14.5 53 15.5 52.7 16 52.5M0 25H15'],
  u: [24, 'ss', 'M24 24V53M0 24V40.5C0 48.5 4 53 11.5 53C19 53 24 48.5 24 40.5'],
  v: [24, 'oo', 'M0 24L12 53L24 24'],
  w: [38, 'oo', 'M0 24L9.5 53L19 28L28.5 53L38 24'],
  x: [23, 'oo', 'M0 24L23 53M23 24L0 53'],
  y: [25, 'oo', 'M0 24L12.8 52M25 24L11 60C9 65 6.5 67.5 1 67'],
  z: [21, 'oo', 'M0 24H21L0 53H21'],
  0: [26, 'rr', 'M13 8C4.5 8 0 16 0 30.5C0 45 4.5 53 13 53C21.5 53 26 45 26 30.5C26 16 21.5 8 13 8Z'],
  1: [26, 'rr', 'M4 18L15.5 8V53'],
  2: [26, 'rr', 'M1 19C1.5 12 6 8 13 8C20 8 25 12 25 19C25 24 22 28 17 33L0.5 53H26'],
  3: [26, 'rr', 'M2 8H24L12 26C21 26 26 31 26 39.5C26 47.5 20.5 53 12.5 53C6 53 1.5 50 0 44'],
  4: [26, 'rr', 'M18.5 53V8.5L0 41.5H27'],
  5: [26, 'rr', 'M23.5 8H4L2 29.5C5 26 9 24.5 13.5 24.5C21 24.5 26 30 26 38.5C26 47.5 20.5 53 12.5 53C6.5 53 2 50.5 0 45.5'],
  6: [26, 'rr', 'M20 8C8 14 0 25 0 38.5C0 47.5 5 53 13 53C21 53 26 47.5 26 39C26 30.5 21 25 13.5 25C7.5 25 2.5 28.5 0.5 34'],
  7: [26, 'rr', 'M0 8H26L9 53'],
  8: [26, 'rr', 'M13 8C6 8 2 12 2 18.5C2 25 6 29 13 29C20 29 24 25 24 18.5C24 12 20 8 13 8ZM13 29C5 29 0 33.5 0 41C0 48.5 5 53 13 53C21 53 26 48.5 26 41C26 33.5 21 29 13 29Z'],
  9: [26, 'rr', 'M6 53C18 47 26 36 26 22.5C26 13.5 21 8 13 8C5 8 0 13.5 0 22C0 30.5 5 36 12.5 36C18.5 36 23.5 32.5 25.5 27'],
  '.': [0, 'rr', 'M0 52.9V53'],
  ',': [2, 'oo', 'M2 52L0 60'],
  "'": [0, 'rr', 'M0 8V17'],
  '!': [0, 'ss', 'M0 8V37M0 52.9V53'],
  '?': [22, 'or', 'M0 17C1 11 5 8 11 8C18 8 22 12 22 18C22 27 11 27 11 38M11 52.9V53'],
  '-': [14, 'oo', 'M0 36H14'],
  '+': [24, 'oo', 'M0 34H24M12 22V46'],
  ':': [0, 'rr', 'M0 27.9V28M0 52.9V53'],
};
const SPACE = 17;

/** Pairs that leave a hole when set at their normal distance. */
const OVERHANG = /^(?:[TVWYF][aceodqgsu.,]|P[.,a]|L[TVY']|r[acdeogq.,])$/;

function layOut(text: string, track = 0): { places: { x: number; d: string }[]; width: number } {
  const places: { x: number; d: string }[] = [];
  let x = 0;
  let last = '';
  for (const letter of text) {
    const glyph = GLYPHS[letter];
    if (!glyph) {
      x += SPACE;
      last = '';
      continue;
    }
    const [width, sides, d] = glyph;
    if (OVERHANG.test(last + letter)) x -= 5;
    x += ROOM[sides[0] as Side];
    places.push({ x, d });
    x += width + ROOM[sides[1] as Side] + track;
    last = letter;
  }
  return { places, width: x };
}

/** Text in the sign lettering. It takes its size and colour from the text around it. `edge` adds an outline, for names on the picture. */
export function Lettering({ text, weight = 9.4, edge }: { text: string; weight?: number; edge?: string }) {
  const { places, width } = layOut(text);
  const pad = edge ? 4 : 0;
  const coils = places.map(({ x, d }, i) => <path key={i} d={d} transform={`translate(${x.toFixed(1)} 0)`} />);
  return (
    <span class="lettering">
      <svg
        viewBox={`${-pad} 0 ${(width + 2 * pad).toFixed(1)} ${HEIGHT}`} aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"
        style={{ width: `${((width + 2 * pad) / EM).toFixed(3)}em`, height: `${HEIGHT / EM}em`, verticalAlign: `${(BASE - HEIGHT) / EM}em` }}
      >
        {edge ? <g stroke={edge} stroke-width={weight + 7}>{coils}</g> : null}
        <g stroke={edge ? '#ffffff' : 'currentColor'} stroke-width={weight}>{coils}</g>
      </svg>
      <span class="sr-only">{text}</span>
    </span>
  );
}

/** One crack through the whole name, with side cracks. Only the clay shows it. */
const CRACK = 'M-8 47L14 37L24 41L45 25L60 31L83 18L98 33L113 27L131 41L151 31L163 43L186 30L203 37L219 22L236 36L252 29L271 42L290 27L304 33L326 14';
const BRANCHES = 'M45 25L41 9M98 33L93 56M131 41L137 58M186 30L181 14M236 36L240 57M290 27L287 8M163 43L160 58';

/** The name of the game: white coils with a deep blue edge, broken once and mended with one gold seam. */
export function Wordmark({ height = 40 }: { height?: number }) {
  const { places, width } = layOut('Goldseam', 1.6);
  const clay = useId();
  // Small, only the one long crack stays legible.
  const small = height < 60;
  const seam = small ? CRACK : CRACK + BRANCHES;
  const coils = places.map(({ x, d }, i) => <path key={i} d={d} transform={`translate(${x.toFixed(1)} 0)`} />);
  return (
    <svg class="wordmark" height={height} viewBox={`-3 -2 ${(width + 6).toFixed(1)} 66`} role="img" aria-label="Goldseam" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <mask id={clay} maskUnits="userSpaceOnUse" x="-10" y="-10" width={width + 20} height="90">
        <g stroke="#ffffff" stroke-width="9.6">{coils}</g>
      </mask>
      <g stroke="#16336b" stroke-width="15.6">{coils}</g>
      <g stroke="#ffffff" stroke-width="9.6">{coils}</g>
      <g mask={`url(#${clay})`}>
        <path d={seam} stroke={GOLD_TONES.pool} stroke-width={small ? 0 : 4.6} />
        <path d={seam} stroke={GOLD_TONES.body} stroke-width={small ? 3.6 : 3} />
      </g>
    </svg>
  );
}
