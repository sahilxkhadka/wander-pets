// Reads the open dog model (dm_control, Apache License 2.0, see model/LICENSE), and what is the same for all dogs made
// of it: which points are neighbours, what belongs to which bone, and where head, legs and ears are.
// Centimetres; x forward, y up, z to the dog's right.
import { BONES } from '../moves/index.js';
import { clip, dot, long, ss, sub, unit } from './maths.js';

const { abs, floor, hypot, max, min, round, sign, sqrt } = Math;

/** Its points, faces, how much each bone carries of each point, and where the bones are. */
function read(bytes) {
  const { buffer: b } = new Uint8Array(bytes); // begins at 0, also if they were a part of something larger
  const [nv, nt, nf, nb] = new Int32Array(b, 0, 4);
  let at = 16;
  const take = (Kind, count) => {
    const out = new Kind(b, at, count);
    at += count * 4;
    return out;
  };
  const points = take(Float32Array, nv * 3);
  at += nt * 8;
  const faces = take(Int32Array, nf * 3);
  const bones = [];
  for (let k = 0; k < nb; k++) {
    const name = String.fromCharCode(...new Uint8Array(b, at, 40)).split('\0')[0];
    at += 40;
    const [x, y, z] = take(Float32Array, 7);
    const [count] = take(Int32Array, 1);
    bones.push({
      name,
      at: [x * 100, z * 100, -y * 100],
      points: take(Int32Array, count),
      much: take(Float32Array, count),
    });
  }
  return join(points, faces, bones);
}

/** The nearest whole number; a half goes to the even one, so that the points come in the same order as in numpy. */
const even = (v) => {
  const r = round(v);
  return abs(v % 1) === 0.5 && r % 2 ? r - 1 : r;
};
/** Joins its seams: points at the same place become one. */
function join(points, faces, bones) {
  const nv = points.length / 3;
  const whole = Array.from(points, (v) => even(Math.fround(v * 1e5)));
  const by = (a, b) =>
    whole[a * 3] - whole[b * 3] ||
    whole[a * 3 + 1] - whole[b * 3 + 1] ||
    whole[a * 3 + 2] - whole[b * 3 + 2];
  const order = Array.from({ length: nv }, (_, i) => i).sort((a, b) => by(a, b) || a - b);
  const now = new Int32Array(nv);
  const first = [];
  order.forEach((i, k) => {
    if (!k || by(order[k - 1], i)) first.push(i);
    now[i] = first.length - 1;
  });
  const n = first.length;
  const V = new Float64Array(n * 3);
  first.forEach((i, k) => {
    V[k * 3] = points[i * 3] * 100;
    V[k * 3 + 1] = points[i * 3 + 2] * 100;
    V[k * 3 + 2] = -points[i * 3 + 1] * 100;
  });
  const F = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [now[faces[i]], now[faces[i + 1]], now[faces[i + 2]]];
    if (a !== b && b !== c && a !== c) F.push(a, b, c);
  }
  const kept = new Map(first.map((i, k) => [i, k]));
  const all = new Float64Array(n);
  const W = {};
  for (const bone of bones) {
    const w = (W[bone.name] = new Float64Array(n));
    bone.points.forEach((i, k) => {
      if (kept.has(i)) w[kept.get(i)] = bone.much[k];
    });
    for (let i = 0; i < n; i++) all[i] += w[i];
  }
  for (const w of Object.values(W)) for (let i = 0; i < n; i++) w[i] /= all[i];
  return {
    n,
    V,
    F: Int32Array.from(F),
    W,
    at: Object.fromEntries(bones.map((b) => [b.name, b.at])),
  };
}

/** The neighbours of every point: those of point i are to[start[i]] up to to[start[i + 1]]. */
function neighbours(n, F) {
  const near = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < F.length; i += 3) {
    const [a, b, c] = [F[i], F[i + 1], F[i + 2]];
    near[a].add(b).add(c);
    near[b].add(a).add(c);
    near[c].add(a).add(b);
  }
  const start = new Int32Array(n + 1);
  near.forEach((s, i) => {
    start[i + 1] = start[i] + s.size;
  });
  return { start, to: Int32Array.from(near.flatMap((s) => [...s].sort((a, b) => a - b))) };
}

