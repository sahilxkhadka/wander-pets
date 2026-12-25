// The places as the painter sees them: their light and their ground.
//
// The still pictures of the places (packages/assets/img/<place>-still.webp) were made with a camera that looks at a spot
// 27 cm above the ground, from 218 cm away. A dog is painted with the same camera, so its paws are where the ground is;
// how far the dog is turned in front of that camera is free. All suns stand on the left, some behind the dog, and the
// shadows fall to the right.
import { clip, ss, sub } from './maths.js';
import { noise, patches } from './coat.js';
import { LIGHT, at, camera, dome } from './light.js';

const { PI, abs, cos, floor, hypot, max, min, sin, sqrt } = Math;
const RAD = PI / 180;
const AZ = 57; // from which side the dog is seen
const AIM = [0, 27, 0]; // and which spot the camera looks at
const FADE = 105; // a shadow is lost in the ground so far from the dog
const FOG = 0.012; // and nobody sees one as weak as this

// el, far: how high the camera is, in degrees, and how far away
// sun: how far to the left of the camera it is, how high, and how large, which makes shadows soft; all in degrees
// keep, ground: how much light the ground has left in the shadow (red, green, blue), and its colour there
// sink: how deep a paw goes in, in centimetres
// lamp, lampc, rimc, sky: the light on the dog
export const PLACES = {
  snow: {
    ...{ el: 4.5, far: 218, sun: [80, 24, 3], sink: 1.3 },
    ...{ keep: [0.3, 0.42, 0.62], ground: '#cdccd4' },
    ...{ lamp: [48, 40], lampc: [0.88, 0.84, 0.78], rimc: [1.05, 0.86, 0.66] },
    sky: { top: [0.95, 1.03, 1.24], side: [0.68, 0.73, 0.84], low: [0.62, 0.66, 0.76] },
  },
  meadow: {
    ...{ el: 4.5, far: 218, sun: [84, 34, 2.4], sink: 1.7 },
    ...{ keep: [0.17, 0.24, 0.36], ground: '#567622' },
    ...{ lamp: [48, 42], lampc: [0.98, 0.92, 0.8], rimc: [1.05, 0.92, 0.66] },
    sky: { low: [0.3, 0.4, 0.2] },
  },
  woods: {
    ...{ el: 4.5, far: 218, sun: [100, 36, 2.6], sink: 0.9 },
    ...{ keep: [0.24, 0.3, 0.42], ground: '#784a22' },
    ...{ lamp: [48, 42], lampc: [0.98, 0.9, 0.79], rimc: [1.1, 0.9, 0.62] },
    sky: { low: [0.4, 0.31, 0.22] },
  },
  room: {
    ...{ el: 7, far: 212, sun: [110, 44, 6], sink: 0.35 },
    ...{ keep: [0.6, 0.61, 0.64], ground: '#ded6c4' },
    ...{ lamp: [48, 44], lampc: [1, 0.95, 0.88], rimc: [0.95, 0.88, 0.74] },
    sky: { low: [0.5, 0.46, 0.4] },
  },
  beach: {
    ...{ el: 4.5, far: 218, sun: [104, 28, 3], sink: 0.7 },
    ...{ keep: [0.42, 0.5, 0.64], ground: '#cdb086' },
    ...{ lamp: [48, 40], lampc: [0.95, 0.88, 0.77], rimc: [1.1, 0.88, 0.64] },
    sky: { low: [0.52, 0.45, 0.36] },
  },
  // no place, but what is behind the dog on somebody's page: its shadow darkens that, whatever colour it has
  paper: {
    ...{ el: 7, far: 212, sun: [106, 38, 6], sink: 0 },
    ...{ keep: [0.45, 0.45, 0.45], ground: '#ffffff' },
    ...{ lamp: [48, 44], lampc: [1, 0.96, 0.9], rimc: [1, 0.94, 0.84] },
    sky: { low: [0.52, 0.5, 0.47] },
  },
};

