import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PLATE } from '../art/marks.ts';
import { recipeOf, type PotRecipe } from '../art/recipe.ts';
import type { Turntable } from './api.ts';
import { SCENE } from './hill.ts';
import { buildPot, type Pot } from './pot.ts';

const IDLE_TURN = 0.3;
/** How near and how far the camera goes, where 1 fills the picture with the pot. */
const NEAR = 0.45;
const FAR = 1.7;
const FIELD = 24;

/** Two bent rods that hold a plate up: a hook in front of it, a foot behind it and a rest for its back. */
function easel(recipe: PotRecipe): THREE.BufferGeometry[] {
  const [rim, lip] = recipe.wall.at(-1)!;
  const front = 0.2 * rim + lip + 0.02;
  const rod = (points: [number, number, number][]) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 40, 0.014, 8);
  return [-0.42 * rim, 0.42 * rim].flatMap((x) => [
    rod([[x, 0.11, front + 0.02], [x, 0.03, front + 0.02], [x, 0.014, front - 0.04], [x, 0.014, -0.2], [x, 0.014, -0.42]]),
    rod([[x, 0.014, -0.4], [x, 0.5 * rim, -0.2], [x, 1.25 * rim, -0.045]]),
  ]);
}

/** One pot on a plinth, in soft daylight. Drag or use the arrow keys to turn it, wheel or pinch to come nearer. */
export function buildTurntable(canvas: HTMLCanvasElement): Turntable {
  const idle = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : IDLE_TURN;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE.skyLow);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xb8b5c9, 0.75));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.1);
  sun.position.set(-2, 4, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 9 });
  scene.add(sun);

  const plinthGeometry = new THREE.CylinderGeometry(1, 1.02, 1, 72);
  const plinthMaterial = new THREE.MeshStandardMaterial({ color: SCENE.road, roughness: 0.85 });
  const plinth = new THREE.Mesh(plinthGeometry, plinthMaterial);
  plinth.position.y = -0.5;
  plinth.receiveShadow = true;
  scene.add(plinth);
  const iron = new THREE.MeshStandardMaterial({ color: 0x3b2d28, roughness: 0.45, metalness: 0.3 });

  const camera = new THREE.PerspectiveCamera(FIELD, 1, 0.1, 50);
  let zoom = 1;
  /** The size of the pot: half its height, and how far it reaches from the middle as it turns. */
  let half = 0.5;
  let reach = 0.5;
  let turn = 0;
  let spin = 0;
  let pot: Pot | null = null;
  let stand: THREE.Mesh[] = [];
  let raf = 0;
  let last = performance.now();
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let onScreen = true;

  const place = () => {
    const slope = Math.tan((FIELD / 2) * (Math.PI / 180));
    const away = reach + 1.25 * Math.max(half / slope, reach / (slope * camera.aspect));
    camera.position.set(0, half * 0.92 + away * zoom * 0.2, away * zoom);
    camera.lookAt(0, half * 0.92, 0);
  };
  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    place();
  };
  const near = (factor: number) => {
    zoom = Math.min(FAR, Math.max(NEAR, zoom * factor));
    place();
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (pointers.size === 0) {
      spin *= Math.pow(0.04, dt);
      turn += (idle + spin) * dt;
    }
    if (pot) pot.group.rotation.y = turn;
    if (onScreen) renderer.render(scene, camera);
  };
  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const watch = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
  });

  const onDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    spin = 0;
    pinch = pointers.size === 2 ? pinchGap() : 0;
  };
  const pinchGap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0)) || 1;
  };
  const onMove = (e: PointerEvent) => {
    const before = pointers.get(e.pointerId);
    if (!before) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const gap = pinchGap();
      near(pinch / gap);
      pinch = gap;
    } else {
      const dx = e.clientX - before.x;
      turn += dx * 0.012;
      spin = idle === 0 ? 0 : dx * 12;
    }
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    near(Math.exp(e.deltaY * 0.001));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') turn -= 0.2;
    else if (e.key === 'ArrowRight') turn += 0.2;
    else if (e.key === 'ArrowUp') near(0.9);
    else if (e.key === 'ArrowDown') near(1 / 0.9);
    else return;
    spin = 0;
    e.preventDefault();
  };

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('keydown', onKey);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);
  watch.observe(canvas);
  resize();
  start();

  const clear = () => {
    pot?.dispose();
    for (const rod of stand) {
      rod.removeFromParent();
      rod.geometry.dispose();
    }
    stand = [];
  };

  return {
    show(sketch, seams) {
      clear();
      pot = buildPot(sketch, seams, true);
      pot.set(0, 0);
      pot.grow(1);
      const recipe = recipeOf(sketch);
      if (recipe.form === PLATE) {
        stand = easel(recipe).map((geometry) => new THREE.Mesh(geometry, iron));
        for (const rod of stand) {
          rod.castShadow = true;
          pot.group.add(rod);
        }
      }
      const { min, max } = new THREE.Box3().setFromObject(pot.group);
      half = max.y / 2;
      reach = Math.max(-min.x, max.x, -min.z, max.z);
      plinth.scale.set(reach * 1.3, 1, reach * 1.3);
      [turn, spin, zoom] = [0, 0, 1];
      scene.add(pot.group);
      // The canvas may have been hidden when it was made, so take its size now.
      resize();
    },
    dispose() {
      stop();
      watch.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', resize);
      clear();
      plinthGeometry.dispose();
      plinthMaterial.dispose();
      iron.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      // Gives the graphics memory back now, not when the browser gets around to it.
      renderer.forceContextLoss();
    },
  };
}
