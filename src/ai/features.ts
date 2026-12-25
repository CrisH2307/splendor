import { COLLECTORS } from '../engine/collectors.ts';
import { GOLD, SKETCHES } from '../engine/content.ts';
import { EMPTY, type Game } from '../engine/game.ts';

/**
 * What the network sees: one row of numbers per seat, the same questions for everybody.
 * Nothing here names a glaze or a sketch, only how well they fit together, so whatever is
 * learned about one glaze holds for all five.
 */
export const INPUTS = 45;

// Flat lists, because these are read millions of times.
const COST = Uint8Array.from(SKETCHES.flatMap(({ cost }) => cost));
const WORTH = Uint8Array.from(SKETCHES, ({ renown }) => renown);
const TIER = Uint8Array.from(SKETCHES, ({ tier }) => tier);
const GIVES = Uint8Array.from(SKETCHES, ({ glaze }) => glaze);

/** What a collector would bring together with one more pot of each glaze. */
const guests = new Float64Array(5);
/** How much of each glaze the dearer sketches on the table ask for. */
const demand = new Float64Array(5);

export function describe(game: Game, seat: number, out: Float32Array, at: number): void {
  const { players, rules, table, jars, collectors } = game;
  const me = players[seat]!;
  const { mastery, dabs, renown } = me;
  const seats = players.length;
  const gold = dabs[GOLD]!;
  for (let i = 0; i < INPUTS; i++) out[at + i] = 0;

  let rival = 0;
  for (let i = 0; i < seats; i++) if (i !== seat && players[i]!.renown > rival) rival = players[i]!.renown;
  const near = (sum: number) => Math.min(2, Math.max(0, (sum - rules.target + 5) / 5));
  out[at] = renown / rules.target;
  out[at + 1] = near(renown);
  out[at + 2] = rival / rules.target;
  out[at + 3] = (renown - rival) / rules.target;
  out[at + 4] = near(rival);
  out[at + 5] = me.pots.length / 20;

  let glaze = 0;
  let kinds = 0;
  for (let g = 0; g < 5; g++) {
    glaze += dabs[g]!;
    if (dabs[g]! > 0) kinds++;
    for (let k = 0; k < 6; k++) if (mastery[g]! > k) out[at + 6 + k]! += 0.2;
    guests[g] = demand[g] = 0;
  }
  out[at + 12] = glaze / rules.bench;
  out[at + 13] = gold / 3;
  out[at + 14] = kinds / 5;
  out[at + 15] = me.reserved.length / rules.board;

  let closest = 0;
  let hopes = 0;
  let sure = 0;
  let lead = 0;
  for (let i = 0; i < collectors.length; i++) {
    const { wants, renown: gift } = COLLECTORS[collectors[i]!]!;
    let gap = 0;
    let last = 0;
    for (let g = 0; g < 5; g++) {
      const missing = wants[g]! - mastery[g]!;
      if (missing <= 0) continue;
      gap += missing;
      last = g;
    }
    if (gap === 1) guests[last] = gift;
    if (gap < 2) sure++;
    const close = 1 / (1 + gap);
    hopes += close * close;
    if (close <= closest) continue;
    closest = close;
    let other = 9;
    for (let r = 0; r < seats; r++) {
      if (r === seat) continue;
      let theirs = 0;
      for (let g = 0; g < 5; g++) theirs += Math.max(0, wants[g]! - players[r]!.mastery[g]!);
      if (theirs < other) other = theirs;
    }
    lead = (other - gap) / 5;
  }
  out[at + 16] = closest;
  out[at + 17] = hopes;
  out[at + 18] = Math.min(sure, 2) / 2;
  out[at + 19] = lead;

  let best = 0;
  let saved = 0;
  let ready = 0;
  let readyBest = 0;
  let fit = 0;
  let value = 0;
  let steep = 0;
  let soon = 0;
  let soonReady = 0;
  let soonBest = 0;
  let quick = 0;
  let finish = 0;
  for (let i = 0; i < table.length + me.reserved.length; i++) {
    const own = i >= table.length;
    const id = own ? me.reserved[i - table.length]! : table[i]!;
    if (id === EMPTY) continue;
    const price = id * 5;
    const worth = WORTH[id]!;
    const tier = TIER[id]!;
    let short = 0;
    let deepest = 0;
    let dry = 0;
    let later = 0;
    let help = 0;
    for (let g = 0; g < 5; g++) {
      const need = COST[price + g]! - mastery[g]!;
      if (need <= 0) continue;
      later += need;
      if (tier > 0) demand[g]! += need;
      const gap = need - dabs[g]!;
      if (gap <= 0) continue;
      short += gap;
      if (gap > deepest) deepest = gap;
      if (gap > jars[g]!) dry += gap - jars[g]!;
      if (jars[g]! > 0) help++;
    }
    const miss = Math.max(0, short - gold);
    // One turn brings three dabs at most, and two of one glaze at most.
    const turns = miss === 0 ? 0 : Math.max(miss / 3, (deepest - gold) / 2) + Math.max(0, dry - gold) / 2;
    const close = 1 / (1 + miss);
    if (close > out[at + 20 + tier]!) out[at + 20 + tier] = close;
    const gain = worth + guests[GIVES[id]!]!;
    if ((gain + 1) * close > best) best = (gain + 1) * close;
    if (own) saved += (gain + 1) * close;
    if (miss === 0) {
      ready++;
      if (gain > readyBest) readyBest = gain;
    }
    // The same questions again, as if this potter could take the most useful dabs first.
    const after = Math.max(0, miss - Math.min(3, Math.max(help, deepest > 1 ? 2 : 0)));
    if ((gain + 1) / (1 + after) > soon) soon = (gain + 1) / (1 + after);
    if (after === 0) {
      soonReady++;
      if (gain > soonBest) soonBest = gain;
    }
    if ((worth + 1) / (1 + later) > fit) fit = (worth + 1) / (1 + later);
    if (tier > 0) value += worth / (2 + later);
    if (tier === 2) steep += later;
    if (gain / (1 + turns) > quick) quick = gain / (1 + turns);
    if (renown + gain >= rules.target && 1 / (1 + turns) > finish) finish = 1 / (1 + turns);
  }
  out[at + 23] = best / 6;
  out[at + 24] = saved / 6;
  out[at + 25] = Math.min(ready, 5) / 5;
  out[at + 26] = readyBest / 5;
  out[at + 27] = fit / 4;
  out[at + 28] = value / 4;
  out[at + 29] = steep / 40;
  out[at + 30] = soon / 6;
  out[at + 31] = Math.min(soonReady, 8) / 8;
  out[at + 32] = soonBest / 5;
  out[at + 33] = quick / 4;
  out[at + 34] = finish;
  out[at + 35] = renown + readyBest >= rules.target ? 1 : 0;

  let asked = 0;
  let taught = 0;
  let useful = 0;
  for (let g = 0; g < 5; g++) {
    asked += demand[g]!;
    taught += demand[g]! * mastery[g]!;
    useful += demand[g]! * dabs[g]!;
  }
  out[at + 36] = asked > 0 ? taught / asked / 4 : 1;
  out[at + 37] = asked > 0 ? useful / asked / 2 : 0;

  const wait = (seat - game.seat + seats) % seats;
  // In the last round only the seats from the one that moves up to the last one still have a turn.
  const going = seat >= game.seat;
  out[at + 38] = wait / seats;
  out[at + 39] = seats === 3 ? 1 : 0;
  out[at + 40] = seats === 4 ? 1 : 0;
  out[at + 41] = game.turn / (seats * 30);
  out[at + 42] = game.last && going ? 1 : 0;
  out[at + 43] = game.last && !going ? 1 : 0;
  // Whoever sits early gets a turn more often, but leaves the others an answer when they finish.
  out[at + 44] = seat / (seats - 1);
}
