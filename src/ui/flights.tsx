import { render, type ComponentChild } from 'preact';
import { Dab, PotDrawing } from '../art/index.tsx';
import { fits, type Game } from '../engine/game.ts';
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
  if (what instanceof Element) el.append(what.cloneNode(true));
  else render(what, el);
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
 * Shows what goes where in a move: dabs to a bench, a sketch to a board, a pot to the kiln. A potter
 * whose workshop is not on show receives things at their name. Call it before the page changes.
 */
export function sendFlights(before: Game, move: number, stage: Stage | null): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const find = (selector: string) => document.querySelector(selector);
  const info = readMove(move);
  const { seat } = before;
  const plate = find(`[data-potter="${seat}"]`);
  const home = find(`[data-owner="${seat}"]`);
  if (!plate) return;

  if (info.kind === 'gather') {
    const jar = find(`[data-jar="${info.glaze}"] svg`);
    const { dabs } = before.players[seat]!;
    const first = dabs.slice(0, info.glaze + 1).reduce((a, b) => a + b, 0);
    for (let i = 0; jar && i < fits(before, seat, info.glaze); i++) {
      const hole = home?.querySelector(`.hole:nth-child(${first + i + 1})`);
      fly(<Dab glaze={info.glaze} size={34} />, 34, middle(jar), middle(hole ?? plate), hole ? 1 : 0.5, i * STAGGER);
    }
  }
  if (info.kind === 'pin') {
    const card = find(`[data-slot="${info.slot}"] .card-box`);
    const place = home?.querySelector('[data-board] .gap');
    if (card) fly(card, card.clientWidth, middle(card), middle(place ?? plate), place ? 0.6 : 0.2);
  }
  if (info.kind === 'load' || info.kind === 'loadPinned') {
    const sketch = info.kind === 'load' ? before.table[info.slot]! : before.players[seat]!.pins[info.index]!;
    const card = info.kind === 'load' ? find(`[data-slot="${info.slot}"] .scene`) : home?.querySelector(`[data-pin="${info.index}"] .scene`);
    const kiln = stage?.chamberAt(before.kiln.length) ?? middle(find('.kiln')!);
    fly(<PotDrawing id={sketch} size={96} />, 96, middle(card ?? plate), kiln, 0.35);
  }
}
