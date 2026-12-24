import { answer, type Question } from './answer.ts';
import { loadWeights } from './weights.ts';

const w = loadWeights();

addEventListener('message', ({ data }: MessageEvent<Question>) => {
  postMessage(answer(data, w));
});
