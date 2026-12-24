const KNEE = 0.6;
const CEILING = 0.9;

/** Linear below the knee, then a smooth bend that never passes the ceiling. */
function softClip(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= KNEE ? a : KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

/** Two buses (effects and music) meet in one soft limiter, so many sounds at once never clip. */
export function output(ctx: BaseAudioContext): { sound: GainNode; music: GainNode } {
  const limiter = ctx.createWaveShaper();
  limiter.curve = softClip();
  limiter.connect(ctx.destination);
  const sound = ctx.createGain();
  const music = ctx.createGain();
  sound.connect(limiter);
  music.connect(limiter);
  return { sound, music };
}

export function toBuffer(ctx: BaseAudioContext, data: Float32Array): AudioBuffer {
  const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
  buffer.getChannelData(0).set(data);
  return buffer;
}

/** One-shot playback. The nodes are disconnected when the sound ends, so none pile up. */
export function playBuffer(ctx: BaseAudioContext, bus: AudioNode, buffer: AudioBuffer, when: number, gain: number): void {
  const source = ctx.createBufferSource();
  const amp = ctx.createGain();
  source.buffer = buffer;
  amp.gain.value = gain;
  source.connect(amp).connect(bus);
  source.onended = () => {
    source.disconnect();
    amp.disconnect();
  };
  source.start(when);
}
