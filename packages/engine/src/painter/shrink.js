// From a large painting to small pixels, and from many colours to few.
import { chance, light } from './maths.js';

const { abs, atan2, cbrt, floor, hypot, max, min, round, sqrt, PI } = Math;

export const COLOURS = 31; // so many has a dog: five bits a pixel, together with "nothing"
const HUE = 2.2; // a difference in hue counts more than one in light

const screen = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const LINEAR = Float64Array.from({ length: 256 }, (_, i) => linear(i / 255)); // of a byte
// the painter writes red and green with 11 bits, and blue with 10
const FINE = Float32Array.from({ length: 2048 }, (_, i) => screen(i / 2047));
const COARSE = Float32Array.from({ length: 1024 }, (_, i) => screen(i / 1023));

/**
 * Makes a painting s times smaller, but with the contrast of the original, so that eyes and hair survive (after Öztireli
 * and Gross, 2015). strong: how much of that contrast, from 0 to 1. Gives the colours from 0 to 1, as on a screen, and how
 * much of every pixel is dog.
 */
export function shrink(paint, W, H, s, strong = 1) {
  const w = floor(W / s);
  const h = floor(H / s);
  const n = w * h;
  const cover = new Float32Array(n);
  const sum = new Float32Array(n * 3);
  const square = new Float32Array(n * 3);
  for (let y = 0; y < h * s; y++) {
    const row = floor(y / s) * w;
    for (let x = 0, i = y * W * 2; x < w * s; x++, i += 2) {
      const q = paint[i];
      if (q === 0xffffffff) continue; // nothing
      const k = row + ((x / s) | 0);
      const r = FINE[q >>> 21];
      const g = FINE[(q >>> 10) & 2047];
      const b = COARSE[q & 1023];
      cover[k]++;
      sum[k * 3] += r;
      sum[k * 3 + 1] += g;
      sum[k * 3 + 2] += b;
      square[k * 3] += r * r;
      square[k * 3 + 1] += g * g;
      square[k * 3 + 2] += b * b;
    }
  }
  const all = s * s;
  for (let k = 0; k < n; k++) cover[k] /= all;
  for (let i = 0; i < n * 3; i++) sum[i] /= all;
  const L = beyond(sum, cover, w, h);
  for (let k = 0; k < n; k++) {
    for (let i = k * 3; i < k * 3 + 3; i++) {
      square[i] = square[i] / all + (1 - cover[k]) * L[i] * L[i];
    }
  }
  return { colour: sharper(L, square, cover, w, h, strong), cover, w, h };
}

/** An ordinary picture, three bytes a point, as if it were a painting: for shrink(). */
export function packed(bytes) {
  const out = new Uint32Array((bytes.length / 3) * 2);
  for (let i = 0, k = 0; k < bytes.length; i += 2, k += 3) {
    const [r, g, b] = [LINEAR[bytes[k]], LINEAR[bytes[k + 1]], LINEAR[bytes[k + 2]]];
    const q = round(r * 2047) * 2 ** 21 + round(g * 2047) * 2 ** 10 + round(b * 1023);
    out[i] = min(q, 0xfffffffe); // the brightest white would be nothing
  }
  return out;
}

/** The colours go on for three pixels past the edge of the dog, so that the edge does not turn dark. */
function beyond(colour, cover, w, h) {
  let weight = cover;
  let next = []; // pixels with nothing yet, right beside the others
  const from = (k) => {
    const [x, y] = [k % w, (k / w) | 0];
    for (let j = max(y - 1, 0); j <= min(y + 1, h - 1); j++) {
      for (let i = max(x - 1, 0); i <= min(x + 1, w - 1); i++) {
        if (weight[j * w + i] < 0.02) next.push(j * w + i);
      }
    }
  };
  for (let k = 0; k < w * h; k++) if (cover[k] >= 0.02 && cover[k] < 1) from(k);
  for (let more = 0; more < 3; more++) {
    const edge = [...new Set(next)];
    const sums = new Float32Array(edge.length * 4);
    edge.forEach((k, e) => {
      const [x, y] = [k % w, (k / w) | 0];
      for (let j = max(y - 1, 0); j <= min(y + 1, h - 1); j++) {
        for (let i = max(x - 1, 0); i <= min(x + 1, w - 1); i++) {
          const o = j * w + i;
          sums[e * 4] += colour[o * 3];
          sums[e * 4 + 1] += colour[o * 3 + 1];
          sums[e * 4 + 2] += colour[o * 3 + 2];
          sums[e * 4 + 3] += weight[o];
        }
      }
    });
    weight = weight.slice();
    edge.forEach((k, e) => {
      colour.set(sums.subarray(e * 4, e * 4 + 3), k * 3);
      weight[k] = sums[e * 4 + 3];
    });
    next = [];
    edge.forEach(from);
  }
  for (let k = 0; k < w * h; k++) {
    const much = max(weight[k], 1e-4);
    for (let i = k * 3; i < k * 3 + 3; i++) colour[i] /= much;
  }
  return colour;
}

