import type { Stage, StageOptions, Turntable } from './api.ts';

export type { Quality, Stage, StageOptions, Turntable } from './api.ts';

/** Loads three.js only when it is needed. Gives null when the browser cannot draw 3D. */
export async function createStage(_canvas: HTMLCanvasElement, _options: StageOptions): Promise<Stage | null> {
  return null;
}

export async function createTurntable(_canvas: HTMLCanvasElement): Promise<Turntable | null> {
  return null;
}
