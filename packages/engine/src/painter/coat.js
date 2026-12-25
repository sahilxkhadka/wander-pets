// The coat: which way the hair lies, how long it is, and the colour of every single hair.
import { add, chance, clip, dot, lerp, light, mix, ss, sub, times, unit } from './maths.js';
import { soften } from './model.js';

const { abs, floor, max, min, sign } = Math;

// ---- patches: noise that is the same everywhere for the same place

const SIDE = 64;
let field;
/** A cube of chance. It is always the same, and the same as in the films: numbers of PCG64, as numpy makes them. */
function cube() {
  const BITS = (1n << 128n) - 1n;
  let state = 142231634183583599241308901332361415022n;
  field = new Float32Array(SIDE ** 3);
  for (let i = 0; i < field.length; i++) {
    state =
      (state * 47026247687942121848144207491837523525n + 7937318808080196428804369945471644491n) &
      BITS;
    const by = state >> 122n;
    const x = (state >> 64n) ^ (state & 0xffffffffffffffffn);
    const out = ((x >> by) | (x << (64n - by))) & 0xffffffffffffffffn;
    field[i] = Math.fround(Number(out >> 11n) / 2 ** 53) * 2 - 1;
  }
  return field;
}
/** From -1 to 1, softly from place to place. seed: another pattern. */
export function noise(x, y, z, seed = 0) {
  const far = seed * 17.31;
  const [X, Y, Z] = [x + far, y + far, z + far];
  const [i, j, k] = [floor(X), floor(Y), floor(Z)];
  let [u, v, w] = [X - i, Y - j, Z - k];
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const M = SIDE - 1;
  const a = (i & M) * SIDE * SIDE;
  const b = ((i + 1) & M) * SIDE * SIDE;
  const c = (j & M) * SIDE;
  const d = ((j + 1) & M) * SIDE;
  const e = k & M;
  const f = (k + 1) & M;
  const G = field ?? cube();
  const near = lerp(lerp(G[a + c + e], G[b + c + e], u), lerp(G[a + d + e], G[b + d + e], u), v);
  const next = lerp(lerp(G[a + c + f], G[b + c + f], u), lerp(G[a + d + f], G[b + d + f], u), v);
  return lerp(near, next, w);
}
/** Larger and smaller patches together. */
export const patches = (x, y, z, seed = 0) =>
  noise(x, y, z, seed) * 0.55 +
  noise(x * 2.1, y * 2.1, z * 2.1, seed + 1) * 0.3 +
  noise(x * 4.3, y * 4.3, z * 4.3, seed + 2) * 0.15;

// ---- what a rule about the coat may ask of a place on the skin

const FEATURES = 'hx hy head neck trunk tail fore hind jaw ear eart tailt eye nose earin'.split(
  ' ',
);

/** Tells where on the dog a place is. The answer is always the same object, so take from it what you need at once:
 * p, x, y, z: the place on the model (z without its side), side; nx, ny, nz: where the skin looks to;
 * hx, hy, hz: the place on the head, see HEAD in model.js; n1, n2, n3: large, middle and small patches;
 * head, neck, trunk, tail, fore, hind, jaw, ear, nose: from 0 to 1, how much it belongs to that part;
 * eart, tailt: how far along ear and tail; earin: how much inside the ear; eye: how far from an eye;
 * w(bone, ...): how much it belongs to these bones. */
