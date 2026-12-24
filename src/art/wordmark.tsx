import { GOLD_TONES } from './palette.ts';

/**
 * Each letter is one clay coil on a 60-unit line. `seam` is a stretch of that coil, as [start, length] in per cent
 * of the coil's length, that gold runs along.
 */
const LETTERS: { x: number; d: string; seam?: [number, number] }[] = [
  { x: 0, d: 'M28 27C25 23 21 22 16 22C9 22 4 28 4 38C4 47 9 54 17 54C24 54 29 50 30 43L30 37L19 37', seam: [4, 30] },
  { x: 40, d: 'M17 24C9 24 4 29 4 38C4 47 9 53 17 53C25 53 30 47 30 38C30 29 25 24 17 24Z' },
  { x: 82, d: 'M12 6V53' },
  { x: 100, d: 'M28 6V53M28 38C28 29 23 24 16 24C8 24 4 29 4 38C4 47 9 53 16 53C23 53 28 49 28 40', seam: [52, 26] },
  { x: 140, d: 'M27 28C24 24.5 20.5 23 16 23C9.5 23 5 26.5 5 31C5 36 9 38.5 16 39C23.5 39.5 28 42 28 47C28 51.5 23.5 54 16 54C11 54 7 52.5 4.5 49.5', seam: [30, 22] },
  { x: 180, d: 'M4 39H30C30 30 25 24 17 24C9 24 4 30 4 39C4 48 9 53 17 53C22 53 27 51 30 47' },
  { x: 220, d: 'M30 24V53M30 38C27 29 22 24 15 24C8 24 4 29 4 38C4 47 8 53 15 53C22 53 30 48 30 40', seam: [58, 22] },
  { x: 260, d: 'M4 53V24M4 37C6 29 11 24 17 24C22 24 25 27 25 33V53M25 37C27 29 32 24 38 24C43 24 46 27 46 33V53', seam: [6, 20] },
];

/** The word Goldseam: thick white clay strokes with a deep blue edge and fine gold seams along the coils. */
export function Wordmark({ height = 40 }: { height?: number }) {
  return (
    <svg height={height} viewBox="-8 0 330 62" role="img" aria-label="Goldseam">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        {LETTERS.map(({ x, d }) => <path key={x} d={d} transform={`translate(${x} 0)`} stroke="#16336b" stroke-width="15" />)}
        {LETTERS.map(({ x, d }) => <path key={`f${x}`} d={d} transform={`translate(${x} 0)`} stroke="#ffffff" stroke-width="9" />)}
        {LETTERS.map(({ x, d, seam }) => seam && (
          <g key={`s${x}`} transform={`translate(${x} 0)`}>
            <path d={d} pathLength="100" stroke={GOLD_TONES.pool} stroke-width="2.8"
              stroke-dasharray={`${seam[1]} ${100 - seam[1]}`} stroke-dashoffset={-seam[0]} />
            <path d={d} pathLength="100" stroke={GOLD_TONES.body} stroke-width="1.6"
              stroke-dasharray={`${seam[1]} ${100 - seam[1]}`} stroke-dashoffset={-seam[0]} />
          </g>
        ))}
      </g>
    </svg>
  );
}
