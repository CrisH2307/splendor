import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BACK, MAKE } from '../engine/moves.ts';
import { legalMoves, newGame, play, type Game, type GameEvent } from '../engine/game.ts';
import { SKETCHES } from '../engine/content.ts';
import type { Stage, Turntable } from './api.ts';
import { createStage, createTurntable } from './index.ts';
import { buildPot, type Pot } from './pot.ts';
import { SCENE } from './hill.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const body = document.body;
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

/** Prefers a make, so the kiln fires. */
function policy(state: Game): number {
  const moves = legalMoves(state);
  return moves.find((m) => m >= MAKE && m < BACK) ?? moves[0]!;
}

/** A move that is played from a position, with its events and the position after it. */
type Step = { before: Game; events: GameEvent[]; after: Game };

/** Plays real moves until the next make. Null when the game ends first. */
function nextMake(state: Game): Step | null {
  for (let n = 0; n < 400 && state.phase !== 'over'; n++) {
    const log: GameEvent[] = [];
    const next = play(state, policy(state), log);
    if (log.some((e) => e.t === 'make')) return { before: state, events: log, after: next };
    state = next;
  }
  return null;
}

/** A game in which every potter has made a pot, reached by real moves. */
function someGame(count: number): Game {
  let state = newGame(count, 2026);
  for (let n = 0; n < 400 && state.phase !== 'over' && state.players.some((p) => p.pots.length === 0); n++) state = play(state, policy(state));
  return state;
}

async function town(): Promise<void> {
  if (!stage) stage = await createStage($<HTMLCanvasElement>('stage'), { still: params.has('still') });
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

/** Plays the next `count` makes one after the other, as the page does: each play waits only until its pot is in. */
async function makes(count: number): Promise<void> {
  const steps: Step[] = [];
  let state = game;
  for (let i = 0; i < count; i++) {
    const found = nextMake(state);
    if (!found) break;
    steps.push(found);
    state = found.after;
  }
  if (!steps.length) return;
  game = steps[0]!.before;
  await town();
  for (const step of steps) await stage?.play(step.events, step.after);
  game = state;
}

/** Picks a game and a frame by URL: ?seats=2|3|4 &frame=start|table|table1180|phone &still. */
const actions: Record<string, () => void | Promise<void>> = {
  empty: () => { game = newGame(seats, 2026); return town(); },
  some: () => { game = someGame(seats); return town(); },
  last: () => { game = { ...someGame(seats), last: true }; return town(); },
  make: () => makes(1),
  two: () => makes(2),
  skip: () => stage?.skip(),
  wall: () => { body.dataset.view = 'wall'; wall(); },
  turn: () => turn(),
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
Object.assign(window, { demo: { play: actions.make, two: actions.two, skip: actions.skip, empty: actions.empty, rebuild } });
void town();
