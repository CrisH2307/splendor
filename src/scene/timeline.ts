import { ease } from './noise.ts';

/** How long it takes to put a pot in the kiln: the page flies its drawing there, then the pot itself comes down. */
export const FLIGHT_SECONDS = 0.38;
export const LOAD_SECONDS = 0.7;

/**
 * The kiln opening, in seconds. Dusk falls and the fire climbs from the bottom chamber to the top. The doors
 * open from the bottom up and the pots come out glowing. They cool while it gets light, stand there finished
 * for a moment, all of them, and go home one after the other.
 */
export interface Firing {
  /** The fire reaches this chamber. */
  readonly ignite: number;
  /** Its door starts to go down, and the pot inside is glowing. */
  readonly open: number;
  /** It is light, the pot is cool and its gold is in. It starts to fly to the potter. */
  readonly leave: number;
  readonly gone: number;
}

const openAt = (spot: number): number => 3.2 + spot * 0.25;
/** When it is light again. */
const morningOf = (spots: number): number => openAt(spots - 1) + 1.9;

export function firingOf(spot: number, spots: number): Firing {
  const leave = morningOf(spots) + 0.4 + spot * 0.15;
  return { ignite: 0.8 + spot * 0.5, open: openAt(spot), leave, gone: leave + 0.9 };
}

/** How long the whole opening runs for a kiln of this size. */
export function openSeconds(spots: number): number {
  return firingOf(spots - 1, spots).gone;
}

/** How far the picture is into night, from 0 (morning) to 1 (dusk). It stays dark until every pot has come out glowing. */
export function nightAt(spots: number, t: number): number {
  const morning = morningOf(spots);
  return ease(0.2, 1.2, t) * (1 - ease(morning - 1.3, morning, t));
}

/** How far the view leans in to the kiln, from 0 to 1. It leans back while the pots go home. */
export function closeAt(spots: number, t: number): number {
  return ease(0.1, 1.6, t) * (1 - ease(morningOf(spots) + 0.4, openSeconds(spots), t));
}

/** Fire in the chamber: lit as its door shuts, and dying down once the pot comes out. */
export function flameAt(f: Firing, t: number): number {
  return ease(f.ignite - 0.2, f.ignite + 0.3, t) * (1 - ease(f.open + 0.2, f.open + 1.4, t));
}

/** How hot the iron of the door is, from 0 to 1. */
export function ironAt(f: Firing, t: number): number {
  return ease(f.ignite + 0.2, f.ignite + 1.4, t);
}

/** How far the pot has come out of its chamber, from 0 to 1. */
export function outAt(f: Firing, t: number): number {
  return ease(f.open + 0.35, f.open + 1, t);
}

/** How far the door has gone down, from 0 (shut) to 1 (open). Shut while the fire passes, then open from the bottom up. */
export function doorAt(f: Firing, t: number): number {
  return t < f.open ? 1 - ease(f.ignite - 0.1, f.ignite + 0.3, t) : ease(f.open, f.open + 0.5, t);
}

/** Heat from 0 to 1. The fire brings a pot to its full glow, and once the door is open it cools to its glaze. */
export function heatAt(f: Firing, t: number): number {
  if (t < f.open) return ease(f.ignite, f.ignite + 0.5, t);
  return Math.pow(1 - ease(f.open + 0.4, f.leave - 0.3, t), 1.6);
}

/** How much the raw chalk is still showing: all of it before the fire, none once the fire has passed. */
export function rawAt(f: Firing, t: number): number {
  return 1 - ease(f.ignite, f.ignite + 0.5, t);
}

/** Gold running into the cracks while the pot cools. */
export function seamsAt(f: Firing, t: number): number {
  return ease(f.open + 0.9, f.leave - 0.3, t);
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
