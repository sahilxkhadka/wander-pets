// Where one looks from, and where the light comes from.
import { cross, dot, sub, unit } from './maths.js';

const { PI, abs, cos, max, sin, sqrt } = Math;
const RAD = PI / 180;

/** The way to something that is az degrees round and el degrees up. */
export const at = (az, el) => [
  cos(az * RAD) * cos(el * RAD),
  sin(el * RAD),
  sin(az * RAD) * cos(el * RAD),
];

/** A camera that looks at a spot from dist centimetres away. k: points per unit; one unit is as wide as that distance.
 * cx, cy: where the spot is in the picture of W times H points. */
export function camera(az, el, dist, aim, k, W, H, cx = W / 2, cy = H / 2) {
  const f = at(az, el).map((v) => -v);
  const r = unit(cross(f, [0, 1, 0]));
  const o = aim.map((v, i) => v - f[i] * dist);
  return { o, r, u: cross(r, f), f, k, cx, cy, W, H };
}

/** Where a point is in the picture of a camera, and how far away. */
export function see(c, p) {
  const d = sub(p, c.o);
  const z = dot(d, c.f);
  const k = c.k / z;
  return [c.cx + dot(d, c.r) * k, c.cy - dot(d, c.u) * k, z];
}

const SUN = [32, 46];
const RIM = [-118, 32];

/** Directions all round, and how much light comes from each: a sky that is brightest around the lamp, which makes soft
 * shadows. top, side, low: its colours above, at the horizon and from the ground; toward: where the lamp is. */
export function dome(n = 48, { top, side, low, toward } = {}) {
  top ??= [0.95, 1.03, 1.2];
  side ??= [0.66, 0.68, 0.74];
  low ??= [0.36, 0.32, 0.28];
  const to = at(...(toward ?? SUN));
  const [key, warm] = [1.9, [1.06, 1, 0.93]];
  const D = new Float32Array(n * 3);
  const S = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const a = PI * (1 + sqrt(5)) * (i + 0.5);
    const r = sqrt(1 - y * y);
    const d = [r * cos(a), y, r * sin(a)];
    const t = abs(y) ** 0.8;
    const lamp = max(dot(d, to), 0) ** 3;
    for (let k = 0; k < 3; k++) {
      const sky = y > 0 ? side[k] * (1 - t) + top[k] * t : side[k] * (1 - t) * 0.8 + low[k] * t;
      D[i * 3 + k] = d[k];
      S[i * 3 + k] = ((sky + key * warm[k] * lamp) * 2.1) / n;
    }
  }
  return { n, D, S };
}

/** The lamp, a second one from behind, and how they are seen. */
export const LIGHT = {
  sun: at(...SUN),
  sunc: [1.25, 1.2, 1.1],
  rim: at(...RIM),
  rimc: [0.8, 0.85, 1],
  expose: 1.3, // how bright the picture is
  wrap: 0.3, // how far light goes round the body
  gloss: 0.22, // the shine of the lamp on the hair, and of the sky
  sheen: 0.3,
  deep: 0.45, // how much light there is between the hairs, and on the skin below them
  shade: 0.72, // how dark a shadow is
  skin: 0.45,
  smap: 768, // points of the shadow, and how much of the world is in it: around the middle, in centimetres
  mid: [0, 35, 0],
  half: 75,
  bias: 0.35,
  fade: 0.55, // how fast light fades on its way through the hair
};
