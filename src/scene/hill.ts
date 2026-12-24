import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLAY, GOLD_TONES } from '../art/palette.ts';
import { clamp01, ease, fbm, hash } from './noise.ts';
import { CRACK, GRID, ground, heightAt, LAKE, PATH, SIDE_CRACKS, TRACK, WATER, type XZ } from './world.ts';

/** The painted colours of the scene, from the direction contract. Glaze, clay and gold come from palette.ts. */
export const SCENE = {
  skyTop: '#2e6db4',
  skyMid: '#8fc3e8',
  skyLow: '#ddeff6',
  snow: '#f7fbfc',
  ink: '#14323b',
  meadowLight: '#7daa4b',
  meadow: '#3e7b47',
  pine: '#17463c',
  rock: '#4b4f86',
  rockLight: '#a59bc4',
  road: '#e9dcc0',
  water: '#2e6db4',
  lakePale: '#8fe0d4',
  lakeDeep: '#2a62a8',
  brick: '#c8452e',
  iron: '#466069',
  straw: '#d2cba4',
  crackDark: '#3a2a22',
} as const;

const TOWER = { x: -7.5, z: -6 } as const;
/** The meadow round the town is kept open, so the houses show from the hill. */
const VILLAGE = { x: -5, z: -8, r: 10 } as const;
const CHURCH = { x: 17.5, z: -22 } as const;
const KILN_ZONE = { x0: 2.2, x1: 10.5, z0: -3.2, z1: 4.6 } as const;

/** Forest and village placement is seeded, so every visit and every paint agrees. */
const pick = (i: number, salt: number) => hash(i, salt);

function ribbon(points: readonly XZ[], width: (t: number) => number, lift: number, colour: THREE.ColorRepresentation, jagged = false, unlit = false): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  points.forEach(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)]!;
    const [bx, bz] = points[Math.min(points.length - 1, i + 1)]!;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    // A crack is ragged: the width jumps from point to point.
    const jag = jagged ? 0.55 + 0.9 * pick(i, 77) : 1;
    const half = (width(i / (points.length - 1)) * jag) * 0.5;
    const nx = (-(bz - az) / len) * half;
    const nz = ((bx - ax) / len) * half;
    const y = heightAt(x, z) + lift;
    positions.push(x - nx, y, z - nz, x + nx, y, z + nz);
    if (i < points.length - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = unlit ? new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide });
  return new THREE.Mesh(geometry, material);
}

/** The ground: one mesh from the height grid, painted by height, slope and what lies on it. */
/** Meadow past the front edge of the terrain, so a low camera sees grass to the bottom of the frame. */
function frontMeadow(): THREE.Mesh {
  const plane = new THREE.PlaneGeometry(600, 480).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(plane, new THREE.MeshLambertMaterial({ color: SCENE.meadow }));
  // It starts under the terrain's front edge, so no seam shows between them.
  mesh.position.set(0, -1, 170);
  return mesh;
}

