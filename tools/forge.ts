/**
 * Prices the deck so that no sketch is ignored and none is grabbed on sight.
 *
 *   node tools/forge.ts [--rounds 10] [--games 800] [--threads 4] [--write]
 *
 * Each round the trained network plays the deck in every seat. The pull of a price is how
 * often it is loaded for every 100 turns it lies on the table. From all rounds so far a small
 * linear model learns what makes a price attractive, and the prices that stand out most are
 * swapped for ones the model expects to be right. Playing is slow and noisy, and the model
 * shares what one price teaches with all the others, so a few rounds are enough.
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { TIERS } from '../src/engine/content.ts';
import { PATTERNS, type Pattern } from '../src/engine/patterns.ts';
import { combine, jobs, type Deck, type Job, type Report } from './balance.ts';
import { share } from './pool.ts';

type Cost = Pattern['cost'];

/** What each tier should feel like: loads per 100 turns on the table, and the prices it may ask. */
const TIER = [
  { pull: 3.2, least: 3, most: 6, stack: 4 },
  { pull: 2.8, least: 5, most: 10, stack: 6 },
  { pull: 2.4, least: 7, most: 13, stack: 7 },
] as const;
/** A price is fine while its pull is within this factor of its tier. */
const BAND = 1.25;
const SWAPS = 5;
const RIDGE = 0.3;

const total = (cost: Cost): number => cost.reduce((a, b) => a + b);
const shapeOf = (cost: Cost): string => [...cost].sort().join('');

function traits(tier: number, renown: number, cost: Cost): number[] {
  return [
    ...TIER.map((_, t) => (t === tier ? 1 : 0)),
    renown, total(cost), cost.filter((n) => n > 0).length, Math.max(...cost), cost[0],
  ];
}

/** Least squares with a small pull toward zero, solved by elimination. */
export function fit(rows: readonly number[][], wanted: readonly number[]): number[] {
  const n = rows[0]!.length;
  const m = Array.from({ length: n }, (_, i) => [
    ...Array.from({ length: n }, (_, j) => rows.reduce((sum, row) => sum + row[i]! * row[j]!, i === j ? RIDGE : 0)),
    rows.reduce((sum, row, k) => sum + row[i]! * wanted[k]!, 0),
  ]);
  for (let i = 0; i < n; i++) {
    const best = m.slice(i).reduce((at, row, k) => (Math.abs(row[i]!) > Math.abs(m[at]![i]!) ? i + k : at), i);
    [m[i], m[best]] = [m[best]!, m[i]!];
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = m[k]![i]! / m[i]![i]!;
      for (let j = i; j <= n; j++) m[k]![j]! -= f * m[i]![j]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}

function* prices({ least, most, stack }: (typeof TIER)[number]): Generator<Cost> {
  const top = (stack + 1) ** 5;
  for (let code = 0; code < top; code++) {
    const cost = [0, 1, 2, 3, 4].map((i) => Math.floor(code / (stack + 1) ** i) % (stack + 1)) as unknown as Cost;
    const glazes = cost.filter((n) => n > 0).length;
    if (total(cost) >= least && total(cost) <= most && glazes < 5) yield cost;
  }
}

/**
 * The price whose expected pull is right, close to the old one and unlike its neighbours.
 * Starts from the pull the old price really had, and asks the model only for the difference.
 */
function reprice(deck: Deck, tier: number, at: number, off: number, model: readonly number[]): Pattern {
  const { renown, cost: old } = deck[tier]![at]!;
  const now = traits(tier, renown, old);
  const others = deck[tier]!.filter((_, i) => i !== at).map(({ cost }) => cost);
  const taken = new Set(others.map((cost) => cost.join()));
  const shapes = others.map(shapeOf);
  let best = old;
  let bestScore = Infinity;
  for (const cost of prices(TIER[tier]!)) {
    if (taken.has(cost.join())) continue;
    const expected = traits(tier, renown, cost).reduce((sum, x, i) => sum + (x - now[i]!) * model[i]!, off);
    const moved = cost.reduce((sum, n, i) => sum + Math.abs(n - old[i]!), 0);
    const alike = shapes.filter((shape) => shape === shapeOf(cost)).length;
    const score = Math.abs(expected) + 0.04 * moved + 0.12 * alike;
    if (score < bestScore) [bestScore, best] = [score, cost];
  }
  return { renown, cost: best };
}

function write(deck: Deck): void {
  const rows = deck.map((patterns) => `  [\n${patterns.map((p) => `    { renown: ${p.renown}, cost: [${p.cost.join(', ')}] },`).join('\n')}\n  ],`);
  writeFileSync(new URL('../src/engine/patterns.ts', import.meta.url), `/**
 * Prices, written relative to the sketch's own glaze: cost[0] is its own glaze,
 * cost[1] the next glaze, and so on. Written by tools/forge.ts. Do not edit by hand.
 */
export interface Pattern {
  readonly renown: number;
  readonly cost: readonly [number, number, number, number, number];
}

export const PATTERNS: readonly (readonly Pattern[])[] = [
${rows.join('\n')}
];
`);
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      rounds: { type: 'string', default: '10' },
      games: { type: 'string', default: '800' },
      threads: { type: 'string', default: '4' },
      write: { type: 'boolean', default: false },
    },
  });
  let deck: Deck = PATTERNS;
  let kept = { deck, typical: Infinity, pulls: [] as number[] };
  const rows: number[][] = [];
  const pulls: number[] = [];
  for (let round = 1; round <= Number(values.rounds); round++) {
    const url = new URL('./balance.ts', import.meta.url).href;
    const report = combine(await share<Job, Report>(url, jobs(2, Number(values.games), Number(values.threads), deck)));
    const seen = deck.flatMap((patterns, tier) => patterns.map((pattern, at) => ({ tier, at, pattern }))).map((entry, p) => {
      const pull = (100 * (report.loaded[p]! + 0.5)) / report.shown[p]!;
      return { ...entry, pull, off: Math.log(pull / TIER[entry.tier]!.pull) };
    });
    for (const { tier, pattern, pull } of seen) {
      rows.push(traits(tier, pattern.renown, pattern.cost));
      pulls.push(Math.log(pull));
    }
    const typical = Math.sqrt(seen.reduce((sum, { off }) => sum + off * off, 0) / seen.length);
    if (typical < kept.typical) kept = { deck, typical, pulls: seen.map(({ pull }) => pull) };
    const outside = seen.filter(({ off }) => Math.abs(off) > Math.log(BAND)).sort((a, b) => Math.abs(b.off) - Math.abs(a.off));
    console.log(`round ${round}: prices miss their pull by ${(100 * (Math.exp(typical) - 1)).toFixed(0)}% on average, ${outside.length} of ${seen.length} stand out`);
    if (outside.length === 0) break;
    const model = fit(rows, pulls);
    const next = deck.map((patterns) => [...patterns]);
    for (const { tier, at, off } of outside.slice(0, SWAPS)) next[tier]![at] = reprice(next, tier, at, off, model);
    deck = next;
  }
  kept.deck.flatMap((patterns, tier) => patterns.map((pattern) => ({ tier, ...pattern }))).forEach(({ tier, renown, cost }, p) => {
    console.log(`${TIERS[tier]!.padEnd(12)} ${renown}  ${cost.join(' ')}  pull ${kept.pulls[p]!.toFixed(1)}, wanted ${TIER[tier]!.pull}`);
  });
  if (values.write) write(kept.deck);
}
