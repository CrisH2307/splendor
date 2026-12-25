/** One set of colours for the drawings, the 3D scene and the page. */
export interface Tones {
  /** Where the coat is thin, on edges and ridges. */
  readonly thin: string;
  readonly body: string;
  /** Where it gathers, low on the pot and in grooves. */
  readonly pool: string;
  readonly light: string;
  /** For outlines and marks on white. */
  readonly line: string;
}

/**
 * Same order as GLAZES: green, blue, red, black and white, as far apart as they go. The five bodies also go from light
 * to dark (shino, celadon, cobalt, oxblood, tenmoku), so they stay apart without any hue.
 */
export const GLAZE_TONES: readonly Tones[] = [
  { thin: '#b5e0c9', body: '#52ad84', pool: '#2a6d52', light: '#e6f7ee', line: '#1f5a43' },
  { thin: '#93b9f2', body: '#2c64ca', pool: '#14326f', light: '#d6e5fb', line: '#163a80' },
  { thin: '#dd6f60', body: '#a51b28', pool: '#54090f', light: '#f7b3a7', line: '#6a0e18' },
  { thin: '#b0662f', body: '#2e2019', pool: '#140c09', light: '#d7965f', line: '#1c120d' },
  { thin: '#f0c096', body: '#f9f4eb', pool: '#d8cbb4', light: '#ffffff', line: '#7d6845' },
];

/** Gold is for repair and for nothing else on screen. */
export const GOLD_TONES: Tones = { thin: '#f5c65a', body: '#e3a71f', pool: '#8f5e08', light: '#fde7ad', line: '#8f5e08' };

const INK = '#14323b';
/** What can be read on each glaze, and then on gold. */
export const ON_GLAZE: readonly string[] = [INK, '#ffffff', '#ffffff', '#ffffff', INK, INK];

/** Same order as TIERS. */
export const CLAY: readonly string[] = ['#c0673f', '#a38b70', '#f4f2ec'];

/** One colour per seat, all of them far from every glaze and from gold. */
export const SEAT_COLORS: readonly string[] = ['#d1497b', '#008a9b', '#6e56c4', '#dd6b20'];

/** A closed outline through these points, with its corners rounded. */
function rounded(points: readonly (readonly [number, number])[], radius: number): string {
  return points.map(([x, y], i) => {
    const [from, to] = [points.at(i - 1)!, points[(i + 1) % points.length]!].map(([px, py]) => {
      const t = radius / Math.hypot(px - x, py - y);
      return `${(x + (px - x) * t).toFixed(2)} ${(y + (py - y) * t).toFixed(2)}`;
    });
    return `${i === 0 ? 'M' : 'L'}${from}Q${x} ${y} ${to}`;
  }).join('') + 'z';
}

/** Every glaze has a shape of its own in a 24 by 24 box, and so has gold, so colour is never the only cue. */
export const SHAPES: readonly string[] = [
  'M12 1.2a10.8 10.8 0 1 0 0 21.6a10.8 10.8 0 1 0 0-21.6z',
  // Its sides bulge, or a number has no room between them.
  'M13.47 1.26A36.2 36.2 0 0 1 24.33 19.04A2.2 2.2 0 0 1 22.86 21.7A36.2 36.2 0 0 1 1.14 21.7A2.2 2.2 0 0 1 -0.33 19.04A36.2 36.2 0 0 1 10.53 1.26A2.2 2.2 0 0 1 13.47 1.26z',
  rounded([[2, 2], [22, 2], [22, 22], [2, 22]], 3.6),
  rounded([[12, -1.4], [25.4, 12], [12, 25.4], [-1.4, 12]], 4),
  rounded([[12, 0], [22.6, 6], [22.6, 18], [12, 24], [1.4, 18], [1.4, 6]], 2.6),
  'M12 1.5C17.5 1.5 22.5 5 22.5 11C22.5 17.5 17.5 22.5 11.5 22.5C6 22.5 1.5 18 1.5 12.5C1.5 6.5 6 1.5 12 1.5z',
];
