import * as THREE from 'three';
import { CLAY, GOLD_TONES } from '../art/palette.ts';
import { benchY, KILN } from './layout.ts';
import { clamp01, ease, fbm, hash } from './noise.ts';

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
  rock: '#5b5c8c',
  rockLight: '#8e8fb5',
  road: '#e9dcc0',
  water: '#2e6db4',
  brick: '#c8452e',
  iron: '#466069',
} as const;

type XZ = readonly [number, number];
/** The morning sun, from behind the left shoulder. Slopes that face it are lit. Same as stage.ts. */
const SUN = new THREE.Vector3(-14, 22, 18).normalize();

/** A smooth line through points on the ground, sampled evenly. */
function line(points: readonly XZ[], samples: number): XZ[] {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  return curve.getSpacedPoints(samples).map((p) => [p.x, p.z] as const);
}

/** The crack in the hill. The gold road is laid along it, up to the kiln. */
const CRACK = line([[-26, 26], [-15, 14.5], [-8.5, 10], [-3, 7], [0.5, 4.6], [2.5, 2.6], [3.6, 1.1]], 180);
const RIVER = line([[-38, -48], [-27, -30], [-20, -14], [-18, -2], [-21, 10], [-25, 24], [-27, 34]], 220);
const TRACK = line([[-30, 12], [-20, 9], [-13, 2], [-10, -8], [-6, -18], [-2, -28]], 120);
const PIT: XZ = [-6.5, -4];

function nearest(points: readonly XZ[], x: number, z: number): number {
  let best = Infinity;
  for (const [px, pz] of points) {
    const d = (px - x) * (px - x) + (pz - z) * (pz - z);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

const crackDistance = (x: number, z: number) => nearest(CRACK, x, z);
const riverDistance = (x: number, z: number) => nearest(RIVER, x, z);

/** The height of the ground. Far back is a high dome, the kiln sits on a flat bench, and the crack dips. */
export function heightAt(x: number, z: number): number {
  const dome = 0.5 + 5.2 * Math.exp(-((x - 4) ** 2) / (2 * 13 * 13) - ((z + 18) ** 2) / (2 * 15 * 15));
  const rolling = dome + 1.1 * fbm(x * 0.12 + 3, z * 0.12, 1);
  const bench = benchY(x) + 0.05 * (fbm(x * 0.5, z * 0.5, 2) - 0.5);
  const kiln = Math.exp(-((x - (KILN.x + 3.5)) ** 2) / (2 * 6 ** 2) - ((z - KILN.z) ** 2) / (2 * 2.6 ** 2));
  const crack = crackDistance(x, z);
  const river = riverDistance(x, z);
  return rolling + (bench - rolling) * kiln - 0.2 * Math.exp(-(crack * crack) / (2 * 0.6 * 0.6))
    - 0.5 * Math.exp(-(river * river) / (2 * 0.7 * 0.7));
}

/** A thin strip laid over the ground along a line, so roads and the gold road can be painted. */
function ribbon(points: readonly XZ[], width: number, lift: number, colour: THREE.ColorRepresentation): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  points.forEach(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)]!;
    const [bx, bz] = points[Math.min(points.length - 1, i + 1)]!;
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * width * 0.5;
    const nz = (dx / len) * width * 0.5;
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
  const material = new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide });
  return new THREE.Mesh(geometry, material);
}

/** Brush strokes, light and dark, painted once on a canvas and laid over the ground in repeat. */
function brushTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const len = 6 + rnd() * 24;
    const bend = (rnd() - 0.5) * 10;
    const v = rnd() < 0.5 ? 255 : 140;
    g.strokeStyle = `rgba(${v},${v},${v},${0.08 + rnd() * 0.12})`;
    g.lineWidth = 1.5 + rnd() * 3.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y + bend, x + len, y + (rnd() - 0.5) * 4);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** The ground: a grid painted by height and slope, with meadow terraces, pine, clay and river. */