export function placesOn(model) {
  const { V, N, F } = model;
  const q = { p: [0, 0, 0] };
  let from; // three points of the skin and how much each of them counts
  const get = (values) => {
    const { a, b, c, ka, kb, kc } = from;
    return ka === 1 ? values[a] : values[a] * ka + values[b] * kb + values[c] * kc;
  };
  const get3 = (values, k) => {
    const { a, b, c, ka, kb, kc } = from;
    return values[a * 3 + k] * ka + values[b * 3 + k] * kb + values[c * 3 + k] * kc;
  };
  q.w = (...bones) => {
    let much = 0;
    for (const bone of bones) much += get(model.part(bone));
    return much;
  };
  const tell = () => {
    const { p } = q;
    for (let k = 0; k < 3; k++) p[k] = get3(V, k);
    [q.x, q.y] = p;
    q.z = abs(p[2]);
    q.side = sign(p[2]);
    q.nx = get3(N, 0);
    q.ny = get3(N, 1);
    q.nz = get3(N, 2) * q.side;
    q.hz = abs(get(model.hz));
    for (const name of FEATURES) q[name] = get(model[name]);
    q.n1 = noise(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 1);
    q.n2 = noise(p[0] * 0.9, p[1] * 0.9, p[2] * 0.9, 2);
    q.n3 = noise(p[0] * 2.6, p[1] * 2.6, p[2] * 2.6, 3);
    return q;
  };
  return {
    /** One of the points of the skin. */
    point(i) {
      from = { a: i, b: i, c: i, ka: 1, kb: 0, kc: 0 };
      return tell();
    },
    /** A place on a face. */
    face(f, u, w) {
      from = { a: F[f * 3], b: F[f * 3 + 1], c: F[f * 3 + 2], ka: 1 - u - w, kb: u, kc: w };
      return tell();
    },
    get,
    get3: (values) => [get3(values, 0), get3(values, 1), get3(values, 2)],
  };
}

// ---- which way it lies

export function comb(model, body) {
  const { n, hy, bones: W, ears } = model;
  const { V, J, N } = body;
  const D = new Float64Array(n * 3);
  const back = [-1, 0, 0];
  const down = [0, -1, 0];
  const seg = (from, to) => unit(sub(to, from));
  const sum = (...parts) => parts.reduce((s, [v, k]) => add(s, v, k), [0, 0, 0]);
  const give = (much, way) => {
    for (let i = 0; i < n; i++) {
      if (!much[i]) continue;
      const d = typeof way === 'function' ? way(i) : way;
      for (let k = 0; k < 3; k++) D[i * 3 + k] += much[i] * d[k];
    }
  };
  const at = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
  give(model.head, (i) =>
    unit(sum([unit(sub(at(i), body.nose)), 1], [back, 0.35], [down, 0.25 * ss(6, 1, hy[i])])),
  );
  const nape = seg(J.head, add(J.chest, [4, 0, 0]));
  give(W.neck2, sum([nape, 0.8], [down, 0.3]));
  give(W.neck, sum([nape, 0.8], [down, 0.45]));
  give(W.chest, sum([back, 0.8], [down, 0.5]));
  give(W.spine, sum([back, 1], [down, 0.28]));
  give(W.pelvis, sum([back, 0.9], [down, 0.45]));
  for (const s of 'RL') {
    const q = (bone) => [J[bone][0], J[bone][1], J[bone][2] * (s === 'R' ? 1 : -1)];
    give(W[`fSc${s}`], sum([back, 0.7], [down, 0.7]));
    give(W[`fUp${s}`], sum([seg(q('fUp'), q('fLow')), 0.7], [back, 0.45], [down, 0.2]));
    give(W[`fLow${s}`], sum([seg(q('fLow'), q('fMeta')), 1], [back, 0.22]));
    give(W[`fMeta${s}`], sum([seg(q('fMeta'), q('fPaw')), 1], [back, 0.05]));
    give(W[`fPaw${s}`], [0.8, -0.6, 0]);
    give(W[`hUp${s}`], sum([down, 0.8], [back, 0.55]));
    give(W[`hLow${s}`], sum([seg(q('hLow'), q('hMeta')), 1], [down, 0.3]));
    give(W[`hMeta${s}`], sum([seg(q('hMeta'), q('hPaw')), 1], [back, 0.12]));
    give(W[`hPaw${s}`], [0.8, -0.6, 0]);
    const { T } = body.ears[s];
    give(ears[s].W, (i) => times(T[floor(clip(ears[s].T[i]) * (T.length - 1))], 3));
  }
  for (let i = 0; i < 6; i++) give(W[`tail${i}`], seg(J[`tail${i}`], J[`tail${i + 1}`]));
  const flat = (D) => {
    for (let i = 0; i < n; i++) {
      const d = [D[i * 3], D[i * 3 + 1], D[i * 3 + 2]];
      const up = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
      D.set(unit(add(d, up, -dot(d, up))), i * 3);
    }
    return D;
  };
  let out = flat(D);
  for (let i = 0; i < 5; i++) out = flat(soften(model, out, 2));
  return out;
}