/** The way up from the skin at every point. */
export function normals(V, F, out = new Float64Array(V.length)) {
  out.fill(0);
  for (let i = 0; i < F.length; i += 3) {
    const [a, b, c] = [F[i] * 3, F[i + 1] * 3, F[i + 2] * 3];
    const [ux, uy, uz] = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]];
    const [vx, vy, vz] = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [a, b, c]) {
      out[k] += x;
      out[k + 1] += y;
      out[k + 2] += z;
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    const q = 1 / (hypot(out[i], out[i + 1], out[i + 2]) + 1e-12);
    out[i] *= q;
    out[i + 1] *= q;
    out[i + 2] *= q;
  }
  return out;
}

// ---- which bone of the skeleton that moves the dogs carries what

const PAIR = {
  upper_leg: 'hUp',
  lower_leg: 'hLow',
  foot: 'hMeta',
  toe: 'hPaw',
  scapula: 'fSc',
  upper_arm: 'fUp',
  lower_arm: 'fLow',
  hand: 'fMeta',
  finger: 'fPaw',
};
const NECK = {
  C_7: { chest: 0.8, neck: 0.2 },
  C_6: { chest: 0.45, neck: 0.55 },
  C_5: { chest: 0.12, neck: 0.88 },
  C_4: { neck: 0.62, neck2: 0.38 },
  C_3: { neck: 0.2, neck2: 0.8 },
  C_2: { neck2: 0.88, head: 0.12 },
  C_1: { neck2: 0.35, head: 0.65 },
};
export const LIMBS = PAIR;

function weights({ n, V, W: w }) {
  const W = Object.fromEntries(BONES.map((bone) => [bone, new Float64Array(n)]));
  const give = (bone, from, much) => {
    const to = W[bone];
    for (let i = 0; i < n; i++) to[i] += from[i] * (typeof much === 'number' ? much : much(i));
  };
  for (const [a, b] of Object.entries(PAIR)) for (const s of 'RL') give(b + s, w[`${a}_${s}`], 1);
  // the back bends evenly along its length instead of in two places
  const back = (i) => ss(-13, -27, V[i * 3]);
  const front = (i) => ss(-13, 1, V[i * 3]);
  for (const part of ['torso', 'pelvis', ...[1, 2, 3, 4, 5, 6, 7].map((i) => `L_${i}`)]) {
    give('pelvis', w[part], back);
    give('chest', w[part], front);
    give('spine', w[part], (i) => 1 - back(i) - front(i));
  }
  // and so does the neck
  for (const [part, share] of Object.entries(NECK)) {
    for (const [bone, much] of Object.entries(share)) give(bone, w[part], much);
  }
  give('head', w.skull, 1);
  give('jaw', w.jaw, 1);
  for (let i = 1; i < 22; i++) {
    const t = ((i - 1) / 21) * 6 - 0.5; // the tail
    const a = clip(floor(t), 0, 5);
    const f = clip(t - a);
    give(`tail${a}`, w[`Ca_${i}`], 1 - f);
    give(`tail${min(a + 1, 5)}`, w[`Ca_${i}`], f);
  }
  for (let i = 0; i < n; i++) {
    let all = 0;
    for (const bone of BONES) all += W[bone][i];
    for (const bone of BONES) W[bone][i] /= all;
  }
  return W;
}

/** An ear of the model: how far along every point is, from the skull (0) to the tip (1), and how much it is ear. */
function ear({ n, V, near }, side) {
  const at = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
  let tip = -1;
  for (let i = 0; i < n; i++) {
    if (sign(V[i * 3 + 2]) === side && (tip < 0 || V[i * 3 + 1] > V[tip * 3 + 1])) tip = i;
  }
  const FAR = 11.4; // so far along the skin does an ear reach from its tip
  const far = new Float64Array(n).fill(Infinity);
  far[tip] = 0;
  for (let edge = [tip]; edge.length;) {
    const next = new Set();
    for (const i of edge) {
      for (let k = near.start[i]; k < near.start[i + 1]; k++) {
        const j = near.to[k];
        const way = far[i] + long(sub(at(i), at(j)));
        if (way < far[j] && way < FAR) {
          far[j] = way;
          next.add(j);
        }
      }
    }
    edge = [...next];
  }
  const foot = [29.3, 72.4, 6 * side];
  const way = sub(at(tip), foot);
  const reach = long(way);
  const T = new Float64Array(n).fill(-9);
  const W = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (sign(V[i * 3 + 2]) !== side) continue;
    T[i] = dot(sub(at(i), foot), way) / reach ** 2;
    W[i] = ss(FAR, 8.2, far[i]);
  }
  return { T, W, foot, way: unit(way), long: reach };
}

/** Where things are on the head: hx is 0 at the back of the skull and 20 at the nose; hy is 0 at the height of the lips, 8
 * at the eyes and 11 at the crown. */
export const HEAD = [26.9, 63.4, 0];

