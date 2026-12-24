import { CLAY, GLAZE_TONES, GOLD_TONES, MARKS } from './palette.ts';
import { recipeOf } from './recipe.ts';

export const ICONS = [
  'gather', 'pin', 'load', 'hint', 'undo', 'redo', 'sound', 'mute', 'music', 'menu', 'close', 'help', 'share', 'copy',
  'play', 'pause', 'next', 'back', 'look', 'renown', 'kiln', 'flag', 'check', 'calendar', 'screen', 'robot',
] as const;
export type IconName = (typeof ICONS)[number];

/** The painted drawing of a pot. `seams` is how many gold seams it has. */
export function PotDrawing({ id, seams = 0, size = 96 }: { id: number; seams?: number; size?: number }) {
  const pot = recipeOf(id);
  const side = (s: number) => pot.wall.map(([r, y]) => `${s * r * 80},${-y * 80}`);
  return (
    <svg width={size} height={size} viewBox="-60 -100 120 110" aria-hidden="true">
      <polygon points={[...side(-1), ...side(1).reverse()].join(' ')} fill={GLAZE_TONES[pot.glaze]!.body}
        stroke={seams > 0 ? GOLD_TONES.body : CLAY[pot.tier]} />
    </svg>
  );
}

/** One dab of glaze, or of gold when `glaze` is 5. An empty dab is only an outline. */
export function Dab({ glaze, size = 24, empty = false }: { glaze: number; size?: number; empty?: boolean }) {
  const tones = GLAZE_TONES[glaze] ?? GOLD_TONES;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill={empty ? 'none' : tones.body} stroke={tones.pool} stroke-width="1.5" />
      <path d={MARKS[glaze]} transform="translate(4 4)" fill={empty ? tones.pool : tones.light} fill-rule="evenodd" />
    </svg>
  );
}

export function GlazeMark({ glaze, size = 16 }: { glaze: number; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"><path d={MARKS[glaze]} fill="currentColor" fill-rule="evenodd" /></svg>;
}

/** An outline of a form, in the current text colour. */
export function FormIcon({ form, size = 24 }: { form: number; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" data-form={form} aria-hidden="true"><path d="M5 8h14l-3 10H8z" fill="none" stroke="currentColor" stroke-width="1.75" /></svg>;
}

export function CollectorPortrait({ id, size = 64 }: { id: number; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" data-collector={id} aria-hidden="true"><circle cx="32" cy="24" r="12" fill="#5b5c8c" /><path d="M10 60a22 22 0 0 1 44 0z" fill="#5b5c8c" /></svg>;
}

export function Wordmark({ height = 40 }: { height?: number }) {
  return <svg height={height} viewBox="0 0 320 64" role="img" aria-label="Goldseam"><text x="0" y="50" font-size="56" font-weight="900" fill="currentColor">Goldseam</text></svg>;
}

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" data-icon={name} aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.75" /></svg>;
}
