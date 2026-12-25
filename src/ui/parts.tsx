import type { ComponentChildren } from 'preact';
import { CollectorPortrait, Dab, Icon, Landscape, Lettering, PotDrawing, Shape, Square } from '../art/index.tsx';
import { GLAZE_TONES, ON_GLAZE, SEAT_COLORS } from '../art/palette.ts';
import { COLLECTORS } from '../engine/collectors.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { isPleased, shortfall, type Player } from '../engine/game.ts';
import { GLAZE_NAME, TIER_NAME, listOf, plural, potName, amounts } from './text.ts';

export const range = (n: number): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => i);

export function Pennant({ seat }: { seat: number }) {
  return <span class="pennant" style={{ '--seat': SEAT_COLORS[seat] }} aria-hidden="true" />;
}

/** The colours of a sign: the glaze, what can be read on it, and its edge. */
export const glazeStyle = (glaze: number) => ({ '--glaze': GLAZE_TONES[glaze]!.body, '--on': ON_GLAZE[glaze], '--edge': GLAZE_TONES[glaze]!.line });

/** Dabs to pay: their number on their own shape, with a tick once they are all there. */
export function Pip({ glaze, n, met = false }: { glaze: number; n: number; met?: boolean }) {
  return <span class="pip" role="img" aria-label={`${n} ${GLAZE_NAME(glaze).toLowerCase()}`} data-glaze={glaze} style={glazeStyle(glaze)}><Shape glaze={glaze} /><b>{n}</b>{met ? <Icon name="check" /> : null}</span>;
}

/** Pots of a glaze: a small plate in its colour, with its shape and a number. The tick is the one of the prices. */
export function Tag({ glaze, off = false, met = false, children }: { glaze: number; off?: boolean; met?: boolean; children: ComponentChildren }) {
  return <span class={`tag${off ? ' is-off' : ''}`} style={glazeStyle(glaze)}><Shape glaze={glaze} /><b>{children}</b>{met ? <Icon name="check" /> : null}</span>;
}

/** What this potter pays for a sketch, glaze by glaze, after what their pots have taught them. */
export const needs = (player: Player, sketch: number): number[] =>
  SKETCHES[sketch]!.cost.map((n, g) => Math.max(0, n - player.mastery[g]!));

/** Could this potter make it now with glaze alone, with gold, or not at all? */
export function readiness(player: Player, sketch: number): 'whole' | 'mended' | null {
  const short = shortfall(player, sketch);
  return short === 0 ? 'whole' : short <= player.dabs[GOLD]! ? 'mended' : null;
}

export interface Rival {
  readonly seat: number;
  readonly name: string;
}

export const rivalsMake = (rivals: readonly Rival[], too: boolean): string => `${listOf(rivals.map((r) => r.name))} can make it${too ? ' too' : ''}.`;

/** What a sketch costs this potter now, with a tick on what they already hold. */
export function Price({ player, sketch }: { player: Player; sketch: number }) {
  const open = needs(player, sketch).flatMap((n, g) => (n > 0 ? [<Pip key={g} glaze={g} n={n} met={player.dabs[g]! >= n} />] : []));
  return <span class="price">{open.length > 0 ? open : <b>Free</b>}</span>;
}

/** The word on a sketch that can be made now. With a gold dab when it takes gold. */
export function Ready({ how }: { how: 'whole' | 'mended' }) {
  return <span class="ready">Make{how === 'mended' ? <Dab glaze={GOLD} size={16} /> : null}</span>;
}

export function Shield({ renown }: { renown: number }) {
  return <span class="shield" aria-hidden="true"><Lettering text={`${renown}`} weight={11} /></span>;
}

/** The back of a sketch: its land and one dot for every level. */
const Back = ({ tier }: { tier: number }) => <><Landscape tier={tier} /><span class="level">{range(tier + 1).map((i) => <i key={i} />)}</span></>;

