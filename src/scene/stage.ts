import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { kilnSize, type Game, type GameEvent } from '../engine/game.ts';
import type { Quality, Stage, StageOptions } from './api.ts';
import { buildHill, SCENE } from './hill.ts';
import { brickTexture, buildKiln, pennant, type Kiln } from './kiln.ts';
import { kilnBox } from './layout.ts';
import { buildPot, type Pot } from './pot.ts';
import { doorAt, firingOf, flameAt, flightAt, heatAt, OPEN_SECONDS, rawAt, seamsAt } from './timeline.ts';

const FOV = 28;
const LOAD_SECONDS = 0.7;
/** Which way each potter's pots fly: seat 0 down toward the viewer, the others to the right. */
const FLIGHT: readonly THREE.Vector3[] = [new THREE.Vector3(0.8, -7, 6), new THREE.Vector3(16, 0.6, 2), new THREE.Vector3(16, 1.6, -1), new THREE.Vector3(16, 2.4, -2)];
const VIEW = new THREE.Vector3(-0.25, 0.07, 1).normalize();

interface Slot {
  readonly sketch: number;
  readonly seat: number;
  readonly seams: number;
  readonly pot: Pot;
  readonly pen: THREE.Mesh;
}

interface Step {
  readonly duration: number;
  start(): void;
  update(t: number): void;
  finish(): void;
}

type Area = { x: number; y: number; width: number; height: number };

