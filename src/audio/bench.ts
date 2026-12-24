import { BAR, scheduleBar } from './music.ts';
import { output, playBuffer, toBuffer } from './output.ts';
import { rngFrom } from './dsp.ts';
import { renderSound, type Sound } from './sounds.ts';

const SR = 44100;
const MUSIC_SECONDS = 60;
const SOUNDS: Sound[] = [
  'tap', 'gather', 'return', 'pin', 'load', 'gold', 'turn', 'deny', 'kiln-shut',
  'kiln-roar', 'kiln-open', 'pot-home', 'visit', 'win', 'lose',
];

interface Stats {
  name: string; seconds: number; peakDb: number; clipped: boolean; rmsDb: number; centroid: number; firstMs: number; rawDb: number;
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const a = i + k, b = a + len / 2;
        const tr = re[b]! * wr - im[b]! * wi, ti = re[b]! * wi + im[b]! * wr;
        re[b] = re[a]! - tr; im[b] = im[a]! - ti;
        re[a] = re[a]! + tr; im[a] = im[a]! + ti;
      }
    }
  }
}

/** Spectral centroid of the 4096-sample window with the most energy. */
function centroidOf(data: Float32Array): number {
  const size = 4096;
  let best = 0, bestEnergy = -1;
  for (let start = 0; start + size <= data.length; start += 1024) {
    let e = 0;
    for (let i = start; i < start + size; i++) e += data[i]! * data[i]!;
    if (e > bestEnergy) { bestEnergy = e; best = start; }
  }
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < size; i++) re[i] = data[best + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  fft(re, im);
  let num = 0, den = 0;
  for (let k = 1; k < size / 2; k++) {
    const mag = Math.hypot(re[k]!, im[k]!);
    num += mag * ((k * SR) / size);
    den += mag;
  }
  return den > 0 ? num / den : 0;
}

function measure(name: string, data: Float32Array): Stats {
  let peak = 0, first = -1, last = -1;
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i]!);
    peak = Math.max(peak, a);
    if (a > 0.002 && first < 0) first = i;
    if (a > 0.001) last = i;
  }
  let sum = 0;
  for (let i = Math.max(0, first); i <= last; i++) sum += data[i]! * data[i]!;
  return {
    name,
    seconds: (last + 1) / SR,
    peakDb: 20 * Math.log10(peak),
    clipped: peak >= 0.999,
    rmsDb: 10 * Math.log10(sum / Math.max(1, last - first + 1)),
    centroid: centroidOf(data),
    firstMs: first < 0 ? -1 : (first / SR) * 1000,
    rawDb: 0,
  };
}

async function renderEffect(sound: Sound): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(SR * 3), SR);
  const { sound: bus } = output(ctx);
  playBuffer(ctx, bus, toBuffer(ctx, renderSound(sound, SR, rngFrom(11))), 0, 1);
  return (await ctx.startRendering()).getChannelData(0).slice();
}

async function renderMusic(heat: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(SR * MUSIC_SECONDS), SR);
  const { music } = output(ctx);
  const cache = new Map<string, AudioBuffer>();
  for (let bar = 0; bar * BAR < MUSIC_SECONDS; bar++) scheduleBar(ctx, music, cache, 90210, bar, heat, bar * BAR);
  return (await ctx.startRendering()).getChannelData(0).slice();
}

function drawWave(data: Float32Array, label: string): HTMLElement {
  const row = document.createElement('div');
  const caption = document.createElement('span');
  caption.textContent = label;
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  const seconds = Math.max(data.length / SR, 0.001);
  const span = Math.min(data.length, Math.ceil(seconds * SR));
  const step = span / canvas.width;
  ctx.fillStyle = '#2e6db4';
  for (let x = 0; x < canvas.width; x++) {
    let max = 0;
    for (let i = Math.floor(x * step); i < Math.floor((x + 1) * step) && i < span; i++) max = Math.max(max, Math.abs(data[i]!));
    const h = Math.max(1, max * canvas.height);
    ctx.fillRect(x, (canvas.height - h) / 2, 1, h);
  }
  row.append(caption, canvas);
  return row;
}

function row(s: Stats): string {
  const pad = (v: string, w: number) => v.padStart(w);
  return `${s.name.padEnd(12)}${pad(s.seconds.toFixed(2), 7)}${pad(s.peakDb.toFixed(1), 8)}${pad(s.rmsDb.toFixed(1), 8)}` +
    `${pad(Math.round(s.centroid).toString(), 9)}${pad(s.firstMs.toFixed(1), 9)}${pad(s.clipped ? 'CLIP' : 'no', 7)}${pad(s.rawDb.toFixed(1), 9)}`;
}

const head = `${'sound'.padEnd(12)}${'sec'.padStart(7)}${'peak dB'.padStart(8)}${'rms dB'.padStart(8)}` +
  `${'centroid'.padStart(9)}${'first ms'.padStart(9)}${'clip'.padStart(7)}${'raw rms'.padStart(9)}`;

const stats: Stats[] = [];
const waves: [Float32Array, string][] = [];
for (const sound of SOUNDS) {
  const data = await renderEffect(sound);
  const raw = measure(sound, renderSound(sound, SR, rngFrom(11)));
  stats.push({ ...measure(sound, data), rawDb: raw.rmsDb });
  waves.push([data, sound]);
}
for (const heat of [0, 1]) {
  const data = await renderMusic(heat);
  stats.push(measure(`music h${heat}`, data));
  waves.push([data, `music ${heat}`]);
}

const rms = (name: string) => stats.find((s) => s.name === name)!.rmsDb;
const effects = stats.filter((s) => !s.name.startsWith('music') && s.name !== 'kiln-roar' && s.name !== 'win');
const spread = Math.max(...effects.map((s) => s.rmsDb)) - Math.min(...effects.map((s) => s.rmsDb));
const summary = `effect rms spread (excl. roar and win): ${spread.toFixed(1)} dB; ` +
  `music minus typical effect: ${(rms('music h0') - rms('tap')).toFixed(1)} dB; ` +
  `roar ${rms('kiln-roar').toFixed(1)} dB; win ${rms('win').toFixed(1)} dB`;

document.getElementById('table')!.textContent = [head, ...stats.map(row), '', summary].join('\n');
const waveRoot = document.getElementById('waves')!;
for (const [data, label] of waves) waveRoot.append(drawWave(data, label));
