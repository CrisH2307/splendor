import { COLLECTORS } from '../engine/collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, canLoad, held, kilnSize, shortfall, type Game, type Player } from '../engine/game.ts';

/** One sentence or two for somebody's first game, and the thing on the table it is about. */
export interface Tip {
  readonly id: string;
  readonly text: string;
  /** For example 'jar:2', 'slot:7', 'collector:4' or 'kiln'. */
  readonly point: string;
}

const nameOf = (sketch: number): string => `${GLAZES[SKETCHES[sketch]!.glaze]!} ${FORMS[SKETCHES[sketch]!.form]!}`;

/** The slot whose sketch scores lowest, among those that fit. */
function slotWith(game: Game, fits: (sketch: number) => boolean, score: (sketch: number) => number): number {
  let best = -1;
  game.table.forEach((sketch, slot) => {
    if (sketch !== EMPTY && fits(sketch) && (best < 0 || score(sketch) < score(game.table[best]!))) best = slot;
  });
  return best;
}

/** The one thing a collector still misses at this potter's, or null if it is more or less than one. */
function lastWish(id: number, me: Player): string | null {
  const c = COLLECTORS[id]!;
  const open = [
    ...c.glazes.flatMap((want, g) => Array<string>(Math.max(0, want - me.mastery[g]!)).fill(`whole ${GLAZES[g]!} pot`)),
    ...c.forms.flatMap((want, f) => Array<string>(Math.max(0, want - me.forms[f]!)).fill(FORMS[f]!)),
    ...Array<string>(Math.max(0, c.mended - me.mended)).fill('mended pot'),
  ];
  return open.length === 1 ? open[0]! : null;
}

type Lesson = (game: Game, seat: number, names: readonly string[]) => Omit<Tip, 'id'> | null;

/** In the order of what matters most when several apply. */
const LESSONS: readonly (readonly [id: string, lesson: Lesson])[] = [
  ['gather', (game, seat) => {
    const jar = game.jars.indexOf(Math.max(...game.jars));
    return held(game.players[seat]!) === 0 && game.players[seat]!.pots.length === 0
      ? { text: `Every pot needs glaze. Pick a jar, such as the ${GLAZES[jar]!}, to empty it onto your bench.`, point: `jar:${jar}` }
      : null;
  }],
  ['last', (game, seat) => {
    const me = game.players[seat]!;
    return kilnSize(game) - game.kiln.length === 1 && [...game.table, ...me.pins].some((id) => id !== EMPTY && canLoad(me, id))
      ? { text: 'One spot is left. Whoever fills it opens the kiln, and every pot inside goes home to its potter.', point: 'kiln' }
      : null;
  }],
  ['learned', (game, seat) => {
    const glaze = game.players[seat]!.mastery.findIndex((n) => n > 0);
    return glaze < 0 ? null
      : { text: `Your whole ${GLAZES[glaze]!} pot taught you its glaze: every sketch that asks for ${GLAZES[glaze]!} now costs you one dab less.`, point: 'learned' };
  }],
  ['load', (game, seat) => {
    const me = game.players[seat]!;
    const slot = slotWith(game, (id) => shortfall(me, id) === 0, (id) => -SKETCHES[id]!.renown);
    return slot < 0 ? null : { text: `The red kiln means that you can pay for this ${nameOf(game.table[slot]!)}. Pick it, then load it.`, point: `slot:${slot}` };
  }],
  ['save', (game, seat) => {
    const me = game.players[seat]!;
    const now = [...game.table, ...me.pins].filter((id) => id !== EMPTY && canLoad(me, id));
    // One that takes gold would bring renown, for the seam.
    const plain = now.find((id) => shortfall(me, id) === 0);
    const slot = slotWith(game, (id) => SKETCHES[id]!.renown > 1, (id) => shortfall(me, id));
    return slot < 0 || plain === undefined || now.some((id) => SKETCHES[id]!.renown > 0) || held(me) > game.rules.bench - 3 ? null
      : { text: `The ${nameOf(plain)} you can pay for brings no renown. While your bench has room, save for a bigger pot, such as this ${nameOf(game.table[slot]!)}.`, point: `slot:${slot}` };
  }],
  ['waiting', (game, seat) => {
    const left = kilnSize(game) - game.kiln.length;
    return game.kilnSeats.includes(seat) && game.players[seat]!.pots.length === 0 && left > 0
      ? { text: `Your pot counts for nothing until the kiln opens. That takes ${left} more ${left === 1 ? 'pot' : 'pots'}, and it does not matter whose.`, point: 'kiln' }
      : null;
  }],
  ['gold', (game, seat) => {
    const me = game.players[seat]!;
    const slot = slotWith(game, (id) => shortfall(me, id) > 0 && canLoad(me, id), (id) => shortfall(me, id));
    return slot < 0 || me.dabs[GOLD] === 0 ? null
      : { text: `The gold seam means that your gold can stand in for the glaze you miss here. A mended pot brings one more renown, but it teaches you nothing.`, point: `slot:${slot}` };
  }],
  ['pin', (game, seat, names) => {
    const me = game.players[seat]!;
    const rival = (id: number) => game.players.findIndex((p, s) => s !== seat && canLoad(p, id));
    const slot = slotWith(game, (id) => rival(id) >= 0 && shortfall(me, id) > 0 && shortfall(me, id) <= 3, (id) => shortfall(me, id));
    return slot < 0 || me.pins.length === game.rules.pins ? null
      : { text: `The little flag says ${names[rival(game.table[slot]!)]!} can pay for this one. Pin it, and it is yours alone.${game.gold > 0 && held(me) < game.rules.bench ? ' You also get one gold.' : ''}`, point: `slot:${slot}` };
  }],
  ['price', (game, seat) => {
    const me = game.players[seat]!;
    const slot = held(me) === 0 ? -1 : slotWith(game, (id) => shortfall(me, id) > 0, (id) => shortfall(me, id));
    return slot < 0 ? null : { text: `This ${nameOf(game.table[slot]!)} is within reach. The dabs under it fill up as you collect its price.`, point: `slot:${slot}` };
  }],
  ['collector', (game, seat) => {
    const me = game.players[seat]!;
    const id = me.pots.length === 0 ? undefined : game.collectors.find((c) => lastWish(c, me) !== null);
    return id === undefined ? null
      : { text: `${COLLECTORS[id]!.name} will visit you for one more ${lastWish(id, me)!}. Visits come after a firing, and this one brings ${COLLECTORS[id]!.renown} renown.`, point: `collector:${id}` };
  }],
  ['bench', (game, seat) => (held(game.players[seat]!) >= game.rules.bench - 2
    ? { text: `Your bench holds ${game.rules.bench} dabs. What does not fit stays in the jar.`, point: 'bench' }
    : null)],
  ['target', (game, seat, names) => {
    const ahead = game.players.findIndex((p, s) => s !== seat && p.renown >= game.rules.target - 6);
    return ahead < 0 ? null
      : { text: `${names[ahead]!} has ${game.players[ahead]!.renown} renown. The game ends when the kiln opens and somebody has ${game.rules.target}.`, point: `potter:${ahead}` };
  }],
];

export const LESSON_IDS: readonly string[] = LESSONS.map(([id]) => id);

/** What to tell a new potter now, if there is something they have not been told. */
export function tipFor(game: Game, seat: number, names: readonly string[], told: ReadonlySet<string>): Tip | null {
  for (const [id, lesson] of LESSONS) {
    const tip = told.has(id) ? null : lesson(game, seat, names);
    if (tip) return { id, ...tip };
  }
  return null;
}