function terrain(): THREE.Mesh {
  const g = ground();
  const { x0, z0, step, cols, rows } = GRID;
  const positions = new Float32Array(cols * rows * 3);
  const colours = new Float32Array(cols * rows * 3);
  const meadow = new THREE.Color(SCENE.meadow);
  const light = new THREE.Color(SCENE.meadowLight);
  const pine = new THREE.Color(SCENE.pine);
  const rock = new THREE.Color(SCENE.rock);
  const water = new THREE.Color(SCENE.water);
  const clay = new THREE.Color(CLAY[0]);
  const road = new THREE.Color(SCENE.road);
  const c = new THREE.Color();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const x = x0 + i * step;
      const z = z0 + j * step;
      const h = g.h[k]!;
      const ip = Math.min(cols - 1, i + 1);
      const im = Math.max(0, i - 1);
      const jp = Math.min(rows - 1, j + 1);
      const jm = Math.max(0, j - 1);
      const slope = Math.hypot((g.h[j * cols + ip]! - g.h[j * cols + im]!) / (2 * step), (g.h[jp * cols + i]! - g.h[jm * cols + i]!) / (2 * step));
      const patch = fbm(x * 0.06 + 11, z * 0.06, 9);
      // Mown meadows are stripes on a patch of lighter grass; the rest is deeper grass.
      // Mown stripes are thin and follow the contours, so they bend with the slope.
      const mown = Math.sin((x * 0.2 + z * 0.09 + h * 0.5) * 2.4) > 0.1 ? light : meadow;
      c.copy(meadow).lerp(light, fbm(x * 0.2, z * 0.2, 4) * 0.4);
      if (patch > 0.3) c.lerp(mown, 0.85);
      if (h > 3.2 && fbm(x * 0.2 + 5, z * 0.2, 6) > 0.45) c.lerp(pine, 0.85);
      if (slope > 0.9) c.lerp(rock, clamp01((slope - 0.9) * 0.9));
      if (h > 9) c.lerp(new THREE.Color(SCENE.rockLight), clamp01((h - 9) * 0.1));
      const dPit = Math.hypot(x + 4.5, z - 6);
      if (dPit < 2.6) c.lerp(clay, ease(2.6, 1.6, dPit) * 0.9);
      if (g.river[k]! < 0.9) c.copy(water);
      if (g.lake[k]! < 0.95) c.copy(water).lerp(road, 0);
      if (g.track[k]! < 0.7) c.lerp(road, 0.8);
      positions[k * 3] = x;
      positions[k * 3 + 1] = h;
      positions[k * 3 + 2] = z;
      colours[k * 3] = c.r;
      colours[k * 3 + 1] = c.g;
      colours[k * 3 + 2] = c.b;
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const d = a + cols;
      indices.push(a, d, a + 1, a + 1, d, d + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

/** A lake that holds the sky: pale at the middle, deep blue at the shore. */
function lake(): THREE.Mesh {
  const geometry = new THREE.CircleGeometry(LAKE.r + 0.8, 48).rotateX(-Math.PI / 2).translate(LAKE.x, WATER, LAKE.z);
  const pos = geometry.attributes.position!;
  const colours: number[] = [];
  const pale = new THREE.Color(SCENE.lakePale);
  const deep = new THREE.Color(SCENE.lakeDeep);
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i) - LAKE.x, pos.getZ(i) - LAKE.z) / LAKE.r;
    // The far side of the water carries the light of the sky, the near shore is deep.
    const far = clamp01((LAKE.z - pos.getZ(i)) / LAKE.r * 0.5 + 0.5);
    const c = deep.clone().lerp(pale, clamp01(far * 0.8 - ease(0.7, 1.05, d) * 0.5));
    colours.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.add(...sails());
  return mesh;
}

/** Two white sails on the lake, small triangles lying on the water. */
function sails(): THREE.Mesh[] {
  const sail = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.9, 0.1), new THREE.Vector2(0.05, 1.1)]));
  const white = new THREE.MeshLambertMaterial({ color: SCENE.snow, side: THREE.DoubleSide });
  return [[-1.2, -0.6, 0.4], [1.1, 0.9, -0.5]].map(([dx, dz, turn]) => {
    const mesh = new THREE.Mesh(sail, white);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = turn!;
    mesh.position.set(LAKE.x + dx!, WATER + 0.12, LAKE.z + dz!);
    return mesh;
  });
}


/** Pale blue air at the feet of the ranges, so they stand in haze and not on a strip of sky. */
function haze(): { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial } {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grd = ctx.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grd.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 4, 64);
  const map = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, color: SCENE.skyLow });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(760, 30), material);
  mesh.position.set(0, 3, -180);
  mesh.scale.set(1.6, 1.6, 1);
  return { mesh, material };
}

type Vec = { x: number; y: number; z: number };

/** The peaks behind the town. Each has a ridge that runs from its summit toward the viewer. */
const PEAKS = [
  { x: -58, z: -146, top: 34, half: 30, lean: 0.2 },
  { x: -34, z: -158, top: 40, half: 36, lean: -0.3 },
  { x: -14, z: -150, top: 46, half: 34, lean: 0.1 },
  { x: 16, z: -162, top: 42, half: 32, lean: -0.2 },
  { x: 40, z: -146, top: 44, half: 30, lean: 0.3 },
  { x: 64, z: -152, top: 30, half: 26, lean: -0.1 },
  { x: -46, z: -140, top: 28, half: 22, lean: 0.4 },
  { x: -2, z: -138, top: 30, half: 20, lean: -0.4 },
  { x: 28, z: -142, top: 34, half: 22, lean: 0.2 },
  { x: 52, z: -134, top: 22, half: 18, lean: 0.3 },
] as const;
const PEAK_BASE = -12;
const PEAK_CUTS = 9;
const LIGHT = { snow: new THREE.Color('#fff4e4'), rock: new THREE.Color('#a9a3b8') };
const SHADE = { snow: new THREE.Color('#9fb0da'), rock: new THREE.Color('#6f7aa6') };