/** The band says what a sketch brings, renown on the left and its glaze on the right. Its price stands beside the pot. A hidden one shows its back to everybody but its owner. */
export function SketchCard({ sketch, player, rivals = [], selected = false, hidden = false, onPick }: {
  sketch: number; player: Player; rivals?: readonly Rival[]; selected?: boolean; hidden?: boolean; onPick: () => void;
}) {
  const { tier, glaze, renown } = SKETCHES[sketch]!;
  const ready = hidden ? null : readiness(player, sketch);
  const label = hidden ? 'Unseen sketch.' : [
    `${potName(sketch)}, ${TIER_NAME(tier).toLowerCase()}, ${renown} renown.`,
    `Costs ${amounts(needs(player, sketch)) || 'nothing'}.`,
    ready === 'whole' ? 'Can be made now.' : ready === 'mended' ? 'Can be made with gold.' : '',
    rivals.length > 0 ? rivalsMake(rivals, ready !== null) : '',
  ].filter(Boolean).join(' ');
  return (
    <div class="card-box">
      <button type="button" class={`sketch${selected ? ' is-selected' : ''}${hidden ? ' is-back' : ''}${ready ? ' is-ready' : ''}`} style={glazeStyle(glaze)} aria-pressed={selected} aria-label={label} onClick={onPick}>
        {hidden ? <Back tier={tier} /> : (
          <>
            <span class="band">{renown > 0 ? <Lettering text={`${renown}`} weight={12} /> : null}<Dab glaze={glaze} /></span>
            <span class="scene"><Landscape tier={tier} glaze={glaze} /><PotDrawing id={sketch} /></span>
            <Price player={player} sketch={sketch} />
            {ready ? <Ready how={ready} /> : null}
          </>
        )}
      </button>
    </div>
  );
}

/** The face-down pile of a row. Its top sketch is reserved unseen. */
export function DeckCard({ tier, left, selected, onPick }: { tier: number; left: number; selected: boolean; onPick: () => void }) {
  return (
    <div class="card-box deck" data-deck={tier}>
      <button type="button" class={`sketch is-back pile-card${selected ? ' is-selected' : ''}`} aria-pressed={selected}
        aria-label={`${TIER_NAME(tier)} sketches, ${plural(left, 'left', 'left')}. Reserve the top one unseen.`} onClick={onPick}>
        <Back tier={tier} />
        <span class="left"><b>{left}</b> left</span>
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
        const name = `${potName(sketch)}${seams[i]! > 0 ? ', paid with gold' : ''}`;
        return (
          <li key={i}>
            <button type="button" aria-label={name} title={name} onClick={() => onPot({ sketch, seams: seams[i]! })}><PotDrawing id={sketch} seams={seams[i]} /></button>
          </li>
        );
      })}
    </ul>
  );
}

/** A collector at their window, with the pots they want and how many of them are made. When several come, one can be chosen. */
export function CollectorCard({ id, player, pointed, choose }: { id: number; player: Player; pointed: boolean; choose?: () => void }) {
  const c = COLLECTORS[id]!;
  const wants = listOf(c.wants.flatMap((want, g) => (want > 0 ? [plural(want, `${GLAZE_NAME(g).toLowerCase()} pot`)] : [])));
  const pleased = isPleased(c, player);
  const Box = choose ? 'button' : 'div';
  return (
    <li class="collector" data-collector={id} title={`${c.name} wants ${wants}`}>
      <Box type={choose ? 'button' : undefined} class={`arch${pointed ? ' is-advised' : ''}${choose ? ' is-choice' : ''}`}
        onClick={choose} aria-label={choose ? `Let ${c.name} visit. ${c.renown} renown.` : undefined}>
        <span class="sr-only">{`${c.name} brings ${c.renown} renown for ${wants}.${pleased ? ' Will visit.' : ''}`}</span>
        <span class="window" aria-hidden="true"><Square /><CollectorPortrait id={id} size={96} /></span>
        <Shield renown={c.renown} />
        <span class="caption" aria-hidden="true">{c.name.replace(/^The /, '')}</span>
        <span class="wishes" aria-hidden="true">
          {c.wants.map((want, g) => (want === 0 ? null : <Tag key={g} glaze={g} met={player.mastery[g]! >= want}>{Math.min(want, player.mastery[g]!)}<small>/{want}</small></Tag>))}
        </span>
      </Box>
    </li>
  );
}
