import { GOLD } from '../engine/content.ts';
import type { GameEvent } from '../engine/game.ts';
import { FIRING_SECONDS, IGNITE, OPEN } from '../scene/timeline.ts';
import type { Sound } from './sounds.ts';

export interface Cue {
  readonly sound: Sound;
  /** Seconds from the start. */
  readonly at: number;
}

/** The fire of a make, heard while the scene shows it. */
const FIRE: Cue[] = [
  { sound: 'kiln-roar', at: IGNITE },
  { sound: 'kiln-open', at: OPEN },
  { sound: 'pot-home', at: FIRING_SECONDS },
];

/** What is heard while a move is acted out. The fire is timed to the 3D scene, so without it only the first sounds remain. */
export function cuesDuring(events: readonly GameEvent[], acted: boolean): Cue[] {
  return events.flatMap((e): Cue[] => {
    switch (e.t) {
      case 'take': return [{ sound: 'gather', at: 0 }];
      case 'back': return [{ sound: 'rinse', at: 0 }];
      case 'reserve': return e.gold ? [{ sound: 'pin', at: 0 }, { sound: 'gold', at: 0.25 }] : [{ sound: 'pin', at: 0 }];
      case 'make': return [
        { sound: e.paid[GOLD]! > 0 ? 'gold' : 'load', at: 0 },
        ...(acted ? FIRE : []),
      ];
      default: return [];
    }
  });
}

/** What is heard once the picture has come to rest: the last round, the visitors, then the end of the game. */
export function cuesAfter(events: readonly GameEvent[], won: boolean): Cue[] {
  const last: Cue[] = events.some((e) => e.t === 'last') ? [{ sound: 'turn', at: 0 }] : [];
  const visits = events.filter((e) => e.t === 'visit').map((_, i): Cue => ({ sound: 'visit', at: 0.3 + 0.5 * i }));
  const end: Cue[] = events.some((e) => e.t === 'over') ? [{ sound: won ? 'win' : 'lose', at: 0.5 + 0.5 * visits.length }] : [];
  return [...last, ...visits, ...end];
}
