// The pixel dog: small pictures of a dog, painted onto small pictures of a place. One little canvas, a few thousand points
// per picture, and nothing to do in between, so it is the lightest of all.
import { asset } from '../assets.js';
import { dogOf, lookKey } from '../dogs/own.js';
import { pixelsOf } from '../films.js';
import { PAWS, Routine, aim, ease, footOf, lowOf, now, upOf } from '../routine.js';
import { curtain, groundLine } from '../scenery.js';
import { adorn, hatOf } from './pixel-things.js';

const { min, max, round, floor, ceil, abs, tan, PI } = Math;
const WIDE = tan((14.2 * PI) / 180);
const TALL = tan((15 * PI) / 180);
const POINTS = 400;
const W = 720;
const H = 400; // pixels to a unit, and how many of them the picture of a place has
const OWN = 31; // up to this number it is the dog, above it the shadow
const KEEP = 5e6;
const STEPS = 6; // so many bytes of pictures stay in memory; so many steps has the way from one picture to quite another one
const TALL_HAT = 0.05; // units: as much as a hat reaches above the ears
const word = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const both = (a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])];
const ORDER = (() => {
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    m = Array.from({ length: n * 2 }, (_, y) =>
      Array.from(
        { length: n * 2 },
        (_, x) =>
          m[y % n][x % n] * 4 +
          [
            [0, 2],
            [3, 1],
          ][y < n ? 0 : 1][x < n ? 0 : 1],
      ),
    );
  }
  return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
})();

/** All pictures of a clip. The file holds, for every row of every picture, where something begins in it and how wide it is, and then the colour
    numbers of all these pieces: first row of all pictures, second row of all pictures, and so on. */
class Strip {
  constructor(bytes, about) {
    Object.assign(this, about);
    const { h, n } = this;
    const rows = (this.rows = new Uint16Array(bytes, 0, h * n * 2));
    const at = (this.at = new Uint32Array(h * n));
    let to = h * n * 4;
    for (let i = 0; i < at.length; i++) {
      at[i] = to;
      to += rows[i * 2 + 1];
    }
    if (to !== bytes.byteLength) throw Error('a strip of pictures is damaged');
    this.data = new Uint8Array(bytes);
    this.size = bytes.byteLength;
  }
  /** The number at one point of a picture. */
  look(k, x, y) {
    const i = floor(y) * this.n + k;
    if (y < 0 || y >= this.h) return 0;
    const from = this.rows[i * 2];
    return x < from || x >= from + this.rows[i * 2 + 1]
      ? 0
      : this.data[this.at[i] + floor(x) - from];
  }
}

const grounds = new Map();
/** The picture of a place as numbers, ready to be copied row by row. */
const groundOf = async (place) => {
  if (!grounds.has(place)) {
    const im = await createImageBitmap(
      await (await fetch(asset(`img/${place}-pixel.webp`))).blob(),
    );
    const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    im.close();
    grounds.clear();
    grounds.set(place, new Uint32Array(g.getImageData(0, 0, W, H).data.buffer));
  }
  return grounds.get(place);
};

export class PixelView extends Routine {
  /** scene: the element to fill. on: as for the live view. */
  constructor(scene, on, opt = {}) {
    super(on, opt.test);
    this.kind = 'pixel';
    this.scene = scene;
    this.cutout = !!opt.cutout; // no place behind the dog
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'wander-pixels';
    scene.prepend(this.canvas);
    this.g = this.canvas.getContext('2d', { alpha: this.cutout });
    this.pan = 0;
    this.low = PAWS;
    this.up = 0;
    this.k = 0;
    this.strips = new Map();
    this.wears = hatOf();
    this.sound = false;
    this.watch = new ResizeObserver(() => {
      if (!this.measure() || !this.strip) return;
      this.goal = null;
      this.look(this.aims(this.strip, this.k / this.strip.fps));
      this.paint(true);
    });
    this.watch.observe(scene);
    this.measure();
    this.click = (e) => {
      if (this.hit(e)) this.play('pet');
    };
    this.canvas.addEventListener('click', this.click);
    void this.run();
  }
  get clips() {
    return this.now.list.clips;
  }
  /** Looks whether more of this dog has been painted. */
  renew() {
    return this.now?.list.renew?.();
  }
  async show(dog) {
    const info = dogOf(dog);
    this.dog = dog;
    const slow = setTimeout(() => this.on.busy(`Calling ${info.name}`), 350);
    try {
      const come = async () => ({
        place: info.set,
        list: await pixelsOf(dog),
        ground: this.cutout ? null : await groundOf(info.set),
      });
      if (await this.change(`${lookKey(dog)}|${info.set}`, come)) this.on.ready(this.dog);
    } catch (e) {
      console.error('Wander Pets:', e);
      this.on.fail(this.now ? 'dog' : 'start');
    } finally {
      clearTimeout(slow);
      this.on.busy(null);
    }
  }

