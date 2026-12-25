import * as THREE from 'three';
import { SEAT_COLORS } from '../art/palette.ts';
import { SCENE } from './hill.ts';
import { chamberX, chamberY, KILN } from './layout.ts';
import { hash } from './noise.ts';
import { heightAt } from './world.ts';

/** A colour part way between two hex colours, as a CSS string. */
function mixHex(a: string, b: string, t: number): string {
  const from = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const to = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${from.map((v, i) => Math.round(v + (to[i]! - v) * t)).join(',')})`;
}

/** Brick courses laid by hand: uneven bricks in the body red, lighter top edges, dark mortar. Painted once. */
export function brickTexture(): THREE.CanvasTexture {
  const size = 512;
  const tex = drawn(size, size, (ctx) => {
    ctx.fillStyle = '#9c3b2a';
    ctx.fillRect(0, 0, size, size);
    const rows = 12;
    const rowH = size / rows;
    for (let row = 0; row < rows; row++) {
      const cols = 4;
      const colW = size / cols;
      const offset = row % 2 ? colW / 2 : 0;
      for (let col = -1; col <= cols; col++) {
        const seed = row * 31 + col * 7;
        const jitter = (hash(seed, 1) - 0.5) * 10;
        const tone = 0.3 + hash(seed, 2) * 0.4;
        const x = col * colW + offset + 4 + jitter;
        const y = row * rowH + 4;
        const w = colW - 10 + (hash(seed, 3) - 0.5) * 6;
        const h = rowH - 9;
        ctx.fillStyle = mixHex('#9c3b2a', '#cf6a48', tone);
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 3);
        ctx.fill();
        ctx.fillStyle = '#e08a63';
        ctx.fillRect(x + 3, y + 1, w - 6, 3);
        if (hash(seed, 4) < 0.2) {
          ctx.fillStyle = 'rgba(40,20,16,0.35)';
          ctx.fillRect(x + 6, y + 5, colW * 0.4, rowH * 0.5);
        }
      }
    }
  });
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
const BRICK_LIGHT = 1.9;
const DEPTH = 1.3;
const STONE = '#b9ae9f';
const LOG = ['#7a5232', '#8a5e3a', '#6b4628'];

export interface Kiln {
  /** Still parts: brick, stone, wood, chimney. Painted into the picture. */
  readonly body: THREE.Group;
  /** Live parts: doors, flame, the ground light. Drawn over the painting. */
  readonly live: THREE.Group;
  /** Where a pot stands in the chamber, on its floor, just inside the mouth. */
  standAt(spot: number): THREE.Vector3;
  /** The middle of the mouth, where a label goes. */
  mouthAt(spot: number): THREE.Vector3;
  /** 0 is a cold dark mouth, 1 is a full fire. */
  setFlame(spot: number, level: number): void;
  /** `open` is 0 for a shut door and 1 for one gone down into the floor. `hot` is how red its iron is. */
  setDoor(spot: number, open: number, hot: number): void;
  /** Moves smoke, sparks and fire on. */
  update(seconds: number): void;
  dispose(): void;
}

/** A pennant on a short pole, in the potter's seat colour. Its foot is at its origin. */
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
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.position.set(0, top, 0);
  return mesh;
}

/** A picture drawn once on a canvas. */
function drawn(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Firelight, for the ground in front of a chamber and the air around a hot pot. */
export const glowTexture = () => drawn(64, 64, (ctx) => {
  const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, '#ff9440');
  light.addColorStop(0.5, '#7a3410');
  light.addColorStop(1, '#000000');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 64);
});

/** Stretches a texture over the mouth, whose corners are its size in the world. */
function overMouth(map: THREE.Texture): THREE.Texture {
  map.repeat.set(1 / KILN.width, 1 / KILN.mouth);
  map.offset.set(0.5, 0);
  return map;
}

/** The fire: white at the coals, orange tongues above, dark at the roof. */
const fireTexture = () => drawn(96, 108, (ctx) => {
  const heat = ctx.createLinearGradient(0, 108, 0, 0);
  for (const [at, colour] of [[0, '#fff3c4'], [0.22, '#ffd25e'], [0.5, '#ff8a24'], [0.8, '#c23a10'], [1, '#6b1a08']] as const) heat.addColorStop(at, colour);
  ctx.fillStyle = heat;
  ctx.fillRect(0, 0, 96, 108);
  for (let i = 0; i < 70; i++) {
    const [x, y, size] = [hash(i, 61) * 96, 24 + hash(i, 62) * 84, 5 + hash(i, 63) * 9];
    ctx.fillStyle = `rgba(255,${Math.round(150 + 90 * (y / 108))},${Math.round(50 + 110 * (y / 108) ** 3)},0.4)`;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.4, y);
    ctx.quadraticCurveTo(x - size * 0.5, y - size * 1.4, x + (hash(i, 64) - 0.5) * size, y - size * 2.6);
    ctx.quadraticCurveTo(x + size * 0.5, y - size * 1.2, x + size * 0.4, y);
    ctx.fill();
  }
});

/** An iron door with brushed streaks, two riveted straps and a spy hole, which is where the fire shows through. */
const doorTexture = () => drawn(192, 216, (ctx) => {
  ctx.fillStyle = SCENE.iron;
  ctx.fillRect(0, 0, 192, 216);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = mixHex('#2f444d', '#7a949c', hash(i, 71));
    ctx.globalAlpha = 0.35;
    ctx.fillRect(hash(i, 72) * 192, hash(i, 73) * 216, 2 + hash(i, 74) * 3, 14 + hash(i, 75) * 34);
  }
  ctx.globalAlpha = 1;
  for (const y of [82, 164]) {
    ctx.fillStyle = '#263840';
    ctx.fillRect(0, y, 192, 15);
    ctx.fillStyle = '#5f7a83';
    ctx.fillRect(0, y, 192, 3);
    for (let x = 14; x < 192; x += 23) {
      ctx.fillStyle = '#9db3b9';
      ctx.beginPath();
      ctx.arc(x, y + 8, 3, 0, 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#263840';
  ctx.beginPath();
  ctx.arc(96, 126, 19, 0, 7);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(96, 126, 12, 0, 7);
  ctx.fill();
});

/** Where a door gets hottest: around its middle, less at the straps. */
const hotTexture = () => drawn(192, 216, (ctx) => {
  const heat = ctx.createRadialGradient(96, 128, 8, 96, 128, 128);
  for (const [at, colour] of [[0, '#ffb04a'], [0.25, '#ff6a1c'], [0.6, '#c42c08'], [1, '#5a0f04']] as const) heat.addColorStop(at, colour);
  ctx.fillStyle = heat;
  ctx.fillRect(0, 0, 192, 216);
  ctx.fillStyle = 'rgba(30,6,2,0.55)';
  for (const y of [82, 164]) ctx.fillRect(0, y, 192, 15);
});

const LEAK = { width: 2.7, height: 2.9, scale: 64 } as const;

/** The light that gets out around a shut door and lies on the bricks. */
const leakTexture = () => drawn(LEAK.width * LEAK.scale, LEAK.height * LEAK.scale, (ctx) => {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  const [r, half] = [(KILN.width / 2) * LEAK.scale, ((KILN.mouth - SILL) / 2) * LEAK.scale];
  ctx.globalCompositeOperation = 'lighter';
  for (const [blur, width, colour] of [[42, 16, '#a83a0c'], [16, 7, '#d8601a'], [5, 3, '#ffb45e']] as const) {
    ctx.shadowBlur = blur;
    ctx.shadowColor = colour;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(-r, half);
    ctx.lineTo(-r, r - half);
    ctx.arc(0, r - half, r, Math.PI, 0);
    ctx.lineTo(r, half);
    ctx.stroke();
  }
});

const additive = { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending } as const;

export function buildKiln(spots: number, bricks: THREE.Texture): Kiln {
  const body = new THREE.Group();
  const live = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  // The brick texture is darker than the painted kiln wants, so the light is pushed up for brick only.
  const brick = new THREE.MeshLambertMaterial({ map: bricks, color: new THREE.Color(BRICK_LIGHT, BRICK_LIGHT, BRICK_LIGHT) });
  const stone = new THREE.MeshLambertMaterial({ color: STONE });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a1c22' });
  const rimMaterial = new THREE.MeshBasicMaterial({ color: '#e6d3bd' });
  const [doorMap, hotMap, fire, glow, leak] = [overMouth(doorTexture()), overMouth(hotTexture()), overMouth(fireTexture()), glowTexture(), leakTexture()];
  const leakGeometry = new THREE.PlaneGeometry(LEAK.width, LEAK.height);
  disposables.push(brick, stone, dark, rimMaterial, doorMap, hotMap, fire, glow, leak, leakGeometry);
  const doors: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshLambertMaterial>[] = [];
  const flames: THREE.MeshBasicMaterial[] = [];
  const glows: THREE.SpriteMaterial[] = [];
  const leaks: THREE.MeshBasicMaterial[] = [];
  const levels = Array.from({ length: spots }, () => ({ flame: 0, open: 1, hot: 0 }));

  for (let spot = 0; spot < spots; spot++) {
    const x = chamberX(spot);
    const y = chamberY(spot);
    const half = KILN.gap / 2 - 0.04;
    const shape = new THREE.Shape([
      new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0),
      new THREE.Vector2(half, KILN.mouth + 0.6), new THREE.Vector2(-half, KILN.mouth + 0.6),
    ]);
    shape.holes.push(mouthShape(SILL, KILN.width, KILN.mouth));
    const massive = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -DEPTH / 2);
    const block = new THREE.Mesh(massive, brick);
    block.position.set(x, y, KILN.z - 0.15);
    body.add(block);
    disposables.push(massive);

    const plinth = new THREE.BoxGeometry(half * 2 + 0.2, 0.3, DEPTH + 0.9);
    const base = new THREE.Mesh(plinth, stone);
    base.position.set(x, y - 0.15, KILN.z - 0.15);
    body.add(base);
    disposables.push(plinth);

    const back = new THREE.ShapeGeometry(mouthShape(SILL, KILN.width, KILN.mouth), 24);
    const mouth = new THREE.Mesh(back, dark);
    mouth.position.set(x, y, KILN.z - DEPTH / 2 + 0.05);
    body.add(mouth);
    disposables.push(back);

    const rimShape = mouthShape(SILL - 0.05, KILN.width + 0.12, KILN.mouth + 0.06);
    rimShape.holes.push(mouthShape(SILL, KILN.width, KILN.mouth));
    const rimGeometry = new THREE.ShapeGeometry(rimShape, 24);
    const rimMesh = new THREE.Mesh(rimGeometry, rimMaterial);
    rimMesh.position.set(x, y, KILN.z - 0.15 + DEPTH / 2 + 0.01);
    body.add(rimMesh);
    disposables.push(rimGeometry);

    const flameMat = new THREE.MeshBasicMaterial({ map: fire, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const flame = new THREE.Mesh(back, flameMat);
    flame.position.set(x, y, KILN.z - DEPTH / 2 + 0.08);
    live.add(flame);
    flames.push(flameMat);

    // The view is almost level with the grass, so its light is a patch below the kiln, laid over the picture.
    const groundGlow = new THREE.SpriteMaterial({ ...additive, map: glow, depthTest: false });
    const lit = new THREE.Sprite(groundGlow);
    lit.renderOrder = -1;
    lit.position.set(x, y - 0.5, KILN.z + 1.4);
    lit.scale.set(5.4, 3.6, 1);
    live.add(lit);
    glows.push(groundGlow);
    disposables.push(groundGlow);

    // Logs stacked beside each chamber, on the right of its mouth.
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const log = new THREE.CylinderGeometry(0.075, 0.075, 0.5, 8).rotateZ(Math.PI / 2);
        const tone = new THREE.MeshLambertMaterial({ color: LOG[(row + col) % LOG.length] });
        const mesh = new THREE.Mesh(log, tone);
        mesh.position.set(x + half + 0.22 + col * 0.02, y + 0.1 + row * 0.13, KILN.z + 0.55 + (col % 2) * 0.1);
        body.add(mesh);
        disposables.push(log, tone);
      }
    }

    const doorGeometry = new THREE.ShapeGeometry(mouthShape(0, KILN.width - 0.04, KILN.mouth - SILL - 0.02), 24);
    const iron = new THREE.MeshLambertMaterial({ map: doorMap, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: hotMap, emissiveIntensity: 0 });
    const door = new THREE.Mesh(doorGeometry, iron);
    door.position.set(x, y + SILL, KILN.z + 0.52);
    // A chamber rests with its door up, so the pot in it can be seen.
    door.visible = false;
    live.add(door);
    doors.push(door);

    const seam = new THREE.MeshBasicMaterial({ ...additive, map: leak });
    const light = new THREE.Mesh(leakGeometry, seam);
    light.position.set(x, y + (SILL + KILN.mouth) / 2, KILN.z + 0.54);
    live.add(light);
    leaks.push(seam);
    disposables.push(doorGeometry, iron, seam);

    // The pennant of the potter stands on the roof of the chamber, whether or not a pot is in it.
    const flag = pennant(spot, 0);
    flag.position.set(x, y + KILN.mouth + 0.6, KILN.z - 0.15);
    flag.scale.setScalar(1.4);
    live.add(flag);
    disposables.push(flag.geometry, flag.material as THREE.MeshBasicMaterial);
  }

  const chimneyX = chamberX(spots - 1) + KILN.gap * 0.95;
  const chimneyZ = KILN.z - 1.9;
  const chimneyBase = heightAt(chimneyX, chimneyZ) + 0.2;
  const chimneyHeight = 3;
  const chimneyGeometry = new THREE.CylinderGeometry(0.36, 0.46, chimneyHeight, 20, 1, true);
  const chimney = new THREE.Mesh(chimneyGeometry, brick);
  chimney.position.set(chimneyX, chimneyBase + chimneyHeight / 2, chimneyZ);
  body.add(chimney);
  disposables.push(chimneyGeometry);

  const chimneyTop = chimneyBase + chimneyHeight;
  const puffs = smoke(chimneyX, chimneyTop, chimneyZ);
  const flying = sparks(chimneyX, chimneyTop, chimneyZ);
  const blaze = new THREE.SpriteMaterial({ ...additive, map: glow });
  const crown = new THREE.Sprite(blaze);
  crown.position.set(chimneyX, chimneyTop + 0.2, chimneyZ);
  crown.scale.setScalar(2.6);
  live.add(puffs.points, crown, flying.points);
  for (const { points } of [puffs, flying]) disposables.push(points.geometry, points.material);
  disposables.push(puffs.map, flying.map, blaze);

  let time = 0;
  /** Fire is never still, and only some of its light gets past a shut door. */
  const burn = (spot: number) => {
    const { flame, open, hot } = levels[spot]!;
    const flicker = 0.88 + 0.08 * Math.sin(time * 17 + spot * 2) + 0.04 * Math.sin(time * 41 + spot);
    flames[spot]!.opacity = flame * flicker;
    glows[spot]!.opacity = flame * flicker * (0.6 + 0.4 * open);
    leaks[spot]!.opacity = flame * flicker * (1 - 0.6 * open);
    // Glowing iron shows its own light and hardly any other.
    doors[spot]!.material.emissiveIntensity = hot * flicker;
    doors[spot]!.material.color.setScalar(1 - 0.8 * hot);
  };

  return {
    body,
    live,
    standAt: (spot) => new THREE.Vector3(chamberX(spot), chamberY(spot) + SILL, KILN.z - 0.2),
    mouthAt: (spot) => new THREE.Vector3(chamberX(spot), chamberY(spot) + KILN.mouth * 0.45, KILN.z),
    setFlame(spot, level) {
      levels[spot]!.flame = level;
      burn(spot);
    },
    setDoor(spot, open, hot) {
      doors[spot]!.scale.y = Math.max(0.001, 1 - open);
      doors[spot]!.visible = open < 1;
      Object.assign(levels[spot]!, { open, hot });
      burn(spot);
    },
    update(seconds) {
      time += seconds;
      for (let spot = 0; spot < spots; spot++) if (levels[spot]!.flame > 0) burn(spot);
      // One chamber burns at a time, and half a kiln of sparks is plenty for one pot.
      const blast = 0.5 * Math.max(...levels.map(({ flame }) => flame));
      puffs.step(seconds, blast);
      flying.step(seconds, blast);
      blaze.opacity = blast * (0.8 + 0.2 * Math.sin(time * 23));
    },
    dispose() {
      body.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      live.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      for (const d of disposables) d.dispose();
      body.removeFromParent();
      live.removeFromParent();
    },
  };
}

/** A cloud-shaped sprite: a cluster of soft blobs, so smoke reads as a plume and not as dots. */
const cloudTexture = () => drawn(128, 128, (ctx) => {
  for (let i = 0; i < 9; i++) {
    const cx = 64 + (hash(i, 41) - 0.5) * 60;
    const cy = 64 + (hash(i, 42) - 0.5) * 60;
    const r = 26 + hash(i, 43) * 26;
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 128, 128);
  }
});

interface Cloud {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  readonly map: THREE.Texture;
  /** `blast` is how strong the fire is, from 0 to 1. */
  step(seconds: number, blast: number): void;
}

/** Soft puffs that rise and drift, one draw call. */
function smoke(x: number, y: number, z: number): Cloud {
  const count = 40;
  const map = cloudTexture();
  const positions = new Float32Array(count * 3);
  const phase = Array.from({ length: count }, (_, i) => i / count);
  const drift = Array.from({ length: count }, (_, i) => hash(i, 21) - 0.5);
  const sway = Array.from({ length: count }, (_, i) => hash(i, 22) * 6.28);
  let time = 0;
  const place = (i: number) => {
    const life = (phase[i]! + time * 0.07) % 1;
    positions[i * 3] = x + life * (0.5 + drift[i]! * 1.2) + Math.sin(life * 3 + sway[i]!) * 0.25 * life;
    positions[i * 3 + 1] = y + life * 6;
    positions[i * 3 + 2] = z + life * (drift[i]! * 0.8);
  };
  for (let i = 0; i < count; i++) place(i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ map, color: SCENE.snow, size: 4.2, transparent: true, opacity: 0.2, depthWrite: false });
  const [cold, lit] = [new THREE.Color(SCENE.snow), new THREE.Color('#ff9a5c')];
  return {
    points: new THREE.Points(geometry, material),
    map,
    step(seconds, blast) {
      time += seconds;
      material.color.lerpColors(cold, lit, 0.6 * blast);
      for (let i = 0; i < count; i++) place(i);
      geometry.attributes.position!.needsUpdate = true;
    },
  };
}

/** Sparks that fly up from the chimney while the kiln burns. */
function sparks(x: number, y: number, z: number): Cloud {
  const count = 110;
  const map = drawn(32, 32, (ctx) => {
    const dot = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    dot.addColorStop(0, '#ffffff');
    dot.addColorStop(0.4, '#ffffff');
    dot.addColorStop(1, '#000000');
    ctx.fillStyle = dot;
    ctx.fillRect(0, 0, 32, 32);
  });
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const colours = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colours);
  const material = new THREE.PointsMaterial({ map, size: 0.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  let time = 0;
  return {
    points,
    map,
    step(seconds, blast) {
      points.visible = blast > 0;
      if (!points.visible) return;
      time += seconds;
      for (let i = 0; i < count; i++) {
        const life = (hash(i, 32) + time * (0.5 + 0.5 * hash(i, 31))) % 1;
        const turn = life * 6 + hash(i, 33) * 6.28;
        const wide = 0.25 + life * 1.1;
        positions.setXYZ(i, x + life * 0.6 + Math.sin(turn) * wide * hash(i, 34), y + life * (2 + 3 * hash(i, 35)), z + Math.cos(turn) * wide * 0.5);
        // Each one starts yellow and dies red, and not all of them fly in a weak fire.
        const bright = hash(i, 36) < blast ? (1 - life) * (0.7 + 0.3 * Math.sin(time * 30 + i * 7)) : 0;
        colours.setXYZ(i, bright * 1.6, bright * (1 - 0.75 * life), bright * 0.35 * (1 - life));
      }
      positions.needsUpdate = colours.needsUpdate = true;
    },
  };
}
