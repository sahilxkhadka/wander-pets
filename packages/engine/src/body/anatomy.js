// Turns a dog's proportions into a skeleton and a set of blended volumes. Centimetres; +x forward, +y up, +z the dog's right.
import {
  clamp,
  lerp,
  ss,
  len,
  add,
  sub,
  norm,
  cross,
  dot,
  turn,
  mix3,
  smin,
  xloft,
  loft,
  ell,
  scaled,
  blend,
} from './shape.js';
const { abs, sin, cos, sqrt, max, min } = Math;

export const PARENT = {
  spine: 'pelvis',
  chest: 'spine',
  neck: 'chest',
  neck2: 'neck',
  head: 'neck2',
  jaw: 'head',
  ear: 'head',
  earTip: 'ear',
  lidU: 'head',
  lidL: 'head',
  tail0: 'pelvis',
  tail1: 'tail0',
  tail2: 'tail1',
  tail3: 'tail2',
  tail4: 'tail3',
  tail5: 'tail4',
  fSc: 'chest',
  fUp: 'fSc',
  fLow: 'fUp',
  fMeta: 'fLow',
  fPaw: 'fMeta',
  hUp: 'pelvis',
  hLow: 'hUp',
  hMeta: 'hLow',
  hPaw: 'hMeta',
};
const ORDER = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'neck2',
  'head',
  'jaw',
  'ear',
  'earTip',
  'lidU',
  'lidL',
  'tail0',
  'tail1',
  'tail2',
  'tail3',
  'tail4',
  'tail5',
  'fSc',
  'fUp',
  'fLow',
  'fMeta',
  'fPaw',
  'hUp',
  'hLow',
  'hMeta',
  'hPaw',
];
export const PAIRED = new Set([
  'ear',
  'earTip',
  'lidU',
  'lidL',
  'fSc',
  'fUp',
  'fLow',
  'fMeta',
  'fPaw',
  'hUp',
  'hLow',
  'hMeta',
  'hPaw',
]);
export const BONES = ORDER.flatMap((n) => (PAIRED.has(n) ? [n + 'R', n + 'L'] : [n])); // R is +z
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const NB = BONES.length;
export const baseName = (n) => (PAIRED.has(n.slice(0, -1)) ? n.slice(0, -1) : n);
export const TOES = [
  [-2.2, 2.5],
  [-0.78, 3.9],
  [0.78, 3.9],
  [2.2, 2.5],
]; // [sideways, forward]
export const pawSize = (bone, front) => lerp(1, bone, 0.45) * (front ? 1.02 : 0.95); // big-boned dogs have bigger paws, but not by as much
export const JAW_OPEN = 0.29; // the jaw is sculpted this far open so the mouth has an inside
export const LID = { up: 0.62, low: -0.5 }; // resting angles of the two rims of an eyelid

