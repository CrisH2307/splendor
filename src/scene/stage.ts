import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { kilnSize, type Game, type GameEvent } from '../engine/game.ts';
import type { Stage, StageOptions } from './api.ts';
import { buildHill, SCENE } from './hill.ts';
import { brickTexture, buildKiln, glowTexture, pennant, type Kiln } from './kiln.ts';
import { chamberY, fireBox, KILN, kilnBox } from './layout.ts';
import { buildPot, type Pot } from './pot.ts';
import { Painter } from './paint.ts';
import { landOn } from './seasons.ts';
import { snowfall } from './snow.ts';
import { closeAt, doorAt, firingOf, flameAt, FLIGHT_SECONDS, flightAt, glintAt, heatAt, ironAt, LOAD_SECONDS, nightAt, openSeconds, outAt, rawAt, seamsAt } from './timeline.ts';
import { CRACK, heightAt } from './world.ts';

const FOV = 32;
const REPAINT_DELAY = 150;
/** One 4K screen. The painting takes 40 bytes for each pixel, and a brush needs no finer grid. */
const MOST_PIXELS = 3840 * 2160;
const FRAME_GAP = 1000 / 30;
/** The view never leans in further than this, or the brush strokes would look like tiles. */
const MOST_NEAR = 1.7;
/** From the floor of a chamber to the ledge in front of it, where a hot pot cools. */
const STEP_OUT = new THREE.Vector3(0, -0.12, 0.95);
/** Which way each potter's pots fly: seat 0 down toward the viewer, the others to the right. */
const FLIGHT: readonly THREE.Vector3[] = [new THREE.Vector3(0.8, -7, 6), new THREE.Vector3(16, 0.6, 2), new THREE.Vector3(16, 1.6, -1), new THREE.Vector3(16, 2.4, -2)];
const VIEW = new THREE.Vector3(-0.2, 0.06, 1).normalize();

/** Light for morning and for dusk, mixed by the night value. */
const MORNING = {
  hemiSky: new THREE.Color('#cfe6ff'),
  hemiGround: new THREE.Color('#7a6f8c'),
  hemi: 1.6,
  sunColour: new THREE.Color('#ffe2b0'),
  sun: 2.8,
  top: new THREE.Color(SCENE.skyTop),
  mid: new THREE.Color(SCENE.skyMid),
  low: new THREE.Color(SCENE.skyLow),
  windows: new THREE.Color('#3a4a5c'),
} as const;
/** Glossy pots catch more light than painted land, so the live things get a little less of it. */
const LIVE_LIGHT = 0.7;
const DUSK = {
  hemiSky: new THREE.Color('#4a63a8'),
  hemiGround: new THREE.Color('#2a3358'),
  hemi: 1.7,
  sunColour: new THREE.Color('#ffb070'),
  sun: 0.7,
  top: new THREE.Color('#101c4a'),
  mid: new THREE.Color('#2b4a86'),
  low: new THREE.Color('#7e8fbf'),
  windows: new THREE.Color('#ffd27a'),
} as const;

interface Slot {
  readonly sketch: number;
  readonly seat: number;
  readonly seams: number;
  readonly pot: Pot;
  readonly pen: THREE.Mesh;
  /** The light of a hot pot in the air around it. */
  readonly halo: THREE.Sprite;
}

interface Step {
  readonly duration: number;
  start(): void;
  update(t: number): void;
  finish(): void;
}

type Area = { x: number; y: number; width: number; height: number };

