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
  meadowLight: '#9cc75a',
  meadow: '#2f7a3e',
  pine: '#17463c',
  rock: '#4b4f86',
  rockLight: '#a59bc4',
  road: '#e9dcc0',
  water: '#2e6db4',
  brick: '#c8452e',
  iron: '#466069',
  straw: '#b8a06a',
  crackDark: '#3a2a22',
} as const;

const TOWER = { x: -7.5, z: -6 } as const;
/** The meadow round the town is kept open, so the houses show from the hill. */
const VILLAGE = { x: -5, z: -8, r: 10 } as const;
const HALL = { x: -13, z: -21, turn: 0.5 } as const;
const CHURCH = { x: 17.5, z: -22 } as const;
const KILN_ZONE = { x0: 2.2, x1: 10.5, z0: -3.2, z1: 4.6 } as const;

/** Forest and village placement is seeded, so every visit and every paint agrees. */
const pick = (i: number, salt: number) => hash(i, salt);

function ribbon(points: readonly XZ[], width: (t: number) => number, lift: number, colour: THREE.ColorRepresentation): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  points.forEach(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)]!;
    const [bx, bz] = points[Math.min(points.length - 1, i + 1)]!;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const half = width(i / (points.length - 1)) * 0.5;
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
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide }));
}

/** The ground: one mesh from the height grid, painted by height, slope and what lies on it. */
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
      const mown = Math.sin((x * 0.8 + z * 0.55) * 1.7) > 0 ? light : meadow;
      c.copy(meadow).lerp(light, fbm(x * 0.2, z * 0.2, 4) * 0.6);
      if (patch > 0.42) c.lerp(mown, 0.6);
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
  const centre = new THREE.Color(SCENE.skyMid);
  const rim = new THREE.Color(SCENE.water);
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i) - LAKE.x, pos.getZ(i) - LAKE.z) / LAKE.r;
    const c = centre.clone().lerp(rim, ease(0.4, 1.05, d));
    colours.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

/**
 * A range as a height field: a jagged ridge line built from ridged noise, lit by the sun so
 * the side that faces it is warm and the other side cool. Snow sits above the snowline.
 */
function range(z0: number, z1: number, lo: number, hi: number, seed: number, snowLine: number): THREE.Mesh {
  const cols = 220;
  const rows = 10;
  const xs = 700;
  const positions: number[] = [];
  const colours: number[] = [];
  const indices: number[] = [];
  const rock = new THREE.Color(SCENE.rock);
  const rockLight = new THREE.Color(SCENE.rockLight);
  const warm = new THREE.Color('#d9a58a');
  const snow = new THREE.Color(SCENE.snow);
  const forest = new THREE.Color('#2c5e62');
  const c = new THREE.Color();
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const z = z0 + (z1 - z0) * t;
    for (let i = 0; i <= cols; i++) {
      const x = -xs / 2 + (i / cols) * xs;
      const ridge = 1 - Math.abs(2 * fbm(x * 0.022 + seed, z * 0.03, seed) - 1);
      const sharp = ridge * ridge * ridge;
      const detail = fbm(x * 0.14 + seed * 3, z * 0.2, seed + 5);
      const base = lo + (hi - lo) * (0.3 + 0.7 * sharp) * (0.85 + 0.3 * detail);
      const top = base * (0.55 + 0.45 * t) + 2;
      positions.push(x, top, z);
      const shade = fbm(x * 0.09, z * 0.11, seed + 9);
      c.copy(rock).lerp(rockLight, shade * 0.7).lerp(warm, clamp01(0.5 - t * 0.4) * shade * 0.5).lerp(forest, (0.35 - t * 0.2) * 0.4);
      if (top > snowLine) c.lerp(snow, clamp01((top - snowLine) * 0.6 + 0.2));
      colours.push(c.r, c.g, c.b);
    }
  }
  const skirt = positions.length / 3;
  for (let i = 0; i <= cols; i++) {
    positions.push(positions[i * 3]!, -40, positions[i * 3 + 2]!);
    colours.push(0.18, 0.2, 0.36);
    if (i < cols) indices.push(i, skirt + i, i + 1, i + 1, skirt + i, skirt + i + 1);
  }
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const a = r * (cols + 1) + i;
      const d = a + cols + 1;
      indices.push(a, d, a + 1, a + 1, d, d + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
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
  mesh.position.set(0, 3, -60);
  return { mesh, material };
}