/** Builds the whole stage on one canvas. Called only when the browser can draw 3D. */
export function buildStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SCENE.skyLow, 80, 260);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 2000);
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x5b5c8c, 1.1);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(-14, 22, 18);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);

  const hill = buildHill();
  scene.add(hill.group);
  const bricks = brickTexture();

  let spots = 0;
  let kiln: Kiln | null = null;
  let slots: (Slot | null)[] = [];
  const listeners = new Set<() => void>();
  let area: Area | null = null;
  const base = new THREE.Vector3();
  const target = new THREE.Vector3();
  let quality: Quality = options.quality;
  let still = options.still;
  let clock = 0;
  let raf = 0;
  let dirty = true;
  let lastFrame = performance.now();
  let queue: Step[] = [];
  let current: Step | null = null;
  let elapsed = 0;
  let settled: (() => void) | null = null;
  /** False while the canvas is scrolled or covered off screen, so no frames are drawn for nobody. */
  let onScreen = true;

  const setKiln = (count: number) => {
    for (let spot = 0; spot < slots.length; spot++) disposeSlot(spot);
    kiln?.dispose();
    spots = count;
    kiln = buildKiln(count, bricks);
    scene.add(kiln.group);
    slots = Array.from({ length: count }, () => null);
    fit();
  };

  const size = () => ({ w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight });

  /** Puts the camera so the whole kiln sits inside the open area, which is the whole canvas when none is set. */
  function fit(): void {
    const { w, h } = size();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const a = area ?? { x: 0, y: 0, width: w, height: h };
    const box = kilnBox(Math.max(1, spots));
    const centre = new THREE.Vector3(
      (box.min[0] + box.max[0]) / 2,
      (box.min[1] + box.max[1]) / 2,
      (box.min[2] + box.max[2]) / 2,
    );
    const half = [(box.max[0] - box.min[0]) / 2, (box.max[1] - box.min[1]) / 2, (box.max[2] - box.min[2]) / 2];
    const tan = Math.tan((FOV * Math.PI) / 360);
    const focal = h / 2 / tan;
    const elevation = Math.asin(VIEW.y);
    const visibleY = half[1]! * Math.cos(elevation) + half[2]! * Math.sin(elevation);
    // Portrait screens give the kiln more of the width, so it reads on a phone.
    const fill = h > w ? 0.78 : 0.5;
    const needX = (half[0]! * focal) / ((a.width / 2) * fill);
    const needY = (visibleY * focal) / ((a.height / 2) * fill);
    const distance = Math.max(needX, needY, 6);
    base.copy(centre).addScaledVector(VIEW, distance);
    target.copy(centre);
    camera.position.copy(base);
    camera.lookAt(target);
    camera.setViewOffset(w, h, w / 2 - (a.x + a.width / 2), h / 2 - (a.y + a.height / 2), w, h);
    camera.updateProjectionMatrix();
    dirty = true;
    for (const listener of listeners) listener();
  }

  function releaseSlot(slot: Slot): void {
    slot.pot.dispose();
    slot.pen.geometry.dispose();
    (slot.pen.material as THREE.Material).dispose();
  }

  function disposeSlot(spot: number): void {
    const slot = slots[spot];
    if (!slot) return;
    releaseSlot(slot);
    slots[spot] = null;
  }

  function placeSlot(spot: number, sketch: number, seat: number, seams: number): Slot {
    const pot = buildPot(sketch, seams);
    pot.set(1, 0);
    const pen = pennant(seat, pot.top);
    pot.group.add(pen);
    pot.group.position.copy(kiln!.standAt(spot));
    scene.add(pot.group);
    const slot = { sketch, seat, seams, pot, pen };
    slots[spot] = slot;
    return slot;
  }

  /** Makes the picture match a game position. Only the chambers that changed are rebuilt. */
  function reconcile(game: Game): void {
    const count = kilnSize(game);
    if (count !== spots || !kiln) setKiln(count);
    for (let spot = 0; spot < spots; spot++) {
      const sketch = game.kiln[spot];
      const slot = slots[spot];
      if (sketch === undefined) {
        disposeSlot(spot);
      } else if (!slot || slot.sketch !== sketch || slot.seat !== game.kilnSeats[spot] || slot.seams !== game.kilnSeams[spot]) {
        disposeSlot(spot);
        placeSlot(spot, sketch, game.kilnSeats[spot]!, game.kilnSeams[spot]!);
      }
      kiln!.setDoor(spot, 1);
      kiln!.setFlame(spot, 0);
    }
    dirty = true;
  }

  function dropStep(spot: number, sketch: number, seat: number, seams: number): Step {
    let slot: Slot | null = null;
    return {
      duration: LOAD_SECONDS,
      start() {
        disposeSlot(spot);
        slot = placeSlot(spot, sketch, seat, seams);
      },
      update(t) {
        const p = Math.min(1, t / LOAD_SECONDS);
        slot!.pot.group.position.y = kiln!.standAt(spot).y + 1.4 * (1 - p) * (1 - p);
      },
      finish() {
        slot!.pot.group.position.copy(kiln!.standAt(spot));
      },
    };
  }

  function openStep(): Step {
    const starts: THREE.Vector3[] = [];
    const taken: (Slot | null)[] = [];
    return {
      duration: OPEN_SECONDS,
      start() {
        for (let spot = 0; spot < spots; spot++) {
          taken[spot] = slots[spot] ?? null;
          starts[spot] = taken[spot]?.pot.group.position.clone() ?? new THREE.Vector3();
        }
      },
      update(t) {
        for (let spot = 0; spot < spots; spot++) {
          const f = firingOf(spot);
          kiln!.setFlame(spot, flameAt(f, t));
          kiln!.setDoor(spot, t < 0.2 ? 1 - t / 0.2 : doorAt(f, t));
          const slot = taken[spot];
          if (!slot) continue;
          slot.pot.set(rawAt(f, t), heatAt(f, t));
          slot.pot.grow(seamsAt(f, t));
          const p = flightAt(f, t);
          slot.pot.group.position.copy(starts[spot]!).addScaledVector(FLIGHT[slot.seat] ?? FLIGHT[0]!, p);
          slot.pot.group.visible = p < 1;
        }
        dirty = true;
      },
      finish() {
        for (let spot = 0; spot < spots; spot++) {
          const slot = taken[spot];
          if (slot) releaseSlot(slot);
          slots[spot] = null;
          kiln!.setFlame(spot, 0);
          kiln!.setDoor(spot, 1);
        }
        dirty = true;
      },
    };
  }

  function stepsFor(event: GameEvent): Step[] {
    if (event.t === 'load') return [dropStep(event.spot, event.sketch, event.seat, event.paid[5] ?? 0)];
    if (event.t === 'open') return [openStep()];
    return [];
  }

  function nextStep(): void {
    current = queue.shift() ?? null;
    elapsed = 0;
    current?.start();
  }

  function drain(): void {
    while (current || queue.length) {
      if (!current) nextStep();
      current!.update(current!.duration);
      current!.finish();
      current = null;
    }
    if (settled) {
      const done = settled;
      settled = null;
      done();
    }
  }

  function tickQueue(dt: number): void {
    if (!current && queue.length) nextStep();
    if (!current) {
      if (settled) {
        const done = settled;
        settled = null;
        done();
      }
      return;
    }
    elapsed += dt;
    current.update(Math.min(elapsed, current.duration));
    if (elapsed >= current.duration) {
      current.finish();
      current = null;
    }
  }

  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const busy = current !== null || queue.length > 0;
    tickQueue(dt);
    if (!still) {
      clock += dt;
      if (kiln) kiln.update(dt);
      camera.position.copy(base);
      camera.position.x += Math.sin(clock * 0.2) * 0.12;
      camera.lookAt(target);
      for (const listener of listeners) listener();
    }
    if (onScreen && (busy || dirty || !still)) {
      dirty = false;
      renderer.render(scene, camera);
    }
  }

  const start = () => {
    if (raf) return;
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const onResize = () => fit();
  const watch = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    dirty = true;
  });
  watch.observe(canvas);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', onResize);

  setQuality(quality);
  setKiln(3);
  start();

  function setQuality(next: Quality): void {
    quality = next;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1));
    renderer.shadowMap.enabled = quality === 'high';
    sun.castShadow = quality === 'high';
    dirty = true;
  }

  return {
    show(game) {
      drain();
      reconcile(game);
    },
    play(events, after) {
      drain();
      if (still) {
        reconcile(after);
        return Promise.resolve();
      }
      queue = events.flatMap(stepsFor);
      if (!queue.length) {
        reconcile(after);
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        settled = () => {
          reconcile(after);
          resolve();
        };
      });
    },
    skip() {
      drain();
    },
    chamberAt(spot) {
      if (!kiln || spot < 0 || spot >= spots) return null;
      const p = kiln.mouthAt(spot).project(camera);
      const { w, h } = size();
      return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h };
    },
    frame(next) {
      area = next;
      fit();
    },
    onMove(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setQuality,
    dispose() {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      watch.disconnect();
      queue = [];
      current = null;
      settled = null;
      for (let spot = 0; spot < spots; spot++) disposeSlot(spot);
      kiln?.dispose();
      hill.dispose();
      bricks.dispose();
      scene.environment?.dispose();
      scene.clear();
      renderer.dispose();
      listeners.clear();
    },
  };
}
