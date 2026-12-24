import * as THREE from 'three';
import { SEAT_COLORS } from '../art/palette.ts';
import { heightAt, SCENE } from './hill.ts';
import { hash } from './noise.ts';
import { chamberX, chamberY, KILN } from './layout.ts';

/** Brick courses, painted on a canvas once and shared by every chamber and the chimney. */
export function brickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7a2a1c';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 ? 0 : 32;
    for (let col = -1; col < 3; col++) {
      const shade = 0.9 + ((row * 7 + col * 3) % 5) * 0.03;
      ctx.fillStyle = `rgb(${Math.round(200 * shade)},${Math.round(69 * shade)},${Math.round(46 * shade)})`;
      ctx.fillRect(col * 64 + offset + 2, row * 16 + 2, 60, 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.5, 0.5);
  return tex;
}

/** The arched mouth: a square with a half round top, from `sill` up to the top of the arch. */
function mouthShape(sill: number, width: number, height: number): THREE.Shape {
  const r = width / 2;
  const s = new THREE.Shape();
  s.moveTo(-r, sill);
  s.lineTo(r, sill);
  s.lineTo(r, height - r);
  s.absarc(0, height - r, r, 0, Math.PI, false);
  s.lineTo(-r, sill);
  return s;
}

const SILL = 0.12;
const FLAME_COLD = new THREE.Color(SCENE.ink);
const FLAME_RED = new THREE.Color(SCENE.brick);
const FLAME_WHITE = new THREE.Color('#fff1d0');
const DEPTH = 1.3;

export interface Kiln {
  readonly group: THREE.Group;
  readonly spots: number;
  /** Where a pot stands in the chamber, on its floor, just inside the mouth. */
  standAt(spot: number): THREE.Vector3;
  /** The middle of the mouth, on screen it is where a label goes. */
  mouthAt(spot: number): THREE.Vector3;
  /** 0 is the cold dark mouth, 1 is a white flame. */
  setFlame(spot: number, level: number): void;
  /** 0 is a shut door, 1 is one gone down into the floor. */
  setDoor(spot: number, open: number): void;
  /** Smoke from the chimney. */
  update(seconds: number): void;
  dispose(): void;
}

/** A pennant on a short pole, in the potter's seat colour. Its foot is the top of the pot. */
export function pennant(seat: number, top: number): THREE.Mesh {
  const ink = new THREE.Color(SCENE.ink);
  const flag = new THREE.Color(SEAT_COLORS[seat]!);
  const w = 0.016;
  const corners: [number, number, number][] = [[-w, 0, 0], [w, 0, 0], [w, 0.3, 0], [-w, 0.3, 0]];
  const pole = [corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]];
  const cloth: [number, number, number][] = [[w, 0.3, 0], [0.42, 0.22, 0], [w, 0.14, 0]];
  const positions = [...pole, ...cloth].flat();
  const colours = [...pole.map(() => ink), ...cloth.map(() => flag)].flatMap((c) => [c.r, c.g, c.b]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.position.set(0, top, 0);
  return mesh;
}

