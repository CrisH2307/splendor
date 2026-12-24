import { ease } from './noise.ts';

/** The kiln opening runs this long, in seconds, from the first flame to the last pot leaving. */
export const OPEN_SECONDS = 5;

/** When one chamber's pot goes through the fire. Chambers fire in order, from the bottom up. */
export interface Firing {
  readonly ignite: number;
  readonly cooled: number;
  readonly leave: number;
  readonly gone: number;
}

const STEP = 0.3;
const COOL = 1.9;
const FLY = 1;

export function firingOf(spot: number): Firing {
  const ignite = 0.3 + spot * STEP;
  return { ignite, cooled: ignite + COOL, leave: ignite + COOL + 0.1, gone: ignite + COOL + 0.1 + FLY };
}

/** Heat from 0 to 1: it climbs at the flame, then cools to the glaze. */
export function heatAt(f: Firing, t: number): number {
  if (t <= f.ignite || t >= f.cooled) return 0;
  const peak = f.ignite + 0.45;
  if (t < peak) return ease(f.ignite, peak, t);
  return Math.pow(1 - (t - peak) / (f.cooled - peak), 1.6);
}

/** How much the raw chalk is still showing: all of it before the fire, none once it is hot. */
export function rawAt(f: Firing, t: number): number {
  return 1 - ease(f.ignite, f.ignite + 0.3, t);
}

/** The glow of the chamber's mouth while the flame passes. */
export function flameAt(f: Firing, t: number): number {
  return ease(f.ignite - 0.2, f.ignite + 0.2, t) * (1 - ease(f.ignite + 1, f.cooled, t));
}

/** How far the door has gone down into the floor, from 0 (shut) to 1 (open). */
export function doorAt(f: Firing, t: number): number {
  return ease(f.ignite + 0.25, f.ignite + 0.65, t);
}

/** Gold running into the cracks while the pot cools. */
export function seamsAt(f: Firing, t: number): number {
  return ease(f.ignite + 1, f.cooled, t);
}

/** Progress of the flight to the potter, from 0 to 1, starting slowly. */
export function flightAt(f: Firing, t: number): number {
  return ease(f.leave, f.gone, t) ** 1.6;
}