/** Far ranges in layers, each further one paler through the haze. */
function ranges(): THREE.Group {
  const group = new THREE.Group();
  group.add(range(-64, -92, 8, 24, 3.1, 26));
  group.add(range(-96, -128, 16, 36, 7.7, 30));
  group.add(range(-132, -172, 26, 48, 12.4, 36));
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
function forest(count: number, houses: readonly Placed[]): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number; s: number; turn: number; tone: number }[] = [];
  for (let i = 0; i < count * 6 && spots.length < count; i++) {
    const x = -62 + pick(i, 11) * 96;
    const z = -84 + pick(i, 12) * 84;
    const density = fbm(x * 0.045 + 21, z * 0.045, 6);
    if (density < 0.5) continue;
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
    if (Math.hypot(x - TOWER.x, z - TOWER.z) < 2.4 || Math.hypot(x - HALL.x, z - HALL.z) < 4 || Math.hypot(x - CHURCH.x, z - CHURCH.z) < 3) continue;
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
  const roofTone = ['#c8452e', '#a8452e', '#d8733a', '#8e3a2a', '#b85a3a'];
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
  const hall = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 1.4), snow);
  body.position.y = 0.6;
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.8, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(0, 0.9)]), { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8), roof);
  gable.position.y = 1.2;
  hall.add(body, gable);
  hall.position.set(HALL.x, heightAt(HALL.x, HALL.z), HALL.z);
  hall.rotation.y = HALL.turn;
  const churchY = heightAt(CHURCH.x, CHURCH.z);
  const nave = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.2), snow);
  nave.position.set(CHURCH.x, churchY + 0.8, CHURCH.z);
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.6, 0.9), snow);
  belfry.position.set(CHURCH.x + 1.2, churchY + 2.3, CHURCH.z);
  const steeple = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.8, 4).rotateY(Math.PI / 4), roof);
  steeple.position.set(CHURCH.x + 1.2, churchY + 5.4, CHURCH.z);
  group.add(tower, spire, hall, nave, belfry, steeple);
  for (const mesh of group.children) (mesh as THREE.Mesh).castShadow = true;
  return group;
}

/** Hay stacks and hedges on the open meadows, in muted straw so none of them reads as gold. */
function meadowThings(count: number): THREE.InstancedMesh {
  const spots: Placed[] = [];
  for (let i = 0; i < count * 12 && spots.length < count; i++) {
    const x = -58 + pick(i, 41) * 90;
    const z = -60 + pick(i, 42) * 56;
    if (fbm(x * 0.06 + 11, z * 0.06, 9) < 0.55) continue;
    const g = ground();
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 2 || g.crack[k]! < 2 || g.river[k]! < 2 || g.lake[k]! < 0.6 || inKiln(x, z)) continue;
    const y = heightAt(x, z);
    if (y < 1 || y > 6) continue;
    spots.push({ x, y, z, turn: 0 });
  }
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.4, 0.5, 9).translate(0, 0.25, 0), new THREE.MeshLambertMaterial({ color: SCENE.straw }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z)));
  return mesh;
}

/** Hedges and bushes along the meadows in front of the kiln, so the lower picture has things in it. */
function bushes(count: number): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < count * 10 && spots.length < count; i++) {
    const x = -30 + pick(i, 51) * 46;
    const z = -12 + pick(i, 52) * 18;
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

/** Grazing cows: a white body with a dark patch and a head, a few on the meadow. */
function cows(): THREE.Group {
  const group = new THREE.Group();
  const spots: XZ[] = [[-30, -2], [-28, -4], [-27, 1], [-31, 4], [4, 12], [6, 13.5]];
  const body = new THREE.BoxGeometry(0.95, 0.55, 0.42).translate(0, 0.5, 0);
  const head = new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(0.6, 0.66, 0);
  const merged = mergeGeometries([body, head])!;
  for (const [x, z] of spots) {
    const cow = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ color: 0xf3eee2 }));
    cow.position.set(x, heightAt(x, z), z);
    cow.rotation.y = (x * 7.3) % 6.28;
    cow.castShadow = true;
    group.add(cow);
  }
  return group;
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

/** Flower patches on the meadow, small dabs of white, pink and violet. */
function flowers(count: number): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < count * 10 && spots.length < count; i++) {
    const x = -34 + pick(i, 71) * 56;
    const z = -6 + pick(i, 72) * 16;
    const g = ground();
    const k = Math.round((z - GRID.z0) / GRID.step) * GRID.cols + Math.round((x - GRID.x0) / GRID.step);
    if (g.track[k]! < 2 || g.crack[k]! < 2 || g.river[k]! < 2 || g.lake[k]! < 0.8 || inKiln(x, z)) continue;
    spots.push({ x, y: heightAt(x, z), z });
  }
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const tones = ['#f4f1e8', '#c85a9a', '#7a6ad0'];
  spots.forEach((s, i) => {
    mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y + 0.1, s.z));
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
    lake(),
    ribbon(TRACK, () => 0.5, 0.03, SCENE.road),
    ribbon(PATH, () => 0.55, 0.035, '#d9c9a0'),
    ribbon(CRACK, (t) => 2.4 * (1 - t) ** 1.1 + 0.3, 0.1, SCENE.crackDark),
    ribbon(CRACK, (t) => 1.6 * (1 - t) ** 1.1 + 0.14, 0.2, GOLD_TONES.body),
    ...SIDE_CRACKS.map((side) => ribbon(side, (t) => 0.3 * (1 - t) + 0.08, 0.24, GOLD_TONES.body)),
    fence([-22, -2], [-6, -5]),
    barn(-24, 2, 0.3),
    barn(20, 9, -0.4),
    flowers(160),
    cows(),
    village_.walls,
    village_.roofs,
    village_.windows,
    village_.chimneys,
    landmarks(),
    forest(Math.round(7000 * k), village_.placed),
    meadowThings(Math.round(70 * k)),
    bushes(Math.round(260 * k)),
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
