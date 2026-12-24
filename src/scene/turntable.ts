import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Turntable } from './api.ts';
import { SCENE } from './hill.ts';
import { buildPot, type Pot } from './pot.ts';

const STONE_TOP = 0.22;
const IDLE_TURN = 0.3;
const MIN_ZOOM = 2.2;
const MAX_ZOOM = 6;

/** One pot on a plain stone, in soft daylight. Drag to turn it, wheel or pinch to zoom. */
export function buildTurntable(canvas: HTMLCanvasElement): Turntable {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE.skyLow);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xb8b5c9, 1.2));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.4);
  sun.position.set(-2, 4, 3);
  scene.add(sun);

  const stoneGeometry = new THREE.CylinderGeometry(1.25, 1.4, STONE_TOP, 56);
  const stoneMaterial = new THREE.MeshStandardMaterial({ color: SCENE.rockLight, roughness: 0.85 });
  const stone = new THREE.Mesh(stoneGeometry, stoneMaterial);
  stone.position.y = STONE_TOP / 2 - 0.02;
  scene.add(stone);

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  let zoom = 3.6;
  let turn = 0;
  let spin = 0;
  let pot: Pot | null = null;
  let raf = 0;
  let last = performance.now();
  const pointers = new Map<number, number>();
  let pinch = 0;

  const place = () => {
    camera.position.set(0, 0.72 + zoom * 0.12, zoom);
    camera.lookAt(0, 0.42, 0);
  };
  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (pointers.size === 0) {
      spin *= Math.pow(0.04, dt);
      turn += (IDLE_TURN * dt) + spin * dt;
    }
    if (pot) pot.group.rotation.y = turn;
    renderer.render(scene, camera);
  };

  const onDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, e.clientX);
    canvas.setPointerCapture(e.pointerId);
    spin = 0;
    pinch = pointers.size === 2 ? pinchGap() : 0;
  };
  const pinchGap = () => {
    const [a, b] = [...pointers.values()];
    return Math.abs((a ?? 0) - (b ?? 0)) || 1;
  };
  const onMove = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    const before = pointers.get(e.pointerId)!;
    pointers.set(e.pointerId, e.clientX);
    if (pointers.size === 2) {
      const gap = pinchGap();
      zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * (pinch / gap)));
      pinch = gap;
    } else {
      const dx = e.clientX - before;
      turn += dx * 0.012;
      spin = dx * 12;
    }
    place();
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * Math.exp(e.deltaY * 0.001)));
    place();
  };

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', resize);
  resize();
  place();
  raf = requestAnimationFrame(frame);

  return {
    show(sketch, seams) {
      // The canvas may have been hidden when it was made, so take its size now.
      resize();
      pot?.dispose();
      pot = buildPot(sketch, seams);
      pot.set(0, 0);
      pot.grow(1);
      pot.group.position.y = STONE_TOP - 0.02;
      scene.add(pot.group);
    },
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', resize);
      pot?.dispose();
      stoneGeometry.dispose();
      stoneMaterial.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
