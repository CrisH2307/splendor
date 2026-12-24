import { GOLD_TONES } from './palette.ts';

/** Each letter is a stroke built like a coil of clay, on a 60-unit line. The gold seams sit on top. */
const LETTERS: { x: number; d: string }[] = [
  { x: 0, d: 'M30 24C24 20 19 19 15 19C7 19 3 26 3 36C3 46 8 53 16 53C23 53 28 49 30 42M30 36H18' },
  { x: 40, d: 'M17 24C9 24 4 29 4 38C4 47 9 53 17 53C25 53 30 47 30 38C30 29 25 24 17 24Z' },
  { x: 82, d: 'M12 6V53' },
  { x: 100, d: 'M28 6V53M28 38C28 29 23 24 16 24C8 24 4 29 4 38C4 47 9 53 16 53C23 53 28 49 28 40' },
  { x: 140, d: 'M28 27C25 24 21 23 16 23C10 23 6 26 6 31C6 36 10 38 16 39C23 40 28 42 28 47C28 51 24 54 16 54C11 54 7 52 4 49' },
  { x: 180, d: 'M4 39H30C30 30 25 24 17 24C9 24 4 30 4 39C4 48 9 53 17 53C22 53 27 51 30 47' },
  { x: 220, d: 'M30 24V53M30 38C27 29 22 24 15 24C8 24 4 29 4 38C4 47 8 53 15 53C22 53 30 48 30 40' },
  { x: 260, d: 'M4 53V24M4 37C6 29 11 24 17 24C22 24 25 27 25 33V53M25 37C27 29 32 24 38 24C43 24 46 27 46 33V53' },
];

/** Thin gold seams that run through a few letters. */
const SEAMS = ['M10 34L22 30L28 22', 'M115 33L124 45', 'M254 36L264 33L276 39', 'M226 45L238 40'];

/** The word Goldseam: thick white clay strokes with a deep blue edge and fine gold seams. */
export function Wordmark({ height = 40 }: { height?: number }) {
  return (
    <svg height={height} viewBox="-8 0 330 62" role="img" aria-label="Goldseam">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        {LETTERS.map(({ x, d }) => <path key={x} d={d} transform={`translate(${x} 0)`} stroke="#16336b" stroke-width="15" />)}
        {LETTERS.map(({ x, d }) => <path key={`f${x}`} d={d} transform={`translate(${x} 0)`} stroke="#ffffff" stroke-width="9" />)}
        {SEAMS.map((d) => <path key={d} d={d} stroke={GOLD_TONES.pool} stroke-width="2.6" />)}
        {SEAMS.map((d) => <path key={`g${d}`} d={d} stroke={GOLD_TONES.body} stroke-width="1.5" />)}
      </g>
    </svg>
  );
}
