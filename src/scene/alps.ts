import * as THREE from 'three';
import { clamp01, ease, fbm, hash } from './noise.ts';

/** How hard running water cuts, against a rise of about 1 a round. */
const CUT = 0.16;
/** Rock steeper than this slides down. */
const STEEP = 1.5;
const AROUND = [-1, 0, 1].flatMap((dj) => [-1, 0, 1].map((di) => [di, dj] as const)).filter(([di, dj]) => di !== 0 || dj !== 0);

/**
 * Land that rises while water cuts it, until ridges and valleys appear. In each round every place sends its
 * rain to its steepest lower neighbour. The more water passes, the closer the ground is pulled down to that
 * neighbour. Going from the lowest place up solves this exactly, so a few big rounds are enough.
 * (The stream power law. docs/ARCHITECTURE.md names the paper.)
 */
export function wear(cols: number, rows: number, rise: (i: number, j: number) => number, rounds: number): Float32Array {
  const n = cols * rows;
  const h = new Float32Array(n);
  const up = new Float32Array(n);
  const to = new Int32Array(n);
  const far = new Float32Array(n);
  const water = new Float32Array(n);
  const order = new Uint32Array(n);
  for (let k = 0; k < n; k++) {
    order[k] = k;
    h[k] = hash(k % cols, Math.floor(k / cols), 5);
    up[k] = rise(k % cols, Math.floor(k / cols));
  }
  const edge = (i: number, j: number) => i === 0 || j === 0 || i === cols - 1 || j === rows - 1;
  for (let round = 0; round < rounds; round++) {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        to[k] = -1;
        if (edge(i, j)) continue;
        let steepest = 0;
        for (const [di, dj] of AROUND) {
          const next = k + dj * cols + di;
          const away = di !== 0 && dj !== 0 ? Math.SQRT2 : 1;
          const fall = (h[k]! - h[next]!) / away;
          if (fall <= steepest) continue;
          steepest = fall;
          to[k] = next;
          far[k] = away;
        }
      }
    }
    order.sort((a, b) => h[a]! - h[b]!);
    water.fill(1);
    for (let i = n - 1; i >= 0; i--) if (to[order[i]!]! >= 0) water[to[order[i]!]!]! += water[order[i]!]!;
    for (const k of order) {
      const next = to[k]!;
      const i = k % cols;
      if (edge(i, (k - i) / cols)) h[k] = 0;
      else if (next < 0) h[k]! += up[k]!;
      else {
        const pull = CUT * Math.sqrt(water[k]!) / far[k]!;
        h[k] = Math.min((h[k]! + up[k]! + pull * h[next]!) / (1 + pull), h[next]! + STEEP * far[k]!);
      }
    }
  }
  return h;
}

const STEP = 1.6;
const X0 = -232;
const Z0 = -206;
const COLS = 290;
const ROWS = 73;
/** The valley floor in front of the range. */
const FLOOR = -4;

/** Where the land rises fastest: x, z, how fast and how wide. The two great ones stand in the gaps that the pages leave open. */
const SUMMITS = [
  [-14, -152, 3, 13], [40, -146, 3.6, 10], [-56, -160, 1.3, 14], [-96, -150, 1.7, 15], [80, -160, 1.3, 13], [116, -150, 1.6, 15], [-142, -156, 1.3, 18],
  [158, -158, 1.2, 18], [-190, -152, 1, 20], [200, -152, 1, 20], [16, -166, 1, 12], [-36, -126, 0.45, 9], [12, -122, 0.4, 8], [62, -124, 0.45, 9], [-76, -124, 0.5, 10],
  [96, -124, 0.4, 10], [-118, -126, 0.45, 12], [136, -126, 0.45, 12],
] as const;

/** Where the morning sun stands, as in stage.ts. Slopes that turn away from it are painted in blue. */
const SUN = new THREE.Vector3(-18, 14, 16).normalize();
const SHADE = new THREE.Color('#8ea3e6');
const LIT = new THREE.Color('#ffffff');

const TONE = { wood: new THREE.Color('#2f6166'), pasture: new THREE.Color('#79a56c'), rock: new THREE.Color('#8683a6'), snow: new THREE.Color('#edf4fc') };

/** The snowy range behind the town: woods at its foot, then pasture, rock, and snow wherever it can lie. `lower` brings the snow further down. */
export function alps(lower: number): THREE.Mesh {
  const rise = (i: number, j: number) => {
    const x = X0 + i * STEP;
    const z = Z0 + j * STEP;
    let sum = 0.05;
    for (const [sx, sz, speed, wide] of SUMMITS) sum += speed * Math.exp(-((x - sx) ** 2 + (z - sz) ** 2) / (2 * wide * wide));
    return sum * (0.6 + 0.8 * fbm(x * 0.05, z * 0.05, 3));
  };
  const h = wear(COLS, ROWS, rise, 40);
  const positions = new Float32Array(h.length * 3);
  const colours = new Float32Array(h.length * 3);
  const indices: number[] = [];
  const tone = new THREE.Color();
  const shade = new THREE.Color();
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i;
      const x = X0 + i * STEP;
      const z = Z0 + j * STEP;
      const y = h[k]! * STEP;
      positions.set([x, FLOOR + y, z], k * 3);
      const at = (di: number, dj: number) => h[Math.min(ROWS - 1, Math.max(0, j + dj)) * COLS + Math.min(COLS - 1, Math.max(0, i + di))]!;
      const face = new THREE.Vector3(at(-1, 0) - at(1, 0), 2, at(0, -1) - at(0, 1));
      const slope = Math.hypot(face.x, face.z) / 2;
      // Snow gathers in the hollows, and the ribs between them stay bare.
      const hollow = (at(1, 0) + at(-1, 0) + at(0, 1) + at(0, -1)) / 4 - h[k]!;
      const patch = 10 * (fbm(x * 0.12, z * 0.12, 21) - 0.5);
      tone.copy(TONE.wood).lerp(TONE.pasture, ease(7, 12, y + patch));
      tone.lerp(TONE.rock, Math.max(ease(12, 17, y + patch), ease(1, 1.3, slope)));
      tone.lerp(TONE.snow, ease(15, 21, y + lower + 1.4 * patch + 22 * hollow - 6 * Math.max(0, slope - 1)));
      tone.multiply(shade.lerpColors(LIT, SHADE, ease(0.4, -0.15, face.normalize().dot(SUN))));
      tone.multiplyScalar(0.94 + 0.12 * hash(i, j, 9));
      colours.set([clamp01(tone.r), clamp01(tone.g), clamp01(tone.b)], k * 3);
      if (i < COLS - 1 && j < ROWS - 1) indices.push(k, k + COLS, k + 1, k + 1, k + COLS, k + COLS + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
}
