// The two things a dog gets, a biscuit and a bowl of water. Both are lists of what Mesh.add() takes.
import { add, clip, lerp, light, ss, times, turn, unit } from './maths.js';
import { ball, grid } from './mesh.js';
import { normals } from './model.js';

const { PI, abs, atan2, cos, exp, hypot, sign, sin } = Math;

/** A shape turned on a potter's wheel. profile: how wide it is at which height. */
function pot(profile, turns = 64) {
  const points = profile.flatMap(([r, y]) =>
    Array.from({ length: turns }, (_, i) => {
      const a = (i / turns) * 2 * PI;
      return [r * cos(a), y, r * sin(a)];
    }),
  );
  return { points, faces: grid(profile.length, turns, true) };
}
/** Which way a shape looks at each of its points, away from this place. */
function outward({ points, faces }, from) {
  const N = normals(Float32Array.from(points.flat()), faces, new Float32Array(points.length * 3));
  return points.map((p, i) => {
    const n = [...N.subarray(i * 3, i * 3 + 3)];
    const side = n[0] * (p[0] - from[0]) + n[1] * (p[1] - from[1]) + n[2] * (p[2] - from[2]);
    return times(n, sign(side));
  });
}

// How wide the bowl is and how high, from the bottom inside over the rim to the ground outside.
const BOWL = [
  ...[[9.9, 0], [9.9, 0.25], [9.6, 1], [9.3, 2], [9.12, 3.4]], // prettier-ignore
  ...[[8.95, 4.4], [8.8, 4.72], [8.4, 4.75], [8.15, 4.4], [7.7, 2.6]], // prettier-ignore
];

/** A steel bowl with water. size: 1 when it is all there; lap: how much the water moves; t: the time in seconds. */
export function bowl(where, size, lap = 0, t = 0) {
  const steel = pot(BOWL);
  const up = outward(steel, [0, 2, 0]);
  // what the steel mirrors: the sky above, the ground below, and a dark line between them
  const colours = steel.points.map(([x, y, z], i) => {
    const high = up[i][1] + (y - 2.4) * 0.16 * (hypot(x, z) > 8.6 ? 1 : 0);
    const streak = exp(-(((atan2(z, x) - 1.9) / 0.16) ** 2));
    const grey = lerp(0.1, 0.36, ss(-0.1, 0.5, high)) + 0.14 * ss(-0.15, -0.6, high) + 0.3 * streak;
    return times([1, 1.01, 1.03], clip(grey, 0, 0.95));
  });
  const wave = (r) => (r > 0.3 ? lap * 0.11 * cos(r * 2.6 - t * 13) * exp(-r * 0.16) : 0);
  const rings = Array.from({ length: 16 }, (_, i) => 7.95 * (1 - i / 15));
  const water = pot(
    rings.map((r) => [r, 3.7 + wave(r)]),
    48,
  );
  const there = (p) => add(where, p, size);
  return [
    [steel.points.map(there), steel.faces, up, colours, 0.35, 60],
    [
      ...[water.points.map(there), water.faces, outward(water, [0, -99, 0])],
      ...[water.points.map(() => [0.1, 0.155, 0.175]), 0.75, 90],
    ],
  ];
}

const CRUMB = ball(14, 22);
const BAKED = light('#ce9b5f');

/** A biscuit in the shape of a bone: four balls at the ends and a bar between them. R: how it is turned. */
export function biscuit(where, R, size = 0.62) {
  const parts = [-2.5, 2.5].flatMap((x) => [0.85, -0.85].map((y) => [x, y, 1.12, 1.05]));
  return [...parts, [0, 0, 3.2, 0.95]].map(([x, y, wide, high]) => {
    const flat = wide > 2 ? [0.7, 0.8, 0.8] : [1, 1, 0.8];
    const [points, up, colours] = [[], [], []];
    for (const [b, a, c] of CRUMB.P) {
      const p = [a, b, c].map((v, k) => sign(v) * abs(v) ** flat[k]);
      const at = [p[0] * wide + x, p[1] * high + y, p[2] * 0.6];
      const n = unit([a / wide, b / high, c / 0.6]);
      const crumbs = 0.82 + 0.18 * sin(at[0] * 5.1 + at[1] * 3.7) * sin(at[1] * 6.3 - at[0] * 2.2);
      points.push(add(where, turn(R, at), size));
      up.push(turn(R, n));
      // darker around the edge, where it was baked
      colours.push(
        [0, 1, 2].map((k) => crumbs * BAKED[k] * lerp([0.6, 0.55, 0.5][k], 1, abs(n[2]))),
      );
    }
    return [points, CRUMB.F, up, colours, 0, 1];
  });
}
