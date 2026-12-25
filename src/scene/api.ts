import type { Game, GameEvent } from '../engine/game.ts';

/** The 3D town. The page talks to it only through this. */
export interface Stage {
  /** Shows this position at once, with no animation. */
  show(game: Game): void;
  /**
   * Acts out the events of one move and resolves once the pot is in its chamber, after LOAD_SECONDS.
   * The fire goes on for a little longer by itself, also while the next moves are played.
   */
  play(events: readonly GameEvent[], after: Game): Promise<void>;
  /** Jumps to the end of whatever is being acted out. */
  skip(): void;
  /** Where a kiln chamber is on screen, in CSS pixels from the canvas corner, for labels. */
  chamberAt(spot: number): { x: number; y: number } | null;
  /** The part of the canvas that no plate covers. The kiln is kept inside it. */
  frame(area: { x: number; y: number; width: number; height: number }): void;
  dispose(): void;
}

export interface StageOptions {
  /** No camera moves and no long scenes. */
  readonly still: boolean;
}

/** One pot that turns under the pointer, for a close look. */
export interface Turntable {
  show(sketch: number, seams: number): void;
  dispose(): void;
}