  // ---- the size of it
  /** How large a pixel is: a whole number of points on the screen if that fits well enough, or else in between and a little softer. */
  measure() {
    const w = this.scene.clientWidth;
    const h = this.scene.clientHeight;
    const ratio = devicePixelRatio || 1;
    if (!w || !h) return false;
    const about = this.now?.list.about ?? { zoom: 1, y: 0 };
    const half = min(max(TALL, (WIDE * h) / w), 0.47);
    const want = ((h / 2 / half) * about.zoom * ratio) / POINTS;
    const whole = max(round(want), 1);
    const crisp = abs(whole / want - 1) < 0.16;
    const z = (this.z = (crisp ? whole : want) / ratio);
    const over = (this.sharp = crisp ? 1 : ceil(want));
    this.w = min(ceil(w / z), W);
    this.h = min(ceil(h / z), H);
    this.middle = this.h * 0.488 + about.y * POINTS;
    this.floor = (h - footOf(this.scene)) / z;
    this.look(this.pan);
    this.half = w / z / 2 / POINTS;
    Object.assign(this.canvas, { width: this.w * over, height: this.h * over });
    Object.assign(this.canvas.style, {
      width: `${this.w * z}px`,
      height: `${this.h * z}px`,
      imageRendering: crisp ? 'pixelated' : 'auto',
    });
    this.image = new ImageData(this.w, this.h);
    this.data = new Uint32Array(this.image.data.buffer);
    this.small = over > 1 ? new OffscreenCanvas(this.w, this.h).getContext('2d') : null;
    this.g.imageSmoothingEnabled = false;
    this.box = null;
    return true;
  }

  /** pan: how far to the side the camera looks; low: how far down the dog reaches, which has to stay above the buttons; up: how much higher it looks than usual. */
  look(pan, low = this.low, up = this.up) {
    this.pan = pan;
    this.low = low;
    this.up = up;
    if (this.cutout) {
      this.above = Infinity; // it may leap out of the picture
      this.cy = round(groundLine(this.scene, this.scene.clientHeight, this.z * POINTS) / this.z);
      return;
    }
    const level = max(round(min(this.middle, this.floor - low * POINTS, H / 2)), this.h - H / 2);
    this.above = level / POINTS;
    this.cy = max(min(level + round(up * POINTS), H / 2), level);
  }