export function buildKiln(spots: number, bricks: THREE.Texture): Kiln {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const mouthCoords = (spot: number) => new THREE.Vector3(chamberX(spot), chamberY(spot) + KILN.mouth * 0.45, KILN.z);
  const flame: THREE.MeshBasicMaterial[] = [];
  const doors: THREE.Mesh[] = [];
  const iron = new THREE.MeshLambertMaterial({ color: SCENE.iron, side: THREE.DoubleSide });
  const brick = new THREE.MeshLambertMaterial({ map: bricks });
  disposables.push(iron, brick);

  for (let spot = 0; spot < spots; spot++) {
    const x = chamberX(spot);
    const y = chamberY(spot);
    // Blocks stop short of their neighbours, so their faces never share a plane.
    const half = KILN.gap / 2 - 0.04;
    const brickShape = new THREE.Shape([
      new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0),
      new THREE.Vector2(half, KILN.mouth + 0.6), new THREE.Vector2(-half, KILN.mouth + 0.6),
    ]);
    brickShape.holes.push(mouthShape(SILL, KILN.width, KILN.mouth));
    const massive = new THREE.ExtrudeGeometry(brickShape, { depth: DEPTH, bevelEnabled: false, curveSegments: 20 });
    massive.translate(0, 0, -DEPTH / 2);
    const blockMesh = new THREE.Mesh(massive, brick);
    blockMesh.castShadow = true;
    blockMesh.receiveShadow = true;
    blockMesh.position.set(x, y, KILN.z - 0.15);
    group.add(blockMesh);
    disposables.push(massive);

    const back = new THREE.ShapeGeometry(mouthShape(SILL, KILN.width, KILN.mouth), 20);
    const mouth = new THREE.MeshBasicMaterial({ color: SCENE.ink });
    flame.push(mouth);
    const mouthMesh = new THREE.Mesh(back, mouth);
    mouthMesh.position.set(x, y, KILN.z - DEPTH / 2 + 0.05);
    group.add(mouthMesh);
    disposables.push(back, mouth);

    const doorGeometry = new THREE.ShapeGeometry(mouthShape(0, KILN.width - 0.04, KILN.mouth - SILL - 0.02), 20);
    const door = new THREE.Mesh(doorGeometry, iron);
    door.position.set(x, y + SILL, KILN.z + 0.52);
    group.add(door);
    doors.push(door);
    disposables.push(doorGeometry);
  }

  const chimneyX = chamberX(spots - 1) + KILN.gap * 0.95;
  const chimneyZ = KILN.z - 1.9;
  const chimneyBase = heightAt(chimneyX, chimneyZ) + 0.2;
  const chimneyHeight = 3;
  const chimneyGeometry = new THREE.CylinderGeometry(0.36, 0.46, chimneyHeight, 18, 1, true);
  const chimney = new THREE.Mesh(chimneyGeometry, brick);
  chimney.position.set(chimneyX, chimneyBase + chimneyHeight / 2, chimneyZ);
  chimney.castShadow = true;
  group.add(chimney);
  disposables.push(chimneyGeometry);

  const puffs = smoke(chimneyX, chimneyBase + chimneyHeight, chimneyZ);
  group.add(puffs.points);
  disposables.push(puffs.points.geometry, puffs.points.material as THREE.Material);
  disposables.push(...puffs.textures);

  return {
    group,
    spots,
    standAt: (spot) => new THREE.Vector3(chamberX(spot), chamberY(spot) + SILL, KILN.z - 0.2),
    mouthAt: mouthCoords,
    setFlame(spot, level) {
      // Cold ink, then brick red as the flame arrives, then white at the peak.
      const c = level < 0.5 ? FLAME_COLD.clone().lerp(FLAME_RED, level * 2) : FLAME_RED.clone().lerp(FLAME_WHITE, (level - 0.5) * 2);
      flame[spot]!.color.copy(c);
    },
    setDoor(spot, open) {
      doors[spot]!.scale.y = Math.max(0.001, 1 - open);
    },
    update(seconds) {
      puffs.step(seconds);
    },
    dispose() {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      for (const d of disposables) d.dispose();
      group.removeFromParent();
    },
  };
}

/** Soft puffs that rise and drift. Drawn as points, so they cost one draw call. */
function smoke(x: number, y: number, z: number): {
  points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  textures: THREE.Texture[];
  step(seconds: number): void;
} {
  const count = 36;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  const positions = new Float32Array(count * 3);
  const phase = Array.from({ length: count }, (_, i) => i / count);
  const drift = Array.from({ length: count }, (_, i) => hash(i, 21) - 0.5);
  const sway = Array.from({ length: count }, (_, i) => hash(i, 22) * 6.28);
  let time = 0;
  const place = (i: number) => {
    const life = (phase[i]! + time * 0.07) % 1;
    positions[i * 3] = x + life * (0.5 + drift[i]! * 1.2) + Math.sin(life * 3 + sway[i]!) * 0.25 * life;
    positions[i * 3 + 1] = y + life * 4.6;
    positions[i * 3 + 2] = z + life * (drift[i]! * 0.8);
  };
  for (let i = 0; i < count; i++) place(i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map, color: SCENE.snow, size: 0.9, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  return {
    points,
    textures: [map],
    step(seconds) {
      time += seconds;
      for (let i = 0; i < count; i++) place(i);
      geometry.attributes.position!.needsUpdate = true;
    },
  };
}
