import { ease } from './noise.ts';

/** How long it takes to put a pot in the kiln: the page flies its drawing there, then the pot itself comes down. */
export const FLIGHT_SECONDS = 0.38;
export const LOAD_SECONDS = 0.7;
/** One firing from the start of a make: the door shuts on the fire, opens on the pot, and the pot cools to its glaze. */
export const FIRING_SECONDS = 2.2;
/** How long dusk takes to fall, once the last round has begun. */
export const DUSK_SECONDS = 1.6;

/** When the fire catches the chamber, and when its door starts to go up again. */
export const IGNITE = 0.8;
export const OPEN = 1.3;

/** Fire in the chamber: lit as its door shuts, and dying down once the door is up. */
export function flameAt(t: number): number {
  return ease(IGNITE - 0.2, IGNITE + 0.3, t) * (1 - ease(OPEN, OPEN + 0.4, t));
}

/** How hot the iron of the door is, from 0 to 1. */
export function ironAt(t: number): number {
  return ease(IGNITE + 0.2, OPEN, t);
}

/** How far the door has gone down, from 0 (shut) to 1 (open). Open at rest, shut while the fire passes, then up again. */
export function doorAt(t: number): number {
  return t < OPEN ? 1 - ease(IGNITE - 0.1, IGNITE + 0.3, t) : ease(OPEN, OPEN + 0.5, t);
}

/** Heat from 0 to 1. The fire brings a pot to its full glow, and once the door is up it cools to its glaze. */
export function heatAt(t: number): number {
  if (t < OPEN) return ease(IGNITE, IGNITE + 0.5, t);
  return Math.pow(1 - ease(OPEN + 0.4, FIRING_SECONDS, t), 1.6);
}

/** How much the raw chalk is still showing: all of it before the fire, none once the fire has passed. */
export function rawAt(t: number): number {
  return 1 - ease(IGNITE, IGNITE + 0.5, t);
}

/** Gold running into the cracks while the pot cools. */
export function seamsAt(t: number): number {
  return ease(OPEN + 0.2, FIRING_SECONDS, t);
}

/** A glint of light that runs along the gold road now and then, from 0 to 1 along it. */
export function glintAt(t: number): number {
  const period = 9;
  const phase = (t % period) / period;
  return phase < 0.12 ? phase / 0.12 : -1;
}