export function anatomy(dog) {
  const S = {
    size: 0.9,
    long: 1,
    legs: 1,
    girth: 1,
    depth: 1,
    tuck: 0,
    bone: 1,
    neck: 1,
    neckW: 1,
    neckLen: 1,
    neckUp: 0.87,
    muscle: 1,
    tail: {},
    head: {},
    ...dog.shape,
  };
  const H = {
    size: 1,
    skullW: 1,
    dome: 1,
    stop: 1,
    muzLen: 1,
    muzW: 1,
    muzH: 1,
    cheek: 1,
    brow: 1,
    lip: 1,
    eye: 1,
    eyeOut: 0.5,
    nose: 1,
    ...S.head,
  };
  const TL = { len: 34, r: 1, tip: 1, ...S.tail };
  const s = S.size;
  const q = S.bone;
  const m = S.muscle;
  const up = 30 * (S.legs - 1);
  const Y = (y) => (y < 30 ? y * S.legs : y + up);
  const X = (x) => x - (1 - S.long) * 34 * clamp((x + 7) / 12, -1, 1);
  const P = (x, y, z = 0) => [X(x), Y(y), z * (z ? lerp(1, S.girth, 0.7) : 1)];
  // ---- joints, first in body units, then centimetres
  const nk = [X(16), 50 + up, 0];
  const nl = 21.5 * S.neckLen;
  const at = [nk[0] + cos(S.neckUp) * nl, nk[1] + sin(S.neckUp) * nl, 0];
  const J = {
    pelvis: [X(-20), 47 + up, 0],
    spine: [-7, 48 + up, 0],
    chest: [X(6), 47.5 + up, 0],
    neck: nk,
    neck2: mix3(nk, at, 0.5),
    head: at,
    fSc: P(11.5, 53.5, 4.4),
    fUp: P(19, 42.5, 6.2),
    fLow: P(10.6, 30.2, 7),
    fMeta: P(12.2, 13, 6.7),
    fPaw: P(14.2, 4, 6.8),
    hUp: P(-21, 46, 5.6),
    hLow: P(-14.6, 28, 7.4),
    hMeta: P(-28.4, 15.3, 6.8),
    hPaw: P(-27, 4, 6.8),
  };
  const tl = TL.len / 6;
  const t0 = [X(-30), 50 + up, 0];
  for (let i = 0; i <= 6; i++) J['tail' + i] = [t0[0] - tl * i * 0.995, t0[1] - tl * i * 0.1, 0];
  for (const k in J) J[k] = J[k].map((v) => v * s);
  const hs = H.size;
  const O = sub(J.head, [1.9 * hs, 0.1 * hs, 0]);
  const HP = (x, y, z = 0) => add(O, [x, y, z], hs); // head space: x from the back of the skull, y from the lip line
  const mz = (x) => (x < 11.6 ? x : 11.6 + (x - 11.6) * H.muzLen);
  const hinge = [5.6, -2.6, 0];
  const tipC = [mz(18.4), -2.75, 0];
  const open = (v) => {
    const d = sub(v, hinge);
    return add(hinge, turn(d, [0, 0, 1], -JAW_OPEN));
  };
  J.jaw = HP(...hinge);
  // ---- body volumes, in body units
  const bot = (x, m0, b) =>
    m0 - (m0 - b) * S.depth + S.tuck * 4.2 * ss(3, -13, x) * ss(-37, -24, x);
  const g = S.girth;
  const T = (x, t, m0, b, w, keel = 0) => [
    X(x),
    t + up,
    m0 + up,
    bot(x, m0, b) + up,
    w * g,
    2,
    keel,
  ];
  const body = [
    xloft(
      [
        T(-35.6, 48.4, 47.4, 46.4, 0.6),
        T(-34.6, 50.4, 46.8, 42.8, 3.2),
        T(-32, 52.6, 46.5, 38.6, 6.2),
        T(-27, 54, 46, 35.4, 7.7),
        T(-20, 54.7, 45.6, 33.4, 8.4),
        T(-12, 54.5, 44.4, 31.6, 8.8),
        T(-4, 54.4, 43.6, 29.8, 9.6, 0.08),
        T(4, 54.8, 43, 28.5, 10.1, 0.16),
        T(11, 55.7, 42.5, 28.2, 9.8, 0.24),
        T(17.5, 53, 41.6, 29.8, 8.8, 0.18),
        T(22, 47.8, 40.6, 32.6, 7.1),
        T(25, 43.6, 39.6, 35.2, 4.6),
        T(26.6, 41.4, 39.4, 37.4, 2.4),
        T(27.3, 40, 39.3, 38.7, 0.5),
      ],
      3,
      'torso',
    ),
    // neck: nape side first
    loft(
      [X(11), 47 + up, 0],
      [lerp(nk[0], at[0], 0.93), lerp(nk[1], at[1], 0.93), 0],
      [
        [0, 9.8, 12.6, 9.2],
        [0.28, 9.6, 13, 8.9],
        [0.55, 8.7, 11.1, 7.9],
        [0.8, 7.2, 8.2, 6.8],
        [1, 4.4, 5.4, 4.8],
      ].map((r) => {
        const k = lerp(1, S.neck, ss(-0.1, 0.35, r[0]));
        return [r[0], r[1] * k, r[2] * k, r[3] * k * S.neckW];
      }),
      9,
      'neckline',
    ),
    // shoulder and forechest
    ell(P(14.2, 47.4, 5.7), [5, 8.6, 3.1 * m], 3.4, 'fSc', -0.42),
    ell(P(22, 38.6, 3), [3.4, 4.8, 3 * m], 3, 'chest', -0.25),
    loft(
      P(19.4, 43.2, 5.9),
      P(10.7, 30.4, 7),
      [
        [0, 4.6, 4.8, 3.9],
        [0.5, 4.2, 5.2, 4.3 * m],
        [1, 3.2 * q, 3.8 * q, 3.2 * q],
      ],
      3.4,
      'fUp',
    ),
    ell(P(9.2, 36.6, 7), [3.2, 6, 2.6 * m], 2.4, 'fUp', 0.2),
    // foreleg
    loft(
      P(10.6, 32, 7),
      P(12.2, 13, 6.7),
      [
        [0, 2.3 * q, 2.7 * q, 2.3 * q],
        [0.14, 3.25 * q, 3.7 * q, 3.1 * q],
        [0.34, 2.9 * q, 2.95 * q, 2.7 * q],
        [0.66, 2.08 * q, 2.08 * q, 1.98 * q],
        [0.9, 2.12 * q, 2.06 * q, 2.06 * q],
        [1, 1.5 * q, 1.6 * q, 1.5 * q],
      ],
      2.2,
      'fLow',
    ),
    ell(P(8.2, 30.4, 7), [1.3 * q, 1.7 * q, 1.2 * q], 1.6, 'fLow'),
    loft(
      P(12, 15, 6.7),
      P(14.2, 3.8, 6.8),
      [
        [0, 1.5 * q, 1.5 * q, 1.4 * q],
        [0.2, 2.05 * q, 1.95 * q, 2.1 * q],
        [0.5, 1.8 * q, 1.85 * q, 2 * q],
        [1, 2.2 * q, 2.2 * q, 2.5 * q],
      ],
      1,
      'fMeta',
    ),
    // rump and hind leg
    ell(P(-10.8, 34.4, 6.6), [5, 5.4, 1.9], 4, 'spine', 0.5), // fold of the flank
    ell(P(-25, 47.4, 4.6), [7, 5, 3.4 * m], 3, 'pelvis', 0.25),
    loft(
      P(-22, 47.4, 4.9),
      P(-15, 28, 7.5),
      [
        [0, 7, 7.6, 4.4],
        [0.4, 6.9, 8.3, 4.8 * m],
        [0.75, 5.4, 6.9, 4 * m],
        [1, 3.6, 4.8, 3.1],
      ],
      3.8,
      'hUp',
    ),
    ell(P(-24.4, 38.2, 6.3), [4.6, 8.4, 3 * m], 3.6, 'hUp', -0.24),
    loft(
      P(-15, 28.6, 7.5),
      P(-28.2, 15.5, 6.8),
      [
        [0, 3.6, 4.7, 3.1],
        [0.24, 3.3, 5, 3.2 * m],
        [0.62, 2.3 * q, 2.7 * q, 2.15 * q],
        [0.85, 1.85 * q, 1.95 * q, 1.65 * q],
        [1, 1.85 * q, 1.8 * q, 1.6 * q],
      ],
      2.2,
      'hLow',
    ),
    loft(
      P(-23.4, 28.4, 7.2),
      P(-30, 16.9, 6.8),
      [
        [0, 2.8, 2.8, 2],
        [0.5, 1.1 * q, 1.1 * q, 0.9 * q],
        [1, 1 * q, 1 * q, 0.95 * q],
      ],
      1.1,
      'hLow',
    ), // Achilles tendon
    loft(
      P(-29.1, 16.9, 6.8),
      P(-27, 3.8, 6.8),
      [
        [0, 1.5 * q, 2 * q, 1.5 * q],
        [0.16, 1.95 * q, 2.1 * q, 1.85 * q],
        [0.55, 1.65 * q, 1.7 * q, 1.75 * q],
        [1, 2.05 * q, 2.05 * q, 2.3 * q],
      ],
      0.8,
      'hMeta',
    ),
  ];
  for (const [x, z, b] of [
    [15.4, 6.8, 'fPaw'],
    [-25.9, 6.8, 'hPaw'],
  ]) {
    const c = P(x, 0, z);
    const k = pawSize(q, b === 'fPaw');
    body.push(
      ell([c[0], 2.6 * k, c[2]], [3.3 * k, 2.3 * k, 2.6 * k], 1.4, b, -0.15),
      ell([c[0] + 0.3 * k, 0.75 * k, c[2]], [1.7 * k, 0.85 * k, 1.75 * k], 0.4, b),
    );
    for (const [dz, dx] of TOES) {
      body.push(
        ell([c[0] + dx * k, 1.65 * k, c[2] + dz * k], [2.05 * k, 1.6 * k, 1.1 * k], 0.4, b, -0.2),
        ell(
          [c[0] + (dx + 0.3) * k, 0.5 * k, c[2] + dz * k],
          [1.15 * k, 0.58 * k, 0.82 * k],
          0.25,
          b,
        ),
      );
    }
  }
  const cm = body.map((p) => scaled(p, s));
  const tr = [2.7, 2.4, 2.05, 1.75, 1.45, 1.05, 0.4].map(
    (r, i) => r * TL.r * lerp(1, TL.tip, i / 6) * s,
  );
  for (let i = 0; i < 6; i++) {
    cm.push(
      loft(
        J['tail' + i],
        J['tail' + (i + 1)],
        [
          [0, tr[i], tr[i], tr[i]],
          [1, tr[i + 1], tr[i + 1], tr[i + 1]],
        ],
        1.3,
        'tail' + i,
      ),
    );
  }
  // ---- head volumes, in head units
  const wide = (x) => lerp(H.skullW, H.muzW, ss(8.6, 12.6, x));
  const R = (x, t, m0, b, w, p = 2) => {
    const k = ss(9.6, 12.6, x);
    const tall = lerp(H.dome, H.muzH, k);
    return [
      mz(x),
      m0 + (t - m0) * tall - (H.stop - 1) * 0.9 * k,
      m0 - (H.stop - 1) * 0.5 * k,
      m0 + (b - m0) * lerp(1, H.muzH * H.lip, k) - (H.stop - 1) * 0.3 * k,
      w * wide(x),
      p,
    ];
  };
  const ck = H.cheek;
  const br = H.brow;
  const skull = [
    xloft(
      [
        R(0, 3.4, 2.6, 1.5, 0.8),
        R(0.7, 4.4, 2.5, -0.6, 2.9),
        R(2.4, 5.3, 2.3, -2.8, 4.5),
        R(4.6, 5.7, 2.1, -3.7, 5.05),
        R(6.8, 5.65, 1.8, -4, 4.95),
        R(8.8, 5.05, 1.4, -3.8, 4.45),
        R(10.2, 3.95, 0.9, -3.45, 3.7),
        R(11.3, 2.75, 0.4, -3.2, 3.1),
        R(12.6, 2, 0, -3, 2.8, 2.3),
        R(15.5, 1.65, -0.25, -2.75, 2.5, 2.4),
        R(18, 1.2, -0.35, -2.4, 2.25, 2.3),
        R(19.5, 0.75, -0.4, -2.05, 1.72, 2.2),
        R(20.4, 0.1, -0.5, -1.35, 0.8),
      ],
      2.4,
      'head',
    ),
    ell([5.4, -1, 3.5 * H.skullW], [3.6, 3.1, 1.9 * ck], 1.8, 'head'), // cheek
    ell([8.5, 0.4, 3.65 * H.skullW], [2.7, 1.1, 1.05], 1.5, 'head', -0.08), // cheekbone
    ell([9.1, 3.7 * lerp(1, H.dome, 0.8), 2.35 * H.skullW], [1.8, 1 * br, 1.5], 1.5, 'head', -0.35), // brow
    ell(
      [mz(16), -1.4 * H.muzH, 1.45 * H.muzW],
      [3, 1.62 * H.muzH * H.lip, 1.3 * H.muzW],
      1,
      'head',
      -0.05,
    ), // whisker pads
    ell([mz(12), -1.1, 2.75 * lerp(H.skullW, H.muzW, 0.5)], [2.6, 1.9, 1.1], 1.6, 'head', -0.1), // corner of the mouth
    loft(
      open([5.4, -2.7, 0]),
      open(tipC),
      [
        [0, 1.5, 1.6, 3.4 * H.skullW],
        [0.38, 0.95, 1.55, 2.45],
        [0.72, 0.7, 1.3, 1.8],
        [0.9, 0.55, 1.05, 1.4],
        [1, 0.25, 0.4, 0.65],
      ].map((r) => [r[0], r[1], r[2] * lerp(1, H.muzH, 0.7), r[3] * (r[0] ? H.muzW : 1)]),
      0.9,
      'jaw',
    ),
  ];
  for (const p of skull) cm.push({ ...scaled(p, hs, O), head: true });
  const eye = {
    c: [9.85, 2.35 + (H.dome - 1) * 1.2, 2.62 * lerp(1, H.skullW, 0.8)],
    r: 1.06 * H.eye,
    yaw: H.eyeOut,
    pitch: 0.05,
    tilt: H.eyeTilt ?? 0.2,
  };
  const EYE = { ...eye, C: HP(...eye.c), R: eye.r * hs };
  const NOSE = { h: [mz(19.85), 0.42 - (H.stop - 1) * 0.7, 0], s: 0.78 * H.nose };
  NOSE.C = HP(...NOSE.h);
  J.lidU = J.lidL = EYE.C;
  const eF = [cos(eye.yaw) * cos(eye.pitch), sin(eye.pitch), sin(eye.yaw) * cos(eye.pitch)];
  const eA0 = norm(cross(eF, [0, 1, 0]));
  const eA = turn(eA0, eF, -eye.tilt);
  const eU = turn(cross(eA0, eF), eF, -eye.tilt);
  const slit = (x, y, z) => {
    // an almond-shaped opening through the face, just wider than the lids
    x -= EYE.C[0];
    y -= EYE.C[1];
    z -= EYE.C[2];
    const f = x * eF[0] + y * eF[1] + z * eF[2] - 0.6 * EYE.R;
    const u = (y * eU[1] + x * eU[0] + z * eU[2]) / (0.62 * EYE.R + 0.1 * hs);
    const a = (x * eA[0] + y * eA[1] + z * eA[2]) / (0.98 * EYE.R + 0.12 * hs);
    const w = f / (1.5 * EYE.R);
    const k = len(a, u, w);
    return (k * (k - 1)) / (len(a / EYE.R, u / (0.62 * EYE.R), w / (1.5 * EYE.R)) || 1);
  };
  // field: everything blended, with the eye sockets cut out
  const field = (x, y, z, use) => {
    z = abs(z);
    let d = blend(use, x, y, z);
    if (x > J.head[0]) {
      d = -smin(-d, slit(x, y, z), 0.3 * hs);
      d = max(d, EYE.R + 0.05 - len(x - EYE.C[0], y - EYE.C[1], z - EYE.C[2]));
    }
    return d;
  };
  const cutAt = mix3(J.neck, J.head, 0.74);
  const cutDir = norm(sub(J.head, J.neck));
  return {
    dog,
    X,
    S,
    H,
    TL,
    J,
    O,
    hs,
    HP,
    mz,
    parts: cm,
    field,
    EYE,
    NOSE,
    open,
    hinge,
    up,
    cut: (x, y) => (x - cutAt[0]) * cutDir[0] + (y - cutAt[1]) * cutDir[1],
    ears:
      dog.ears &&
      [1, -1].map((sd) => ear(dog.ears, sd, HP, hs, J, (x, y, z) => blend(cm, x, y, abs(z)))),
  };
}

