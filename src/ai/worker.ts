import type { Game } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { consider, type Mind } from './levels.ts';
import { loadWeights } from './weights.ts';

const w = loadWeights();

addEventListener('message', ({ data }: MessageEvent<{ game: Game; mind: Mind; seed: number }>) => {
  postMessage(consider(data.game, data.mind, w, new Rng(data.seed)));
});
