import { Worker } from 'node:worker_threads';

/** Runs the tool at `url` once per input, each in its own thread, and collects what they post back. */
export function share<Input, Output>(url: string, inputs: readonly Input[]): Promise<Output[]> {
  return Promise.all(inputs.map((input) => new Promise<Output>((done, fail) => {
    const worker = new Worker(new URL(url), { workerData: input });
    worker.once('message', done);
    worker.once('error', fail);
  })));
}

/** Half the width of a 95 percent interval around a share of `games`. */
export const margin = (share: number, games: number): number => 1.96 * Math.sqrt((share * (1 - share)) / games);
