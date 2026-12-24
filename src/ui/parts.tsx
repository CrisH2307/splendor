import { CollectorPortrait, Dab, FormIcon, Icon, Landscape, Lettering, PotDrawing, SeamMark, Square } from '../art/index.tsx';
import { SEAT_COLORS } from '../art/palette.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { isPleased, shortfall, type Player } from '../engine/game.ts';
import { GLAZE_NAME, FORM_NAME, TIER_NAME, amounts, listOf, plural, potName } from './text.ts';

export const range = (n: number): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => i);

export function Pennant({ seat }: { seat: number }) {
  return <span class="pennant" style={{ '--seat': SEAT_COLORS[seat] }} aria-hidden="true" />;
}

/** What this potter still pays for a sketch, glaze by glaze, after what whole pots have taught them. */
export const needs = (player: Player, sketch: number): number[] =>
  SKETCHES[sketch]!.cost.map((n, g) => Math.max(0, n - player.mastery[g]!));

/** Could this potter load it now, and would it come out whole or mended? */
export function readiness(player: Player, sketch: number): 'whole' | 'mended' | null {
  const short = shortfall(player, sketch);
  return short === 0 ? 'whole' : short <= player.dabs[GOLD]! ? 'mended' : null;
}

export interface Rival {
  readonly seat: number;
  readonly name: string;
}

export const alsoLoad = (rivals: readonly Rival[]): string => `${listOf(rivals.map((r) => r.name))} can load it too.`;

/** The price. Each disc fills like a cup with what the potter already holds. */
export function Price({ player, sketch }: { player: Player; sketch: number }) {
  const open = needs(player, sketch).flatMap((need, g) => (need > 0 ? [{ g, need, have: Math.min(need, player.dabs[g]!) }] : []));
  if (open.length === 0) return <span class="price">Free</span>;
  return (
    <span class="price">
      {open.map(({ g, need, have }) => (
        <span class="cost" key={g}><Cup glaze={g} share={have / need} />{need}</span>
      ))}
    </span>
  );
}

/** A disc of the price, filled up to this share. */
export function Cup({ glaze, share }: { glaze: number; share: number }) {
  return <span class="cup"><Dab glaze={glaze} empty /><span style={{ clipPath: `inset(${100 - 100 * share}% 0 0 0)` }}><Dab glaze={glaze} /></span></span>;
}

export function Ready({ how }: { how: 'whole' | 'mended' }) {
  return <span class={`ready is-${how}`}>{how === 'whole' ? <Icon name="kiln" /> : <SeamMark size={18} />}</span>;
}

export function Shield({ renown }: { renown: number }) {
  return <span class="shield" aria-hidden="true"><Lettering text={`${renown}`} weight={11} /></span>;
}

export function SketchCard({ sketch, player, rivals = [], selected = false, onPick }: {
  sketch: number; player: Player; rivals?: readonly Rival[]; selected?: boolean; onPick: () => void;
}) {
  const { tier, renown } = SKETCHES[sketch]!;
  const ready = readiness(player, sketch);
  const label = [
    `${potName(sketch)}, ${TIER_NAME(tier).toLowerCase()}, ${renown} renown.`,
    `Costs ${amounts(needs(player, sketch)) || 'nothing'}.`,
    ready === 'whole' ? 'You can pay it.' : ready === 'mended' ? 'You can pay it with gold.' : '',
    rivals.length > 0 ? alsoLoad(rivals) : '',
  ].filter(Boolean).join(' ');
  return (
    <div class="card-box">
    <button type="button" class={`sketch${selected ? ' is-selected' : ''}`} aria-pressed={selected} aria-label={label} onClick={onPick}>
      <span class="scene"><Landscape tier={tier} /><PotDrawing id={sketch} /></span>
      {renown > 0 ? <Shield renown={renown} /> : null}
      {ready ? <Ready how={ready} /> : null}
      {rivals.length > 0 ? <span class="threats">{rivals.map(({ seat }) => <Pennant key={seat} seat={seat} />)}</span> : null}
      <span class="caption">{potName(sketch)}</span>
      <Price player={player} sketch={sketch} />
    </button>
    </div>
  );
}

/** A finished pot. `seams` is how much gold went into it. */
export interface Finished {
  readonly sketch: number;
  readonly seams: number;
}

/** Finished pots side by side. Each one can be taken down for a closer look. */
export function PotShelf({ pots, seams, onPot }: { pots: readonly number[]; seams: readonly number[]; onPot: (pot: Finished) => void }) {
  return (
    <ul class="shelf" aria-label={`${plural(pots.length, 'pot')} on the shelf`}>
      {pots.map((sketch, i) => {
        const name = `${potName(sketch)}${seams[i]! > 0 ? ', mended' : ''}`;
        return (
          <li key={i}>
            <button type="button" aria-label={name} title={name} onClick={() => onPot({ sketch, seams: seams[i]! })}><PotDrawing id={sketch} seams={seams[i]} /></button>
          </li>
        );
      })}
    </ul>
  );
}

/** A collector at their window. Each wish is one mark, filled once the potter has it. */
export function CollectorCard({ id, player, rivals, pointed }: {
  id: number; player: Player; rivals: readonly Rival[]; pointed: boolean;
}) {
  const c = COLLECTORS[id]!;
  const wishes = [
    ...c.glazes.flatMap((want, g) => range(want).map((i) => ({ key: `g${g}${i}`, done: i < player.mastery[g]!, mark: (done: boolean) => <Dab glaze={g} empty={!done} /> }))),
    ...c.forms.flatMap((want, f) => range(want).map((i) => ({ key: `f${f}${i}`, done: i < player.forms[f]!, mark: () => <FormIcon form={f} /> }))),
    ...range(c.mended).map((i) => ({ key: `m${i}`, done: i < player.mended, mark: (done: boolean) => <SeamMark empty={!done} /> })),
  ];
  const wants = listOf([
    ...c.glazes.flatMap((want, g) => (want > 0 ? [`${plural(want, `whole ${GLAZE_NAME(g).toLowerCase()} pot`)}`] : [])),
    ...c.forms.flatMap((want, f) => (want > 0 ? [plural(want, FORM_NAME(f).toLowerCase())] : [])),
    ...(c.mended > 0 ? [plural(c.mended, 'mended pot')] : []),
  ]);
  const pleased = isPleased(c, player);
  return (
    <li class="collector" data-collector={id} title={`${c.name} wants ${wants}`}>
      <div class={`arch${pleased ? ' is-pleased' : ''}${pointed ? ' is-advised' : ''}`}>
      <span class="sr-only">{`${c.name} brings ${c.renown} renown for ${wants}. ${pleased ? 'Will visit you at the next opening.' : ''}`}</span>
      <span class="window" aria-hidden="true"><Square /><CollectorPortrait id={id} size={96} /></span>
      <Shield renown={c.renown} />
      {rivals.length > 0 ? <span class="threats" aria-hidden="true">{rivals.map(({ seat }) => <Pennant key={seat} seat={seat} />)}</span> : null}
      <span class="caption" aria-hidden="true">{c.name.replace(/^The /, '')}</span>
      <span class="wishes" aria-hidden="true">
        {pleased ? 'Will visit you' : wishes.map(({ key, done, mark }) => <span key={key} class={done ? 'is-done' : ''}>{mark(done)}</span>)}
      </span>
      </div>
    </li>
  );
}