// An ear is a leaf of skin rolled into a cup at its base and folded along its length.
// opts: base [head units], up (starting direction), face (direction the cup opens), len, w, folds [[where, angle, softness]...]
export function ear(E, side, HP, hs, J, skull) {
  const o = { ...E, ...(side > 0 ? E.right : E.left) };
  const sg = (v) => [v[0], v[1], v[2] * side];
  const n = 40;
  const L = o.len * hs;
  let T = norm(o.up);
  let F = norm(
    sub(
      o.face,
      T.map((v) => v * dot(o.face, T)),
    ),
  );
  let C = [...o.base];
  const frames = [];
  const bend = o.folds.map(([t, a, w]) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Math.exp(-((((i + 0.5) / n - t) / w) ** 2));
    return [t, a / s, w];
  });
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const S = cross(T, F); // S runs across the ear
    const wt =
      o.w *
      hs *
      (t < 0.3
        ? lerp(0.78, 1, ss(0, 0.3, t))
        : sqrt(max(1 - ((t - 0.3) / 0.72) ** (o.taper ?? 1.7), 0)));
    const roll = lerp(o.cup ?? 1.7, 0.3, ss(0, 0.62, t));
    frames.push({
      t,
      C: HP(...C).map((v, k) => (k === 2 ? v * side : v)),
      T: sg(T),
      F: sg(F),
      S: sg(S),
      w: max(wt, 0.12 * hs),
      roll,
    });
    let a = (o.curl ?? 0.25) / n;
    for (const [ft, k, w] of bend) a += k * Math.exp(-(((t + 0.5 / n - ft) / w) ** 2));
    T = turn(T, S, a);
    F = turn(F, S, a);
    if (o.twist) F = turn(F, T, o.twist / n);
    // past its base the ear rests on the head instead of going through it
    if (t > 0.12) {
      for (let q = 0; q < 3; q++) {
        const at = HP(...add(C, T, o.len / n));
        const e = 0.1 * hs;
        const d = skull(...at);
        const gap = (o.gap ?? 0.55) * hs * ss(0.1, 0.3, t) - d;
        if (gap <= 0) break;
        const g = norm(
          [0, 1, 2].map((k) => {
            const a = [...at];
            const b = [...at];
            a[k] += e;
            b[k] -= e;
            return skull(...a) - skull(...b);
          }),
        );
        T = norm(add(T, g, min(gap / (L / n), 1.2) * 0.6));
        F = norm(
          sub(
            F,
            T.map((v) => v * dot(F, T)),
          ),
        );
      }
    }
    C = add(C, T, o.len / n);
  }
  const f0 = o.folds[0]?.[0] ?? 0.55;
  const k = Math.round(clamp(f0, 0.2, 0.8) * n);
  if (side > 0) {
    J.ear = frames[0].C;
    J.earTip = frames[k].C;
    J.earEnd = frames[n].C;
  } // the rig mirrors these; a left ear that differs keeps its own below
  return { side, frames, n, opts: o, base: frames[0].C, tip: frames[k].C, foldT: k / n, hs };
}
