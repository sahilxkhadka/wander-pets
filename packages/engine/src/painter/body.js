// Builds the body of a dog from the open model: its proportions, a natural stance, its ears, a closed mouth and eyes.
// Centimetres; x forward, y up, z to the dog's right.
import {
  EYE3,
  add,
  after,
  bump,
  clip,
  cross,
  diag,
  dot,
  lerp,
  line,
  rot,
  ss,
  stretch,
  sub,
  times,
  turn,
  unit,
} from './maths.js';
import { HEAD, LIMBS } from './model.js';

const { PI, abs, cos, exp, floor, hypot, max, min, sin } = Math;
const RAD = PI / 180;

const EYE = [36, 70.44, 2.55]; // the middle of the right eye in the model
const EYER = 1.15; // and how large it is
const TONGUE = [
  [34.5, 62, 0],
  [37.5, 62.1, 0],
  [40, 61.35, 0],
  [41.7, 60.95, 0],
]; // the way of the tongue along the jaw
const FOLDS = 80; // points along an ear
/** What can be said about the body of a dog. 1 is as in the model, unless it is 0 there. */
export const SHAPE = {
  size: 1,
  // the trunk: how long, deep and broad it is, how far the belly is tucked up, how thick the loin is
  ...{ long: 1, depth: 1, wide: 1, tuck: 0, loin: 1 },
  // the legs: how long, how thick the bones, the thigh; two parts of the hind leg, how bent it is; the paws
  ...{ legs: 1, bone: 1, thigh: 1, femur: 1.05, shank: 0.93, stifle: 24, paw: 1 },
  // how long and thick the neck is, and how much higher it is carried; how long and thick the tail is
  ...{ neck: 1, neckw: 1, neckup: 0, tail: 1, tailw: 1 },
  // the head: how large, how broad behind; a steep forehead, a hollow in front of it, the end of the nose carried high
  ...{ head: 1, skull: 1, fore: 0, stop: 0, tip: 0 },
  // hanging lips, a chin; how long and broad the muzzle is, its front end, how narrow it is below the eyes
  ...{ lips: 0, chin: 0, muzlen: 1, muzw: 1, front: 1, pinch: 0 },
  // cheekbones, how much the head narrows below, the crown, the brows; eyes and nose
  ...{ cheek: 0, taper: 0.28, dome: 0.9, brow: 0, eye: 1, nose: 1 },
  ears: {},
};
/** An ear: how large, wide and thick it is; how it is set on (degrees: outward, open to the side, forward), how far out,
 * low and back; its folds (where along the ear, by how many degrees, how soft); what it opens to; from where on it is how
 * flat; how it curls; how pointed it is. */
const EAR = {
  ...{ size: 1, wide: 1, thick: 1, set: [0, 0, 0], out: 0, low: 0, back: 0, folds: [] },
  ...{ face: [0.86, 0, 0.5], flat: null, curl: 0, point: 0 },
};

// ---- the head

// along the head: how high the middle line and the edge of the lips are in the model
const TOP = [
  ...[10.6, 10.7, 10.9, 11, 11, 11, 10.7, 10.5, 10.1, 9.8, 9.4],
  ...[8.8, 7.7, 6.8, 6.3, 5.9, 5.7, 5.3, 5, 4.7, 4.1, 3.6],
].map((y, x) => [x, y]);
const LIP = [
  ...[0, 0, 0, 0, 0, 0, 0, 0, 0.4, 0.4, 0.4],
  ...[0, -0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.3, 0.9, 2.4, 3],
].map((y, x) => [x, y]);
const SHUT = 0.41; // the model holds its mouth open: so far does the jaw turn to shut it

/** A point of the head with the mouth shut, or, with back, from there to the way the model holds it. */
function shut(h, jaw, hinge, back = false) {
  let a = 1 - jaw + jaw * cos(SHUT);
  let b = jaw * sin(SHUT);
  if (back) {
    const k = a * a + b * b;
    a /= k;
    b /= -k;
  }
  const [x, y, z] = sub(h, hinge);
  return add([a * x - b * y, b * x + a * y, z], hinge);
}