  // ---- its pictures
  async open(name) {
    const { list } = this.now;
    const key = `${list.key}/${name}`;
    let s = this.strips.get(key);
    this.strips.delete(key);
    s ??= new Strip(await list.bytes(name), list.clips[name]);
    this.strips.set(key, s);
    let all = 0;
    for (const [k, { size }] of [...this.strips].reverse()) {
      if ((all += size) > KEEP && k !== key) this.strips.delete(k);
    }
    return s; // the ones that were not needed for the longest time go
  }
  async enter({ place, list, ground }) {
    const had = this.now;
    const was = had && this.data.slice();
    this.wears = hatOf();
    this.now = { place, list, ground, colours: [0, ...list.colours.map((c) => word(hex(c)))] };
    this.first(had ? ['stand-sit', 'tilt'] : ['wag']);
    this.measure();
    this.strip = null;
    this.goal = null;
    const first = this.queue[0] ?? this.rest;
    const s = await this.open(first);
    this.look(this.aims(s, 0), lowOf(first), 0);
    this.was = was?.length === this.data.length ? was : null;
    this.strip = s;
    this.clip = first;
    this.k = 0;
    await this.turn();
  }
  async perform(name, cut) {
    const s = await this.open(name);
    const { n, fps } = s;
    const step = 1 / fps;
    if (cut) this.was = this.data.slice();
    this.hurry = false;
    this.strip = s;
    this.clip = name;
    let k = name === 'calm' ? round(this.phase() * fps) % n : 0;
    this.k = k;
    if (this.was) await this.turn();
    for (let due = now(); k < n; k++) {
      this.k = k;
      this.look(
        ease(this.pan, this.aims(s, k / fps), step, 5, 0.003),
        ease(this.low, lowOf(name), step, 3, 0.003),
        this.still.matches
          ? 0
          : upOf(s, k / fps, this.above - (this.wears || this.sound ? TALL_HAT : 0), this.up, step),
      );
      this.paint();
      due = max(due + step, now() + 0.004);
      await this.pause(due);
      if (this.hurry || this.coming || this.over) return;
      if (this.away) {
        while (this.away && !this.over) await this.pause(Infinity);
        due = now();
      }
    }
  }
  left() {
    return (this.strip.n - this.k) / this.strip.fps;
  }
  aims({ span }, t) {
    const i = min(floor(t * 4) * 2, span.length - 2);
    const j = min(i + 2, span.length - 2);
    return (this.goal = aim(
      min(span[i], span[j]),
      max(span[i + 1], span[j + 1]),
      this.half,
      this.cutout ? 0 : this.now.list.about.shift,
      this.goal,
      this.cutout ? Infinity : undefined,
    ));
  }
  /** From what is on the screen to quite another picture: point by point, in the order of a woven pattern. */
  async turn() {
    if (this.was && !this.still.matches && !this.away) {
      for (let i = 1; i < STEPS && !this.over; i++) {
        this.mix = i / STEPS;
        this.paint(true);
        await new Promise((ok) => setTimeout(ok, 34));
      }
    }
    this.was = null;
    this.mix = 0;
    this.paint(true);
  }

  /** Only what has changed since the last picture is painted: where the dog was, and where it is now. */
  paint(all) {
    const { data, w, h, cy, strip: s, k } = this;
    if (!s) return;
    const { ground, colours, list, place } = this.now;
    const shift = round(list.about.shift * POINTS);
    const ox = round(w / 2 - this.pan * POINTS);
    const gone = ox !== this.ox || cy !== this.oy;
    this.ox = ox;
    this.oy = cy;
    if (gone) all = true;
    const x0 = s.x + ox;
    const y0 = s.y + cy;
    const here = [max(x0, 0), max(y0, 0), min(x0 + s.w, w), min(y0 + s.h, h)];
    let box = all || !this.box ? [0, 0, w, h] : both(this.box, here);
    const col = W / 2 + shift - ox;
    const row = H / 2 - cy;
    for (let y = box[1]; y < box[3]; y++) {
      if (!ground) {
        data.fill(0, y * w + box[0], y * w + box[2]);
        continue;
      }
      const from = min(max(y + row, 0), H - 1) * W;
      const a = box[0] + col;
      const b = box[2] + col;
      data.set(ground.subarray(from + max(a, 0), from + min(b, W)), y * w + max(box[0], -col));
    }
    const [r, g, b] = list.tints[place];
    const { rows, at, data: all_, n } = s;
    for (let y = max(-y0, 0), i = y * n + k; y < s.h && y + y0 < h; y++, i += n) {
      const from = rows[i * 2];
      const long = rows[i * 2 + 1];
      if (!long) continue;
      let a = at[i];
      let x = from + x0;
      const end = min(x + long, w);
      if (x < 0) {
        a -= x;
        x = 0;
      }
      const line = (y + y0) * w;
      for (; x < end; x++, a++) {
        const c = all_[a];
        if (!c) continue;
        if (c <= OWN) {
          data[line + x] = colours[c];
        } else if (!ground) {
          const dark = round((c - OWN) * list.dark * 255);
          data[line + x] = ((dark << 24) | (b << 16) | (g << 8) | r) >>> 0;
        } else {
          const v = data[line + x];
          const t = (c - OWN) * list.dark;
          const u = 1 - t;
          data[line + x] =
            ((255 << 24) |
              ((((v >> 16) & 255) * u + b * t) << 16) |
              ((((v >> 8) & 255) * u + g * t) << 8) |
              ((v & 255) * u + r * t)) >>>
            0;
        }
      }
    }
    const more = adorn(
      { data, w, h, ox, oy: cy },
      { clip: this.clip, about: s, k, wears: this.sound ? 'phones' : this.wears },
    );
    this.box = more ? both(here, more) : here;
    if (more) box = both(box, more);
    if (this.mix) {
      const { was, mix } = this;
      if (was?.length === data.length) {
        for (let y = 0, i = 0; y < h; y++) {
          for (let x = 0; x < w; x++, i++) if (ORDER[(y & 7) * 8 + (x & 7)] > mix) data[i] = was[i];
        }
      }
    }
    const [l, t, R, B] = box;
    if (R <= l || B <= t) return;
    const to = this.small ?? this.g;
    to.putImageData(this.image, 0, 0, l, t, R - l, B - t);
    if (this.small) {
      const z = this.sharp;
      if (this.cutout) this.g.clearRect(l * z, t * z, (R - l) * z, (B - t) * z);
      this.g.drawImage(
        this.small.canvas,
        l,
        t,
        R - l,
        B - t,
        l * z,
        t * z,
        (R - l) * z,
        (B - t) * z,
      );
    }
  }

