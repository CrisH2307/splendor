import type { Stage, StageOptions, Turntable } from './api.ts';

export type { Stage, StageOptions, Turntable } from './api.ts';

/** True when the browser can draw 3D. Checked before three.js is loaded at all. */
function canDraw3D(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    // A browser keeps only a few of these alive, so this one is given back at once.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** Loads three.js only when it is needed. Gives null when the browser cannot draw 3D. */
export async function createStage(canvas: HTMLCanvasElement, options: StageOptions): Promise<Stage | null> {
  if (!canDraw3D()) return null;
  try {
    const { buildStage } = await import('./stage.ts');
    return buildStage(canvas, options);
  } catch (error) {
    console.error(error);
    return null;
  }
}

export async function createTurntable(canvas: HTMLCanvasElement): Promise<Turntable | null> {
  if (!canDraw3D()) return null;
  try {
    const { buildTurntable } = await import('./turntable.ts');
    return buildTurntable(canvas);
  } catch (error) {
    console.error(error);
    return null;
  }
}
