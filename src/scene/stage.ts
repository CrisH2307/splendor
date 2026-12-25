import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GOLD } from '../engine/content.ts';
import type { Game, GameEvent } from '../engine/game.ts';
import type { Stage, StageOptions } from './api.ts';
import { buildHill, SCENE } from './hill.ts';
import { brickTexture, buildKiln, glowTexture, type Kiln } from './kiln.ts';
import { KILN, kilnBox } from './layout.ts';
import { buildPot, type Pot } from './pot.ts';
import { Painter } from './paint.ts';
import { clamp01 } from './noise.ts';
import { LAND } from './seasons.ts';
import { snowfall } from './snow.ts';
import { doorAt, DUSK_SECONDS, FIRING_SECONDS, flameAt, FLIGHT_SECONDS, glintAt, heatAt, ironAt, LOAD_SECONDS, rawAt, seamsAt } from './timeline.ts';
import { CRACK, heightAt } from './world.ts';

const FOV = 32;
const REPAINT_DELAY = 150;
/** One 4K screen. The painting takes 40 bytes for each pixel, and a brush needs no finer grid. */
const MOST_PIXELS = 3840 * 2160;
const FRAME_GAP = 1000 / 30;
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

/** The newest pot of a potter, standing in their chamber. */
interface Slot {
  readonly sketch: number;
  readonly pot: Pot;
  /** The light of a hot pot in the air around it. */
  readonly halo: THREE.Sprite;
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

  const hill = buildHill(LAND);
  world.add(hill.group);
  const bricks = brickTexture();
  const ember = glowTexture();
  const painter = new Painter(renderer);
  const glint = glintSprite();
  live.add(glint.sprite);
  const snow = LAND.falling ? snowfall() : null;
  if (snow) live.add(snow.flakes);

  let spots = 0;
  let kiln: Kiln | null = null;
  let slots: (Slot | null)[] = [];
  let area: Area | null = null;
  /** How dark the town is now, and how dark it should be: 1 for the last round. */
  let night = 0;
  let nightGoal = 0;
  let clock = 0;
  let raf = 0;
  let lastDraw = 0;
  let painted = false;
  /** The still picture no longer fits the kiln or the view. */
  let stale = true;
  /** While somebody drags the window the picture is left alone, so a drag paints once. */
  let restUntil = 0;
  /** The chambers whose newest pot is still being made, with the seconds since it began. */
  const burning = new Map<number, number>();
  /** The play that goes on once its pot is in the chamber. */
  let waiting: { readonly spot: number; go(): void } | null = null;
  /** The position that was shown or played to last. */
  let shown: Game | null = null;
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