function terrain(): THREE.Mesh {
  const x0 = -44;
  const z0 = -58;
  const cols = 120;
  const rows = 100;
  const sx = 84 / (cols - 1);
  const sz = 80 / (rows - 1);
  const height: number[][] = [];
  for (let j = 0; j < rows; j++) {
    height.push([]);
    for (let i = 0; i < cols; i++) height[j]!.push(heightAt(x0 + i * sx, z0 + j * sz));
  }
  const positions: number[] = [];
  const colours: number[] = [];
  const meadow = new THREE.Color(SCENE.meadow);
  const light = new THREE.Color(SCENE.meadowLight);
  const pine = new THREE.Color(SCENE.pine);
  const rock = new THREE.Color(SCENE.rock);
  const water = new THREE.Color(SCENE.water);
  const clay = new THREE.Color(CLAY[0]);
  const c = new THREE.Color();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * sx;
      const z = z0 + j * sz;
      const h = height[j]![i]!;
      const hx = height[j]![Math.min(cols - 1, i + 1)]! - height[j]![Math.max(0, i - 1)]!;
      const hz = height[Math.min(rows - 1, j + 1)]![i]! - height[Math.max(0, j - 1)]![i]!;
      const slope = Math.hypot(hx / (2 * sx), hz / (2 * sz));
      const facing = clamp01(((-hx / (2 * sx)) * SUN.x + SUN.y + (-hz / (2 * sz)) * SUN.z) * 0.9);
      c.copy(meadow).lerp(light, fbm(x * 0.35, z * 0.35, 4));
      c.multiplyScalar(0.7 + 0.45 * facing);
      // Contour bands, like the terraces on a painted map.
      const band = ((Math.floor(h * 2.4) % 3) + 3) % 3;
      if (band === 1 && h > 0.8) c.lerp(light, 0.3);
      if (band === 2 && h > 0.8) c.lerp(pine, 0.12);
      if (h > 1.6 && fbm(x * 0.25 + 5, z * 0.25, 6) > 0.55) c.lerp(pine, 0.8);
      if (slope > 1.3) c.lerp(rock, clamp01((slope - 1.3) * 0.8));
      const pitD = Math.hypot(x - PIT[0], z - PIT[1]);
      if (pitD < 3.2) c.lerp(clay, ease(3.2, 2.1, pitD) * 0.9);
      const riverD = riverDistance(x, z);
      if (riverD < 0.9) c.copy(water);
      colours.push(c.r, c.g, c.b);
      positions.push(x, h, z);
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const uvs: number[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) uvs.push((x0 + i * sx) / 22, (z0 + j * sz) / 22);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, map: brushTexture() }));
}

/** A far range as a flat painted silhouette. */
function ridge(z: number, base: number, amp: number, seed: number, colour: THREE.ColorRepresentation): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const x = -170 + (i / n) * 340;
    const top = base + amp * fbm(x * 0.04, seed, seed);
    positions.push(x, -4, z, x, top, z);
    if (i < n) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide, fog: false }));
}

/** Soft white clouds, each three overlapping flat ovals. */
function clouds(): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: SCENE.snow, transparent: true, opacity: 0.9, fog: false, depthWrite: false });
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7; i++) {
    const cloud = new THREE.Group();
    const size = 6 + rnd() * 6;
    for (let k = 0; k < 3; k++) {
      const oval = new THREE.Mesh(new THREE.CircleGeometry(1, 20), material);
      oval.scale.set(size * (0.6 + rnd() * 0.5), size * 0.32, 1);
      oval.position.set((k - 1) * size * 0.45, rnd() * size * 0.15, 0);
      cloud.add(oval);
    }
    cloud.position.set(-150 + rnd() * 300, 22 + rnd() * 10, -150);
    group.add(cloud);
  }
  return group;
}

/** The sky, a gradient on a dome that follows the camera. */
function sky(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(400, 24, 12);
  const top = new THREE.Color(SCENE.skyTop);
  const mid = new THREE.Color(SCENE.skyMid);
  const low = new THREE.Color(SCENE.skyLow);
  const colours: number[] = [];
  const pos = geometry.attributes.position!;
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = clamp01(pos.getY(i) / 180);
    if (t < 0.2) c.copy(low).lerp(mid, t * 5);
    else c.copy(mid).lerp(top, clamp01((t - 0.2) / 0.5));
    colours.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
}