/** Changes the head: a point in head measure with the mouth shut in, the same point of this dog out. */
function mold(S, [hx, hy, hz], jaw) {
  const side = hz < 0 ? -1 : 1;
  let z = abs(hz);
  const top = line(TOP, hx);
  const lip = line(LIP, hx);
  const t = clip((hy - lip) / (top - lip), 0, 1.15); // 0 at the lips, 1 on the ridge
  const up =
    S.fore * bump(hx, 9.3, 2.2) * ss(0.45, 0.95, t) -
    S.stop * ss(10.6, 12.9, hx) * (1 - 0.8 * ss(13.5, 18, hx)) * t +
    S.tip * ss(13.5, 18.5, hx) * ss(0, 0.8, t);
  const down =
    S.lips * ss(10.5, 14.5, hx) * (1 - 0.45 * ss(18, 20, hx)) * ss(0.62, 0, t) * (1 - jaw) +
    jaw * (S.chin + 0.55 * S.lips * ss(9, 14, hx)) * ss(4, 9, hx);
  const round = S.dome * bump(hx, 5.5, 4) * ss(0.6, 1, t) * ss(4.4, 0.4, z);
  const brow = S.brow * bump(hx, 10.6, 1.3) * bump(z, 2.6, 1.5) * ss(7, 8.4, hy);
  const wide =
    1 +
    (S.skull - 1) * (1 - ss(9, 13, hx)) +
    (S.muzw - 1) * ss(10.8, 14, hx) +
    (S.front - 1) * ss(14.5, 18.2, hx) * (1 - 0.35 * jaw) -
    S.pinch * bump(hx, 12.3, 1.7) * ss(0.1, 0.45, t);
  const narrow = S.taper * ss(7.2, 1.5, hy) * ss(13.5, 10.5, hx) * ss(-2, 2.5, hx);
  const cheek = S.cheek * bump(hx, 7, 3.2) * bump(hy, 4.2, 2.8) * ss(1.5, 4, z);
  z = z * (wide - narrow) + cheek;
  const nose = ss(18.5, 19.2, hx) * ss(1.8, 2.5, hy) * (1 - jaw); // its bare end keeps its own width
  z *= lerp(1, S.nose / wide, nose);
  const over = max(hx - 11.5, 0);
  return [
    hx + over * (S.muzlen - 1) * ss(0, 2.5, over),
    hy + up - down + round + brow + (hy - 3.5) * (S.nose - 1) * nose,
    z * side,
  ];
}

// ---- the ears

/** How an ear bends: its middle line, and at every point of it which way it goes, opens and is wide. */
function earLine(o, e, k) {
  const a = e.way;
  let open = unit([o.face[0], o.face[1], o.face[2] * k]);
  open = unit(add(open, a, -dot(a, open)));
  const wide = cross(a, open);
  const step = (e.long * o.size) / (FOLDS - 1);
  const lean = after(
    after(rot([1, 0, 0], o.set[0] * RAD * k), rot([0, 1, 0], -o.set[1] * RAD * k)),
    rot([0, 0, 1], -o.set[2] * RAD),
  );
  const bend = new Array(FOLDS).fill((o.curl * RAD) / FOLDS);
  for (const [at, by, soft] of o.folds) {
    const g = bend.map((_, i) => bump(i / (FOLDS - 1), at, soft));
    const all = g.reduce((s, v) => s + v);
    g.forEach((v, i) => {
      bend[i] += (by * RAD * v) / all;
    });
  }
  const out = {
    open,
    wide,
    line: [add(e.foot, [o.back, -o.low, o.out * k])],
    T: [turn(lean, a)],
    F: [turn(lean, open)],
    S: [turn(lean, wide)],
  };
  for (let i = 1; i < FOLDS; i++) {
    // it bends toward the side it opens to
    const by = rot(out.S[i - 1], bend[i]);
    const way = unit(turn(by, out.T[i - 1]));
    const face = turn(by, out.F[i - 1]);
    const flat = unit(add(face, way, -dot(face, way)));
    out.line.push(add(out.line[i - 1], add(out.T[i - 1], way), step / 2));
    out.T.push(way);
    out.F.push(flat);
    out.S.push(cross(way, flat));
  }
  return out;
}

/** Turns, scales and folds an ear, and lays it beside the head. Gives a rule for its points, and its line. */
function earOf(S, model, side) {
  const o = { ...EAR, ...S.ears, ...S.ears[side] };
  const e = model.ears[side];
  const l = earLine(o, e, side === 'R' ? 1 : -1);
  const place = (p) => {
    const q = sub(p, e.foot);
    const T = dot(q, e.way) / e.long;
    const f = clip(T) * (FOLDS - 1);
    const i = min(floor(f), FOLDS - 2);
    const of = (x) => [0, 1, 2].map((d) => lerp(x[i][d], x[i + 1][d], f - i));
    const cup = o.thick * (o.flat ? lerp(1, o.flat[1], ss(o.flat[0] - 0.22, o.flat[0], T)) : 1);
    const wide = (1 + (o.wide - 1) * ss(0, 0.3, T)) * (1 - o.point * ss(0.45, 1.05, T));
    let out = add(of(l.line), of(l.T), min(T, 0) * e.long * o.size);
    out = add(out, of(l.S), dot(q, l.wide) * o.size * wide);
    return add(out, of(l.F), dot(q, l.open) * o.size * cup);
  };
  return { place, line: l.line, T: l.T };
}

