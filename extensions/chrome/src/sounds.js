// Background sounds, made on the spot from filtered noise, so nothing has to be downloaded.

/** Name for the code, name for people. */
export const SOUNDS = [
  ['rain', 'Rain'],
  ['waves', 'Waves'],
  ['wind', 'Wind'],
  ['fire', 'Fireplace'],
  ['hum', 'Low hum'],
];

const LOUDNESS = { rain: 1, waves: 1.05, wind: 1.2, fire: 1, hum: 0.72 }; // brings the five to about the same level

const { random, round, sqrt, exp, sin, min, PI } = Math;
const WHITE = 0;
const PINK = 1;
const BROWN = 2;

/** One sample after the other of one kind of noise. */
function noiseOf(colour) {
  let a = 0;
  let b = 0;
  let c = 0;
  return () => {
    const white = random() * 2 - 1;
    if (colour === WHITE) return white * 0.5;
    if (colour === BROWN) {
      a = (a + 0.02 * white) / 1.02;
      return a * 3;
    }
    a = 0.99765 * a + white * 0.099046;
    b = 0.963 * b + white * 0.2965164;
    c = 0.57 * c + white * 1.0526913;
    return (a + b + c + white * 0.1848) * 0.16;
  };
}

/** A loop of noise whose end runs smoothly into its beginning. */
function noise(context, seconds, colour) {
  const { sampleRate } = context;
  const length = round(seconds * sampleRate);
  const overlap = round(sampleRate * 0.4);
  const samples = Float32Array.from({ length: length + overlap }, noiseOf(colour));
  const buffer = context.createBuffer(1, length, sampleRate);
  const out = buffer.getChannelData(0);
  out.set(samples.subarray(0, length));
  for (let i = 0; i < overlap; i++) {
    out[i] = samples[i] * sqrt(i / overlap) + samples[length + i] * sqrt(1 - i / overlap);
  }
  return buffer;
}

/** Many small sounds scattered over a loop: drops of rain, or the cracks of burning wood. */
function specks(context, seconds, perSecond, make) {
  const { sampleRate } = context;
  const length = round(seconds * sampleRate);
  const buffer = context.createBuffer(1, length, sampleRate);
  const out = buffer.getChannelData(0);
  for (let k = 0; k < seconds * perSecond; k++) {
    const start = Math.floor(random() * length);
    make(sampleRate).forEach((sample, i) => {
      out[(start + i) % length] += sample;
    });
  }
  return buffer;
}

function drop(sampleRate) {
  const pitch = 1800 + random() * 4200;
  const fade = 0.004 + random() * 0.012;
  const volume = random() ** 3 * 0.5;
  return Float32Array.from({ length: round(fade * 5 * sampleRate) }, (_, i) => {
    const t = i / sampleRate;
    return volume * exp(-t / fade) * sin(2 * PI * pitch * t) * min(1, i / 12);
  });
}

function crack(sampleRate) {
  const isBig = random() < 0.12;
  const pitch = 700 + random() * 2600;
  const fade = isBig ? 0.012 + random() * 0.02 : 0.002 + random() * 0.005;
  const volume = (isBig ? 0.5 : 0.28) * random() ** 2;
  let dull = 0;
  return Float32Array.from({ length: round(fade * 6 * sampleRate) }, (_, i) => {
    const t = i / sampleRate;
    dull += (random() * 2 - 1 - dull) * 0.55;
    const sample = dull * 1.4 + sin(2 * PI * pitch * t) * 0.35;
    return volume * exp(-t / fade) * sample * min(1, i / 8);
  });
}

/** What the sounds are wired up from. Everything ends in `out`. */
function toolsFor(context, out) {
  const now = context.currentTime;
  return {
    gain(value, to = out) {
      const node = context.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    },
    filter(type, frequency, q, to) {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      node.connect(to);
      return node;
    },
    loop(buffer, to) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(to);
      source.start(now, random() * buffer.duration);
    },
    /** Lets a value swing slowly up and down. */
    sway(hertz, depth, param, delay = 0) {
      const oscillator = context.createOscillator();
      const amount = context.createGain();
      oscillator.frequency.value = hertz;
      amount.gain.value = depth;
      oscillator.connect(amount).connect(param);
      oscillator.start(now + delay);
    },
  };
}