/** The model, ready to become a dog. */
export function modelOf(bytes) {
  const m = read(bytes);
  const { n, V, F, W: w } = m;
  m.near = neighbours(n, F);
  m.bones = weights(m);
  const ears = (m.ears = { R: ear(m, 1), L: ear(m, -1) });
  const N = (m.N = normals(V, F));
  const each = (f) => Float64Array.from({ length: n }, (_, i) => f(i));
  /** How much of a point belongs to these bones, on both sides. */
  const part = (...names) => {
    const all = names.flatMap((name) => (m.bones[name] ? [name] : [`${name}R`, `${name}L`]));
    return each((i) => all.reduce((s, bone) => s + m.bones[bone][i], 0));
  };
  const parts = new Map();
  m.part = (name) => {
    if (!parts.has(name)) parts.set(name, part(name));
    return parts.get(name);
  };
  const [x, y, z] = [0, 1, 2].map((k) => (i) => V[i * 3 + k]);
  const hx = (m.hx = each((i) => x(i) - HEAD[0]));
  const hy = (m.hy = each((i) => y(i) - HEAD[1]));
  const hz = (m.hz = each((i) => z(i) - HEAD[2]));
  const eart = (m.eart = each((i) => (z(i) > 0 ? ears.R.T[i] : ears.L.T[i])));
  const ear_ = (m.ear = each((i) => ears.R.W[i] + ears.L.W[i]));
  m.jaw = w.jaw;
  m.onhead = each((i) => clip(w.skull[i] + w.jaw[i] + w.C_1[i]));
  /** How far from an eye. */
  m.eye = each((i) => {
    const flat = hypot(x(i) - 37, (y(i) - 70.7) * 1.15);
    return sqrt(flat ** 2 + ((abs(z(i)) - 3.05) * 0.8) ** 2);
  });
  const jaw = m.part('jaw');
  const head = m.part('head');
  m.head = each((i) => clip(head[i] + jaw[i]) * (1 - ear_[i]));
  m.neck = each((i) => clip(m.part('neck')[i] + m.part('neck2')[i]));
  m.trunk = part('pelvis', 'spine', 'chest', 'fSc');
  m.tail = part('tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5');
  m.fore = part('fUp', 'fLow', 'fMeta', 'fPaw');
  m.hind = part('hUp', 'hLow', 'hMeta', 'hPaw');
  // the thick fur of the cheeks
  m.ruff = each(
    (i) =>
      m.head[i] *
      ss(8.5, 4.5, hx[i]) *
      ss(-3, 0, hx[i]) *
      ss(9, 5.5, hy[i]) *
      ss(2.4, 4, abs(hz[i])),
  );
  m.tailt = each((i) => {
    let t = 0;
    for (let k = 1; k < 22; k++) t += (w[`Ca_${k}`][i] * (k - 1)) / 20;
    return m.tail[i] > 0.05 ? clip(t / max(m.tail[i], 1e-6)) : 0;
  });
  // the bare tip of the nose
  m.nose = each(
    (i) =>
      ss(44.75, 45.25, x(i)) *
      ss(65.35, 65.75, y(i) - 0.12 * (x(i) - 45)) *
      m.onhead[i] *
      (1 - w.jaw[i]),
  );
  // the inside of the ears
  m.earin = each((i) => {
    let much = 0;
    for (const [s, k] of [
      ['R', 1],
      ['L', -1],
    ]) {
      const open = unit([0.86, 0, 0.5 * k]);
      const facing = N[i * 3] * open[0] + N[i * 3 + 2] * open[2];
      much += ears[s].W[i] * ss(-0.05, 0.35, facing) * ss(-0.25, 0, eart[i]);
    }
    return much;
  });
  return m;
}

/** Every point moves toward the middle of its neighbours, `times` times. x: one number for a point, or three; keep: 1 where
 * it must not move. */
export function soften({ n, near: { start, to } }, x, times, keep = null) {
  const many = x.length / n;
  let now = Float64Array.from(x);
  let next = new Float64Array(x.length);
  for (let t = 0; t < times; t++) {
    for (let i = 0; i < n; i++) {
      const by = keep ? 0.5 * (1 - keep[i]) : 0.5;
      const count = start[i + 1] - start[i];
      for (let d = 0; d < many; d++) {
        let sum = 0;
        for (let k = start[i]; k < start[i + 1]; k++) sum += now[to[k] * many + d];
        const was = now[i * many + d];
        next[i * many + d] = was + (sum / count - was) * by;
      }
    }
    [now, next] = [next, now];
  }
  return now;
}
