import type { Game } from '../engine/game.ts';
import { Rng } from '../engine/rng.ts';
import { consider, type Level } from './levels.ts';
import { loadWeights } from './weights.ts';

const w = loadWeights();

addEventListener('message', ({ data }: MessageEvent<{ game: Game; level: Level; seed: number }>) => {
  postMessage(consider(data.game, data.level, w, new Rng(data.seed)));
});
