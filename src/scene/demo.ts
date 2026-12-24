import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOAD, LOAD_PINNED } from '../engine/moves.ts';
import { legalMoves, newGame, play, type Game, type GameEvent } from '../engine/game.ts';
import { SKETCHES } from '../engine/content.ts';
import { createStage, createTurntable, type Stage, type Turntable } from './index.ts';
import { buildPot, type Pot } from './pot.ts';
import { SCENE } from './hill.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const body = document.body;
let quality: 'high' | 'low' = new URLSearchParams(location.search).has('low') ? 'low' : 'high';
let stage: Stage | null = null;
let turntable: Turntable | null = null;
const params = new URLSearchParams(location.search);
const seats = Number(params.get('seats') ?? 4);
let game: Game = newGame(seats, 2026);
let wallDone = false;

/** The open areas the page gives the kiln, one per screen the table and start screens use. */
const FRAMES: Record<string, { x: number; y: number; width: number; height: number }> = {
  start: { x: 760, y: 330, width: 630, height: 360 },
  table: { x: 880, y: 200, width: 544, height: 420 },
  table1180: { x: 700, y: 190, width: 470, height: 370 },
  phone: { x: 0, y: 56, width: 390, height: 150 },
};

/** Takes the first load when there is one, so the kiln fills with real moves. */
function policy(state: Game): number {
  const moves = legalMoves(state);
  return moves.find((m) => m >= LOAD && m < LOAD_PINNED) ?? moves[0]!;
}

/** Plays real moves until the kiln opens. Returns the position before that move, its events and the result. */
type Opening = { before: Game; events: GameEvent[]; after: Game };

/** Plays real moves until the kiln opens. Null when this seed does not open within the limit. */
function openingFrom(seats: number, seed: number): Opening | null {
  let state = newGame(seats, seed);
  for (let n = 0; n < 3000; n++) {
    const log: GameEvent[] = [];
    const next = play(state, policy(state), log);
    if (log.some((e) => e.t === 'open')) return { before: state, events: log, after: next };
    state = next;
  }
  return null;
}

/** The first opening with several mended pots, so the gold runs in somewhere to see. */
function showyOpening(): Opening {
  let first: Opening | null = null;
  for (let seed = 1; seed <= 60; seed++) {
    const found = openingFrom(4, seed);
    if (!found) continue;
    first ??= found;
    const open = found.events.find((e): e is Extract<GameEvent, { t: 'open' }> => e.t === 'open')!;
    if (open.pots.filter((p) => p.seams > 0).length >= 2) return found;
  }
  if (first) return first;
  throw new Error('No kiln opening found in 60 seeds');
}

/** `?kiln=sketch:seams,...` loads named pots into the kiln, for checking one shape at a time. */
function someGame(count: number): Game {
  let state = newGame(count, 2026);
  const named = params.get('kiln');
  if (named) {
    const pairs = named.split(',').map((pair) => pair.split(':').map(Number) as [number, number]);
    return { ...state, kiln: pairs.map(([id]) => id), kilnSeats: pairs.map(() => 0), kilnSeams: pairs.map(([, seams]) => seams) };
  }
  while (state.kiln.length < 2) state = play(state, policy(state));
  return state;
}

const opening = showyOpening();

async function town(): Promise<void> {
  if (!stage) stage = await createStage($<HTMLCanvasElement>('stage'), { quality, still: params.has('still') });
  if (!stage) {
    body.insertAdjacentHTML('beforeend', '<p style="position:fixed;bottom:12px;left:12px;color:#fff">No 3D here.</p>');
    return;
  }
  body.dataset.view = 'town';
  stage.show(game);
  const frame = FRAMES[params.get('frame') ?? ''];
  stage.frame(frame ?? { x: 0, y: 0, width: innerWidth, height: innerHeight });
}

/** Every fired pot in a grid, to check the glaze and the gold for each sketch at once. */
function wall(): void {
  if (wallDone) return;
  wallDone = true;
  const canvas = $<HTMLCanvasElement>('wall');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(SCENE.skyLow);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xb8b5c9, 1.3));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.3);
  sun.position.set(-3, 6, 5);
  scene.add(sun);
  const columns = 12;
  const pots: Pot[] = [];
  SKETCHES.forEach((sketch) => {
    const pot = buildPot(sketch.id, sketch.id % 5);
    pot.set(0, 0);
    pot.grow(1);
    pot.group.position.set((sketch.id % columns) * 0.95 - (columns - 1) * 0.475, -Math.floor(sketch.id / columns) * 1.25, 0);
    scene.add(pot.group);
    pots.push(pot);
  });
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
  const rows = Math.ceil(SKETCHES.length / columns);
  const middle = -((rows - 1) * 1.25) / 2;
  const halfHeight = (rows * 1.25) / 2 + 1.6;
  camera.position.set(0, middle, halfHeight / Math.tan((15 * Math.PI) / 180));
  camera.lookAt(0, middle, 0);
  renderer.render(scene, camera);
}

async function turn(): Promise<void> {
  if (!turntable) turntable = await createTurntable($<HTMLCanvasElement>('turn'));
  body.dataset.view = 'turn';
  turntable?.show(SKETCHES.length - 4, 3);
}

/** Picks a game and a frame by URL: ?seats=2|3|4 &frame=start|table|table1180|phone &still &low. */
const actions: Record<string, () => void | Promise<void>> = {
  empty: () => { game = newGame(seats, 2026); return town(); },
  some: () => { game = someGame(seats); return town(); },
  opening: () => {
    game = opening.before;
    return town().then(() => stage?.play(opening.events, opening.after));
  },
  skip: () => stage?.skip(),
  wall: () => { body.dataset.view = 'wall'; wall(); },
  turn: () => turn(),
  quality: () => {
    quality = quality === 'high' ? 'low' : 'high';
    $('quality').setAttribute('aria-pressed', String(quality === 'low'));
    $('quality').textContent = quality === 'high' ? 'Low quality' : 'High quality';
    stage?.setQuality(quality);
  },
};

document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((button) => {
  button.addEventListener('click', () => void actions[button.dataset.action!]?.());
});

/** The console can dispose the stage and build it again, to check that nothing is left behind. */
const rebuild = async () => {
  stage?.dispose();
  stage = null;
  const old = $<HTMLCanvasElement>('stage');
  old.replaceWith(old.cloneNode(false));
  await town();
};
Object.assign(window, { demo: { play: actions.opening, skip: actions.skip, empty: actions.empty, rebuild } });
void town();
