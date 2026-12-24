/**
 * A private headless Chrome, driven over its debugging protocol. No packages needed.
 * Set CHROME to its path when it is not where a Mac keeps it.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export interface Look {
  readonly width: number;
  readonly height: number;
  readonly dark?: boolean;
  /** A person who asked for less motion. */
  readonly still?: boolean;
  /** A browser that cannot draw 3D. */
  readonly flat?: boolean;
  /** Runs in the page before its own code does. */
  readonly before?: string;
}

export interface Page {
  /** Runs code inside the page. It may use await, and what it returns comes back. */
  run(code: string): Promise<any>;
  /** Presses a real key, by its name in the browser, such as Tab or Enter. */
  press(key: string): Promise<void>;
  resize(width: number, height: number): Promise<void>;
  /** A PNG of the window, or of one element. */
  picture(selector?: string): Promise<Buffer>;
  /** Everything the page complained about so far. */
  readonly errors: readonly string[];
  close(): Promise<void>;
}

const KEYS: Record<string, number> = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };

export async function openPage(url: string, { width, height, dark, still, flat, before }: Look): Promise<Page> {
  const profile = mkdtempSync(join(tmpdir(), 'goldseam-chrome-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--use-angle=metal',
    ...(flat ? ['--disable-3d-apis'] : ['--enable-unsafe-swiftshader']), 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const tidy = () => rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  // A script that fails takes its browser with it.
  const abandon = () => { chrome.kill('SIGKILL'); tidy(); };
  process.once('exit', abandon);
  const close = async () => {
    process.off('exit', abandon);
    chrome.removeAllListeners('exit');
    const gone = new Promise((done) => chrome.once('exit', done));
    chrome.kill();
    await gone;
    // A helper of Chrome that lives on would hold this pipe open, and the script would never end.
    chrome.stderr.destroy();
    tidy();
  };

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
    const errors: string[] = [];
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
        const { exception, text } = message.params.exceptionDetails;
        errors.push(exception?.description ?? text);
      } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        errors.push(message.params.args.map((a: any) => a.value ?? a.description).join(' '));
      }
    });
    const send = (method: string, params: object = {}) => new Promise<any>((done, fail) => {
      waiting.set(++nextId, { done, fail });
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
    const evaluate = async (expression: string) => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };

    const resize = async (width: number, height: number) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await resize(width, height);
    await send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
        { name: 'prefers-reduced-motion', value: still ? 'reduce' : 'no-preference' },
      ],
    });
    if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });
    const load = new Promise<void>((done) => { loaded = done; });
    await send('Page.navigate', { url });
    await load;

    return {
      errors,
      close,
      resize,
      run: (code) => evaluate(`(async () => { ${code} })()`),
      async press(key) {
        const params = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: KEYS[key], text: key === 'Enter' ? '\r' : key === ' ' ? ' ' : undefined };
        await send('Input.dispatchKeyEvent', { ...params, type: 'keyDown' });
        await send('Input.dispatchKeyEvent', { ...params, type: 'keyUp' });
      },
      async picture(selector) {
        const clip = selector && await evaluate(`(() => {
          const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
          return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height, scale: 1 };
        })()`);
        const { data } = await send('Page.captureScreenshot', { format: 'png', clip: clip || undefined, captureBeyondViewport: !!clip });
        return Buffer.from(data, 'base64');
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
