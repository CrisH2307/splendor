import { DATA } from './weights.data.ts';

/** Half precision would do, but eight kilobytes is already small. */
export function packWeights(w: Float32Array): string {
  let text = '';
  for (const byte of new Uint8Array(Float32Array.from(w).buffer)) text += String.fromCharCode(byte);
  return btoa(text);
}

export function loadWeights(data = DATA): Float32Array {
  return new Float32Array(Uint8Array.from(atob(data), (sign) => sign.charCodeAt(0)).buffer);
}
