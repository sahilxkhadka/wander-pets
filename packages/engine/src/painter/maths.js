// Small sums. Points, directions and colours are arrays of three numbers; a turn is a matrix of nine, row by row.
const { cos, sin, exp, sqrt, floor } = Math;

export const clip = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** From 0 at a to 1 at b, with a soft start and end. b may be the smaller one. */
export const ss = (a, b, x) => {
  const t = clip((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 at this place, and less and less around it. */
export const bump = (x, at, wide) => exp(-(((x - at) / wide) ** 2));

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix = (a, b, t) => [
  a[0] * (1 - t) + b[0] * t,
  a[1] * (1 - t) + b[1] * t,
  a[2] * (1 - t) + b[2] * t,
];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const long = (a) => sqrt(dot(a, a));
export const unit = (a) => times(a, 1 / (long(a) + 1e-12));

export const EYE3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const diag = (x, y, z) => [x, 0, 0, 0, y, 0, 0, 0, z];
/** A turn around an axis. */
export function rot(axis, a) {
  const [x, y, z] = unit(axis);
  const c = cos(a);
  const s = sin(a);
  const C = 1 - c;
  return [
    ...[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
    ...[y * x * C + z * s, c + y * y * C, y * z * C - x * s],
    ...[z * x * C - y * s, z * y * C + x * s, c + z * z * C],
  ];
}
export const turn = (m, v) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
/** First b, then a. */
export function after(a, b) {
  const out = [];
  for (let i = 0; i < 9; i += 3) {
    for (let j = 0; j < 3; j++) out.push(a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6]);
  }
  return out;
}
/** Makes things `wide` times as large, but `along` times in the direction of an axis. */
export function stretch(wide, along, axis) {
  const out = diag(wide, wide, wide);
  for (let i = 0; i < 9; i++) out[i] += (along - wide) * axis[floor(i / 3)] * axis[i % 3];
  return out;
}

/** The height of a line of points [x, y] at x. */
export function line(points, x) {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < x) i++;
  const [a, b] = [points[i - 1], points[i]];
  return lerp(a[1], b[1], clip((x - a[0]) / (b[0] - a[0])));
}

/** A colour like '#9b6437' as amounts of light. */
export const light = (hex) =>
  [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });

/** Chance that is the same every time, from 0 to 1. */
export function chance(seed) {
  let a = seed | 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Around 0, mostly not further than `far`. */
  next.around = (far = 1) => sqrt(-2 * Math.log(1 - next())) * cos(2 * Math.PI * next()) * far;
  return next;
}
