import { useId } from 'preact/compat';
import { GLAZE_TONES, MARKS, SEAT_COLORS } from './palette.ts';
import { PotDrawing } from './pot.tsx';

const INK = '#14323b';
const PINE = '#3e7b47';

/** A row of little pines standing on a line. */
const pines = (places: readonly (readonly [x: number, y: number, h: number])[]) =>
  places.map(([x, y, h]) => `M${x} ${y - h}l${h * 0.32} ${h}h${-h * 0.64}z`).join('');

const LANDSCAPES = [
  // Meadow
  <>
    <rect width="120" height="96" fill="#d3e9f5" />
    <path d="M0 50C22 38 40 43 60 49C84 56 100 42 120 45V96H0z" fill="#a5c99b" />
    <path d={pines([[8, 56, 17], [18, 58, 13], [27, 57, 9], [94, 56, 10], [104, 57, 15], [114, 55, 19]])} fill={PINE} />
    <path d="M0 64C30 55 74 58 120 66V96H0z" fill="#7daa4b" />
    <path d="M0 76C36 65 88 70 120 79V86C88 76 40 72 0 84z" fill="#96bf60" />
  </>,
  // Bare rock above the trees
  <>
    <rect width="120" height="96" fill="#b9daf0" />
    <path d="M0 58L15 33L27 46L41 27L58 50L76 32L92 49L107 26L120 43V96H0z" fill="#aeb0cd" />
    <path d="M15 33L27 46L22 62L12 60zM41 27L58 50L50 62L38 46zM76 32L92 49L84 62L73 48zM107 26L120 43V60L104 48z" fill="#8486af" />
    <path d={pines([[6, 72, 11], [14, 73, 8], [108, 73, 9], [115, 72, 12]])} fill={PINE} />
    <path d="M0 68C32 60 84 62 120 69V96H0z" fill="#93ab86" />
    <path d="M10 82l9-4 7 5-5 4zM96 85l8-4 9 4-4 4z" fill="#aeb0cd" />
  </>,
  // Snow line
  <>
    <rect width="120" height="96" fill="#7fb8e4" />
    <path d="M0 56L20 25L36 45L61 11L86 47L101 28L120 50V96H0z" fill="#ffffff" />
    <path d="M20 25L36 45L29 58L21 45zM61 11L86 47L72 62L60 40zM101 28L120 50V64L103 47z" fill="#b3bfe0" />
    <path d="M0 67C32 58 86 60 120 68V96H0z" fill="#eef7fb" />
    <path d="M0 80C40 70 92 74 120 82V88C90 80 42 77 0 87z" fill="#cfe2f0" />
  </>,
];

/** Where the clay was dug, by altitude: earthenware in the meadow, stoneware on the rock, porcelain at the snow line. */
export function Landscape({ tier }: { tier: number }) {
  return <svg class="landscape" viewBox="0 0 120 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{LANDSCAPES[tier]}</svg>;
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

/** A glass jar of glaze, filled to how much is in it. */
export function GlazeJar({ glaze, count }: { glaze: number; count: number }) {
  const tone = GLAZE_TONES[glaze]!;
  const glass = useId();
  const top = 60 - 42 * Math.min(1, count / 9);
  return (
    <svg class="glaze-jar" viewBox="0 0 56 64" aria-hidden="true" stroke-linejoin="round">
      <clipPath id={glass}><path d="M12 14C7 18 5 22 5 29V51C5 58 8 61 15 61H41C48 61 51 58 51 51V29C51 22 49 18 44 14z" /></clipPath>
      <g clip-path={`url(#${glass})`}>
        <rect width="56" height="64" fill="#eef6fa" />
        {count > 0 ? (
          <g class="glaze-level" style={{ transform: `translateY(${top}px)` }}>
            <path d="M0 3Q14-2 28 2T56 2V64H0z" fill={tone.body} />
            <path d="M0 3Q14-2 28 2T56 2V6Q42 8 28 5T0 7z" fill={tone.thin} />
            <path d="M39 4H56V64H39z" fill={tone.pool} opacity="0.34" />
          </g>
        ) : null}
        <path d="M11 24V48" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round" opacity="0.75" />
      </g>
      <path d="M12 14C7 18 5 22 5 29V51C5 58 8 61 15 61H41C48 61 51 58 51 51V29C51 22 49 18 44 14z" fill="none" stroke={INK} stroke-width="2" />
      <rect x="11" y="3" width="34" height="11" rx="3" fill="#8a6a4c" stroke={INK} stroke-width="2" />
      <rect x="18" y="30" width="20" height="20" rx="4" fill="#f7fbfc" stroke={INK} stroke-width="1.4" />
      <path d={MARKS[glaze]} transform="translate(20 32)" fill={tone.line} fill-rule="evenodd" />
    </svg>
  );
}

export interface KilnPot { readonly sketch: number; readonly seams: number; readonly seat: number }

/** The climbing kiln drawn flat, for browsers that cannot draw the 3D town. */
export function KilnDrawing({ spots, pots }: { spots: number; pots: readonly KilnPot[] }) {
  const bricks = useId();
  const step = 18;
  const height = 172 + spots * step;
  return (
    <svg class="kiln-drawing" viewBox={`0 0 ${spots * 116 + 44} ${height}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <pattern id={bricks} width="28" height="20" patternUnits="userSpaceOnUse">
        <rect width="28" height="20" fill="#8a3324" />
        <path d="M1 1h12v8H1zM15 1h12v8H15zM-6 11H6v8H-6zM8 11h12v8H8zM22 11h12v8H22z" fill="#c8452e" />
      </pattern>
      <rect x={spots * 116 - 4} y="8" width="30" height={height - 40 - spots * step} rx="3" fill={`url(#${bricks})`} stroke={INK} stroke-width="2" />
      {Array.from({ length: spots }, (_, i) => {
        const pot = pots[i];
        const y = (spots - 1 - i) * step + 34;
        return (
          <g key={i} transform={`translate(${10 + i * 116} ${y})`}>
            <path d={`M0 0H116V${height - y - 14}H0z`} fill={`url(#${bricks})`} stroke={INK} stroke-width="2" />
            <path d="M14 126V66C14 38 32 22 58 22S102 38 102 66V126z" fill="#1d2f38" stroke={INK} stroke-width="2" />
            <path d="M6 126H110V138H6z" fill="#a9b0b4" stroke={INK} stroke-width="2" />
            {pot ? (
              <>
                <svg x="14" y="34" width="88" height="92" class="raw-pot"><PotDrawing id={pot.sketch} seams={pot.seams} size={88} /></svg>
                <path d="M58-22V6" stroke={INK} stroke-width="3" /><path d="M59-22H86L78-13L86-4H59z" fill={SEAT_COLORS[pot.seat]} stroke={INK} stroke-width="2" />
              </>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
