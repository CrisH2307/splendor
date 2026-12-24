import { COLLECTORS } from '../engine/collectors.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, kilnSize, type Game } from '../engine/game.ts';

/**
 * What the network sees: one row of numbers per seat, the same questions for everybody.
 * Nothing here names a glaze, a form or a sketch, only how well they fit together, so what
 * is learned with one deck still holds when the deck is rebalanced.
 */
export const INPUTS = 41;

const mine = new Float64Array(5);
const shapes = new Float64Array(5);
const totals = new Float64Array(4);

export function describe(game: Game, seat: number, out: Float32Array, at: number): void {
  const { players, rules, kiln, kilnSeats, kilnSeams, table, jars } = game;
  const me = players[seat]!;
  const seats = players.length;
  const size = kilnSize(game);
  const gold = me.dabs[GOLD]!;

  for (let i = 0; i < seats; i++) totals[i] = players[i]!.renown;
  for (let g = 0; g < 5; g++) {
    mine[g] = me.mastery[g]!;
    shapes[g] = me.forms[g]!;
  }
  let inside = 0;
  let mended = me.mended;
  for (let i = 0; i < kiln.length; i++) {
    const { renown, glaze, form } = SKETCHES[kiln[i]!]!;
    const owner = kilnSeats[i]!;
    const gilded = kilnSeams[i]! > 0;
    totals[owner]! += renown + (gilded ? rules.mend : 0);
    if (owner !== seat) continue;
    inside++;
    shapes[form]!++;
    if (gilded) mended++;
    else mine[glaze]!++;
  }
  let rival = 0;
  for (let i = 0; i < seats; i++) if (i !== seat && totals[i]! > rival) rival = totals[i]!;
  const total = totals[seat]!;

  const near = (renown: number) => Math.min(2, Math.max(0, (renown - rules.target + 4) / 4));
  out[at] = me.renown / rules.target;
  out[at + 1] = total / rules.target;
  out[at + 2] = near(total);
  out[at + 3] = rival / rules.target;
  out[at + 4] = (total - rival) / rules.target;
  out[at + 5] = near(rival);

  let dabs = 0;
  let kinds = 0;
  for (let k = 0; k < 5; k++) out[at + 7 + k] = 0;
  for (let g = 0; g < 5; g++) {
    dabs += me.dabs[g]!;
    if (me.dabs[g]! > 0) kinds++;
    for (let k = 0; k < 5; k++) if (mine[g]! > k) out[at + 7 + k]! += 0.2;
  }
  const room = rules.bench - dabs - gold;
  out[at + 6] = me.pots.length / 12;
  out[at + 12] = inside / size;
  out[at + 13] = dabs / rules.bench;
  out[at + 14] = gold / 3;
  out[at + 15] = kinds / 5;
  out[at + 16] = me.pins.length / 3;

  let ready = 0;
  let readyBest = 0;
  let best = 0;
  let pinned = 0;
  let fit = 0;
  let steep = 0;
  let soon = 0;
  let soonReady = 0;
  let soonBest = 0;
  out[at + 17] = 0;
  out[at + 18] = 0;
  out[at + 19] = 0;
  for (let i = 0; i < table.length + me.pins.length; i++) {
    const own = i >= table.length;
    const id = own ? me.pins[i - table.length]! : table[i]!;
    if (id === EMPTY) continue;
    const { cost, renown, tier } = SKETCHES[id]!;
    let short = 0;
    let later = 0;
    let help = 0;
    for (let g = 0; g < 5; g++) {
      const bill = cost[g]!;
      const gap = bill - me.mastery[g]! - me.dabs[g]!;
      if (gap > 0) {
        short += gap;
        const poured = Math.min(gap, jars[g]!, room);
        if (poured > help) help = poured;
      }
      const rest = bill - mine[g]!;
      if (rest > 0) later += rest;
    }
    const miss = short > gold ? short - gold : 0;
    const close = 1 / (1 + miss);
    if (close > out[at + 17 + tier]!) out[at + 17 + tier] = close;
    const worth = (renown + 1) * close;
    if (worth > best) best = worth;
    if (own) pinned += worth;
    if (miss === 0) {
      ready++;
      if (renown > readyBest) readyBest = renown;
    }
    // The same questions again, as if this potter could empty the most useful jar first.
    const after = miss > help ? miss - help : 0;
    if ((renown + 1) / (1 + after) > soon) soon = (renown + 1) / (1 + after);
    if (after === 0) {
      soonReady++;
      if (renown > soonBest) soonBest = renown;
    }
    const lined = (renown + 1) / (1 + later);
    if (lined > fit) fit = lined;
    if (tier === 2) steep += later;
  }
  out[at + 20] = best / 6;
  out[at + 21] = pinned / 6;
  out[at + 22] = Math.min(ready, 4) / 4;
  out[at + 23] = readyBest / 5;
  out[at + 24] = fit / 4;
  out[at + 25] = steep / 40;

  let wanted = 0;
  let hopes = 0;
  let sure = 0;
  for (let i = 0; i < game.collectors.length; i++) {
    const { glazes, forms, mended: seams, renown } = COLLECTORS[game.collectors[i]!]!;
    let gap = seams > mended ? seams - mended : 0;
    for (let k = 0; k < 5; k++) {
      if (glazes[k]! > mine[k]!) gap += glazes[k]! - mine[k]!;
      if (forms[k]! > shapes[k]!) gap += forms[k]! - shapes[k]!;
    }
    if (renown / (1 + gap) > wanted) wanted = renown / (1 + gap);
    hopes += renown / ((1 + gap) * (1 + gap));
    if (gap === 0) sure++;
  }
  out[at + 26] = wanted / 4;
  out[at + 27] = hopes / 8;
  out[at + 28] = Math.min(sure, 2) / 2;
  out[at + 29] = mended / 5;

  const wait = (seat - game.seat + seats) % seats;
  const left = size - kiln.length;
  out[at + 30] = wait / seats;
  out[at + 31] = left / size;
  out[at + 32] = (inside / size) * (1 - left / size);
  out[at + 33] = left === 1 && wait === 0 && ready > 0 ? 1 : 0;
  out[at + 34] = left === size && wait === 0 && ready > 0 ? 1 : 0;
  out[at + 35] = seats === 3 ? 1 : 0;
  out[at + 36] = seats === 4 ? 1 : 0;
  out[at + 37] = game.turn / (seats * 40);
  out[at + 38] = soon / 6;
  out[at + 39] = Math.min(soonReady, 8) / 8;
  out[at + 40] = soonBest / 5;
}
