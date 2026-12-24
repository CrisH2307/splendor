import type { Game, GameEvent } from '../engine/game.ts';

/** The 3D town. The page talks to it only through this. */
export interface Stage {
  /** Shows this position at once, with no animation. */
  show(game: Game): void;
  /**
   * Acts out the events of one move and resolves when the picture matches `after`.
   * A kiln opening is the one long scene, about five seconds. Everything else is under one.
   */
  play(events: readonly GameEvent[], after: Game): Promise<void>;
  /** Jumps to the end of whatever is being acted out. */
  skip(): void;
  /** Where a kiln chamber is on screen, in CSS pixels from the canvas corner, for labels. */
  chamberAt(spot: number): { x: number; y: number } | null;
  /** The part of the canvas that no plate covers. The kiln is kept inside it. */
  frame(area: { x: number; y: number; width: number; height: number }): void;
  /** Called after the camera or the size changed, so labels can move. */
  onMove(listener: () => void): () => void;
  setQuality(quality: Quality): void;
  dispose(): void;
}

export type Quality = 'low' | 'high';

export interface StageOptions {
  readonly quality: Quality;
  /** No camera moves and no long scenes. */
  readonly still: boolean;
}

/** One pot that turns under the pointer, for a close look. */
export interface Turntable {
  show(sketch: number, seams: number): void;
  dispose(): void;
}
