import { useId } from 'preact/compat';
import { GLAZE_TONES, SEAT_COLORS } from './palette.ts';
import { PotDrawing } from './pot.tsx';

const INK = '#14323b';
/** The colours of a landscape, from the back to the front. */
interface Land {
  readonly sky: string;
  readonly far: string;
  readonly shade: string;
  readonly trees: string;
  readonly near: string;
  readonly light: string;
}

/** A row of little pines standing on a line. */
const pines = (places: readonly (readonly [x: number, y: number, h: number])[]) =>
  places.map(([x, y, h]) => `M${x} ${y - h}l${h * 0.32} ${h}h${-h * 0.64}z`).join('');

const LANDSCAPES = [
  // Meadow
  (c: Land) => <>
    <path d="M0 50C22 38 40 43 60 49C84 56 100 42 120 45V96H0z" fill={c.far} />
    <path d={pines([[8, 56, 17], [18, 58, 13], [27, 57, 9], [94, 56, 10], [104, 57, 15], [114, 55, 19]])} fill={c.trees} />
    <path d="M0 64C30 55 74 58 120 66V96H0z" fill={c.near} />
    <path d="M0 76C36 65 88 70 120 79V86C88 76 40 72 0 84z" fill={c.light} />
  </>,
  // Bare rock above the trees
  (c: Land) => <>
    <path d="M0 58L15 33L27 46L41 27L58 50L76 32L92 49L107 26L120 43V96H0z" fill={c.far} />
    <path d="M15 33L27 46L22 62L12 60zM41 27L58 50L50 62L38 46zM76 32L92 49L84 62L73 48zM107 26L120 43V60L104 48z" fill={c.shade} />
    <path d={pines([[6, 72, 11], [14, 73, 8], [108, 73, 9], [115, 72, 12]])} fill={c.trees} />
    <path d="M0 68C32 60 84 62 120 69V96H0z" fill={c.near} />
    <path d="M0 80C40 70 92 74 120 82V88C90 80 42 77 0 87z" fill={c.light} />
  </>,
  // Snow line
  (c: Land) => <>
    <path d="M0 56L20 25L36 45L61 11L86 47L101 28L120 50V96H0z" fill={c.far} />
    <path d="M20 25L36 45L29 58L21 45zM61 11L86 47L72 62L60 40zM101 28L120 50V64L103 47z" fill={c.shade} />
    <path d="M0 67C32 58 86 60 120 68V96H0z" fill={c.near} />
    <path d="M0 80C40 70 92 74 120 82V88C90 80 42 77 0 87z" fill={c.light} />
  </>,
];

/** On the back of a sketch the land has its own colours. */
const LAND: readonly Land[] = [
  { sky: '#8fcbe8', far: '#6aa66a', shade: '#4f8c58', trees: '#1f5a43', near: '#4c8f45', light: '#5fa352' },
  { sky: '#a9b8e2', far: '#7b7fb4', shade: '#5d6197', trees: '#2f3f63', near: '#565a90', light: '#676ba3' },
  { sky: '#3f86cf', far: '#e9f4fb', shade: '#a9c3e6', trees: '#2f5f9d', near: '#cfe4f3', light: '#e9f4fb' },
];

/** A colour that lies `t` of the way from one to the other. */
const mix = (from: string, to: string, t: number): string =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - t) + parseInt(to.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

/** Behind a pot the land is quiet and takes the colour of its glaze. White has none, so its thin edge lends one, a little stronger. */
const TINTS: readonly Land[] = GLAZE_TONES.map((tones, glaze) => {
  const tint = (t: number) => (glaze === 4 ? mix('#ffffff', tones.thin, t * 1.4) : mix('#ffffff', tones.body, t));
  return { sky: tint(0.16), far: tint(0.3), shade: tint(0.4), trees: tint(0.5), near: tint(0.44), light: tint(0.36) };
});

/**
 * Where the clay was dug, by altitude: earthenware in the meadow, stoneware on the rock, porcelain at the snow line.
 * With a glaze it is the quiet background of a pot, without one the back of a sketch.
 */
export function Landscape({ tier, glaze }: { tier: number; glaze?: number }) {
  const land = glaze === undefined ? LAND[tier]! : TINTS[glaze]!;
  return (
    <svg class="landscape" viewBox="0 0 120 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ background: land.sky }}>{LANDSCAPES[tier]!(land)}</svg>
  );
}

/** The town square, behind a collector. */
export function Square() {
  return (
    <svg class="landscape" viewBox="0 0 96 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="96" height="96" fill="#cfe5f3" />
      <path d="M0 62V48l11-9 11 9v14zM74 62V44l12-9 10 8v19z" fill="#f4f2ec" />
      <path d="M-3 49l14-12 14 12zM71 45l15-12 13 11z" fill="#c8452e" />
      <path d="M22 62V54l9-7 9 7v8z" fill="#e6e4ea" /><path d="M20 55l11-9 11 9z" fill="#a6361f" />
      <path d="M0 62h96v34H0z" fill="#a9b6cf" />
    </svg>
  );
}

export interface KilnPot { readonly sketch: number; readonly seams: number }

/** The climbing kiln drawn flat, for browsers that cannot draw the 3D town. Every potter has a chamber, and their newest pot stands in it. */
export function KilnDrawing({ pots }: { pots: readonly (KilnPot | null)[] }) {
  const bricks = useId();
  const [spots, step] = [pots.length, 18];
  const height = 172 + spots * step;
  return (
    <svg class="kiln-drawing" viewBox={`0 0 ${spots * 116 + 44} ${height}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <pattern id={bricks} width="28" height="20" patternUnits="userSpaceOnUse">
        <rect width="28" height="20" fill="#8a3324" />
        <path d="M1 1h12v8H1zM15 1h12v8H15zM-6 11H6v8H-6zM8 11h12v8H8zM22 11h12v8H22z" fill="#c8452e" />
      </pattern>
      <rect x={spots * 116 - 4} y="8" width="30" height={height - 40 - spots * step} rx="3" fill={`url(#${bricks})`} stroke={INK} stroke-width="2" />
      {pots.map((pot, i) => {
        const y = (spots - 1 - i) * step + 34;
        return (
          <g key={i} transform={`translate(${10 + i * 116} ${y})`}>
            <path d={`M0 0H116V${height - y - 14}H0z`} fill={`url(#${bricks})`} stroke={INK} stroke-width="2" />
            <path d="M14 126V66C14 38 32 22 58 22S102 38 102 66V126z" fill="#1d2f38" stroke={INK} stroke-width="2" />
            <path d="M6 126H110V138H6z" fill="#a9b0b4" stroke={INK} stroke-width="2" />
            {pot ? <svg x="14" y="34" width="88" height="92"><PotDrawing id={pot.sketch} seams={pot.seams} size={88} /></svg> : null}
            <path d="M58-22V6" stroke={INK} stroke-width="3" /><path d="M59-22H86L78-13L86-4H59z" fill={SEAT_COLORS[i]} stroke={INK} stroke-width="2" />
          </g>
        );
      })}
    </svg>
  );
}
