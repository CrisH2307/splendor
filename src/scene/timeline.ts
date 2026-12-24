import { ease } from './noise.ts';

/** How long it takes to put a pot in the kiln: the page flies its drawing there, then the pot itself comes down. */
export const FLIGHT_SECONDS = 0.38;
export const LOAD_SECONDS = 0.7;

/**
 * The kiln opening, in seconds. Dusk falls, the fire climbs from the bottom chamber to the top,
 * then morning comes back while the doors open from the bottom up and the pots cool to their glaze.
 */
export interface Firing {
  /** The fire reaches this chamber. */
  readonly ignite: number;
  /** Its door starts to go down, and the pot inside is glowing. */
  readonly open: number;
  /** The pot is cool and its gold is in. It starts to fly to the potter. */
  readonly leave: number;
  readonly gone: number;
}

export function firingOf(spot: number): Firing {
  const ignite = 1 + spot * 0.5;
  const open = 3.4 + spot * 0.25;
  return { ignite, open, leave: open + 1.9, gone: open + 2.9 };
}

/** How long the whole opening runs for a kiln of this size. */
export function openSeconds(spots: number): number {
  return firingOf(Math.max(0, spots - 1)).gone;
}

/** How far the picture is into night, from 0 (morning) to 1 (dusk). Falls, holds, then returns. */
export function nightAt(t: number): number {
  return ease(0.2, 1.2, t) * (1 - ease(3.2, 4.2, t));
}

/** Fire on the mouth and the ground in front of it: lit before the fire, out again by the morning. */
export function flameAt(f: Firing, t: number): number {
  return ease(f.ignite - 0.2, f.ignite + 0.3, t) * (1 - ease(f.open + 0.1, f.open + 0.5, t));
}

/** How far the door has gone down, from 0 (shut) to 1 (open). Shut while the fire passes, then open from the bottom up. */
export function doorAt(f: Firing, t: number): number {
  return t < f.open ? 1 - ease(f.ignite - 0.1, f.ignite + 0.3, t) : ease(f.open, f.open + 0.5, t);
}

/** Heat from 0 to 1. The fire brings a pot to its full glow, and once the door is open it cools to its glaze. */
export function heatAt(f: Firing, t: number): number {
  if (t < f.open) return ease(f.ignite, f.ignite + 0.5, t);
  return Math.pow(1 - ease(f.open, f.leave, t), 1.6);
}

/** How much the raw chalk is still showing: all of it before the fire, none once the fire has passed. */
export function rawAt(f: Firing, t: number): number {
  return 1 - ease(f.ignite, f.ignite + 0.5, t);
}

/** Gold running into the cracks while the pot cools. */
export function seamsAt(f: Firing, t: number): number {
  return ease(f.open + 0.2, f.leave, t);
}

/** Progress of the flight to the potter, from 0 to 1, starting slowly. */
export function flightAt(f: Firing, t: number): number {
  return ease(f.leave, f.gone, t) ** 1.6;
}

/** A glint of light that runs along the gold road now and then, from 0 to 1 along it. */
export function glintAt(t: number): number {
  const period = 9;
  const phase = (t % period) / period;
  return phase < 0.12 ? phase / 0.12 : -1;
}
