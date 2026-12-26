// Plays a film that one can see through on a canvas. Safari shows such a video in front of black, and a phone that saves power
// may not start any video by itself; but nearly every browser gives out its decoders. A film is two videos in one file, the
// colours and how solid they are, so there are two decoders, and mixer.js puts their pictures together.
import { Mixer } from './mixer.js';
import { isKey, readWebm } from './webm.js';

const SETUP = { codec: 'vp09.00.31.08', optimizeForLatency: true };
// How solid a point is goes from 0 to 255, though the file does not say so. A browser that does not listen to this takes 16
// to 235 for the whole range: hardly to be seen.
const FULL = { fullRange: true, matrix: 'bt709', primaries: 'bt709', transfer: 'bt709' };
const SETUPS = { colour: SETUP, solid: { ...SETUP, colorSpace: FULL } };
const AHEAD = 5; // so many pictures are decoded before their time
const LATE = 0.1; // seconds: a picture that comes so late counts as lost

const closePair = ({ colour, solid }) => {
  colour?.close();
  solid?.close();
};
const isStart = ({ colour, solid }) => isKey(colour) && isKey(solid);

export class CanvasPlayer {
  // the same as in video.js
  element = document.createElement('canvas');
  onend = null;
  time = 0;
  isOver = false;
  lost = 0;
  #brush = this.element.getContext('2d');
  #url = null;
  #ready = null;
  #film = []; // the pictures as they are in the file
  #long = 0; // seconds
  #decoders = null;
  #asked = 0; // how many pictures the decoders have been given
  #waiting = new Map(); // decoded pictures by their number: { colour, solid }
  #shown = -1; // the number of the picture that is seen
  #fault = null;
  #news = null; // called when a picture has been decoded
  #plays = null; // while it does: { from: when it would have begun, in seconds }
  #listeners = [];
  #turn = 0; // counts the beginnings: what comes from an earlier one is not wanted any more

  get isOpen() {
    return !!this.#url;
  }
  get size() {
    return this.#shown < 0 ? [0, 0] : [this.element.width, this.element.height];
  }

  async open(url) {
    if (this.#url !== url) {
      this.shut();
      this.#url = url;
      this.#ready = this.#load(url);
      this.#ready.catch(() => {
        if (this.#url === url) this.#url = null;
      });
    }
    await this.#ready;
    if (this.#url === url && this.#shown) await this.seek(0);
  }

  async #load(url) {
    const answer = await fetch(url);
    if (!answer.ok) throw Error(`${url}: ${answer.status}`);
    const film = readWebm(new Uint8Array(await answer.arrayBuffer()));
    if (this.#url !== url) return;
    this.#film = film;
    const { length } = film;
    this.#long = length > 1 ? (film[length - 1].t * length) / (length - 1) : 0;
    await this.seek(0);
  }

  /** Decodes from the last picture before this time that needs no other, and shows the one of this time. */
  async seek(time) {
    this.pause();
    this.isOver = false;
    const film = this.#film;
    let wanted = film.findLastIndex(({ t }) => t <= time + 0.001);
    wanted = Math.max(wanted, 0);
    this.#begin(film.findLastIndex((picture, i) => i <= wanted && isStart(picture)));
    const turn = this.#turn;
    while (this.#shown !== wanted) {
      this.#feed(wanted);
      if (!this.#show(wanted, true)) await new Promise((ok) => (this.#news = ok));
      if (this.#fault) throw this.#fault;
      if (turn !== this.#turn) return;
    }
  }

  async play() {
    if (this.isOver || this.#plays) return;
    this.#plays = { from: performance.now() / 1000 - this.time };
    this.#tick(this.#plays);
  }

  pause() {
    this.#plays = null;
  }

  next(callback) {
    this.#listeners.push(callback);
  }

  shut() {
    this.#url = null;
    this.pause();
    this.#stop();
    this.#listeners = [];
    this.#film = [];
    this.#shown = -1;
    this.time = 0;
    this.isOver = false;
  }

  // ---- decoding
  #stop() {
    this.#turn++;
    this.#news?.();
    this.#news = null;
    for (const decoder of this.#decoders ?? []) if (decoder.state !== 'closed') decoder.close();
    this.#decoders = null;
    for (const pair of this.#waiting.values()) closePair(pair);
    this.#waiting.clear();
  }

  #begin(at) {
    this.#stop();
    const turn = this.#turn;
    this.#asked = at;
    this.#shown = -1;
    this.#fault = null;
    const error = (fault) => {
      if (turn !== this.#turn) return;
      this.#fault = fault;
      this.#news?.();
    };
    const output = (which) => (frame) => {
      if (turn !== this.#turn) return void frame.close();
      const number = frame.timestamp; // see #feed()
      this.#waiting.set(number, { ...this.#waiting.get(number), [which]: frame });
      this.#news?.();
    };
    this.#decoders = ['colour', 'solid'].map((which) => {
      const decoder = new VideoDecoder({ output: output(which), error });
      decoder.configure(SETUPS[which]);
      return decoder;
    });
  }

  /** Gives the decoders something to do, up to a few pictures after this one. */
  #feed(number) {
    const film = this.#film;
    const end = Math.min(number + 1 + AHEAD, film.length);
    if (this.#asked >= end || this.#fault) return;
    while (this.#asked < end) {
      const picture = film[this.#asked];
      ['colour', 'solid'].forEach((which, i) => {
        const data = picture[which];
        const type = isKey(data) ? 'key' : 'delta';
        this.#decoders[i].decode(new EncodedVideoChunk({ type, timestamp: this.#asked, data }));
      });
      this.#asked++;
    }
    if (end < film.length) return;
    for (const decoder of this.#decoders) decoder.flush().catch(() => {}); // it may have kept the last ones
  }

  /** Shows the newest picture there is, up to this one. onlyThis: or nothing. */
  #show(number, onlyThis) {
    const waiting = this.#waiting;
    let best = -1;
    for (const [i, { colour, solid }] of waiting) {
      if (colour && solid && i <= number) best = Math.max(best, i);
    }
    if (best < 0) return false;
    const { colour, solid } = waiting.get(best);
    const isShown = best === number || !onlyThis;
    if (isShown) {
      const { element } = this;
      const { displayWidth: w, displayHeight: h } = colour;
      if (element.width !== w || element.height !== h) {
        Object.assign(element, { width: w, height: h });
      }
      Mixer.get().paint(this.#brush, colour, solid);
      this.#shown = best;
      this.time = this.#film[best].t;
    }
    for (const [i, picture] of waiting) {
      if (i > best) continue;
      closePair(picture);
      waiting.delete(i);
    }
    return isShown;
  }

  // ---- playing
  #tick(plays) {
    if (this.#plays !== plays) return; // it was paused
    const film = this.#film;
    const last = film.length - 1;
    const time = performance.now() / 1000 - plays.from;
    let due = this.#shown;
    while (due < last && film[due + 1].t <= time) due++;
    this.#feed(due);
    const before = this.#shown;
    try {
      if (due > before && this.#show(due)) {
        this.lost += this.#shown - before - 1;
        if (time - this.time > LATE) this.lost++;
        const listeners = this.#listeners;
        this.#listeners = [];
        for (const listener of listeners) listener(this.time);
      }
    } catch (fault) {
      this.#fault = fault;
    }
    if (this.#fault || (this.#shown === last && time >= this.#long)) {
      this.pause();
      this.isOver = true;
      this.time = this.#long;
      return void this.onend?.();
    }
    requestAnimationFrame(() => this.#tick(plays));
  }
}