/** Snow above a line that dips lower in the gullies, so the tongues run down. */
function peakColour(p: Vec, top: number, lit: boolean, seed: number): THREE.Color {
  const height = (p.y - PEAK_BASE) / (top - PEAK_BASE);
  const gully = fbm(p.x * 0.09, p.z * 0.09, seed);
  const snow = height > 0.66 - 0.3 * (gully - 0.5);
  return snow ? (lit ? LIGHT.snow : SHADE.snow) : lit ? LIGHT.rock : SHADE.rock;
}

/** Cuts one flat triangle into small ones, so each small piece takes its own snow or rock colour. */
function facet(a: Vec, b: Vec, c: Vec, colourAt: (p: Vec) => THREE.Color, out: number[], colours: number[]): void {
  const n = PEAK_CUTS;
  const point = (i: number, j: number): Vec => ({
    x: a.x + (b.x - a.x) * (j / n) + (c.x - a.x) * (i / n),
    y: a.y + (b.y - a.y) * (j / n) + (c.y - a.y) * (i / n),
    z: a.z + (b.z - a.z) * (j / n) + (c.z - a.z) * (i / n),
  });
  const push = (p: Vec) => {
    out.push(p.x, p.y, p.z);
    const col = colourAt(p);
    colours.push(col.r, col.g, col.b);
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n - i; j++) {
      push(point(i, j)); push(point(i, j + 1)); push(point(i + 1, j));
      if (j < n - i - 1) { push(point(i, j + 1)); push(point(i + 1, j + 1)); push(point(i + 1, j)); }
    }
  }
}

/** One peak: a lit face to the front left and a shaded face to the right, split by the ridge to the front. */
function peak(spec: (typeof PEAKS)[number], seed: number): THREE.Mesh {
  const { x, z, top, half, lean } = spec;
  const S: Vec = { x: x + lean * half * 0.2, y: top, z };
  const F: Vec = { x: x + lean * half, y: PEAK_BASE, z: z + 34 };
  /** The outline from the foot up to the summit, with jagged steps so no two flanks match. */
  const flank = (side: number): Vec[] => {
    const reach = side < 0 ? half : half * 0.85;
    const pts: Vec[] = [{ x: x + side * reach, y: PEAK_BASE, z: z + 6 }];
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      const jx = hash(k, seed + side * 7) - 0.5;
      const jy = hash(k + 9, seed + side * 3) - 0.5;
      pts.push({
        x: x + side * reach * (1 - t) ** 1.3 + jx * half * 0.8 * (1 - t),
        y: PEAK_BASE + (top - PEAK_BASE) * t * (1 + 0.45 * jy),
        z: z + 6 - 4 * t,
      });
    }
    return pts;
  };
  const positions: number[] = [];
  const colours: number[] = [];
  const litAt = (p: Vec) => peakColour(p, top, true, seed);
  const shadeAt = (p: Vec) => peakColour(p, top, false, seed);
  const fan = (chain: Vec[], colourAt: (p: Vec) => THREE.Color) => {
    for (let i = 0; i < chain.length - 1; i++) facet(S, chain[i]!, chain[i + 1]!, colourAt, positions, colours);
  };
  fan([F, ...flank(-1)], litAt);
  fan([F, ...flank(1)], shadeAt);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  // The sun lights the faces well past their paint, so the material dims them back to the palette.
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(0.62, 0.62, 0.62) }));
}

/** A row of wooded hills along the far edge of the valley, lighter at the top edge. */
function foothills(z: number, height: number, seed: number, colour: string): THREE.Mesh {
  const cols = 160;
  const xs = 420;
  const low = new THREE.Color(colour);
  const high = low.clone().lerp(new THREE.Color('#e8f2f4'), 0.3);
  const pine = new THREE.Color(SCENE.pine);
  const positions: number[] = [];
  const colours: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= cols; i++) {
    const x = -xs / 2 + (i / cols) * xs;
    const top = height * (0.55 + 0.45 * fbm(x * 0.035, z * 0.02, seed)) + 2 * fbm(x * 0.25, z * 0.1, seed + 4);
    const wood = low.clone().lerp(pine, 0.5 * fbm(x * 0.4, z * 0.3, seed + 2));
    positions.push(x, PEAK_BASE, z, x, top, z);
    colours.push(wood.r, wood.g, wood.b, high.r, high.g, high.b);
    if (i < cols) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
}