const RECIPES = {
  rain(context, { gain, filter, loop, sway }) {
    const fall = gain(0.2);
    loop(
      noise(context, 7, WHITE),
      filter('highpass', 700, 0.4, filter('lowpass', 5400, 0.3, fall)),
    );
    loop(noise(context, 5, BROWN), filter('lowpass', 420, 0.3, gain(0.34)));
    loop(specks(context, 9, 260, drop), gain(0.55));
    sway(0.07, 0.025, fall.gain);
  },
  waves(context, { gain, filter, loop, sway }) {
    const swells = [
      [0.083, 900, 0.5, 0],
      [0.061, 620, 0.42, 3.1],
    ];
    for (const [hertz, frequency, volume, delay] of swells) {
      const swell = gain(volume * 0.55);
      const surf = filter('lowpass', frequency, 0.2, swell);
      loop(noise(context, 11 + delay, PINK), surf);
      sway(hertz, volume * 0.46, swell.gain, delay);
      sway(hertz, frequency * 0.62, surf.frequency, delay);
    }
    loop(noise(context, 6, BROWN), filter('lowpass', 190, 0.3, gain(0.22)));
  },
  wind(context, { gain, filter, loop, sway }) {
    const gusts = [
      [430, 0.8, 0.9, 0.07, 0],
      [820, 1.3, 0.42, 0.11, 2],
      [230, 0.6, 0.7, 0.045, 1],
    ];
    for (const [frequency, q, volume, hertz, delay] of gusts) {
      const gust = gain(volume * 0.55);
      const howl = filter('bandpass', frequency, q, gust);
      loop(noise(context, 8 + delay, PINK), howl);
      sway(hertz, volume * 0.4, gust.gain, delay);
      sway(hertz * 1.7, frequency * 0.3, howl.frequency, delay * 1.4);
    }
  },
  fire(context, { gain, filter, loop, sway }) {
    const glow = gain(0.62);
    loop(noise(context, 7, BROWN), filter('lowpass', 330, 0.3, glow));
    sway(0.31, 0.1, glow.gain);
    sway(0.83, 0.05, glow.gain, 0.4);
    loop(noise(context, 5, PINK), filter('bandpass', 1500, 0.4, gain(0.1)));
    loop(specks(context, 13, 15, crack), gain(1.05));
    loop(specks(context, 8.3, 5, crack), gain(0.9));
  },
  hum(context, { gain, filter, loop }) {
    loop(noise(context, 9, BROWN), filter('lowpass', 520, 0.2, gain(0.95)));
  },
};

/** Wire up one sound and return its output. */
export function build(context, name) {
  const out = context.createGain();
  out.gain.value = LOUDNESS[name];
  RECIPES[name](context, toolsFor(context, out));
  return out;
}

export class Sounds {
  name = null; // what is playing
  #level = 0.6;
  #context = null;
  #main = null;
  #playing = null;

  /** @param {number} level from 0 to 1 */
  setVolume(level) {
    this.#level = level;
    this.#main?.gain.setTargetAtTime(this.#loudness, this.#context.currentTime, 0.06);
  }

  get #loudness() {
    return this.#level ** 1.7 * 0.9;
  }

  /** One sound fades out while the next fades in. Without a name it gets quiet. */
  play(name = null) {
    this.#fadeOut();
    this.name = name;
    if (!name) return;
    if (!this.#context) {
      this.#context = new AudioContext({ latencyHint: 'playback' });
      this.#main = this.#context.createGain();
      this.#main.gain.value = this.#loudness;
      this.#main.connect(this.#context.destination);
    }
    void this.#context.resume();
    const now = this.#context.currentTime;
    this.#playing = this.#context.createGain();
    this.#playing.gain.setValueAtTime(0, now);
    this.#playing.gain.linearRampToValueAtTime(1, now + 1.2);
    build(this.#context, name).connect(this.#playing).connect(this.#main);
  }

  #fadeOut() {
    const old = this.#playing;
    if (!old) return;
    this.#playing = null;
    const now = this.#context.currentTime;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + 0.8);
    setTimeout(() => {
      old.disconnect();
      if (!this.#playing) void this.#context.suspend();
    }, 900);
  }
}
