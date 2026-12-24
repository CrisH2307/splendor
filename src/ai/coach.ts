import { COLLECTORS } from '../engine/collectors.ts';
import { FORMS, GLAZES, GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, canLoad, fits, play, price, type Game, type GameEvent } from '../engine/game.ts';
import { readMove } from '../engine/moves.ts';

const nameOf = (sketch: number): string => `${GLAZES[SKETCHES[sketch]!.glaze]} ${FORMS[SKETCHES[sketch]!.form]}`;
const count = (n: number, one: string, many = `${one}s`): string => (n === 1 ? `one ${one}` : `${n} ${many}`);

/** The most precious sketch this move brings within reach. The sketch that will be dealt into a gap is not told, because it is still hidden. */
function nextUp(game: Game, after: Game, seat: number): number | undefined {
  const [was, is] = [game.players[seat]!, after.players[seat]!];
  return [...game.table, ...was.pins]
    .filter((id) => id !== EMPTY && (after.table.includes(id) || is.pins.includes(id)) && canLoad(is, id) && !canLoad(was, id))
    .sort((a, b) => SKETCHES[b]!.renown - SKETCHES[a]!.renown)[0];
}

/** Says in one plain sentence what a legal move is good for. */
export function explain(game: Game, move: number): string {
  const seat = game.seat;
  const log: GameEvent[] = [];
  const after = play(game, move, log);
  const info = readMove(move);

  if (log.some((e) => e.t === 'over')) return after.winner === seat ? 'It opens the kiln and wins the game.' : 'It opens the kiln and ends the game.';

  const opening = log.find((e) => e.t === 'open');
  if (opening) {
    const mine = opening.pots.filter((pot) => pot.seat === seat).length;
    const guest = log.find((e) => e.t === 'visit' && e.seat === seat);
    const visit = guest?.t === 'visit' ? ` ${COLLECTORS[guest.collector]!.name} comes to you.` : '';
    return `It opens the kiln, and ${count(mine, 'pot')} of yours ${mine === 1 ? 'comes' : 'come'} home.${visit}`;
  }

  const fresh = nextUp(game, after, seat);
  const next = fresh === undefined ? '' : ` Then you can load the ${nameOf(fresh)}.`;

  if (info.kind === 'gather') return `It gives you ${fits(game, seat, info.glaze)} ${GLAZES[info.glaze]}.${next}`;
  if (info.kind === 'pin') return `It saves the ${nameOf(game.table[info.slot]!)} for you${after.gold < game.gold ? ' and gives you a gold' : ''}.${next}`;
  if (info.kind === 'rinse') return 'Your bench and board are full and you can load nothing, so this starts your bench over.';

  const sketch = info.kind === 'load' ? game.table[info.slot]! : game.players[seat]!.pins[info.index]!;
  const mended = price(game.players[seat]!, sketch)[GOLD]! > 0;
  const renown = SKETCHES[sketch]!.renown + (mended ? game.rules.mend : 0);
  const worth = renown > 0 ? `It is worth ${renown} renown` : '';
  const lesson = mended ? '' : `${worth ? ' and' : 'It'} makes ${GLAZES[SKETCHES[sketch]!.glaze]} cheaper for you`;
  return `${worth}${lesson} when the kiln opens.`;
}