/** The far country: peaks, then two rows of wooded hills with a band of haze between them. */
function ranges(): THREE.Group {
  const group = new THREE.Group();
  PEAKS.forEach((spec, i) => group.add(peak(spec, 3.1 + i * 1.7)));
  group.add(foothills(-96, 14, 7.7, '#7fa6b5'));
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(440, 12),
    new THREE.MeshBasicMaterial({ color: '#d6e6ee', fog: false, transparent: true, opacity: 0.9 }),
  );
  haze.position.set(0, PEAK_BASE + 6, -82);
  group.add(haze);
  group.add(foothills(-66, 9, 12.4, '#5c8c7c'));
  return group;
}

/** The sky: a gradient on a dome. Colours are set per light, so the same shader paints morning and dusk. */
function sky(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(SCENE.skyTop) },
      mid: { value: new THREE.Color(SCENE.skyMid) },
      low: { value: new THREE.Color(SCENE.skyLow) },
    },
    vertexShader: `varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying float vY;
      void main(){ float t = clamp(vY, 0.0, 1.0);
        vec3 c = t < 0.14 ? mix(low, mid, t / 0.14) : mix(mid, top, clamp((t - 0.14) / 0.42, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return { mesh: new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), material), material };
}

/** Tree shapes: two tiers of cone, one geometry, drawn as one instanced mesh. */
function treeGeometry(): THREE.BufferGeometry {
  const lower = new THREE.ConeGeometry(0.46, 1.35, 7).translate(0, 0.68, 0);
  const upper = new THREE.ConeGeometry(0.3, 1.05, 7).translate(0, 1.5, 0);
  return mergeGeometries([lower, upper])!;
}

interface Placed {
  x: number;
  y: number;
  z: number;
  turn: number;
}

/** Forest in masses with clearings, on the slopes that the meadows and the village do not use. */
function forest(count: number, houses: readonly Placed[], box: { x0: number; x1: number; z0: number; z1: number }): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number; s: number; turn: number; tone: number }[] = [];
  for (let i = 0; i < count * 6 && spots.length < count; i++) {
    const x = box.x0 + pick(i, 11) * (box.x1 - box.x0);
    const z = box.z0 + pick(i, 12) * (box.z1 - box.z0);
    const density = fbm(x * 0.045 + 21, z * 0.045, 6);
    if (density < 0.5 || (z > -2 && density < 0.62)) continue;
    const h = heightAt(x, z);
    if (h < 1.4) continue;
    const g = ground();
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 2.5 || g.crack[k]! < 1.8 || g.river[k]! < 1.6 || g.lake[k]! < 0.5 || inKiln(x, z)) continue;
    if (Math.hypot(x - VILLAGE.x, (z - VILLAGE.z) * 1.6) < VILLAGE.r || houses.some((p) => Math.hypot(p.x - x, p.z - z) < 2.6)) continue;
    spots.push({ x, y: h, z, s: 0.75 + pick(i, 13) * 0.55, turn: pick(i, 14) * 6.28, tone: pick(i, 15) });
  }
  const mesh = new THREE.InstancedMesh(treeGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
  mesh.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const pine = new THREE.Color(SCENE.pine);
  const blue = new THREE.Color('#244f5e');
  const green = new THREE.Color('#2f6b4f');
  spots.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.turn);
    m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.s, s.s * 1.1, s.s));
    mesh.setMatrixAt(i, m);
    c.copy(pine).lerp(s.tone > 0.5 ? blue : green, s.tone * 0.5).multiplyScalar(0.85 + pick(i, 16) * 0.3);
    mesh.setColorAt(i, c);
  });
  return mesh;
}

const inKiln = (x: number, z: number) => x > KILN_ZONE.x0 && x < KILN_ZONE.x1 && z > KILN_ZONE.z0 && z < KILN_ZONE.z1;

/** Houses scattered round sites by a fixed seed, kept off the road, the crack, the water and the kiln. */
function scatter(count: number, salt: number, site: (i: number) => XZ, spread: number): Placed[] {
  const placed: Placed[] = [];
  const g = ground();
  for (let i = 0; i < count * 40 && placed.length < count; i++) {
    const [sx, sz] = site(i);
    const x = sx + (pick(i, salt) - 0.5) * spread;
    const z = sz + (pick(i, salt + 1) - 0.5) * spread * 0.7;
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 2 || g.crack[k]! < 2.4 || g.river[k]! < 2.2 || g.lake[k]! < 0.6 || inKiln(x, z)) continue;
    if (Math.hypot(x - TOWER.x, z - TOWER.z) < 2.4 || Math.hypot(x - CHURCH.x, z - CHURCH.z) < 3) continue;
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 1.25)) continue;
    const y = heightAt(x, z);
    if (y > 6) continue;
    placed.push({ x, y, z, turn: (pick(i, salt + 2) - 0.5) * 0.7 });
  }
  return placed;
}

/** The town on the slope to the left of the road, and a hamlet on the rise behind the kiln. */
function village(count: number): { walls: THREE.InstancedMesh; roofs: THREE.InstancedMesh; windows: THREE.InstancedMesh; chimneys: THREE.InstancedMesh; placed: Placed[] } {
  const along = (i: number): XZ => TRACK[Math.floor(pick(i, 31) * (TRACK.length - 1))]!;
  const offsetTrack = (i: number): XZ => {
    const [tx, tz] = along(i);
    return [tx + (pick(i, 32) < 0.5 ? -1 : 1) * (2.4 + pick(i, 33) * 8), tz];
  };
  const placed = [...scatter(count, 31, offsetTrack, 2), ...scatter(22, 61, () => [14, -15], 11)];
  const n = placed.length;
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.36, 0.42), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
  const roofShape = new THREE.Shape([new THREE.Vector2(-0.34, 0), new THREE.Vector2(0.34, 0), new THREE.Vector2(0, 0.3)]);
  const roofGeometry = new THREE.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: false }).translate(0, 0, -0.25);
  const roofs = new THREE.InstancedMesh(roofGeometry, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
  const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), new THREE.MeshBasicMaterial({ color: 0x3a4a5c }), n * 2);
  const chimneys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), new THREE.MeshLambertMaterial({ color: SCENE.brick }), n);
  const m = new THREE.Matrix4();
  const house = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const walltone = ['#f3eee2', '#efe6d4', '#f7f2ea', '#e9e2d0'];
  const roofTone = ['#c8452e', '#b53d2a', '#a8382a', '#8a3324', '#c24a33'];
  placed.forEach((p, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.turn);
    house.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(1, 1, 1));
    m.copy(house).multiply(local.makeTranslation(0, 0.18, 0));
    walls.setMatrixAt(i, m);
    walls.setColorAt(i, c.set(walltone[Math.floor(pick(i, 36) * walltone.length)]!));
    m.copy(house).multiply(local.makeTranslation(0, 0.36, 0));
    roofs.setMatrixAt(i, m);
    roofs.setColorAt(i, c.set(roofTone[Math.floor(pick(i, 37) * roofTone.length)]!));
    m.copy(house).multiply(local.makeTranslation(0.14, 0.1, 0.215));
    windows.setMatrixAt(i * 2, m);
    m.copy(house).multiply(local.makeTranslation(-0.14, 0.1, 0.215));
    windows.setMatrixAt(i * 2 + 1, m);
    m.copy(house).multiply(local.makeTranslation(0.14, 0.47, -0.05));
    chimneys.setMatrixAt(i, m);
  });
  for (const mesh of [walls, roofs, windows, chimneys]) mesh.castShadow = true;
  return { walls, roofs, windows, chimneys, placed };
}

/** The bell tower and the market hall, the two landmarks of the town. */
function landmarks(): THREE.Group {
  const group = new THREE.Group();
  const snow = new THREE.MeshLambertMaterial({ color: SCENE.snow });
  const roof = new THREE.MeshLambertMaterial({ color: SCENE.brick });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.9), snow);
  tower.position.set(TOWER.x, heightAt(TOWER.x, TOWER.z) + 1.7, TOWER.z);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.4, 4).rotateY(Math.PI / 4), roof);
  spire.position.set(TOWER.x, heightAt(TOWER.x, TOWER.z) + 4.1, TOWER.z);
  const churchY = heightAt(CHURCH.x, CHURCH.z);
  // A nave with a pitched red roof, and the belfry beside it.
  const nave = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 1.6), snow);
  nave.position.set(CHURCH.x - 0.6, churchY + 0.65, CHURCH.z);
  const naveRoof = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.4, 0), new THREE.Vector2(1.4, 0), new THREE.Vector2(0, 1.2)]), { depth: 1.9, bevelEnabled: false }).translate(0, 0, -0.95), roof);
  naveRoof.position.set(CHURCH.x - 0.6, churchY + 1.3, CHURCH.z);
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 0.9), snow);
  belfry.position.set(CHURCH.x + 1.1, churchY + 2.1, CHURCH.z);
  const steeple = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.6, 4).rotateY(Math.PI / 4), roof);
  steeple.position.set(CHURCH.x + 1.1, churchY + 5, CHURCH.z);
  group.add(tower, spire, nave, naveRoof, belfry, steeple);
  for (const mesh of group.children) (mesh as THREE.Mesh).castShadow = true;
  return group;
}


/** A few haystacks on the open meadows, pale straw in round heaps. */
function haystacks(count: number): THREE.InstancedMesh {
  const spots: Placed[] = [];
  for (let i = 0; i < count * 12 && spots.length < count; i++) {
    const x = -40 + pick(i, 41) * 70;
    const z = -6 + pick(i, 42) * 20;
    if (fbm(x * 0.06 + 11, z * 0.06, 9) < 0.55) continue;
    const g = ground();
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 2 || g.crack[k]! < 2.2 || g.river[k]! < 2 || g.lake[k]! < 0.6 || inKiln(x, z)) continue;
    const y = heightAt(x, z);
    if (y < 1 || y > 6) continue;
    spots.push({ x, y, z, turn: 0 });
  }
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3, 1).scale(1, 0.8, 1).translate(0, 0.14, 0), new THREE.MeshLambertMaterial({ color: SCENE.straw }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z)));
  return mesh;
}

/** Hedges and bushes along the meadows in front of the kiln, so the lower picture has things in it. */
function bushes(count: number, band = { z0: -12, z1: 6 }): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < count * 10 && spots.length < count; i++) {
    const x = -30 + pick(i, 51) * 46;
    const z = band.z0 + pick(i, 52) * (band.z1 - band.z0);
    const g = ground();
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 1.6 || g.crack[k]! < 1.8 || g.river[k]! < 1.6 || g.lake[k]! < 0.8 || inKiln(x, z)) continue;
    spots.push({ x, y: heightAt(x, z), z, s: 0.35 + pick(i, 53) * 0.45 });
  }
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const tones = ['#2f7a3e', '#3e8f4a', '#1f5e3a', '#5a9a40'];
  spots.forEach((s, i) => {
    m.compose(new THREE.Vector3(s.x, s.y + s.s * 0.3, s.z), new THREE.Quaternion(), new THREE.Vector3(s.s, s.s * 0.7, s.s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(tones[Math.floor(pick(i, 54) * tones.length)]!));
  });
  return mesh;
}


/** A split-rail fence along a line on the meadow, posts and two rails. */
function fence(from: XZ, to: XZ): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const steps = Math.floor(len / 1.1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[1] + (to[1] - from[1]) * t;
    parts.push(new THREE.BoxGeometry(0.08, 0.9, 0.08).translate(x, heightAt(x, z) + 0.45, z));
  }
  for (const h of [0.35, 0.7]) {
    const rail = new THREE.BoxGeometry(len, 0.07, 0.07).rotateY(-turn);
    rail.translate((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2);
    const mid = ((from[0] + to[0]) / 2);
    const midZ = ((from[1] + to[1]) / 2);
    rail.translate(0, heightAt(mid, midZ) + h, 0);
    parts.push(rail);
  }
  return new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshLambertMaterial({ color: 0x8a5a36 }));
}

/** A hay barn: red walls, a steep gable. */
function barn(x: number, z: number, turn: number): THREE.Group {
  const group = new THREE.Group();
  const wall = new THREE.MeshLambertMaterial({ color: SCENE.brick });
  const roof = new THREE.MeshLambertMaterial({ color: '#5a3a2a' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 1.9), wall);
  body.position.y = 0.65;
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.5, 0), new THREE.Vector2(1.5, 0), new THREE.Vector2(0, 1.2)]), { depth: 2.1, bevelEnabled: false }).translate(0, 0, -1.05), roof);
  gable.position.y = 1.3;
  group.add(body, gable);
  group.position.set(x, heightAt(x, z), z);
  group.rotation.y = turn;
  for (const mesh of group.children) (mesh as THREE.Mesh).castShadow = true;
  return group;
}


/** Wild flowers in drifts: tiny white, pink and violet dabs. The last stroke layer paints them. */
function flowers(count: number): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < count * 14 && spots.length < count; i++) {
    const x = -44 + pick(i, 71) * 78;
    const z = -2 + pick(i, 72) * 24;
    if (fbm(x * 0.32 + 3, z * 0.32, 19) < 0.58) continue;
    const g = ground();
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 1.4 || g.crack[k]! < 1.8 || g.river[k]! < 1.6 || g.lake[k]! < 0.8 || inKiln(x, z)) continue;
    spots.push({ x, y: heightAt(x, z), z });
  }
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const tones = ['#f7f4ee', '#f0c8d8', '#e0609e', '#9a7ee6'];
  spots.forEach((s, i) => {
    mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y + 0.08, s.z));
    mesh.setColorAt(i, c.set(tones[Math.floor(pick(i, 73) * tones.length)]!));
  });
  return mesh;
}

export interface Hill {
  readonly group: THREE.Group;
  /** The pale haze at the feet of the ranges. */
  readonly haze: THREE.MeshBasicMaterial;
  /** The lit windows, switched on at dusk. */
  readonly windows: THREE.MeshBasicMaterial;
  /** The dome, whose colours change with the light. */
  readonly sky: THREE.ShaderMaterial;
  dispose(): void;
}

/** The whole still panorama. Built once per stage; the picture is painted from it, never redrawn live. */
export function buildHill(quality: 'low' | 'high'): Hill {
  const group = new THREE.Group();
  const k = quality === 'high' ? 1 : 0.4;
  const dome = sky();
  const mist = haze();
  const village_ = village(56);
  const parts: THREE.Object3D[] = [
    dome.mesh,
    mist.mesh,
    ranges(),
    terrain(),
    frontMeadow(),
    lake(),
    ribbon(TRACK, () => 0.5, 0.03, SCENE.road),
    ribbon(PATH, () => 0.55, 0.035, '#d9c9a0'),
    // The torn earth, then the gold laid in the crack from its edge to its light.
    ribbon(CRACK, (t) => 2.6 * (1 - t) ** 1.1 + 0.5, 0.08, SCENE.crackDark, true),
    ribbon(CRACK, (t) => 1.7 * (1 - t) ** 1.1 + 0.3, 0.14, GOLD_TONES.pool, true, true),
    ribbon(CRACK, (t) => 1.25 * (1 - t) ** 1.1 + 0.2, 0.2, GOLD_TONES.body, true, true),
    ribbon(CRACK, (t) => 0.45 * (1 - t) ** 1.1 + 0.08, 0.26, GOLD_TONES.thin, true, true),
    ...SIDE_CRACKS.map((side) => ribbon(side, (t) => 0.5 * (1 - t) + 0.12, 0.24, GOLD_TONES.body, true, true)),
    fence([-22, -2], [-6, -5]),
    fence([12, 9], [30, 7]),
    barn(-24, 2, 0.3),
    flowers(1400),
    haystacks(12),
    village_.walls,
    village_.roofs,
    village_.windows,
    village_.chimneys,
    landmarks(),
    forest(Math.round(7000 * k), village_.placed, { x0: -62, x1: 34, z0: -84, z1: 0 }),
    forest(Math.round(70 * k), village_.placed, { x0: -46, x1: -18, z0: 8, z1: 18 }),
    forest(Math.round(50 * k), village_.placed, { x0: 18, x1: 34, z0: 6, z1: 16 }),
    bushes(Math.round(260 * k)),
    bushes(Math.round(90 * k), { z0: 8, z1: 22 }),
  ];
  group.add(...parts);
  return {
    group,
    haze: mist.material,
    windows: village_.windows.material as THREE.MeshBasicMaterial,
    sky: dome.material,
    dispose() {
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(material) ? material : material ? [material] : []) m.dispose();
      });
    },
  };
}
