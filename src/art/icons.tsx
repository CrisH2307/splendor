import { GLAZE_TONES, GOLD_TONES, SHAPES } from './palette.ts';

export const ICONS = [
  'gather', 'pin', 'load', 'hint', 'undo', 'redo', 'sound', 'mute', 'music', 'menu', 'close', 'help', 'share', 'copy',
  'play', 'pause', 'next', 'back', 'look', 'renown', 'kiln', 'flag', 'check', 'calendar', 'screen', 'robot',
] as const;
export type IconName = (typeof ICONS)[number];

/** Stroke paths on a 24 grid, one line weight, round joins. Load is a pot going into an arch. */
const PATHS: Record<IconName, string> = {
  gather: 'M4 11h16a8 8 0 0 1-16 0z M12 3v5',
  pin: 'M8 4h8l-1 5 3 3H6l3-3z M12 12v9',
  load: 'M5 21V11a7 7 0 0 1 14 0v10 M9 19c0-3 1.3-4.5 3-4.5s3 1.5 3 4.5',
  hint: 'M9 16.5V15a6 6 0 1 1 6 0v1.5z M9.5 19h5 M12 3v1.5 M4.5 6.5l1 1 M19.5 6.5l-1 1',
  undo: 'M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5 M20 9H10a6 6 0 0 0 0 12h3',
  sound: 'M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6 M18.5 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9h4l5-4v14l-5-4H4z M16.5 9.5l5 5 M21.5 9.5l-5 5',
  music: 'M9 18V6l10-2v12 M9 18a2.5 2.5 0 1 1-2.5-2.5 M19 16a2.5 2.5 0 1 1-2.5-2.5',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  close: 'M6 6l12 12 M18 6L6 18',
  help: 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5 M12 17.5v.1 M12 21a9 9 0 1 1 0-18a9 9 0 0 1 0 18z',
  share: 'M12 15V4 M8 8l4-4 4 4 M5 13v7h14v-7',
  copy: 'M9 9h11v11H9z M5 15V5h10',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14 M16 5v14',
  next: 'M5 5l10 7-10 7z M19 5v14',
  back: 'M19 5L9 12l10 7z M5 5v14',
  look: 'M2.5 12S6 5.5 12 5.5S21.5 12 21.5 12S18 18.5 12 18.5S2.5 12 2.5 12z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  renown: 'M4 18l2-10 4 4 2-6 2 6 4-4 2 10z M4 21h16',
  kiln: 'M5 21V12l3-4 M19 21V11l-3-4 M5 21h14 M9 21v-5a3 3 0 0 1 6 0v5',
  flag: 'M6 21V4 M6 4h11l-2 4 2 4H6',
  check: 'M5 12.5l4.5 4.5L19 7',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  screen: 'M3 5h18v12H3z M9 21h6 M12 17v4',
  robot: 'M6 9h12v10H6z M12 4v5 M3 13v3 M21 13v3 M9.5 13h.1 M14.5 13h.1',
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" data-icon={name} aria-hidden="true" fill="none" stroke="currentColor"
      stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The five pot shapes in outline, one for each form in FORMS. */
const FORM_PATHS = [
  'M3 9.5h18c0 5.5-4 9-9 9s-9-3.5-9-9z M8.5 21h7',
  'M9 3h6 M10 3c0 3-.3 4.6-2.2 6.6C6 11.4 5.5 13 5.5 14.5c0 3.7 2.7 6.5 6.5 6.5s6.5-2.8 6.5-6.5c0-1.5-.500-3.1-2.3-4.9C14.3 7.6 14 6 14 3',
  'M7 7.5h10 M12 7.5V4.5 M7.5 7.5C5.5 9 4.5 11 4.5 13.7C4.5 18.5 7 21 12 21s7.5-2.5 7.5-7.3c0-2.7-1-4.7-3-6.2',
  'M7 11h9.5c.6 1 .9 2.1.9 3.3c0 3-2.2 5.2-5.7 5.2s-5.7-2.2-5.7-5.2c0-1.2.4-2.3 1-3.3z M9 11c.4-1.6 1.5-2.4 2.8-2.4s2.4.8 2.8 2.4 M11.8 8.5v-1.5 M17.3 15.5c2 0 2.2-3.3 4.2-5 M6.2 12.5C3.5 11 2 12.5 2.5 14.5s2 3 4 2.5',
  'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9z',
];

/** An outline of a form, in the current text colour. */
export function FormIcon({ form, size = 24 }: { form: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" data-form={form} aria-hidden="true" fill="none" stroke="currentColor"
      stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d={FORM_PATHS[form] ?? FORM_PATHS[0]!} />
    </svg>
  );
}

/** Where the light catches the edge of each shape. */
const SHINES = ['M4.6 10.4A8 8 0 0 1 10.4 4.5', 'M7.4 12.4L11 6.2', 'M5.4 9.6V6.6Q5.4 5.4 6.6 5.4H9.6', 'M5.8 11.4L11.2 6', 'M5 9.6V8.2L9.6 5.4', 'M4.6 10.4A8 8 0 0 1 10.4 4.5'];
/** How far down the middle of a shape is. Only the triangle sits low. */
const middleOf = (glaze: number) => (glaze === 1 ? 14.4 : 12);
const CRACK = 'M8.6 4.4L12.4 8.2L10.6 11.6L15.4 13.8L14.2 19.4M15.4 13.8L19 11.8';

/** One dab, of a glaze or of gold: a thick glossy piece in the shape of its colour. */
function Piece({ glaze }: { glaze: number }) {
  const tones = GLAZE_TONES[glaze] ?? GOLD_TONES;
  const [shape, mid] = [SHAPES[glaze]!, middleOf(glaze)];
  return (
    <g transform="translate(1.8 0.9) scale(0.85)" stroke-linejoin="round" stroke-linecap="round" fill="none">
      <path d={shape} transform="translate(0 2.3)" fill={tones.pool} stroke={tones.line} stroke-width="1.5" />
      <path d={shape} fill={tones.body} stroke={tones.line} stroke-width="1.5" />
      <path d={shape} transform={`translate(12 ${mid}) scale(0.62) translate(-12 ${-mid})`} fill={glaze === 4 ? tones.pool : tones.thin} opacity="0.34" />
      {glaze < GLAZE_TONES.length ? null : (
        <>
          <path d={CRACK} stroke={tones.line} stroke-width="3.6" />
          <path d={CRACK} stroke={tones.light} stroke-width="1.5" />
        </>
      )}
      <path d={SHINES[glaze]} stroke="#ffffff" stroke-width="1.9" opacity="0.8" />
    </g>
  );
}

export function Dab({ glaze, size = 24 }: { glaze: number; size?: number }) {
  return <svg class="dab" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><Piece glaze={glaze} /></svg>;
}

/** How much higher each piece of a pile lies. */
const STEP = 2.6;

/** Dabs on top of each other, so that their colour can always be seen. `most` is the highest the pile ever gets. */
export function Pile({ glaze, count, most }: { glaze: number; count: number; most: number }) {
  const top = -STEP * (most - 1);
  return (
    <svg class="pile" viewBox={`0 ${top} 24 ${24 - top}`} aria-hidden="true">
      {count === 0 ? <path d={SHAPES[glaze]} transform="translate(1.8 0.9) scale(0.85)" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3.4 2.8" opacity="0.55" /> : null}
      {Array.from({ length: count }, (_, i) => <g key={i} transform={`translate(0 ${-STEP * i})`}><Piece glaze={glaze} /></g>)}
    </svg>
  );
}

/** The shape of a glaze in one flat colour, the one of the text around it. */
export function Shape({ glaze, size = 24 }: { glaze: number; size?: number }) {
  return <svg class="shape" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPES[glaze]} fill="currentColor" /></svg>;
}

/** A crack that has been mended: how the page says "gold seam" without a word. */
export function SeamMark({ size = 16, empty = false }: { size?: number; empty?: boolean }) {
  const crack = 'M3 2.5L6.5 5.5L5 8.5L9.5 10.5L8.5 14 M9.5 10.5L13.5 8.5';
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
      {empty ? null : <path d={crack} stroke={GOLD_TONES.line} stroke-width="3.8" />}
      <path d={crack} stroke={empty ? GOLD_TONES.line : GOLD_TONES.body} stroke-width={empty ? 1.4 : 2.2} />
    </svg>
  );
}
