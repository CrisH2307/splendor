/**
 * Drives a private headless Chrome over its debugging protocol. No packages needed.
 *
 *   node tools/shot.ts <url> <out.png> [--size 1440x900] [--wait 1500] [--dark] [--still]
 *                      [--flat] [--do "<javascript>"] ... [--clip "<css selector>"]
 *
 * --flat is a browser that cannot draw 3D. Each --do runs in the page in order, may use await, and is followed by --wait milliseconds.
 * Console errors and page exceptions are printed, and make the exit code 1.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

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

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = mkdtempSync(join(tmpdir(), 'goldseam-shot-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--use-angle=metal',
  ...(values.flat ? ['--disable-3d-apis'] : ['--enable-unsafe-swiftshader']), 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
let failed = false;

try {
  const browserUrl = await new Promise<string>((done, fail) => {
    let text = '';
    chrome.stderr.on('data', (chunk) => {
      text += chunk;
      const found = /DevTools listening on (ws:\S+)/.exec(text);
      if (found) done(found[1]!);
    });
    chrome.on('exit', () => fail(new Error(`Chrome stopped early: ${text}`)));
    setTimeout(() => fail(new Error('Chrome did not start in 20 seconds')), 20_000).unref();
  });
  const pages = await (await fetch(`http://${new URL(browserUrl).host}/json`)).json() as { type: string; webSocketDebuggerUrl: string }[];
  const socket = new WebSocket(pages.find((p) => p.type === 'page')!.webSocketDebuggerUrl);
  await new Promise((done) => socket.addEventListener('open', done, { once: true }));

  let nextId = 0;
  const waiting = new Map<number, { done: (v: any) => void; fail: (e: Error) => void }>();
  let loaded = () => {};
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(String(data));
    if (message.id !== undefined) {
      const call = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) call?.fail(new Error(message.error.message));
      else call?.done(message.result);
    } else if (message.method === 'Page.loadEventFired') {
      loaded();
    } else if (message.method === 'Runtime.exceptionThrown') {
      failed = true;
      const { exception, text } = message.params.exceptionDetails;
      console.error('page exception:', exception?.description ?? text);
    } else if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'log'].includes(message.params.type)) {
      const text = message.params.args.map((a: any) => a.value ?? a.description).join(' ');
      if (message.params.type === 'error') failed = true;
      console.error(`page ${message.params.type}:`, text);
    }
  });
  const send = (method: string, params: object = {}) => new Promise<any>((done, fail) => {
    waiting.set(++nextId, { done, fail });
    socket.send(JSON.stringify({ id: nextId, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: values.dark ? 'dark' : 'light' },
      { name: 'prefers-reduced-motion', value: values.still ? 'reduce' : 'no-preference' },
    ],
  });
  const load = new Promise<void>((done) => { loaded = done; });
  await send('Page.navigate', { url });
  await load;
  await sleep(wait);
  for (const code of values.do) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true, userGesture: true,
    });
    if (exceptionDetails) {
      failed = true;
      console.error('--do failed:', exceptionDetails.exception?.description ?? exceptionDetails.text);
    } else if (result.value !== undefined) {
      console.log(typeof result.value === 'string' ? result.value : JSON.stringify(result.value));
    }
    await sleep(wait);
  }
  let clip;
  if (values.clip) {
    const { result } = await send('Runtime.evaluate', {
      expression: `(() => { const r = document.querySelector(${JSON.stringify(values.clip)}).getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height, scale: 1 }; })()`,
      returnByValue: true,
    });
    clip = result.value;
  }
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(data, 'base64'));
  socket.close();
} finally {
  chrome.removeAllListeners('exit');
  const gone = new Promise((done) => chrome.once('exit', done));
  chrome.kill();
  await gone;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exitCode = failed ? 1 : 0;
