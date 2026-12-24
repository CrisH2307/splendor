import { GOLD } from '../engine/content.ts';
import type { GameEvent } from '../engine/game.ts';
import { firingOf } from '../scene/timeline.ts';
import type { Sound } from './sounds.ts';

export interface Cue {
  readonly sound: Sound;
  /** Seconds from the start. */
  readonly at: number;
}

/** The scene sets the last pot down before the doors shut. */
const LANDING = 0.7;

/** What is heard while a move is acted out. The fire is timed to the 3D scene, so without it only the first sounds remain. */
export function cuesDuring(events: readonly GameEvent[], acted: boolean): Cue[] {
  return events.flatMap((e): Cue[] => {
    switch (e.t) {
      case 'gather':
      case 'rinse': return [{ sound: e.t, at: 0 }];
      case 'pin': return e.gold ? [{ sound: 'pin', at: 0 }, { sound: 'gold', at: 0.25 }] : [{ sound: 'pin', at: 0 }];
      case 'load': return [{ sound: e.paid[GOLD]! > 0 ? 'gold' : 'load', at: 0 }];
      case 'open': return acted
        ? [
            { sound: 'kiln-shut', at: LANDING },
            { sound: 'kiln-roar', at: LANDING + firingOf(0).ignite },
            { sound: 'kiln-open', at: LANDING + firingOf(0).open },
            ...e.pots.map((_, spot): Cue => ({ sound: 'pot-home', at: LANDING + firingOf(spot).gone })),
          ]
        : [{ sound: 'kiln-open', at: 0.2 }];
      default: return [];
    }
  });
}

/** What is heard once the picture has come to rest: the visitors, then the end of the game. */
export function cuesAfter(events: readonly GameEvent[], won: boolean): Cue[] {
  const visits = events.filter((e) => e.t === 'visit').map((_, i): Cue => ({ sound: 'visit', at: 0.3 + 0.5 * i }));
  const end: Cue[] = events.some((e) => e.t === 'over') ? [{ sound: won ? 'win' : 'lose', at: 0.5 + 0.5 * visits.length }] : [];
  return [...visits, ...end];
}
