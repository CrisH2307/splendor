/**
 * Mulberry32 split into a pure step and a pure output function. The state is one
 * 32 bit number, so it can live inside the game state and every game can be replayed.
 */
export const advance = (state: number): number => (state + 0x6d2b79f5) >>> 0;

export function unit(state: number): number {
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Spreads small or similar seeds (1, 2, 3, dates) over the whole 32 bit range. */
export function mix(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export class Rng {
  state: number;

  constructor(seed: number) {
    this.state = mix(seed);
  }

  next(): number {
    this.state = advance(this.state);
    return unit(this.state);
  }

  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  /** Standard normal value, by Box and Muller. */
  normal(): number {
    return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next());
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const held = items[i]!;
      items[i] = items[j]!;
      items[j] = held;
    }
    return items;
  }
}