  const setNight = (value: number) => {
    night = value;
    look(night);
  };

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
    camera.position.copy(centre).addScaledVector(VIEW, distance);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    // The middle of the picture goes to the middle of the open area.
    camera.setViewOffset(w, h, w / 2 - (a.x + a.width / 2), h / 2 - (a.y + a.height / 2), w, h);
    stale = true;
  }

  function paintNow(): void {
    stale = false;
    const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
    painter.paint(world, camera, look, Math.max(1, x), Math.max(1, y));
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
    slot.halo.material.dispose();
  }

  function disposeSlot(spot: number): void {
    const slot = slots[spot];
    if (!slot) return;
    quench(spot);
    releaseSlot(slot);
    slots[spot] = null;
  }

  /** A finished pot in the chamber of a potter, in its glaze, with its gold seams. */
  function placeSlot(spot: number, sketch: number, seams: number): Slot {
    const pot = buildPot(sketch, seams);
    pot.set(0, 0);
    pot.grow(1);
    // A pot stands about 70 percent of the way up its mouth.
    const scale = Math.min(1, (0.7 * (KILN.mouth - 0.12)) / pot.top);
    pot.group.scale.setScalar(scale);
    pot.group.position.copy(kiln!.standAt(spot));
    // The body is lifted, not the group, so the flight and the cooling keep their own positions.
    pot.group.updateMatrixWorld(true);
    const low = new THREE.Box3().setFromObject(pot.group.children[0]!).min.y - pot.group.position.y;
    pot.group.children[0]!.position.y -= low / scale;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ember, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.y = pot.top / 2;
    halo.scale.setScalar(3.4 / scale);
    pot.group.add(halo);
    live.add(pot.group);
    const slot = { sketch, pot, halo };
    slots[spot] = slot;
    return slot;
  }

  /** Makes the picture match a game position. Only the chambers whose newest pot changed are rebuilt. */
  function reconcile(game: Game): void {
    if (game.players.length !== spots || !kiln) setKiln(game.players.length);
    game.players.forEach(({ pots, seams }, spot) => {
      const sketch = pots.at(-1);
      if (sketch === undefined) disposeSlot(spot);
      else if (slots[spot]?.sketch !== sketch) {
        disposeSlot(spot);
        placeSlot(spot, sketch, seams.at(-1) ?? 0);
      }
    });
    draw();
  }

  /** The pot in a chamber, so many seconds after its make began: it comes down raw, the door shuts on the fire, and it cools to its glaze. */
  function burn(spot: number, t: number): void {
    const { pot, halo } = slots[spot]!;
    const p = clamp01((t - FLIGHT_SECONDS) / (LOAD_SECONDS - FLIGHT_SECONDS));
    pot.group.visible = t >= FLIGHT_SECONDS;
    pot.group.position.y = kiln!.standAt(spot).y + 0.35 * (1 - p * p);
    const heat = heatAt(t);
    pot.set(rawAt(t), heat);
    pot.grow(seamsAt(t));
    halo.material.opacity = heat;
    kiln!.setFlame(spot, flameAt(t));
    kiln!.setDoor(spot, doorAt(t), ironAt(t));
  }

  /** Brings the fire in a chamber to its end, at once. */
  function quench(spot: number): void {
    if (burning.delete(spot)) burn(spot, FIRING_SECONDS);
  }

  function settle(): void {
    const done = waiting;
    waiting = null;
    done?.go();
  }

  /** Ends everything that is being acted out, at once. */
  function drain(): void {
    for (const spot of [...burning.keys()]) quench(spot);
    settle();
  }

  function tickFires(dt: number): void {
    for (const [spot, before] of burning) {
      const t = Math.min(before + dt, FIRING_SECONDS);
      burning.set(spot, t);
      burn(spot, t);
      if (t === FIRING_SECONDS) burning.delete(spot);
      if (t >= LOAD_SECONDS && waiting?.spot === spot) settle();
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
    painter.draw(live, camera, night);
    lastDraw = performance.now();
  }

  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const busy = burning.size > 0 || night !== nightGoal;
    tickFires(dt);
    if (night !== nightGoal) {
      const step = dt / DUSK_SECONDS;
      setNight(nightGoal > night ? Math.min(nightGoal, night + step) : Math.max(nightGoal, night - step));
    }
    clock += dt;
    kiln?.update(dt);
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
      // The page also shows what it has just played. The fire goes on then.
      if (game === shown) return;
      shown = game;
      drain();
      nightGoal = game.last ? 1 : 0;
      setNight(nightGoal);
      reconcile(game);
    },
    play(events, after) {
      settle();
      shown = after;
      nightGoal = after.last ? 1 : 0;
      const make = events.find((e): e is Extract<GameEvent, { t: 'make' }> => e.t === 'make');
      if (!make || options.still || renderer.getContext().isContextLost()) {
        if (options.still) setNight(nightGoal);
        reconcile(after);
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const spot = make.seat;
        waiting = {
          spot,
          go() {
            reconcile(after);
            resolve();
          },
        };
        disposeSlot(spot);
        placeSlot(spot, make.sketch, make.paid[GOLD]!);
        burning.set(spot, 0);
        burn(spot, 0);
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
      waiting = null;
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
