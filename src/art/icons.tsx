import { GLAZE_TONES, GOLD_TONES, MARKS } from './palette.ts';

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
  'M3 10h18c0 5-4 8-9 8s-9-3-9-8z M9 21h6',
  'M9.5 3h5 M10 3v3c-3 2-5 4-5 8s3 7 7 7s7-3 7-7s-2-6-5-8V3',
  'M6 6h12 M7 6v2c-2 1-3 3-3 6s1 7 8 7s8-4 8-7s-1-5-3-6V6',
  'M4 11h12c0 5-3 8-6 8s-6-3-6-8z M16 13l4-6 M9 11V7h4v4 M7 7h6',
  'M2 12c4-2 16-2 20 0c-4 2-16 2-20 0z M7 12c1.5 1 8.5 1 10 0',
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

/** A round sheet of gold leaf with one fold: a lighter flap and its crease. Same footprint as a glaze dab. */
const LEAF_SHEET = 'M12 1.5C17.5 1.5 22.5 5 22.5 11C22.5 17.5 17.5 22.5 11.5 22.5C6 22.5 1.5 18 1.5 12.5C1.5 6.5 6 1.5 12 1.5Z';
const LEAF_FLAP = 'M6.8 15.8C10 12.4 14 10.2 19.6 9.2C19.9 13.2 17.4 18.4 12.2 19.6C9.6 20.1 7.2 18.6 6.8 15.8Z';
const LEAF_CREASE = 'M6.8 15.8C10 12.4 14 10.2 19.6 9.2';
const LEAF_SHEEN = 'M5.6 8.6C6.6 6 9 4.6 12 4.6';

/** One dab of glaze, or of gold when `glaze` is past the five glazes. An empty dab is only an outline. */
export function Dab({ glaze, size = 24, empty = false }: { glaze: number; size?: number; empty?: boolean }) {
  const gold = !GLAZE_TONES[glaze];
  const tones = GLAZE_TONES[glaze] ?? GOLD_TONES;
  if (gold) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">
        {!empty && <path d={LEAF_SHEET} fill={tones.body} />}
        {!empty && <path d={LEAF_FLAP} fill={tones.light} />}
        {!empty && <path d={LEAF_SHEEN} stroke={tones.light} stroke-width="1.4" />}
        <path d={LEAF_SHEET} stroke={tones.pool} stroke-width="1.5" />
        <path d={LEAF_FLAP} stroke={tones.pool} stroke-width="1.2" />
        <path d={LEAF_CREASE} stroke={tones.pool} stroke-width="1.2" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill={empty ? 'none' : tones.body} stroke={tones.pool} stroke-width="1.5" />
      <path d={MARKS[glaze]} transform="translate(4 4)" fill={empty ? 'none' : tones.light} stroke={empty ? tones.pool : 'none'}
        stroke-width={empty ? 1.2 : 0} fill-rule="evenodd" />
    </svg>
  );
}

export function GlazeMark({ glaze, size = 16 }: { glaze: number; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"><path d={MARKS[glaze]} fill="currentColor" fill-rule="evenodd" /></svg>;
}
