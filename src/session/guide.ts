import { COLLECTORS } from '../engine/collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, canMake, held, shortfall, type Game } from '../engine/game.ts';

/** One sentence or two for somebody's first game, and the thing on the table it is about. */
export interface Tip {
  readonly id: string;
  readonly text: string;
  /** For example 'jar:2', 'jars:0,1,4', 'slot:7', 'collector:4' or 'bench'. */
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

type Lesson = (game: Game, seat: number, names: readonly string[]) => Omit<Tip, 'id'> | null;

/** In the order of what matters most when several apply. */
const LESSONS: readonly (readonly [id: string, lesson: Lesson])[] = [
  ['take', (game, seat) => {
    if (held(game.players[seat]!) > 0 || game.players[seat]!.pots.length > 0) return null;
    // The three that the sketches of the lowest row ask for most.
    const asked = (glaze: number) => game.table.reduce((sum, id) => sum + (id !== EMPTY && SKETCHES[id]!.tier === 0 ? SKETCHES[id]!.cost[glaze]! : 0), 0);
    const three = [0, 1, 2, 3, 4].filter((g) => game.jars[g]! > 0).sort((a, b) => asked(b) - asked(a)).slice(0, 3);
    return three.length < 3 ? null
      : { text: `Every pot needs glaze. Take a dab from three different jars, such as ${GLAZES[three[0]!]!}, ${GLAZES[three[1]!]!} and ${GLAZES[three[2]!]!}.`, point: `jars:${three.toSorted().join()}` };
  }],
  ['learned', (game, seat) => {
    const glaze = game.players[seat]!.mastery.findIndex((n) => n > 0);
    return glaze < 0 ? null
      : { text: `Every pot makes its glaze cheaper for you. Each ${GLAZES[glaze]!} pot you have made takes one dab of ${GLAZES[glaze]!} off the price of every sketch.`, point: 'learned' };
  }],
  ['make', (game, seat) => {
    const me = game.players[seat]!;
    const slot = slotWith(game, (id) => shortfall(me, id) === 0, (id) => -SKETCHES[id]!.renown);
    return slot < 0 ? null : { text: `An orange edge means that you can pay for a sketch, like this ${nameOf(game.table[slot]!)}. Pick it, then make it.`, point: `slot:${slot}` };
  }],
  ['pair', (game, seat) => {
    const me = game.players[seat]!;
    const jar = game.jars.findIndex((n, g) => g !== GOLD && n > 1 && n < game.rules.pair);
    return held(me) === 0 || jar < 0 ? null
      : { text: `You may also take two of the same glaze, but only from a jar that holds at least ${game.rules.pair}. This one holds ${game.jars[jar]}.`, point: `jar:${jar}` };
  }],
  ['gold', (game, seat) => {
    const me = game.players[seat]!;
    const slot = slotWith(game, (id) => shortfall(me, id) > 0 && canMake(me, id), (id) => shortfall(me, id));
    return slot < 0 ? null : { text: 'The gold beside the word Make means that your gold can stand in for the glaze you miss here.', point: `slot:${slot}` };
  }],
  ['reserve', (game, seat, names) => {
    const me = game.players[seat]!;
    const rival = (id: number) => game.players.findIndex((p, s) => s !== seat && canMake(p, id));
    const slot = slotWith(game, (id) => rival(id) >= 0 && !canMake(me, id) && shortfall(me, id) <= 3, (id) => shortfall(me, id));
    return slot < 0 || me.reserved.length === game.rules.board ? null
      : { text: `${names[rival(game.table[slot]!)]!} can pay for this one, and you cannot yet. Reserve it, and only you can make it.${game.jars[GOLD]! > 0 ? ' You also get one gold.' : ''}`, point: `slot:${slot}` };
  }],
  ['price', (game, seat) => {
    const me = game.players[seat]!;
    const slot = held(me) === 0 ? -1 : slotWith(game, (id) => !canMake(me, id) && shortfall(me, id) <= 3, (id) => shortfall(me, id));
    return slot < 0 ? null : { text: `This ${nameOf(game.table[slot]!)} is within reach. A part of its price gets a tick once you hold enough of that glaze.`, point: `slot:${slot}` };
  }],
  ['collector', (game, seat) => {
    const { pots, mastery } = game.players[seat]!;
    for (const id of pots.length === 0 ? [] : game.collectors) {
      const { name, wants, renown } = COLLECTORS[id]!;
      const open = wants.flatMap((want, g) => Array<number>(Math.max(0, want - mastery[g]!)).fill(g));
      if (open.length === 1) return { text: `${name} will visit you for one more ${GLAZES[open[0]!]!} pot. That brings ${renown} renown.`, point: `collector:${id}` };
    }
    return null;
  }],
  ['bench', (game, seat) => (held(game.players[seat]!) >= game.rules.bench - 2
    ? { text: `You can keep ${game.rules.bench} dabs. If you hold more at the end of your turn, you give the rest back.`, point: 'bench' }
    : null)],
  ['target', (game, seat, names) => {
    const ahead = game.players.findIndex((p, s) => s !== seat && p.renown >= game.rules.target - 5);
    return ahead < 0 ? null
      : { text: `${names[ahead]!} has ${game.players[ahead]!.renown} renown. Once somebody has ${game.rules.target}, the round is played to its end and the game is over.`, point: `potter:${ahead}` };
  }],
];

export const LESSON_IDS: readonly string[] = LESSONS.map(([id]) => id);

/** What to tell a new potter now, if there is something they have not been told. */
export function tipFor(game: Game, seat: number, names: readonly string[], told: ReadonlySet<string>): Tip | null {
  if (game.phase !== 'act') return null;
  for (const [id, lesson] of LESSONS) {
    const tip = told.has(id) ? null : lesson(game, seat, names);
    if (tip) return { id, ...tip };
  }
  return null;
}