// ---- trunk and limbs, bone by bone: where each one is, and how it changes what hangs on it

function stand(S, at) {
  const A = {};
  const J = {};
  const put = (bone, where, how) => {
    A[bone] = how;
    J[bone] = where;
  };
  /** Where a bone begins if it hangs on another one. */
  const from = (bone, parent) => add(J[parent], turn(A[parent], sub(at[bone], at[parent])));
  const trunk = (k) => diag(S.long, S.depth, S.wide * k);
  put('pelvis', at.pelvis, trunk(1));
  let before = 'pelvis';
  for (let i = 7; i > 0; i--) {
    put(`L_${i}`, from(`L_${i}`, before), trunk(lerp(1, S.loin, sin((i / 8) * PI))));
    before = `L_${i}`;
  }
  put('torso', from('torso', 'L_1'), trunk(1));
  before = 'torso';
  let R = EYE3;
  for (let i = 7; i > 0; i--) {
    // the neck: shorter or thicker, and carried higher or lower
    const bone = `C_${i}`;
    const way = unit(sub(at[i > 1 ? `C_${i - 1}` : 'skull'], at[bone]));
    R = after(rot([0, 0, 1], (S.neckup * RAD) / 7), R);
    const f = (7 - i) / 6;
    const thick = (body) =>
      lerp(lerp(lerp(body, S.neckw, 0.5), S.neckw, min(f * 2, 1)), S.head, ss(0.55, 1.1, f));
    const [th, tz] = [thick(S.depth), thick(S.wide)];
    const M = diag(th, th, tz);
    for (let q = 0; q < 9; q++) M[q] += (S.neck - th) * way[floor(q / 3)] * way[q % 3];
    put(bone, from(bone, before), after(R, M));
    before = bone;
  }
  put('skull', from('skull', 'C_1'), EYE3);
  put('jaw', add(J.skull, sub(at.jaw, at.skull)), EYE3);
  for (let i = 1; i < 22; i++) {
    const way = unit(sub(at[`Ca_${min(i + 1, 21)}`], at[`Ca_${min(i, 20)}`]));
    put(
      `Ca_${i}`,
      from(`Ca_${i}`, i === 1 ? 'pelvis' : `Ca_${i - 1}`),
      stretch(S.tailw, S.tail, way),
    );
  }

  const { bone: q, legs, paw } = S;
  const limb = (side, names, parent, length, thick, turns = []) => {
    let R = EYE3;
    let prev = parent;
    names.forEach((name, i) => {
      const bone = `${name}_${side}`;
      const next = names[i + 1] && `${names[i + 1]}_${side}`;
      const where = from(bone, prev);
      if (turns[i]) R = after(rot([0, 0, 1], turns[i]), R);
      const way = next ? unit(sub(at[next], at[bone])) : [0, -1, 0];
      put(bone, where, after(R, stretch(thick[i], length[i], way)));
      prev = bone;
    });
    return J[prev];
  };
  for (const side of 'RL') {
    limb(
      side,
      ['scapula', 'upper_arm', 'lower_arm', 'hand', 'finger'],
      'torso',
      [1, lerp(1, legs, 0.6), legs, lerp(1, legs, 0.7), paw],
      [1, lerp(1, q, 0.5), q, q * 1.02, paw],
    );
  }
  const ground = J.finger_R[1] - at.finger_R[1] * paw; // where the front paws stand
  // the hind legs: from the straddled stance of a show dog to that of a dog that just stands there
  const bent = S.stifle * RAD;
  for (const side of 'RL') {
    let [low, high] = [-1.2, 0.6];
    for (let i = 0; i < 40; i++) {
      const a = (low + high) / 2;
      const [, y] = limb(
        side,
        ['upper_leg', 'lower_leg', 'foot', 'toe'],
        'pelvis',
        [lerp(1, legs, 0.8) * S.femur, legs * S.shank, legs * 0.97, paw],
        [S.thigh, lerp(q, S.thigh, 0.4), q * 1.02, paw],
        [bent, a, 9 * RAD - bent - a, -9 * RAD],
      );
      if (y > ground + at.toe_R[1] * paw) low = a;
      else high = a;
    }
  }
  return { A, J, ground };
}