// ---- every hair

/** How the hair lies. lift: how far it stands up, brush: how much more on the tail, ruff: and on the cheeks; side: how
 * untidy it is; bend, droop, curl; clump: how much tufts hold together, tuft: how large they are; wide: how thick a hair
 * is; shine. */
const HAIR = {
  ...{ brush: 0.5, ruff: 0, lift: 0.5, side: 0.13, bend: 0.75, droop: 0.05, curl: 0.05 },
  ...{ clump: 0.35, tuft: 1, wide: 0.9, shine: 1 },
};
/** So many numbers of four bytes has a hair in fur.c. */
export const HAIR_SIZE = 21;

/** All hairs of a dog, written into the memory of the painter: ints and floats are the same bytes, HAIR_SIZE for a hair. */
export function grow(model, body, look, count, ints, floats) {
  const { n, F, head, ear, nose, eye, ruff, tail } = model;
  const { V, S } = body;
  const s = S.size;
  const on = placesOn(model);
  const next = chance(5);
  const { get } = on;
  // short around the eyes and at the lips
  const long = Float64Array.from({ length: n }, (_, i) => {
    const bare = (1 - nose[i]) * body.hairy[i] * ss(1, 1.75, eye[i]) * (1 - 0.75 * body.lips[i]);
    return look.long(on.point(i)) * s * bare;
  });
  const paws = [model.part('fPaw'), model.part('hPaw')];
  const dense = long.map(
    (l, i) => (l > 0.05) * (1 + 1.6 * head[i] + 1.2 * ear[i] + 0.8 * (paws[0][i] + paws[1][i])),
  );
  // evenly over the skin, more of them where it is dense
  const faces = F.length / 3;
  const sums = new Float64Array(faces);
  let all = 0;
  for (let f = 0; f < faces; f++) {
    const [a, b, c] = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]];
    const [ux, uy, uz] = [0, 1, 2].map((k) => V[b * 3 + k] - V[a * 3 + k]);
    const [vx, vy, vz] = [0, 1, 2].map((k) => V[c * 3 + k] - V[a * 3 + k]);
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    all += (area * (dense[a] + dense[b] + dense[c])) / 3;
    sums[f] = all;
  }
  const c = { ...HAIR, ...look.hair };
  const rim = light(look.rim);
  const band = body.band && {
    ...body.band,
    mine: Float64Array.from({ length: n }, (_, i) => model.neck[i] + head[i] + model.trunk[i]),
  };
  const at = new Float64Array(count * 3);
  const full = new Float64Array(count);
  const leaders = [];
  let f = 0;
  for (let i = 0; i < count; i++) {
    const want = ((i + next()) / count) * all;
    while (f < faces - 1 && sums[f] < want) f++;
    let [u, w] = [next(), next()];
    if (u + w > 1) [u, w] = [1 - u, 1 - w];
    const q = on.face(f, u, w);
    const place = on.get3(V);
    at.set(place, i * 3);
    const h = i * HAIR_SIZE;
    const rel = get(long);
    full[i] = rel;
    ints[h] = f;
    floats[h + 1] = u;
    floats[h + 2] = w;
    const size = rel * clip(1 + next.around(0.16), 0.55, 1.5);
    let length = max(size * (next() < 0.25 ? 0.62 : 1), 0.12);
    const up = c.lift * (1 + next.around(0.25)) * (1 + c.brush * get(tail) + c.ruff * get(ruff));
    floats[h + 4] = clip(up, 0.05, 1.4);
    const [px, py, pz] = q.p;
    floats[h + 5] = next.around(c.side) + noise(px * 0.55, py * 0.55, pz * 0.55, 7) * c.side * 1.6;
    floats[h + 6] = c.bend * clip(1 + next.around(0.2), 0, 1.3);
    floats[h + 7] = (c.droop * rel) / 3;
    floats[h + 8] = c.curl * abs(1 + next.around(0.6));
    floats[h + 9] = next();
    floats[h + 10] = c.wide * (0.7 + 0.45 * next());
    const { root, tip, band: where } = look.colour(q);
    const lip = get(body.lips) * 0.85;
    const [a, b] = lip > 0 ? [mix(root, rim, lip), mix(tip, rim, lip)] : [root, tip];
    for (let k = 0; k < 3; k++) {
      floats[h + 13 + k] = max(a[k], 0);
      floats[h + 16 + k] = max(b[k], 0);
    }
    floats[h + 19] = where;
    floats[h + 20] = c.shine * (0.6 + 0.7 * next());
    if (band) {
      // hair ends at the collar; a little of it hangs over the edge, or more (over: how much of the collar it hides)
      const e = sub(place, band.mid);
      const d = dot(e, band.up) - band.high / 2;
      const loose = 0.35 + 0.5 * abs(next.around()) + 2.2 * (look.over ?? 0) * (0.4 + 0.8 * next());
      if (d > -band.high - 0.1 * s && Math.hypot(...e) < 16 * s) {
        const mine = band.mine;
        if ((mine[F[f * 3]] + mine[F[f * 3 + 1]] + mine[F[f * 3 + 2]]) / 3 > 0.5) {
          const way = max(-dot(on.get3(body.comb), band.up), 0.25);
          length = min(length, d < 0 ? 0.15 : max(d / way + loose * s, 0.15));
        }
      }
    }
    floats[h + 3] = length;
    if (next() < clip(0.05 / c.tuft)) leaders.push(i);
  }
  // tufts: some hairs lead, the others lean toward the nearest of them
  const nearest = nearestOf(at, leaders);
  const leads = new Set(leaders);
  for (let i = 0; i < count; i++) {
    const h = i * HAIR_SIZE;
    ints[h + 11] = nearest(i);
    const much = clip(1 + next.around(0.3), 0, 1.6) * clip(full[i] / 1.5, 0.25, 1);
    floats[h + 12] = leads.has(i) ? 0 : c.clump * much;
  }
  return long;
}

/** Finds the nearest of some points, in a grid of cells. */
function nearestOf(at, some) {
  const CELL = 2.5;
  const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
  const cell = (i) => [0, 1, 2].map((k) => floor(at[i * 3 + k] / CELL));
  const cells = new Map();
  for (const i of some) {
    const k = key(...cell(i));
    if (cells.has(k)) cells.get(k).push(i);
    else cells.set(k, [i]);
  }
  return (i) => {
    const [x, y, z] = cell(i);
    const [px, py, pz] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    let best = some[0];
    let least = Infinity;
    for (let r = 0; r < 12 && least > ((r - 1) * CELL) ** 2; r++) {
      for (let a = -r; a <= r; a++) {
        for (let b = -r; b <= r; b++) {
          const edge = max(abs(a), abs(b)) === r;
          for (let c = -r; c <= r; c += edge ? 1 : 2 * r) {
            const list = cells.get(key(x + a, y + b, z + c));
            if (!list) continue;
            for (const j of list) {
              const d =
                (at[j * 3] - px) ** 2 + (at[j * 3 + 1] - py) ** 2 + (at[j * 3 + 2] - pz) ** 2;
              if (d < least) [least, best] = [d, j];
            }
          }
        }
      }
    }
    return best;
  };
}
