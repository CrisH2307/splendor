import { render, type ComponentChild } from 'preact';
import { Dab, PotDrawing } from '../art/index.tsx';
import { play, type Game } from '../engine/game.ts';
import { readMove } from '../engine/moves.ts';
import type { Stage } from '../scene/api.ts';
import { FLIGHT_SECONDS } from '../scene/timeline.ts';

interface Place { readonly x: number; readonly y: number }

const DURATION = FLIGHT_SECONDS * 1000;
const STAGGER = 45;

function middle(el: Element): Place {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** A copy of something that travels over the page in a low arc and is gone when it lands. */
function fly(what: ComponentChild | Element, width: number, from: Place, to: Place, end: number, delay = 0): void {
  const el = document.createElement('div');
  el.className = 'flight';
  Object.assign(el.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${width}px` });
  if (what instanceof Element) {
    // A card takes its height from the slot it lies in.
    el.style.height = `${what.clientHeight}px`;
    el.append(what.cloneNode(true));
  } else render(what, el);
  document.body.append(el);
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const at = (x: number, y: number, scale: number) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
  el.animate([
    { transform: at(0, 0, 1) },
    { transform: at(dx * 0.5, dy * 0.5 - Math.min(60, Math.hypot(dx, dy) * 0.12), (1 + end) / 2) },
    { transform: at(dx, dy, end) },
  ], { duration: DURATION, delay, easing: 'cubic-bezier(0.4, 0.1, 0.3, 1)', fill: 'both' }).finished.finally(() => el.remove());
}

/**
 * Shows what goes where in a move: dabs between the jars and a workshop, a sketch to a reserve or a pot to the kiln.
 * A potter whose workshop is not on show receives things at their name. Call it before the page changes.
 */
export function sendFlights(before: Game, move: number, stage: Stage | null): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const find = (selector: string) => document.querySelector(selector);
  const info = readMove(move);
  const { seat } = before;
  const plate = find(`[data-potter="${seat}"]`);
  const home = find(`[data-owner="${seat}"]`);
  if (!plate) return;

  // The jars know every dab that moves: taken, paid, given back, or the gold that comes with a sketch.
  play(before, move).jars.flatMap((n, glaze) => Array<{ glaze: number; back: boolean }>(Math.abs(n - before.jars[glaze]!)).fill({ glaze, back: n > before.jars[glaze]! }))
    .forEach(({ glaze, back }, i) => {
      const [jar, well] = [middle(find(`[data-jar="${glaze}"] .pile`)!), middle(home?.querySelector(`[data-well="${glaze}"]`) ?? plate)];
      fly(<Dab glaze={glaze} size={34} />, 34, back ? well : jar, back ? jar : well, 1, i * STAGGER);
    });
  if (info.kind === 'reserve' || info.kind === 'reserveTop') {
    const card = info.kind === 'reserve' ? find(`[data-slot="${info.slot}"] .card-box`) : find(`[data-deck="${info.tier}"] .card-box`);
    const place = home?.querySelector('[data-board] .gap');
    if (card) fly(card, card.clientWidth, middle(card), middle(place ?? plate), place ? 0.6 : 0.2);
  }
  if (info.kind === 'make' || info.kind === 'makeReserved') {
    const sketch = info.kind === 'make' ? before.table[info.slot]! : before.players[seat]!.reserved[info.index]!;
    const card = info.kind === 'make' ? find(`[data-slot="${info.slot}"] .scene`) : home?.querySelector(`[data-reserved="${info.index}"] .scene`);
    const kiln = stage?.chamberAt(seat) ?? middle(find('.kiln')!);
    fly(<PotDrawing id={sketch} size={96} />, 96, middle(card ?? plate), kiln, 0.35);
  }
}