/** Builds the stage on one canvas: a still painting with the live things on top. Called only when the browser can draw 3D. */
export function buildStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  // Only what is drawn straight to the screen is toned: the pots, not the painting.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const world = new THREE.Scene();
  // Haze only reaches the far country; the meadow in front stays its own colour, even from a phone's low view.
  world.fog = new THREE.Fog(SCENE.skyLow, 150, 420);
  const live = new THREE.Scene();
  live.environmentIntensity = 0.35;
  /** What the glazes mirror. The graphics card holds the only copy, so it is made again when the card forgets it. */
  const lightRoom = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    live.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  };
  lightRoom();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 2000);
  const sunLight = (scene: THREE.Scene, share: number) => {
    const hemi = new THREE.HemisphereLight(MORNING.hemiSky, MORNING.hemiGround, MORNING.hemi);
    const sun = new THREE.DirectionalLight(MORNING.sunColour, MORNING.sun);
    sun.position.set(-18, 14, 16);
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.05;
    scene.add(hemi, sun, sun.target);
    return { hemi, sun, share };
  };
  const worldLights = sunLight(world, 1);
  const liveLights = sunLight(live, LIVE_LIGHT);
  worldLights.sun.castShadow = true;

  const land = landOn(new Date());
  const hill = buildHill(land);
  world.add(hill.group);
  const bricks = brickTexture();
  const ember = glowTexture();
  const painter = new Painter(renderer);
  const glint = glintSprite();
  live.add(glint.sprite);
  const snow = land.falling ? snowfall() : null;
  if (snow) live.add(snow.flakes);

  let spots = 0;
  let kiln: Kiln | null = null;
  let slots: (Slot | null)[] = [];
  let area: Area | null = null;
  const base = new THREE.Vector3();
  const target = new THREE.Vector3();
  /** Where the window lies in the picture the camera could see, and the part of the window that is shown when the view leans in. */
  let offset = { x: 0, y: 0 };
  let fire = { x: 0, y: 0, share: 1 };
  const part = new THREE.Vector3(0, 0, 1);
  let close = 0;
  let night = 0;
  let clock = 0;
  let raf = 0;
  let lastDraw = 0;
  let painted = false;
  /** The still picture no longer fits the kiln or the view. */
  let stale = true;
  /** While somebody drags the window the picture is left alone, so a drag paints once. */
  let restUntil = 0;
  let queue: Step[] = [];
  let current: Step | null = null;
  let elapsed = 0;
  let settled: (() => void) | null = null;
  /** False while the canvas is scrolled or covered off screen, so no frames are drawn for nobody. */
  let onScreen = true;

  const size = () => ({ w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight });

  /** The look at a night value: colours and strengths of the light, the sky, the fog and the windows. */
  function look(mix: number): void {
    const c = (from: THREE.Color, to: THREE.Color) => new THREE.Color().lerpColors(from, to, mix);
    for (const { hemi, sun, share } of [worldLights, liveLights]) {
      hemi.color.copy(c(MORNING.hemiSky, DUSK.hemiSky));
      hemi.groundColor.copy(c(MORNING.hemiGround, DUSK.hemiGround));
      hemi.intensity = share * (MORNING.hemi + (DUSK.hemi - MORNING.hemi) * mix);
      sun.color.copy(c(MORNING.sunColour, DUSK.sunColour));
      sun.intensity = share * (MORNING.sun + (DUSK.sun - MORNING.sun) * mix);
    }
    hill.sky.uniforms.top!.value = c(MORNING.top, DUSK.top);
    hill.sky.uniforms.mid!.value = c(MORNING.mid, DUSK.mid);
    hill.sky.uniforms.low!.value = c(MORNING.low, DUSK.low);
    world.fog!.color.copy(c(MORNING.low, DUSK.low));
    hill.windows.color.copy(c(MORNING.windows, DUSK.windows));
    hill.haze.color.copy(c(MORNING.low, DUSK.low));
  }

  const setKiln = (count: number) => {
    for (let spot = 0; spot < slots.length; spot++) disposeSlot(spot);
    if (kiln) {
      world.remove(kiln.body);
      live.remove(kiln.live);
      kiln.dispose();
    }
    spots = count;
    kiln = buildKiln(count, bricks);
    world.add(kiln.body);
    live.add(kiln.live);
    slots = Array.from({ length: count }, () => null);
    fit();
  };

  /** Puts the camera so the whole kiln sits inside the open area, which is the whole canvas when none is set. */
  function fit(): void {
    const { w, h } = size();
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / (w * h)));
    const had = renderer.getSize(new THREE.Vector2());
    if (had.x !== w || had.y !== h || renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      if (painted) restUntil = performance.now() + REPAINT_DELAY;
    }
    snow?.fit(w, h, ratio);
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
    // The game page passes a narrow open area, and the kiln fills its width.
    const fill = h > w ? 0.78 : a.width < w * 0.8 ? 0.9 : 0.58;
    const needX = (half[0]! * focal) / ((a.width / 2) * fill);
    const needY = (visibleY * focal) / ((a.height / 2) * fill);
    const distance = Math.max(needX, needY, 6);
    base.copy(centre).addScaledVector(VIEW, distance);
    target.copy(centre);
    camera.position.copy(base);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    offset = { x: w / 2 - (a.x + a.width / 2), y: h / 2 - (a.y + a.height / 2) };
    lean(0);
    const { min, max } = fireBox(Math.max(1, spots));
    const corners = [min, max].flatMap(([x]) => [min, max].map(([, y]) => onScreenAt(new THREE.Vector3(x, y, min[2]))));
    const [left, right] = [Math.min(...corners.map((p) => p.x)), Math.max(...corners.map((p) => p.x))];
    const [top, bottom] = [Math.min(...corners.map((p) => p.y)), Math.max(...corners.map((p) => p.y))];
    const share = Math.min(1, Math.max(1 / MOST_NEAR, (right - left) / a.width, (bottom - top) / a.height));
    // The middle of the fire goes to the middle of the open area, as far as the painting reaches.
    const within = (at: number, whole: number) => Math.min(Math.max(at, 0), whole * (1 - share));
    fire = {
      x: within((left + right) / 2 - (a.x + a.width / 2) * share, w),
      y: within((top + bottom) / 2 - (a.y + a.height / 2) * share, h),
      share,
    };
    lean(close);
    stale = true;
  }

  /** Shows the whole view at 0 and the fire as large as it can be at 1, and moves in a straight line between them. */
  function lean(next: number): void {
    close = next;
    const { w, h } = size();
    const share = fire.share ** close;
    const way = fire.share < 1 ? (1 - share) / (1 - fire.share) : 0;
    camera.setViewOffset(w, h, offset.x + fire.x * way, offset.y + fire.y * way, w * share, h * share);
    part.set((fire.x * way) / w, 1 - share - (fire.y * way) / h, share);
  }

  function paintNow(): void {
    stale = false;
    const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
    const near = close;
    lean(0);
    painter.paint(world, camera, look, Math.max(1, x), Math.max(1, y));
    lean(near);
    look(night);
    painted = true;
    draw();
  }

  /** The place in the window where a point of the world is seen. */
  function onScreenAt(point: THREE.Vector3): { x: number; y: number } {
    const { w, h } = size();
    const p = point.project(camera);
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h };
  }

  function releaseSlot(slot: Slot): void {
    live.remove(slot.pot.group);
    slot.pot.dispose();
    slot.pen.geometry.dispose();
    (slot.pen.material as THREE.Material).dispose();
    slot.halo.material.dispose();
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
    // A pot stands about 70 percent of the way up its mouth. The pennant stands on the roof, one step tall.
    const scale = Math.min(1, (0.7 * (KILN.mouth - 0.12)) / pot.top);
    pot.group.scale.setScalar(scale);
    // The body is lifted, not the group, so the flight and the cooling keep their own positions.
    pot.group.updateMatrixWorld(true);
    const low = new THREE.Box3().setFromObject(pot.group.children[0]!).min.y - pot.group.position.y;
    pot.group.children[0]!.position.y -= low / scale;
    const roof = chamberY(spot) + KILN.mouth + 0.6 - pot.group.position.y;
    pen.position.set(0, roof / scale, 0);
    pen.scale.setScalar(1.4 / scale);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ember, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.y = pot.top / 2;
    halo.scale.setScalar(3.4 / scale);
    pot.group.add(halo);
    live.add(pot.group);
    const slot = { sketch, seat, seams, pot, pen, halo };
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
      kiln!.setDoor(spot, 1, 0);
      kiln!.setFlame(spot, 0);
    }
    draw();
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
        const p = Math.min(1, Math.max(0, t - FLIGHT_SECONDS) / (LOAD_SECONDS - FLIGHT_SECONDS));
        slot!.pot.group.visible = t >= FLIGHT_SECONDS;
        slot!.pot.group.position.y = kiln!.standAt(spot).y + 0.35 * (1 - p * p);
      },
      finish() {
        slot!.pot.group.visible = true;
        slot!.pot.group.position.copy(kiln!.standAt(spot));
      },
    };
  }

  function openStep(): Step {
    const starts: THREE.Vector3[] = [];
    const taken: (Slot | null)[] = [];
    return {
      duration: openSeconds(spots),
      start() {
        for (let spot = 0; spot < spots; spot++) {
          taken[spot] = slots[spot] ?? null;
          starts[spot] = taken[spot]?.pot.group.position.clone() ?? new THREE.Vector3();
        }
      },
      update(t) {
        night = nightAt(spots, t);
        look(night);
        lean(closeAt(spots, t));
        for (let spot = 0; spot < spots; spot++) {
          const f = firingOf(spot, spots);
          kiln!.setFlame(spot, flameAt(f, t));
          kiln!.setDoor(spot, doorAt(f, t), ironAt(f, t));
          const slot = taken[spot];
          if (!slot) continue;
          const { pot, pen, halo } = slot;
          const [heat, out, p] = [heatAt(f, t), outAt(f, t), flightAt(f, t)];
          pot.set(rawAt(f, t), heat);
          pot.grow(seamsAt(f, t));
          halo.material.opacity = heat;
          pot.group.position.copy(starts[spot]!).addScaledVector(STEP_OUT, out).addScaledVector(FLIGHT[slot.seat] ?? FLIGHT[0]!, p);
          pot.group.visible = p < 1;
          // The pennant stays on the roof while its pot comes out below.
          pen.position.z = (-STEP_OUT.z * out) / pot.group.scale.x;
        }
      },
      finish() {
        night = 0;
        look(0);
        lean(0);
        for (let spot = 0; spot < spots; spot++) {
          const slot = taken[spot];
          if (slot) releaseSlot(slot);
          slots[spot] = null;
          kiln!.setFlame(spot, 0);
          kiln!.setDoor(spot, 1, 0);
        }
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

  /** The glint runs along the gold road, now and then, while nothing else is happening. */
  function moveGlint(t: number): void {
    const p = glintAt(t);
    glint.sprite.visible = p >= 0;
    if (p < 0) return;
    const i = Math.min(CRACK.length - 1, Math.floor(p * (CRACK.length - 1)));
    const [x, z] = CRACK[i]!;
    glint.sprite.position.set(x, heightAt(x, z) + 0.25, z);
    glint.sprite.scale.setScalar(0.5 + 0.5 * Math.sin(p * Math.PI));
  }

  function draw(): void {
    if (!painted || !onScreen) return;
    painter.draw(live, camera, night, part);
    lastDraw = performance.now();
  }

  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const busy = current !== null || queue.length > 0;
    tickQueue(dt);
    clock += dt;
    kiln?.update(dt, 1 / part.z);
    moveGlint(clock);
    // Snow falls with the dusk. On the quiet table nothing moves in front of the town.
    snow?.fall(clock, night);
    if (stale && now >= restUntil) paintNow();
    else if (busy || now - lastDraw >= FRAME_GAP) draw();
  }
  let lastFrame = performance.now();

  const startLoop = () => {
    if (raf || document.hidden) return;
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stopLoop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (document.hidden ? stopLoop() : startLoop());
  const onResize = () => fit();
  const onLost = (event: Event) => {
    event.preventDefault();
    stopLoop();
    // Whoever waits for the scene would wait forever.
    drain();
  };
  const onRestored = () => {
    lightRoom();
    stale = true;
    startLoop();
  };
  const watch = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    if (onScreen) draw();
  });
  watch.observe(canvas);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', onResize);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  setKiln(3);
  look(0);
  startLoop();

  return {
    show(game) {
      drain();
      reconcile(game);
    },
    play(events, after) {
      drain();
      queue = options.still || renderer.getContext().isContextLost() ? [] : events.flatMap(stepsFor);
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
      return onScreenAt(kiln.mouthAt(spot));
    },
    frame(next) {
      // A zero or negative area would send the camera to infinity, so the last view stays.
      if (next && (next.width <= 0 || next.height <= 0)) return;
      area = next;
      fit();
    },
    dispose() {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      watch.disconnect();
      queue = [];
      current = null;
      settled = null;
      for (let spot = 0; spot < spots; spot++) disposeSlot(spot);
      kiln?.dispose();
      hill.dispose();
      bricks.dispose();
      ember.dispose();
      glint.dispose();
      snow?.dispose();
      painter.dispose();
      live.environment?.dispose();
      world.clear();
      live.clear();
      renderer.dispose();
    },
  };
}

/** A small warm glint, drawn only while it travels. */
function glintSprite(): { sprite: THREE.Sprite; dispose(): void } {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,246,214,1)');
  grd.addColorStop(0.35, 'rgba(251,227,162,0.6)');
  grd.addColorStop(1, 'rgba(251,227,162,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  return {
    sprite: new THREE.Sprite(material),
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