function sharper(L, square, cover, w, h, strong) {
  const out = L.slice();
  const W = w - 1; // the neighbourhoods of two by two pixels
  const M = new Float32Array(W * (h - 1));
  const R = new Float32Array(M.length);
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < h - 1; y++) {
      for (let x = 0; x < W; x++) {
        const k = (y * w + x) * 3 + c;
        const below = k + w * 3;
        const [a, b, d, e] = [L[k], L[k + 3], L[below], L[below + 3]];
        const m = (a + b + d + e) / 4;
        const small = (a * a + b * b + d * d + e * e) / 4 - m * m;
        const all = square[k] + square[k + 3] + square[below] + square[below + 3];
        const i = y * W + x;
        M[i] = m;
        R[i] = small < 1e-6 ? 0 : min(sqrt(max(all / 4 - m * m, 0) / small), 3);
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!cover[y * w + x]) continue;
        const k = (y * w + x) * 3 + c;
        const v = L[k];
        let d = 0;
        let many = 0;
        for (let j = max(y - 1, 0); j <= min(y, h - 2); j++) {
          for (let i = max(x - 1, 0); i <= min(x, W - 1); i++) {
            const o = j * W + i;
            d += M[o] - R[o] * M[o] + R[o] * v;
            many++;
          }
        }
        out[k] = min(max(v + (d / many - v) * strong, 0), 1);
      }
    }
  }
  return out;
}

// ---- few colours

/** A colour (0 to 1) in Oklab, where equal distances look equally different. */
export const lab = (r, g, b) => labOf(linear(r), linear(g), linear(b));
function labOf(r, g, b) {
  const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
/** The same, but as far from others as Numbers sees it: by light, and by hue even more. */
export const apart = (r, g, b) => {
  const [l, a, c] = lab(r, g, b);
  return [l, a * HUE, c * HUE];
};
const way = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** The n colours that stand best for all of these. Colours that are rare count more than their share. */
export function middles(rgb, n, tries = 4) {
  const cells = new Map();
  for (const c of rgb) {
    const p = lab(...c);
    const key = `${round(p[0] / 0.03)} ${round(p[1] / 0.02)} ${round(p[2] / 0.02)}`;
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { p: [0, 0, 0], c: [0, 0, 0], many: 0 }));
    cell.many++;
    for (let k = 0; k < 3; k++) {
      cell.p[k] += p[k];
      cell.c[k] += c[k];
    }
  }
  const all = [...cells.values()].filter((cell) => cell.many > 5);
  for (const cell of all) {
    cell.p = cell.p.map((v, k) => (v / cell.many) * (k ? HUE : 1));
    cell.c = cell.c.map((v) => v / cell.many);
    cell.much = sqrt(cell.many);
  }
  if (all.length <= n) return all.map((cell) => cell.c);
  const next = chance(3);
  const pick = (much) => {
    const sum = all.reduce((s, cell) => s + much(cell), 0);
    let left = next() * sum;
    return all.find((cell) => (left -= much(cell)) <= 0) ?? all[0];
  };
  let best = null;
  for (let t = 0; t < tries; t++) {
    const M = [pick((cell) => cell.much).p];
    while (M.length < n) {
      for (const cell of all) cell.far = min(...M.map((m) => way(cell.p, m))) * cell.much;
      M.push(pick((cell) => cell.far).p);
    }
    let fault = 0;
    for (let i = 0; i < 40; i++) {
      const sums = M.map(() => [0, 0, 0, 0]);
      fault = 0;
      for (const cell of all) {
        let least = Infinity;
        M.forEach((m, k) => {
          const d = way(cell.p, m);
          if (d < least) [least, cell.k] = [d, k];
        });
        fault += least * cell.much;
        const s = sums[cell.k];
        for (let k = 0; k < 3; k++) s[k] += cell.p[k] * cell.much;
        s[3] += cell.much;
      }
      sums.forEach((s, k) => {
        if (s[3]) M[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
      });
    }
    if (!best || fault < best.fault) best = { fault, k: all.map((cell) => cell.k) };
  }
  const sums = Array.from({ length: n }, () => [0, 0, 0, 0]);
  all.forEach((cell, i) => {
    const s = sums[best.k[i]];
    for (let k = 0; k < 3; k++) s[k] += cell.c[k] * cell.much;
    s[3] += cell.much;
  });
  return sums.filter((s) => s[3]).map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
}