  // ---- what else it is asked for
  /** While a sound is playing it wears headphones. */
  hears(sound) {
    if (sound === this.sound) return;
    this.sound = sound;
    if (this.strip && !this.mix) this.paint(true);
  }
  spot(e) {
    const r = this.canvas.getBoundingClientRect();
    return [
      (e.clientX - r.left) / this.z - this.ox - this.strip.x,
      (e.clientY - r.top) / this.z - this.cy - this.strip.y,
    ];
  }
  hit(e) {
    if (!this.strip) return false;
    const [x, y] = this.spot(e);
    for (const [dx, dy] of [
      [0, 0],
      [-3, 0],
      [3, 0],
      [0, -3],
      [0, 3],
    ]) {
      const c = this.strip.look(this.k, x + dx, y + dy);
      if (c && c <= OWN) return true;
    }
    return false;
  }
  photo() {
    const k = max(3, ceil(1200 / this.w));
    const o = document.createElement('canvas');
    o.width = this.w * k;
    o.height = this.h * k;
    this.copy(o.getContext('2d'), k);
    return new Promise((ok) => o.toBlob(ok, 'image/png'));
  }
  copy(g, k, x = 0) {
    const c = new OffscreenCanvas(this.w, this.h);
    c.getContext('2d').putImageData(this.image, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(c, x, 0, this.w * k, this.h * k);
  }
  curtain() {
    return this.now && this.strip
      ? curtain(this.scene, (g, k, x) => this.copy(g, this.z * k, -x * k))
      : null;
  }
  /** Its face, for the list of dogs. */
  async portrait(px = 128) {
    const { list, ground } = this.now;
    const s = await this.open('stand');
    const [fx, fy, r] = list.about.face;
    const n = round(r * 2 * POINTS);
    const x0 = round((fx - r) * POINTS);
    const y0 = round(-(fy + r) * POINTS);
    const c = new OffscreenCanvas(n, n);
    const g = c.getContext('2d');
    const im = g.createImageData(n, n);
    const d = new Uint32Array(im.data.buffer);
    const shift = round(list.about.shift * POINTS);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = s.look(0, x + x0 - s.x, y + y0 - s.y);
        if (!ground && !(v && v <= OWN)) continue;
        d[y * n + x] =
          v && v <= OWN
            ? this.now.colours[v]
            : ground[
                min(max(y + y0 + H / 2, 0), H - 1) * W + min(max(x + x0 + W / 2 + shift, 0), W - 1)
              ];
      }
    }
    g.putImageData(im, 0, 0);
    const o = document.createElement('canvas');
    const q = o.getContext('2d');
    o.width = o.height = px;
    q.imageSmoothingEnabled = false;
    q.drawImage(c, 0, 0, px, px);
    return o.toDataURL('image/png');
  }
  setQuality() {
    return false;
  }
  remove() {
    this.end();
    this.watch.disconnect();
    this.canvas.remove();
    this.strips.clear();
    grounds.clear();
  }
}
