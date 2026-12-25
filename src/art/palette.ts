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

/** A mark per glaze, then gold, drawn in a 16 by 16 box, so colour is never the only cue. */
export const MARKS: readonly string[] = [
  'M8 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10z',
  'M8 2.6L13.6 12.6H2.4z',
  'M3.6 3.6h8.8v8.8H3.6z',
  'M8 1.8L14.2 8L8 14.2L1.8 8z',
  'M8 2.6a5.4 5.4 0 1 0 0 10.8a5.4 5.4 0 1 0 0-10.8zM8 5.4a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 1 1 0-5.2z',
  'M1.8 10.6L5.2 4.4L8.4 9.4L11 5.2L14.2 11.6L12.6 12.4L10.9 9L8.4 13L5.4 8.2L3.4 11.6z',
];