/** The hue of a colour in degrees, and how strong it is. */
const toneOf = (colour) => {
  const [, a, b] = lab(...colour);
  return [(atan2(b, a) * 180) / PI, hypot(a, b)];
};

/** The colours of a dog, from many of its pixels, dark ones first. The tongue and the collar get theirs by right, or the
 * many hairs would take them all. collar: its colour as in the look, if it wears one. */
export function palette(rgb, collar) {
  const [own, much] = collar ? toneOf(light(collar).map(screen)) : [0, Infinity];
  const kinds = { collar: [], tongue: [], rest: [] };
  for (const c of rgb) {
    const [hue, strong] = toneOf(c);
    const off = (from) => abs(((hue - from + 540) % 360) - 180);
    if (off(own) < 14 && strong > max(much * 0.9, 0.05)) kinds.collar.push(c);
    else if (off(14) < 20 && strong > 0.06 && lab(...c)[0] > 0.5) kinds.tongue.push(c);
    else kinds.rest.push(c);
  }
  const out = [];
  if (kinds.tongue.length > 60) out.push(...middles(kinds.tongue, 3));
  if (kinds.collar.length > 60) out.push(...middles(kinds.collar, 2));
  out.push(...middles(kinds.rest, COLOURS - out.length));
  return out.sort((a, b) => lab(...a)[0] - lab(...b)[0]);
}

/** Gives every pixel the number of the nearest colour, from 1; 0 is nothing. It keeps its colour from picture to picture
 * unless it really changed. */
export class Numbers {
  constructor(colours, keep = 0.004) {
    this.colours = Float64Array.from(colours.flatMap((c) => apart(...c)));
    this.keep = keep;
    this.before = null;
  }
  picture({ colour, cover, w, h }) {
    const { colours, keep } = this;
    const before = this.before ?? new Uint8Array(w * h);
    const k = new Uint8Array(w * h);
    const byte = (i) => LINEAR[(colour[i] * 255 + 0.5) | 0];
    for (let i = 0; i < k.length; i++) {
      if (cover[i] <= 0.5) continue;
      const [l, a, b] = labOf(byte(i * 3), byte(i * 3 + 1), byte(i * 3 + 2));
      const was = before[i] - 1;
      let least = Infinity;
      let nearest = 0;
      let same = Infinity; // how far it is from the colour it had
      for (let j = 0, q = 0; q < colours.length; j++, q += 3) {
        const x = l - colours[q];
        const y = a * HUE - colours[q + 1];
        const z = b * HUE - colours[q + 2];
        const d = x * x + y * y + z * z;
        if (j === was) same = d;
        if (d < least) {
          least = d;
          nearest = j;
        }
      }
      k[i] = (same < least + keep ? was : nearest) + 1;
    }
    // no single hairs in the air
    const out = k.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!k[i]) continue;
        const near =
          (y > 0 && k[i - w] > 0) +
          (y < h - 1 && k[i + w] > 0) +
          (x > 0 && k[i - 1] > 0) +
          (x < w - 1 && k[i + 1] > 0);
        if (near <= 1) out[i] = 0;
      }
    }
    this.before = out;
    return out;
  }
}

/** Colours from 0 to 1 the way a page writes them. */
export const asText = (colours) =>
  colours.map((colour) => {
    const bytes = colour.map((v) =>
      round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    );
    return `#${bytes.join('')}`;
  });
/** And back again. */
export const fromText = (colours) =>
  colours.map((text) => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16) / 255));