/** Small white houses with red roofs on the lower terraces, placed by a fixed seed. */
function houses(): THREE.Group {
  const spots: { x: number; y: number; z: number; turn: number }[] = [];
  for (let i = 0; i < 400 && spots.length < 30; i++) {
    const x = -9 + hash(i, 1) * 11;
    const z = -16 + hash(i, 2) * 17;
    const h = heightAt(x, z);
    if (h < 0.9 || h > 4.5) continue;
    if (crackDistance(x, z) < 1.8 || riverDistance(x, z) < 2 || nearKiln(x, z)) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 1.3)) continue;
    spots.push({ x, y: h, z, turn: (hash(i, 3) - 0.5) * 0.6 });
  }
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.34, 0.38), new THREE.MeshLambertMaterial({ color: SCENE.snow }), spots.length);
  const roofs = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0, 0.42, 0.3, 4, 1).rotateY(Math.PI / 4),
    new THREE.MeshLambertMaterial({ color: SCENE.brick }),
    spots.length,
  );
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.turn);
    m.compose(new THREE.Vector3(s.x, s.y + 0.17, s.z), q, new THREE.Vector3(1, 1, 1));
    walls.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(s.x, s.y + 0.5, s.z), q, new THREE.Vector3(1, 1, 1));
    roofs.setMatrixAt(i, m);
  });
  const group = new THREE.Group();
  group.add(walls, roofs);
  return group;
}

const nearKiln = (x: number, z: number) => x > KILN.x - 2 && z > KILN.z - 4;

/** Pines on the wooded slopes, one instanced mesh, each a little different in tone. */
function pines(): THREE.InstancedMesh {
  const spots: { x: number; y: number; z: number; s: number; turn: number }[] = [];
  for (let i = 0; i < 2000 && spots.length < 260; i++) {
    const x = -44 + hash(i, 11) * 84;
    const z = -56 + hash(i, 12) * 76;
    const h = heightAt(x, z);
    if (h < 1.5 || fbm(x * 0.25 + 5, z * 0.25, 6) < 0.5) continue;
    if (crackDistance(x, z) < 0.9 || riverDistance(x, z) < 1.2 || nearKiln(x, z)) continue;
    spots.push({ x, y: h, z, s: 0.65 + hash(i, 13) * 0.7, turn: hash(i, 14) * 6.28 });
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.24, 1, 6).translate(0, 0.5, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    spots.length,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const pine = new THREE.Color(SCENE.pine);
  spots.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.turn);
    m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.s, s.s * 1.2, s.s));
    mesh.setMatrixAt(i, m);
    c.copy(pine).multiplyScalar(0.8 + hash(i, 15) * 0.4);
    mesh.setColorAt(i, c);
  });
  return mesh;
}

/** Long, far ranges in layers, from pale to dark, so the air reads as deep. */
function ranges(): THREE.Group {
  const group = new THREE.Group();
  const far = new THREE.Color(SCENE.skyMid).lerp(new THREE.Color(SCENE.skyLow), 0.4);
  const mid = new THREE.Color(SCENE.rockLight).lerp(new THREE.Color(SCENE.skyMid), 0.3);
  group.add(ridge(-78, 13, 10, 3.1, far));
  group.add(ridge(-96, 19, 14, 7.7, mid));
  group.add(ridge(-126, 24, 16, 12.4, SCENE.rock));
  return group;
}

export interface Hill {
  readonly group: THREE.Group;
  dispose(): void;
}

/** The whole panorama behind the kiln. Built once per stage. */
export function buildHill(): Hill {
  const group = new THREE.Group();
  const parts: THREE.Object3D[] = [sky(), clouds(), ranges(), terrain(), ribbon(TRACK, 0.5, 0.03, SCENE.road), ribbon(CRACK, 0.42, 0.2, GOLD_TONES.body), houses(), pines()];
  group.add(...parts);
  return {
    group,
    dispose() {
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
    },
  };
}
