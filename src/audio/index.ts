import { BAR, type Cache, scheduleBar } from './music.ts';
import { output, playBuffer, toBuffer } from './output.ts';
import { renderSound, type Sound } from './sounds.ts';

export type { Sound } from './sounds.ts';

const FADE = 0.15;
const LOOKAHEAD = 0.3;
const TICK_MS = 50;

interface Live {
  ctx: AudioContext;
  sound: GainNode;
  music: GainNode;
  cache: Cache;
  seed: number;
  bar: number;
  next: number;
  timer?: ReturnType<typeof setInterval>;
}

let soundOn = true;
let musicOn = true;
let heatShare = 0;
let live: Live | null = null;

function fade(ctx: BaseAudioContext, param: AudioParam, to: number): void {
  param.cancelScheduledValues(ctx.currentTime);
  param.setValueAtTime(param.value, ctx.currentTime);
  param.linearRampToValueAtTime(to, ctx.currentTime + FADE);
}

function fill(s: Live): void {
  while (s.next < s.ctx.currentTime + LOOKAHEAD) {
    scheduleBar(s.ctx, s.music, s.cache, s.seed, s.bar, heatShare, s.next);
    s.next += BAR;
    s.bar += 1;
  }
}

function startMusic(): void {
  const s = live;
  if (!s || !musicOn || s.timer) return;
  s.next = Math.max(s.next, s.ctx.currentTime + 0.2);
  s.timer = setInterval(() => fill(s), TICK_MS);
  fill(s);
}

function stopMusic(): void {
  if (!live?.timer) return;
  clearInterval(live.timer);
  live.timer = undefined;
}

function wake(): void {
  if (live || typeof AudioContext === 'undefined') return;
  const ctx = new AudioContext();
  const buses = output(ctx);
  buses.sound.gain.value = soundOn ? 1 : 0;
  buses.music.gain.value = musicOn ? 1 : 0;
  live = { ctx, ...buses, cache: new Map(), seed: Math.floor(Math.random() * 2 ** 32), bar: 0, next: 0 };
  void ctx.resume();
  startMusic();
}

function play(sound: Sound): void {
  const s = live;
  if (!s || !soundOn) return;
  const data = renderSound(sound, s.ctx.sampleRate, Math.random);
  playBuffer(s.ctx, s.sound, toBuffer(s.ctx, data), s.ctx.currentTime + 0.01, 0.9 + 0.2 * Math.random());
}

function setSound(on: boolean): void {
  soundOn = on;
  if (live) fade(live.ctx, live.sound.gain, on ? 1 : 0);
}

function setMusic(on: boolean): void {
  musicOn = on;
  if (!live) return;
  fade(live.ctx, live.music.gain, on ? 1 : 0);
  if (on) startMusic();
  else stopMusic();
}

/** How full the kiln is, 0 to 1. Read once per bar, so the music changes only on bar lines. */
function heat(share: number): void {
  heatShare = Math.min(1, Math.max(0, share));
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMusic();
    else startMusic();
  });
}

/** All sound is made in the browser. Nothing plays before `wake` is called from a click or a key. */
export const audio = {
  wake,
  play,
  setSound,
  setMusic,
  heat,
};
