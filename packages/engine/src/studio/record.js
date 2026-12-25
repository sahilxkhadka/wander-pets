// Makes films that one can see through, out of single pictures: one for the colours, and one for how solid each point is.
import { webm } from './webm.js';

const CODEC = 'vp09.00.31.08';
const BITS = { colour: 0.24, solid: 0.06 }; // for a point of a picture
const WAITS = 6; // so many pictures may wait for the encoder

let can;

/** Can this browser make films at all? */
export function canRecord() {
  can ??= (async () => {
    if (typeof VideoEncoder !== 'function') return false;
    const { supported } = await VideoEncoder.isConfigSupported(setup(640, 400, 24, 4e5));
    return supported === true;
  })().catch(() => false);
  return can;
}

const setup = (width, height, framerate, bitrate) => ({
  ...{ codec: CODEC, width, height, framerate, bitrate },
  latencyMode: 'quality',
});

/** One film. add() its pictures one after the other, then done() gives it as a Blob. */
export class Recording {
  #parts = { colour: [], solid: [] };
  #encoders = {};
  #count = 0;
  #fault = null;

  constructor(w, h, fps) {
    Object.assign(this, { w, h, fps });
    for (const which of ['colour', 'solid']) {
      const encoder = new VideoEncoder({
        output: (chunk) => {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          this.#parts[which].push({ t: chunk.timestamp / 1000, key: chunk.type === 'key', data });
        },
        error: (error) => {
          this.#fault = error;
        },
      });
      encoder.configure(setup(w, h, fps, Math.round(w * h * fps * BITS[which])));
      this.#encoders[which] = encoder;
    }
    this.solid = new Uint8Array(w * h * 1.5).fill(128, w * h); // as a picture without colours
  }

  /** One more picture: four bytes a point, the last one says how solid it is. They are changed on the way. */
  async add(picture) {
    if (this.#fault) throw this.#fault;
    const { w, h, fps, solid } = this;
    for (let i = 0; i < w * h; i++) {
      solid[i] = picture[i * 4 + 3];
      picture[i * 4 + 3] = 255;
    }
    const time = {
      timestamp: Math.round((this.#count * 1e6) / fps),
      duration: Math.round(1e6 / fps),
    };
    const size = { codedWidth: w, codedHeight: h };
    const frames = {
      colour: new VideoFrame(picture, { format: 'RGBX', ...size, ...time }),
      solid: new VideoFrame(solid, { format: 'I420', ...size, ...time }),
    };
    const keyFrame = this.#count++ % (fps * 2) === 0;
    const all = Object.entries(this.#encoders);
    for (const [which, encoder] of all) {
      encoder.encode(frames[which], { keyFrame });
      frames[which].close();
    }
    while (all.some(([, encoder]) => encoder.encodeQueueSize > WAITS)) {
      await new Promise((ok) => setTimeout(ok, 5));
    }
  }

  async done() {
    const encoders = Object.values(this.#encoders);
    await Promise.all(encoders.map((encoder) => encoder.flush()));
    if (this.#fault) throw this.#fault;
    for (const encoder of encoders) encoder.close();
    const { colour, solid } = this.#parts;
    const frames = colour.map(({ t, key, data }, i) => ({
      ...{ t, key },
      ...{ colour: data, solid: solid[i].data },
    }));
    return webm({ w: this.w, h: this.h, fps: this.fps, frames });
  }
}