/** What a shadow is painted with there: red, green and blue from 0 to 1, as on a screen. */
export function tintOf({ keep, ground }) {
  const left = keep.map((v) => v ** (1 / 2.2));
  const least = min(...left);
  return [1, 3, 5].map((i, k) => {
    const colour = parseInt(ground.slice(i, i + 2), 16) / 255;
    return clip((colour * (left[k] - least)) / (1 - least));
  });
}

/** Directions on a disc of the sky or all over it, evenly, and an equal share of the light for each. */
const seeds = (n) => Array.from({ length: n }, (_, i) => [PI * (1 + sqrt(5)) * i, (i + 0.5) / n]);
function discOf([az, el, size], n) {
  const ways = seeds(n).map(([a, r]) => {
    const [x, y] = [cos(a) * sqrt(r) * size, sin(a) * sqrt(r) * size];
    return at(az + x / cos(el * RAD), el + y);
  });
  return { D: Float32Array.from(ways.flat()), S: new Float32Array(n).fill(1 / n) };
}
/** Straight above counts most. */
function airOf(n) {
  const ways = seeds(n).map(([a, r]) => {
    const up = sqrt(1 - r * 0.97);
    return [sqrt(1 - up * up) * cos(a), up, sqrt(1 - up * up) * sin(a)];
  });
  const all = ways.reduce((sum, [, up]) => sum + up, 0);
  return { D: Float32Array.from(ways.flat()), S: Float32Array.from(ways, ([, up]) => up / all) };
}

const part = (x) => x - floor(x);

/** Where a dog is painted. sky: from so many directions comes light. */
export class Place {
  constructor(name, { sky = 48 } = {}) {
    const about = PLACES[name];
    Object.assign(this, { name, about, eye: [AZ, about.el, about.far], tint: tintOf(about) });
    const { lamp, sun, lampc, rimc } = about;
    this.lit = {
      ...LIGHT,
      ...{ sun: at(AZ + lamp[0], lamp[1]), sunc: lampc },
      ...{ rim: at(AZ + 146, max(sun[1], 32)), rimc },
    };
    this.sky = dome(sky, { ...about.sky, toward: [AZ + 14, 44] });
    this.sun = discOf([AZ + sun[0], sun[1], sun[2]], 14);
    this.air = airOf(min(sky, 44));
  }

  /** From where somebody looks at the dog, because it looks back. */
  get from() {
    return at(this.eye[0], this.eye[1]).map((v, i) => v * this.eye[2] + AIM[i]);
  }
  /** points: to the unit; cx, cy: where the spot in the middle of the still picture is; where: how far from that spot the
   * dog stands, in centimetres. It is always painted at the same place: to move it one way, all else moves the other way. */
  camera(points, W, H, cx, cy, where = [0, 0, 0]) {
    return camera(...this.eye, sub(AIM, where), points, W, H, cx, cy);
  }