/** The body of a dog. V: its skin, three numbers for every point; J: its joints; eyes, tongue and ears: where they are. */
export function build(model, shape) {
  const S = { ...SHAPE, ...shape };
  const { n, W, at } = model;
  const names = Object.keys(at);
  const { A, J, ground } = stand(S, at);
  const ears = { R: earOf(S, model, 'R'), L: earOf(S, model, 'L') };
  const hinge = sub(add(at.skull, [-3.4, -0.8, 0]), HEAD);
  const base = [1.5, 7.5, 0]; // the head grows from where it sits on the neck

  /** The head of the model becomes that of this dog. on: how much a point belongs to it; ear: how much to an ear. */
  const head = (p, on, jaw, ear) => {
    const h = sub(p, HEAD);
    const H = add(
      times(shut(mold(S, shut(h, jaw, hinge), jaw), jaw, hinge, true), S.head),
      base,
      1 - S.head,
    );
    const out = add(p, sub(H, h), on * ss(-1.5, 3.5, h[0]) * (1 - ear));
    if (!ear) return out;
    const wider = [0, 0, Math.sign(p[2]) * (S.skull - 1) * 5.2];
    return add(out, add(times(sub(h, base), S.head - 1), wider), ear);
  };
  const hang = J.L_4[1];
  const waist = (J.pelvis[0] + J.L_4[0]) / 2 - 1;
  const BELLY = ['torso', 'pelvis', 'L_1', 'L_2', 'L_3', 'L_4', 'L_5', 'L_6', 'L_7'];
  /** A point of the changed model, carried by its bones. much(bone): how much each of them carries. */
  const carry = (p, much) => {
    const v = [0, 0, 0];
    let belly = 0;
    for (const bone of names) {
      const w = much(bone);
      if (!(w > 0)) continue;
      const q = add(J[bone], turn(A[bone], sub(p, at[bone])));
      for (let d = 0; d < 3; d++) v[d] += w * q[d];
      if (BELLY.includes(bone)) belly += w;
    }
    v[1] -= S.tuck * ss(4, 14, hang - v[1]) * exp(-(((v[0] - waist) / 9.5) ** 2)) * belly;
    v[1] -= ground;
    return times(v, S.size);
  };
  const only = (name) => (bone) => (bone === name ? 1 : 0);

  const V = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    let p = [model.V[i * 3], model.V[i * 3 + 1], model.V[i * 3 + 2]];
    // the skin around the eyes lies close to them; the model leaves a deep hole
    if (model.eye[i] < 1.9 && p[2]) {
      const q = sub(p, [EYE[0], EYE[1], EYE[2] * Math.sign(p[2])]);
      const far = hypot(...q);
      p = add(p, q, ((EYER * S.eye * 1.09 - far) * ss(1.9, 1.25, model.eye[i])) / far);
    }
    for (const s of 'RL') {
      if (model.ears[s].W[i] > 0) p = mixed(p, ears[s].place(p), model.ear[i]);
    }
    p = head(p, model.onhead[i], W.jaw[i], model.ear[i]);
    V.set(
      carry(p, (bone) => W[bone][i]),
      i * 3,
    );
  }
  const eyes = [1, -1].map((k) =>
    carry(head([EYE[0], EYE[1], EYE[2] * k], 1, 0, 0), only('skull')),
  );
  const tongue = TONGUE.map((p) => carry(head(p, 1, 1, 0), only('jaw')));
  const lines = {};
  for (const s of 'RL') {
    lines[s] = {
      line: ears[s].line.map((p) => carry(head(p, 1, 0, 1), only('skull'))),
      T: ears[s].T,
    };
  }

  // the skeleton that moves it
  for (const bone of names) J[bone] = [J[bone][0], J[bone][1] - ground, J[bone][2]];
  const middle = mixed(J.L_7, J.pelvis, 0.35);
  const eye = times(eyes[0], 1 / S.size);
  const j = {
    pelvis: [middle[0], J.L_7[1] - 0.5, middle[2]],
    spine: J.L_4,
    chest: add(J.L_1, [6, 0, 0]),
    neck: J.C_6,
    neck2: J.C_3,
    head: add(J.skull, [-6.2 * S.head, 0.3, 0]),
    jaw: add(J.skull, [-3.4, -0.8, 0], S.head),
    lidU: eye,
    lidL: eye,
  };
  for (const [a, b] of Object.entries(LIMBS)) j[b] = J[`${a}_R`];
  const tail = Array.from({ length: 21 }, (_, i) => J[`Ca_${i + 1}`]);
  tail.push(add(tail[20], sub(tail[20], tail[19]), 1.6));
  for (let i = 0; i < 7; i++) {
    const f = (i / 6) * 21;
    const k = min(floor(f), 20);
    j[`tail${i}`] = mixed(tail[k], tail[k + 1], f - k);
  }
  for (const bone in j) j[bone] = times(j[bone], S.size);
  return { S, V, J: j, eyes, eyer: EYER * S.head * S.eye * S.size, tongue, ears: lines };
}
const mixed = (a, b, t) => add(a, sub(b, a), t);
