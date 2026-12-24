/**
 * Pictures a page, after doing things in it.
 *
 *   node tools/shot.ts <url> <out.png> [--size 1440x900] [--wait 1500] [--dark] [--still]
 *                      [--flat] [--do "<javascript>"] ... [--clip "<css selector>"]
 *
 * --flat is a browser that cannot draw 3D. Each --do runs in the page in order, may use await, and is
 * followed by --wait milliseconds. What the page complains about is printed, and makes the exit code 1.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { openPage } from './chrome.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '1440x900' },
    wait: { type: 'string', default: '1500' },
    do: { type: 'string', multiple: true, default: [] },
    clip: { type: 'string' },
    still: { type: 'boolean', default: false },
    dark: { type: 'boolean', default: false },
    flat: { type: 'boolean', default: false },
  },
});
const [url, out] = positionals;
if (!url || !out) throw new Error('usage: node tools/shot.ts <url> <out.png> [options]');
const [width, height] = values.size.split('x').map(Number) as [number, number];
const wait = Number(values.wait);

const page = await openPage(url, { width, height, dark: values.dark, still: values.still, flat: values.flat });
const complaints: string[] = [];
try {
  await sleep(wait);
  for (const code of values.do) {
    try {
      const value = await page.run(code);
      if (value !== undefined) console.log(typeof value === 'string' ? value : JSON.stringify(value));
    } catch (error) {
      complaints.push(`--do failed: ${(error as Error).message}`);
    }
    await sleep(wait);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await page.picture(values.clip));
} finally {
  await page.close();
}
for (const text of [...page.errors, ...complaints]) console.error('page:', text);
process.exitCode = page.errors.length + complaints.length > 0 ? 1 : 0;