  /**
   * How dark the ground is around the dog, from 0 to 1, to be painted with this.tint: the part of the picture where it is
   * dark at all. The ground is as high as a paw goes in. V, F: points and faces of all that stands there; middle: of the
   * dog.
   */
  shade(fur, V, F, cam, middle) {
    const { W, H, o, r, u, f } = cam;
    const { sink, keep } = this.about;
    const sun = fur.blocked(V, F, this.sun, cam, sink).slice();
    const air = fur.blocked(V, F, this.air, cam, sink);
    const k = keep[0];
    const dark = new Float32Array(W * H);
    let [x0, y0, x1, y1] = [W, H, 0, 0];
    for (let y = 0, i = 0; y < H; y++) {
      const Y = (cam.cy - y - 0.5) / cam.k;
      const down = f[1] + Y * u[1]; // r[1] is 0, so this is the same for a whole row
      const t = down < -1e-3 ? (sink - o[1]) / down : 0;
      for (let x = 0; x < W; x++, i++) {
        if (!sun[i] && !air[i]) continue;
        let near = 0; // above the horizon there is no ground
        if (t) {
          const X = (x + 0.5 - cam.cx) / cam.k;
          const a = o[0] + (f[0] + X * r[0] + Y * u[0]) * t - middle[0];
          const b = o[2] + (f[2] + X * r[2] + Y * u[2]) * t - middle[2];
          near = ss(FADE, FADE * 0.35, hypot(a, b));
        }
        const left = (1 - k) * (1 - sun[i] * near) + k * (1 - 0.8 * air[i]); // the light that is left
        const v = 1 - clip(left) ** (1 / 2.2);
        if (v < FOG) continue;
        dark[i] = v;
        if (x < x0) x0 = x;
        if (x >= x1) x1 = x + 1;
        if (y < y0) y0 = y;
        if (y >= y1) y1 = y + 1;
      }
    }
    if (x1 <= x0) return { x: 0, y: 0, w: 0, h: 0, dark: new Float32Array(0) };
    const [w, h] = [x1 - x0, y1 - y0];
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = (y + y0) * W + x0;
      out.set(dark.subarray(row, row + w), y * w);
    }
    return { x: x0, y: y0, w, h, dark: out };
  }

  // ---- the ground in front of the paws

  /** Takes away from a large picture what is below the grass, the leaves or the snow. */
  hides(paint, cam) {
    if (!this.about.sink) return;
    const { W, H, o, r, u, f, k } = cam;
    const far = new Float32Array(paint.buffer, paint.byteOffset, paint.length);
    const highest = this.about.sink + 3;
    for (let y = H - 1; y >= 0; y--) {
      const up = (cam.cy - y - 0.5) / k;
      const down = f[1] + u[1] * up;
      for (let x = 0, i = y * W * 2; x < W; x++, i += 2) {
        if (paint[i] === 0xffffffff) continue;
        const z = far[i + 1];
        const high = o[1] + down * z;
        if (high > highest) continue;
        const across = ((x + 0.5 - cam.cx) / k) * z;
        const a = o[0] + f[0] * z + r[0] * across + u[0] * up * z;
        const b = o[2] + f[2] * z + r[2] * across + u[2] * up * z;
        if (high < this.level(a, b, across, high)) paint[i] = paint[i + 1] = 0xffffffff;
      }
    }
  }

  /** How high the ground stands in front of a point of a paw. x, z: where that is; across: how far to the right in the
   * picture, in centimetres; high: how high the point is. */
  level(x, z, across, high) {
    const s = this.about.sink;
    const n = (by, seed) => noise(x * by, 3 * by, z * by, seed);
    switch (this.name) {
      case 'room':
        return s + 0.25 * n(2.5, 3);
      case 'snow':
        return s + 0.9 * patches(x * 0.16, 0.48, z * 0.16, 4) + 0.3 * n(0.9, 9);
      case 'beach':
        return s + 0.5 * n(0.5, 6) + 0.3 * n(1.6, 8);
      case 'woods': // here and there a leaf lies over the toes
        return s + 1.9 * ss(0.12, 0.3, n(0.34, 12)) + 0.5 * n(1.1, 15);
      default:
        return this.blades(z, across, high);
    }
  }
  /** Blades of grass, one row behind the other. */
  blades(z, across, high) {
    const s = this.about.sink;
    let out = s * 0.5;
    for (let k = 0; k < 3; k++) {
      const row = floor(z / 4 + k / 3);
      const to = across / [0.34, 0.5, 0.42][k] + part(sin(row * 12.9898 + k * 78.2) * 43758.5453);
      const i = floor(to);
      const a = part(sin(i * 12.9898 + row * 7.13 + k) * 43758.5453);
      const b = part(sin(i * 39.346 + row * 7.13 + k) * 43758.5453);
      const tall = s * (0.6 + 1.5 * a ** 1.5);
      const wide = 0.55 * clip(1 - high / tall) ** 0.6;
      if (abs(to - i - 0.5 - ((b - 0.5) * high) / tall) < wide) out = max(out, tall);
    }
    return out;
  }
}
