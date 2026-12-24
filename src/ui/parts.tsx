import { CollectorPortrait, Dab, FormIcon, GlazeMark, PotDrawing } from '../art/index.tsx';
import { COLLECTORS } from '../engine/collectors.ts';
import { SKETCHES } from '../engine/content.ts';
import { isPleased, type Player } from '../engine/game.ts';
import { FORM_NAME, GLAZE_NAME, TIER_NAME } from './text.ts';

/** Dabs still to find for one sketch: filled for what the potter holds, empty for what is missing. */
export function Chips({ player, sketch }: { player: Player; sketch: number }) {
  const { cost } = SKETCHES[sketch]!;
  const chips = [];
  for (let g = 0; g < 5; g++) {
    const need = Math.max(0, cost[g]! - player.mastery[g]!);
    if (need === 0) continue;
    const have = Math.min(need, player.dabs[g]!);
    chips.push(
      <span class="chip" key={g}>
        {Array.from({ length: have }, (_, i) => <Dab key={`h${i}`} glaze={g} size={15} />)}
        {Array.from({ length: need - have }, (_, i) => <Dab key={`m${i}`} glaze={g} size={15} empty />)}
      </span>,
    );
  }
  return chips.length ? <span class="chips">{chips}</span> : <span class="free">Nothing to pay</span>;
}

export function SketchCard({ sketch, player, selected, ready, onPick, small = false }: {
  sketch: number; player: Player; selected: boolean; ready: boolean; onPick: () => void; small?: boolean;
}) {
  const sk = SKETCHES[sketch]!;
  return (
    <button
      type="button"
      class={`card${selected ? ' is-selected' : ''}${small ? ' is-small' : ''}${ready ? ' is-ready' : ''}`}
      aria-pressed={selected}
      aria-label={`${TIER_NAME(sk.tier)} sketch. ${GLAZE_NAME(sk.glaze)}, ${FORM_NAME(sk.form)}, ${sk.renown} renown.`}
      onClick={onPick}
    >
      {ready ? <span class="ready-tag">Load now</span> : null}
      <span class="card-art"><PotDrawing id={sketch} size={small ? 46 : 64} /></span>
      <span class="card-head">
        <b class="renown">{sk.renown}</b>
        <span class="card-form"><FormIcon form={sk.form} size={18} />{FORM_NAME(sk.form)}</span>
      </span>
      <span class="card-glaze"><GlazeMark glaze={sk.glaze} size={13} />{GLAZE_NAME(sk.glaze)}</span>
      {small ? null : <Chips player={player} sketch={sketch} />}
    </button>
  );
}

export function CollectorCard({ id, player }: { id: number; player: Player }) {
  const c = COLLECTORS[id]!;
  const lines: string[] = [];
  c.glazes.forEach((want, g) => {
    if (want > 0) lines.push(`${GLAZE_NAME(g)} ${Math.min(want, player.mastery[g]!)}/${want}`);
  });
  c.forms.forEach((want, f) => {
    if (want > 0) lines.push(`${FORM_NAME(f)} ${Math.min(want, player.forms[f]!)}/${want}`);
  });
  if (c.mended > 0) lines.push(`Mended ${Math.min(c.mended, player.mended)}/${c.mended}`);
  const ready = isPleased(c, player);
  return (
    <div class={`collector${ready ? ' is-ready' : ''}`} aria-label={`${c.name}, ${c.renown} renown. ${ready ? 'Visits you now.' : `Wants ${lines.join(', ')}.`}`}>
      <CollectorPortrait id={id} size={48} />
      <span class="collector-text">
        <b>{c.name}</b>
        <span class="collector-need"><b class="renown">{c.renown}</b>{ready ? 'Visits you' : lines.join(' · ')}</span>
      </span>
    </div>
  );
}

export function Gold({ count }: { count: number }) {
  return <span class="count">{count}<Dab glaze={5} size={20} /></span>;
}
