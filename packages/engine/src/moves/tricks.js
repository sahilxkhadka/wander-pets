// Postures and tricks. Each trick is a little script: it eases controls toward a pose, waits, and moves on.
import { feet } from './motion.js';
import { FEET } from '../body/rig.js';
const { PI, sin, cos, abs, max, min, hypot } = Math;
const ALL = FEET;
const F2 = ['FR', 'FL'];
const H2 = ['HR', 'HL'];
const rand = (a, b) => a + Math.random() * (b - a);
const GROUND = { hx: 0, hz: 0, yw: 0, met: 0, pit: 0, up: 0, free: 0, spl: 0 };
const TRUNK = {
  px: 0,
  py: 0,
  pz: 0,
  pp: 0,
  pw: 0,
  pr: 0,
  sp: 0,
  sw: 0,
  sr: 0,
  cp: 0,
  cw: 0,
  cr: 0,
  gr: 0,
  gf: 0,
  lr: 0,
  lf: 0,
};
const HEAD = { nk: 0, nw: 0, nr: 0, hp: 0, hw: 0, hr: 0, fol: 0, gh: 0 };
const FACE = { jaw: 0, tong: 0, squint: 0, blink: 0, wink: 0, earU: 0, earB: 0 };
const TAIL = { tu: 0, tc: 0, ts: 0 };

// The bodies of the painted dogs are built in another way, so painter/moves/skeleton.js changes these three to fit them.
/** Where the paws are when a dog sits, and how long the hind paws stay there when it stands up. */
export const SIT = {
  front: { ...GROUND, hx: -4.6 },
  hind: { ...GROUND, hx: 16.4, hz: 1.4, yw: 0.16, met: 1.46, spl: 0.16 },
  stay: 0.3,
};
/** Where the paws are when a dog lies. */
export const DOWN = {
  front: { ...GROUND, hx: 23, hz: 0.4, met: 1.3 },
  hind: { ...GROUND, hx: 15.5, hz: 4, yw: 0.16, met: 1.46, spl: 0.6 },
};
/** How a dog falls asleep: to which side (1 or -1), and what its head and its tail do: controls, seconds, and seconds before. */
export const NAP = {
  side: () => (Math.random() < 0.5 ? 1 : -1),
  head: (q) => [{ nk: -0.8, nw: q * 0.1, hp: 0.3, hw: q * 0.06, gh: 1, look: 0, earB: 0.25 }, 2.4],
  tail: (q, { up, curl }) => [{ tu: -up - 0.2, tc: -curl * 0.82, ts: q * 0.5, wag: 0.01 }, 4, 0.5],
};
export const POSES = {
  stand: { ...TRUNK, ...feet(ALL, GROUND) },
  sit: {
    ...TRUNK,
    px: 0.8,
    py: -32.5,
    pp: 1.05,
    sp: -0.1,
    cp: -0.24,
    gr: 1,
    lr: 0.4,
    ...feet(F2, SIT.front),
    ...feet(H2, SIT.hind),
  },
  down: {
    ...TRUNK,
    py: -33,
    pp: 0.1,
    sp: 0,
    cp: -0.12,
    gr: 1,
    gf: 1,
    lr: 4,
    lf: 0.6,
    ...feet(F2, DOWN.front),
    ...feet(H2, DOWN.hind),
  },
};
const NEUTRAL = {
  ...HEAD,
  ...FACE,
  ...TAIL,
  look: 1,
  wave: 0,
  shake: 0,
  wob: 0,
  paddle: 0,
  wig: 0,
  calm: 1,
  bend: 0,
  jy: 0,
};
const clear = (d, over) =>
  d.go(
    over
      ? { wave: 0, shake: 0, wob: 0, paddle: 0, jaw: 0, tong: 0, blink: 0, bend: 0, wig: 0 }
      : { ...NEUTRAL, ...feet(ALL, { free: 0 }) },
    0.45,
  ); // on its back a dog turns over before it does anything else

export function* to(d, want, quick = 1) {
  // move between postures by way of the ones in between, as a dog does
  const k = quick;
  while (d.posture !== want) {
    if (d.posture === 'stand') yield* sitDown(d, k);
    else if (d.posture === 'sit') yield* want === 'stand' ? standUp(d, k) : lieDown(d, k);
    else if (d.posture === 'down') yield* pushUp(d, k);
    else yield* rollBackUp(d, k);
  }
}
function* sitDown(d, k) {
  const p = POSES.sit;
  const { gr, pp, py, sp, cp, px, ...rest } = p;
  d.go({ nk: -0.1, hp: 0.08 }, 0.25 * k);
  d.go({ px: -2 }, 0.22 * k);
  yield 0.1 * k;
  d.go({ pp, sp, cp, px }, 0.72 * k);
  d.go({ py }, 0.66 * k);
  d.go({ gr, lr: p.lr }, 0.5 * k, 0.24 * k);
  d.go(rest, 0.6 * k);
  d.go({ nk: 0.06, hp: 0 }, 0.5 * k, 0.25 * k);
  d.go({ ts: 0, tu: 0 }, 0.5 * k);
  yield 0.42 * k;
  d.posture = 'sit';
  yield 0.3 * k + 0.08;
}
function* standUp(d, k) {
  // Folded up tight, a hind leg can't bring its paw quite to where it should be. It stays where it is while the hips rise.
  const { F, legs } = d.rig;
  for (const [i, id] of ALL.entries()) {
    if (legs[i].front) continue;
    const off = [legs[i].pos.x - F[i].x, (legs[i].pos.z - F[i].z) * legs[i].sd].map((v) => v / d.s);
    d.go(
      { [id + '_hx']: d.v[id + '_hx'] + off[0], [id + '_hz']: d.v[id + '_hz'] + off[1] },
      0.26 * k,
    );
  }
  d.glued = d.t + SIT.stay * k;
  d.brisk = 1.3;
  d.go({ px: 4, nk: -0.16 }, 0.3 * k);
  d.go({ gr: 0, lr: 0 }, 0.35 * k);
  d.go({ pp: 0, sp: 0, cp: 0, py: 0 }, 0.62 * k, 0.06 * k);
  d.go(feet(H2, GROUND), 0.45 * k, SIT.stay * k);
  d.go(feet(H2, { met: 0.5 }), 0.36 * k, 0.24 * k); // the heels come up with the hips, before the paws step back
  d.go(feet(F2, GROUND), 0.5 * k, 0.2 * k);
  d.go({ px: 0, nk: 0 }, 0.4 * k, 0.4 * k);
  d.go({ pr: 0, cr: 0, pz: 0, pw: 0, sw: 0, cw: 0 }, 0.4 * k);
  yield 0.45 * k;
  d.posture = 'stand';
  yield 0.34 * k;
  d.brisk = 1;
}
function* lieDown(d, k) {
  // the chest sinks a little, and then the paws walk forward under it in small steps
  const p = POSES.down;
  const [from, to] = [SIT.front.hx, DOWN.front.hx];
  d.brisk = 1.35 / k;
  d.go({ nk: -0.35, hp: -0.12 }, 0.45 * k);
  d.go({ pp: p.pp, sp: p.sp, cp: p.cp }, 1.05 * k, 0.02 * k);
  d.go({ px: p.px, lr: p.lr }, 0.95 * k, 0.1 * k);
  d.go({ gf: 1, lf: p.lf }, 0.6 * k, 0.45 * k);
  d.go(feet(F2, { hx: from + (to - from) * 0.45, hz: DOWN.front.hz }), 0.3 * k, 0.05 * k);
  d.go(feet(F2, { hx: to }), 0.35 * k, 0.42 * k);
  d.go(feet(F2, { met: DOWN.front.met }), 0.6 * k, 0.35 * k);
  d.go(feet(H2, DOWN.hind), 0.6 * k, 0.2 * k);
  d.go({ nk: 0.05, hp: 0 }, 0.55 * k, 0.65 * k);
  yield 0.5 * k;
  d.posture = 'down';
  yield 0.65 * k;
  d.brisk = 1;
}
function* pushUp(d, k) {
  // the chest comes up on both paws, then they walk back under it one after the other
  const p = POSES.sit;
  const [from, to] = [DOWN.front.hx, SIT.front.hx];
  d.brisk = 1.35 / k;
  d.go({ nk: 0.12 }, 0.3 * k);
  d.go({ gf: 0, lf: 0, lr: p.lr }, 0.5 * k);
  d.go({ pp: p.pp * 0.52, sp: p.sp, cp: p.cp, px: p.px }, 0.5 * k);
  d.go({ pp: p.pp }, 0.62 * k, 0.4 * k);
  d.go(feet(F2, { met: 0, pit: 0, up: 0, free: 0, spl: 0 }), 0.5 * k);
  d.go(feet(F2, { hx: from + (to - from) * 0.5, hz: 0, yw: 0 }), 0.3 * k, 0.26 * k);
  d.go(feet(F2, { hx: to }), 0.3 * k, 0.62 * k);
  d.go(feet(H2, SIT.hind), 0.6 * k);
  d.go({ nk: 0.06 }, 0.3 * k, 0.5 * k);
  yield 0.6 * k;
  d.posture = 'sit';
  yield 0.62 * k;
  d.brisk = 1;
}
/** From lying on its belly to its side or its back a dog keeps its legs folded. This lets go of the ground without moving a
 * paw: from now on they are carried with the body, just as they are. d.folded: how that was, for the way back. */
function fold(d) {
  const { legs, p, q, rest, s } = d.rig;
  const now = {};
  for (const L of legs) {
    const trunk = L.front ? 'chest' : 'pelvis';
    const back = q[trunk].clone().invert();
    const paw = L.pos.clone().sub(p[trunk]).applyQuaternion(back);
    const heel = p[L.n[2]].clone().sub(L.pos).applyQuaternion(back);
    const toes = L.toe
      .clone()
      .normalize()
      .set(1, 0, 0)
      .applyQuaternion(q[L.n[3]])
      .applyQuaternion(back);
    now[L.id] = {
      bx: (paw.x - L.D0.x + rest[trunk].x) / s,
      by: (paw.y - L.D0.y + rest[trunk].y) / s,
      bz: ((paw.z - L.D0.z + rest[trunk].z) / s) * L.sd,
      bm: wrap(Math.atan2(heel.y, heel.x) - L.ma),
      bp: Math.atan2(toes.y, toes.x),
    };
  }
  d.folded = Object.assign({}, ...Object.entries(now).map(([id, at]) => feet([id], at)));
  d.set({ ...d.folded, ...feet(ALL, { br: 0 }) });
  d.go(feet(ALL, { free: 1 }), 0.12);
}
/** The way back: folded first, and on the ground once the dog is upright. */
function unfold(d, k, delay) {
  d.go(d.folded ?? {}, 0.5 * k, delay);
  d.go({ ...feet(F2, DOWN.front), ...feet(H2, DOWN.hind), ...feet(ALL, { free: 1 }) }, 0.02);
  d.go(feet(H2, { free: 0 }), 0.3, delay + 0.2 * k); // the paw below comes out from under the body
  d.go(feet(F2, { free: 0 }), 0.12, delay + 0.5 * k);
}
/** The tail lies down on the ground, whatever its shape is when the dog stands. It sinks before it uncurls. */
function layTail(d) {
  const { up, curl, side: aside = 0 } = d.info.tailPose;
  d.go({ tu: -up, ts: -aside }, 0.4);
  d.go({ tc: -curl * 0.85 }, 0.8, 0.15);
}
/** And back. */
function liftTail(d) {
  d.go({ tc: 0, ts: 0 }, 0.6);
  d.go({ tu: 0 }, 0.7, 0.25);
}
function* rollBackUp(d, k) {
  // from the side or the back to lying upright
  const turns = Math.round(d.v.pr / (2 * PI)) * 2 * PI;
  d.go({ pr: turns, cr: 0, sr: 0, sw: 0, cw: 0, paddle: 0 }, 0.8 * k);
  d.go({ ...HEAD, look: 1 }, 0.7 * k, 0.2 * k);
  d.go(FACE, 0.5 * k);
  liftTail(d);
  const p = POSES.down;
  d.go({ py: p.py, pp: p.pp, sp: p.sp, cp: p.cp, gr: 1, gf: 1, lr: p.lr, lf: p.lf }, 0.7 * k);
  unfold(d, k, 0.22 * k);
  yield 0.95 * k;
  d.set({ pr: d.v.pr - turns });
  d.posture = 'down';
}
const wrap = (a) => Math.atan2(sin(a), cos(a));
const viewer = (d) => wrap(Math.atan2(d.z - d.aim.z, d.aim.x - d.x) - d.yaw); // how far round the trainer is, seen from the dog's nose
function* turn(d, a) {
  const y0 = d.yaw;
  const T = 0.4 + abs(a) * 0.4;
  const t0 = d.t;
  d.go({ bend: Math.sign(a) * 0.45, nw: Math.sign(a) * 0.22 }, 0.3);
  d.drive = () => {
    const s = min((d.t - t0) / T, 1);
    d.yaw = y0 + a * s * s * (3 - 2 * s);
  };
  yield max(T - 0.22, 0.05);
  d.go({ bend: 0, nw: 0 }, 0.35);
  yield 0.24;
  d.drive = null;
}
function* face(d, most = 1.25) {
  const a = viewer(d);
  if (abs(a) <= most) return;
  yield* to(d, 'stand', 0.8);
  yield* turn(d, a - Math.sign(a) * 0.75);
} // tricks are done toward the trainer
export const side = (d) => (viewer(d) <= 0 ? 1 : -1); // which way to flop over so that the trainer sees the belly
const happy = (d, t = 3.5) => {
  d.go({ pant: 1, wag: 0.5, wagF: 4.2, earB: 0.25 }, 0.5);
  d.go({ pant: 0, wag: 0.16, wagF: 2.6, earB: 0 }, 1, t);
};
const watch = (d) => d.go({ look: 1, earU: 0.5 }, 0.3); // eyes on the trainer

/**
 * A lap on a ring behind the spot where the dog is, and back to that spot. It is worked out before the dog sets off, so that
 * every paw knows where it will be needed. In centimetres and seconds. R: how wide the ring is; fast, start, stop: its speed,
 * and how quickly it gets there and slows down; tight: the smallest turn; ahead: how far in front of it it looks.
 */
function ring(d, { R, fast, start, stop, tight, ahead }) {
  const at = Math.atan2(d.aim.z, d.aim.x);
  const heading = (q) => q * 0.8 - at;
  const q = abs(wrap(heading(1) - d.yaw)) <= abs(wrap(heading(-1) - d.yaw)) ? 1 : -1;
  const y0 = heading(q);
  const cx = -sin(y0) * R * q;
  const cz = -cos(y0) * R * q;
  let [x, z, yaw, v, bend] = [d.x, d.z, d.yaw, 0, 0];
  const along = () => {
    const [a, b] = [(x - cx) * q, (z - cz) * q];
    return hypot(a, b) < 4 ? yaw : Math.atan2(a, b);
  }; // the ring's own heading beside the dog
  let y = along();
  let left = 2 * PI - q * wrap(y - y0);
  if (left < 3.6) left += 2 * PI;
  left *= R;
  const home = [x, z, yaw];
  const near = hypot(x, z) < 15 && abs(wrap(yaw - y0)) < 0.6;
  const dt = 1 / 120;
  const spots = [[x, z, yaw, 0, 0]];
  while (left > 0.2 && spots.length < 3000) {
    const to = y + (q * ahead) / R;
    const [tx, tz] = [cx + sin(to) * R * q - x, cz + cos(to) * R * q - z];
    const off = max(-1.5, min(1.5, wrap(Math.atan2(-tz, tx) - yaw)));
    const k = max(-1 / tight, min(1 / tight, (2 * sin(off)) / hypot(tx, tz)));
    v = min(v + start * dt, fast, Math.sqrt(2 * stop * max(left, 0.01)) + 1.5);
    const s = min(v * dt, left);
    yaw += (k * s) / 2;
    x += cos(yaw) * s;
    z -= sin(yaw) * s;
    yaw += (k * s) / 2;
    const n = along();
    left -= wrap(n - y) * q * R;
    y = n;
    bend += ((left > ahead / 2 ? k * 27 : 0) - bend) * (1 - Math.exp(-dt * 6));
    spots.push([x, z, yaw, bend, v]);
  }
  if (near) {
    // it ends just where it began: what is missing is spread over the second half
    const miss = [home[0] - x, home[1] - z, wrap(home[2] - yaw)];
    const half = spots.length / 2;
    spots.forEach((spot, i) => {
      const s = max((i - half) / (half - 1), 0);
      const w = s * s * (3 - 2 * s);
      for (let j = 0; j < 3; j++) spot[j] += miss[j] * w;
    });
  }
  const last = spots.length - 1;
  const at_ = (t) => {
    const i = max(min(t / dt, last), 0);
    const n = min(Math.floor(i), last - 1);
    return spots[n].map((a, j) => a + (spots[n + 1][j] - a) * (i - n));
  };
  return { at: at_, seconds: last * dt, side: q, fast };
}
/** Goes such a way. early: so many seconds before the end it looks up again. */
function* follow(d, way, early) {
  const t0 = d.t;
  const T = way.seconds;
  const spot = (t) => way.at(t - t0);
  d.path = (t) => {
    const [x, z, yaw] = spot(t);
    return { x, z, yaw };
  };
  d.drive = () => {
    const [x, z, yaw, bend, v] = spot(d.t);
    Object.assign(d, { x, z, yaw });
    d.set({ bend, nw: bend / 3 });
    way.tick?.(v);
  };
  yield T - early;
  d.go({ look: 1, tu: 0 }, 0.6);
  yield early;
  d.drive = d.path = null;
  d.go({ bend: 0, nw: 0 }, 0.3);
}

/** A smooth way through points: [[time, value], ...]. */
const through = (points) => (t) => {
  const last = points.length - 1;
  if (t <= points[0][0]) return points[0][1];
  if (t >= points[last][0]) return points[last][1];
  const i = points.findIndex(([at]) => at > t) - 1;
  const slope = (k) => {
    if (k <= 0 || k >= last) return 0;
    const [[a, u], [, v], [c, w]] = [points[k - 1], points[k], points[k + 1]];
    return (v - u) * (w - v) <= 0 ? 0 : (w - u) / (c - a); // it never goes beyond a point
  };
  const [[a, u], [b, v]] = [points[i], points[i + 1]];
  const [w, q] = [b - a, (t - a) / (b - a)];
  const [q2, q3] = [q * q, q * q * q];
  return (
    u * (2 * q3 - 3 * q2 + 1) +
    v * (3 * q2 - 2 * q3) +
    slope(i) * w * (q3 - 2 * q2 + q) +
    slope(i + 1) * w * (q3 - q2)
  );
};

/**
 * What a front and a hind leg do in one stride of a canter: on the ground, and in the air until the paw lands again. go: how
 * much of its way a paw has behind it; up: how high it is, in centimetres; met and pit: how far the foot above the paw and
 * the paw itself are tipped, 0 being how they stand. The paw stays behind at first and folds under, then the knee or the
 * elbow carries the leg forward, and it opens in front and comes down from there. That it reaches far, folds tight and never
 * gets quite straight is what makes it look like a dog.
 */
// prettier-ignore
const STRIDE = (() => {
  const DEG = PI / 180;
  const way = (list, by = 1) => {
    const points = list.map(([t, v]) => [t, v * by]);
    return through(points);
  };
  return [
    {
      ground: {
        met: way([[0, 14], [0.25, 12], [0.5, 6], [0.75, -8], [1, -32]], DEG),
        pit: way([[0, 8], [0.12, 0], [0.62, 0], [0.85, -16], [1, -44]], DEG),
      },
      air: {
        go: way([[0, 0], [0.1, 0.03], [0.22, 0.13], [0.35, 0.34], [0.48, 0.55], [0.6, 0.74], [0.74, 0.89], [0.87, 0.97], [1, 1]]),
        up: way([[0, 0], [0.1, 2.6], [0.2, 5.5], [0.3, 9], [0.4, 12.5], [0.52, 16], [0.63, 17], [0.74, 14.5], [0.85, 8.5], [0.94, 2.6], [1, 0]]),
        met: way([[0, -32], [0.1, -55], [0.2, -80], [0.3, -92], [0.4, -72], [0.5, -22], [0.6, 22], [0.7, 40], [0.8, 40], [0.9, 28], [1, 14]], DEG),
        pit: way([[0, -44], [0.1, -70], [0.2, -98], [0.3, -112], [0.4, -96], [0.5, -50], [0.6, -5], [0.7, 18], [0.8, 26], [0.9, 18], [1, 8]], DEG),
      },
    },
    {
      ground: {
        met: way([[0, 26], [0.25, 30], [0.5, 22], [0.75, 4], [1, -24]], DEG),
        pit: way([[0, 8], [0.12, 0], [0.6, 0], [0.82, -14], [1, -46]], DEG),
      },
      air: {
        go: way([[0, 0], [0.1, 0.03], [0.2, 0.09], [0.3, 0.2], [0.42, 0.36], [0.55, 0.54], [0.68, 0.72], [0.8, 0.86], [0.9, 0.95], [1, 1]]),
        up: way([[0, 0], [0.1, 4], [0.2, 8.5], [0.32, 12.5], [0.44, 14.5], [0.56, 13.8], [0.68, 11], [0.8, 7], [0.92, 2.2], [1, 0]]),
        met: way([[0, -24], [0.1, -42], [0.2, -48], [0.32, -42], [0.44, -20], [0.56, 4], [0.68, 22], [0.8, 34], [0.9, 32], [1, 26]], DEG),
        pit: way([[0, -46], [0.1, -68], [0.2, -78], [0.32, -72], [0.44, -48], [0.56, -18], [0.68, 6], [0.8, 20], [0.9, 18], [1, 8]], DEG),
      },
    },
  ];
})();

/** One leap on the spot, out of a crouch. The hind legs throw the dog up, chest first, with its front paws at its chest.
 * In the air it tips forward, so that it lands on the front paws and then on the hind ones. high: in centimetres; last:
 * whether it stands up afterwards, or stays in the crouch for the next leap. */
function* hop(d, high, last) {
  const G = 981 / d.s;
  const fast = Math.sqrt(2 * G * high); // so fast it leaves the ground
  const T = (2 * fast) / G; // so long it is in the air
  const push = 0.13;
  const from = Object.fromEntries(
    ['px', 'py', 'pp', 'sp', 'cp', 'nk', 'hp'].map((k) => [k, d.v[k]]),
  );
  const soft = 0.1; // seconds until its legs have caught it
  const give = high > 24 ? 1 : 0.9;
  const end = last ? 0.72 : 0.2;
  const long = 6; // so far its hind legs stretch
  const low = -9.6; // how deep it is before the next leap
  const ways = {
    px: [[-push, from.px], [0, 3.5], [T * 0.6, 1], [T, -1], [T + 0.16, last ? -1 : -3], [T + end, last ? 0 : -3]],
    pp: [[-push, from.pp], [0, 0.48], [T * 0.4, 0.3], [T, -0.22], [T + 0.15, last ? 0 : 0.03], [T + end, last ? 0 : 0.03]],
    sp: [[-push, from.sp], [T * 0.12, 0.08], [T * 0.6, -0.04], [T, -0.05], [T + 0.13, -0.1], [T + end, last ? 0 : -0.1]],
    cp: [[-push, from.cp], [T * 0.12, 0.05], [T * 0.7, 0], [T + 0.13, -0.08], [T + end, last ? 0 : -0.06]],
    nk: [[-push, from.nk], [0, 0.02], [T * 0.5, -0.1], [T, 0.16], [T + 0.15, -0.16], [T + end, last ? 0 : -0.12]],
    hp: [[-push, from.hp], [T * 0.5, -0.02], [T, 0.1], [T + end, last ? 0 : 0.14]],
  }; // prettier-ignore
  const front = {
    up: [[-push * 0.75, 0], [0, 15], [T * 0.35, 25], [T * 0.62, 16], [T, 0]],
    met: [[-push * 0.75, 0], [T * 0.05, -0.8], [T * 0.4, -1.2], [T * 0.8, -0.2], [T, 0]],
    pit: [[-push * 0.75, 0], [T * 0.05, -0.8], [T * 0.4, -1], [T * 0.8, -0.2], [T, 0]],
    hx: [[-push * 0.75, 0], [T * 0.4, 3], [T, 0]],
  }; // prettier-ignore
  const late = T + 0.07; // when the hind paws are down
  const hind = {
    up: [[-0.03, 0], [T * 0.2, -4], [T * 0.62, 12], [T, 7], [late, 0]],
    met: [[0, 0], [T * 0.25, 0.1], [T * 0.6, 0.35], [late, 0]],
    pit: [[-push, 0], [0, -0.55], [T * 0.2, -0.95], [T * 0.6, -0.5], [late, 0]],
    hx: [[0, 0], [T * 0.2, -8], [T * 0.65, 6], [late, 0]],
  }; // prettier-ignore
  const all = Object.entries(ways).map(([k, way]) => [[k], through(way)]);
  for (const [k, way] of Object.entries(front)) {
    all.push([F2.map((f) => `${f}_${k}`), through(way)]);
  }
  for (const [k, way] of Object.entries(hind)) all.push([H2.map((f) => `${f}_${k}`), through(way)]);
  const deep = fast * soft * give * Math.exp(-1);
  const t0 = d.t + push;
  d.drive = () => {
    const t = d.t - t0;
    const now = {};
    for (const [names, way] of all) for (const k of names) now[k] = way(t);
    now.jy = t > 0 && t < T ? fast * t - (G / 2) * t * t : 0;
    if (t < 0) {
      now.py = from.py + (long - from.py) * ((t + push) / push) ** 2; // faster and faster, up to the speed of the leap
    } else if (t < T) {
      now.py = long * (1 - t / T) ** 2;
    } else {
      // its legs give way like springs
      const u = (t - T) / soft;
      now.py =
        !last && u > 1
          ? -deep + (low + deep) * min((u - 1) / 1, 1)
          : -fast * soft * give * u * Math.exp(-u);
    }
    d.set(now);
    if (t > -push && t < late) d.plantAll(); // in the air the paws go where the body takes them
  };
  yield push + T + end;
  d.drive = null;
  if (last) d.set({ py: 0, px: 0, pp: 0, sp: 0, cp: 0, nk: 0, hp: 0 });
}

export const TRICKS = {
  *wag(d) {
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'down');
    d.go(
      {
        wag: 0.74,
        wagF: 4.6,
        wig: d.posture === 'stand' ? 1 : 0.35,
        pant: 1,
        earB: 0.5,
        squint: 0.3,
        tu: 0.1,
      },
      0.45,
    );
    if (d.posture === 'stand') {
      for (let i = 0; i < 4; i++) {
        d.go({ py: -1.6, nk: -0.12, hr: i % 2 ? 0.12 : -0.12 }, 0.3);
        yield 0.35;
        d.go({ py: 0, nk: 0.05 }, 0.3);
        yield 0.45;
      }
    } else {
      yield 3.2;
    }
    d.go({ wag: 0.2, wagF: 2.8, wig: 0, earB: 0, squint: 0, tu: 0, hr: 0 }, 0.7);
    d.go({ pant: 0 }, 0.8, 1.2);
    yield 0.5;
  },
  *sit(d) {
    watch(d);
    yield* face(d);
    if (d.posture === 'sit') {
      d.go({ nk: 0.18, hp: 0.05 }, 0.25);
      yield 0.6;
      d.go({ nk: 0.06, hp: 0 }, 0.4);
    }
    yield* to(d, 'sit');
    d.go({ wag: 0.35, wagF: 3.6 }, 0.4);
    yield 1.2;
    d.go({ wag: 0.12, wagF: 2.4, earU: 0 }, 0.8);
  },
  *wave(d, left = Math.random() < 0.5 ? 0 : 1) {
    watch(d);
    yield* face(d);
    yield* to(d, 'sit');
    yield 0.12;
    const f = left ? 'FL' : 'FR';
    const q = left ? 1 : -1;
    d.lead = left;
    d.go({ pz: q * 1.7, pr: q * 0.045, cr: q * 0.07, sw: -q * 0.05 }, 0.38);
    yield 0.2; // weight onto the other leg first
    d.go({ [f + '_free']: 1 }, 0.28);
    d.go(
      { [f + '_bx']: 20, [f + '_by']: 26.5, [f + '_bz']: 4.5, [f + '_bm']: 0.5, [f + '_bp']: -0.6 },
      0.5,
    );
    d.go({ cp: -0.16, nk: 0.1, hr: q * -0.07 }, 0.5);
    d.go({ wave: 1 }, 0.35, 0.32);
    d.go({ pant: 0.8, wag: 0.4, wagF: 4 }, 0.5);
    yield 3;
    d.go({ wave: 0 }, 0.3);
    d.go(
      { [f + '_bx']: 0, [f + '_by']: 5, [f + '_bz']: 0, [f + '_bm']: 0, [f + '_bp']: 0 },
      0.42,
      0.1,
    );
    d.go({ [f + '_free']: 0 }, 0.32, 0.3);
    d.go({ pz: 0, pr: 0, cr: 0, sw: 0, cp: POSES.sit.cp, nk: 0.06, hr: 0 }, 0.5, 0.25);
    d.go({ pant: 0, wag: 0.15, wagF: 2.6, earU: 0 }, 1, 0.8);
    yield 0.75;
  },
  *five(d, left = Math.random() < 0.5 ? 0 : 1) {
    watch(d);
    yield* face(d);
    yield* to(d, 'sit');
    yield 0.1;
    const f = left ? 'FL' : 'FR';
    const q = left ? 1 : -1;
    d.go({ pz: q * 1.6, pr: q * 0.04, cr: q * 0.06 }, 0.32);
    yield 0.16;
    d.go({ [f + '_free']: 1 }, 0.2);
    d.go(
      { [f + '_bx']: 22, [f + '_by']: 19, [f + '_bz']: 2, [f + '_bm']: 0.6, [f + '_bp']: -0.1 },
      0.24,
    );
    d.go({ cp: -0.1, nk: 0.1 }, 0.4);
    yield 0.2;
    d.go(
      {
        [f + '_bx']: 28.5,
        [f + '_by']: 28,
        [f + '_bz']: 3.5,
        [f + '_bm']: 1.45,
        [f + '_bp']: 0.95,
      },
      0.24,
    );
    yield 0.3;
    d.go({ [f + '_bx']: 26.8 }, 0.07);
    d.go({ [f + '_bx']: 28 }, 0.16, 0.07);
    d.go({ wag: 0.5, wagF: 4.4, pant: 0.9 }, 0.3);
    yield 1.15; // the tap, then hold
    d.go({ [f + '_bx']: 0, [f + '_by']: 4, [f + '_bz']: 0, [f + '_bm']: 0, [f + '_bp']: 0 }, 0.4);
    d.go({ [f + '_free']: 0 }, 0.3, 0.22);
    d.go({ pz: 0, pr: 0, cr: 0, cp: POSES.sit.cp, nk: 0.06 }, 0.45, 0.2);
    d.go({ pant: 0, wag: 0.15, wagF: 2.6, earU: 0 }, 1, 0.8);
    yield 0.7;
  },
  *spin(d, turns = 2, dir = Math.random() < 0.5 ? 1 : -1) {
    // A dog that spins does not turn round its middle: it walks forward on a small circle beside it, bent like a C and
    // with its nose in front. So the paws land one before the other, and no leg has to cross another one.
    const s = d.s;
    watch(d);
    yield* to(d, 'stand', 0.85);
    // it looks where it will go
    d.go({ look: 0.2, earU: 0.2, nw: dir * 0.35, hw: dir * 0.3, bend: dir * 0.3, py: -1.5 }, 0.3);
    yield 0.18;
    d.go(
      {
        bend: dir * 1.1,
        nw: dir * 0.62,
        hw: dir * 0.3,
        look: 0,
        hp: -0.1,
        nk: -0.16,
        py: -3,
        gait: 0.3,
        ts: -dir * 0.45,
        tu: 0.15,
        wag: 0.1,
        ...feet(F2, { hx: -3.5, hz: 3 }),
        ...feet(H2, { hx: 6.5, hz: 2.4 }), // the hind paws step under the belly
      },
      0.42,
    );
    const fast = 4; // radians a second
    const [up, down] = [0.8, 0.6]; // seconds until it is that fast, and until it stands again
    const T = (turns * 2 * PI) / fast + (up + down) / 2;
    const y0 = d.yaw;
    const t0 = d.t;
    const area = (x) => (x <= 0 ? 0 : x < 1 ? x ** 3 * (1 - x / 2) : x - 0.5); // below a smooth step
    const angle = (t) => fast * (up * area(t / up) - down * area((t - T + down) / down));
    // the middle of the circle, seen from the body: a little in front of the hips, and to the side
    const mx = -14 * s - d.pivot;
    const mz = -dir * 16.5 * s;
    const x0 = d.x + mx * cos(y0) + mz * sin(y0);
    const z0 = d.z - mx * sin(y0) + mz * cos(y0);
    d.path = (time) => {
      const yaw = y0 + dir * angle(min(time - t0, T));
      const c = cos(yaw);
      const n = sin(yaw);
      return { x: x0 - mx * c - mz * n, z: z0 + mx * n - mz * c, yaw };
    };
    d.drive = () => Object.assign(d, d.path(d.t));
    d.stepping = false; // whatever its paws were doing, a new round begins
    // Four rounds of steps to a turn, so its legs are apart whenever it looks at the camera. The inner front paw goes
    // first, and on each side the hind paw lands before the front one.
    const lands = dir > 0 ? [0.65, 0.15, 0.5, 0] : [0.15, 0.65, 0, 0.5];
    d.steps = {
      ...{ often: (4.05 * fast) / (2 * PI), planted: 0.54, lands },
      first: FEET.indexOf(dir > 0 ? 'FL' : 'FR'),
    };
    yield T - 0.45;
    d.go(
      {
        ...{ bend: 0, nw: 0, hw: 0, hp: 0, nk: 0, py: 0, look: 1, ts: 0, tu: 0, gait: 0 },
        ...feet(ALL, { hx: 0, hz: 0 }),
      },
      0.5,
    );
    yield 0.45;
    d.drive = d.path = d.steps = null;
    yield 0.25;
    happy(d, 1.6);
    yield 0.5;
  },
  *down(d) {
    watch(d);
    yield* face(d, 1.7);
    yield* to(d, 'down');
    d.go({ wag: 0.3, wagF: 3.4 }, 0.4);
    yield 1;
    d.go({ wag: 0.12, wagF: 2.4, earU: 0 }, 0.8);
  },
  *roll(d, rounds = 1) {
    watch(d);
    yield* face(d);
    yield* to(d, 'down');
    yield 0.1;
    const mid = -(d.x * sin(d.yaw) + d.z * cos(d.yaw));
    const dir = abs(mid) > 4 ? Math.sign(mid) : Math.random() < 0.5 ? 1 : -1;
    const z0 = d.z;
    const x0 = d.x;
    const r = 10.5 * d.s;
    d.posture = 'back'; // roll toward the middle of the scene
    d.go({ look: 0, fol: 1, nr: dir * 0.35, nw: -dir * 0.3, nk: -0.1, earU: 0 }, 0.4);
    d.go({ lr: 0, lf: 0 }, 0.35);
    fold(d);
    layTail(d);
    d.go(
      {
        ...feet(F2, { bx: 4, by: 15, bm: -1.1, bp: -1.2, spl: 0 }),
        ...feet(H2, { bx: 11, by: 13, bm: 0.55, bp: -0.5, spl: 0.2 }),
      },
      0.6,
      0.22,
    );
    yield 0.14;
    const p0 = d.v.pr;
    const T = 1.75;
    const t0 = d.t;
    const c = cos(d.yaw);
    const n = sin(d.yaw);
    d.drive = () => {
      const s = min((d.t - t0) / T, 1);
      const e = s < 0.5 ? 0.5 * (2 * s) ** 1.7 : 1 - 0.5 * (2 - 2 * s) ** 1.7;
      const a = e * 2 * PI;
      d.set({
        pr: p0 * (1 - e) + dir * a,
        cr: dir * 0.3 * sin(min(s * 1.6, 1) * PI) * (s < 0.625 ? 1 : 0),
        sr: dir * 0.12 * sin(s * PI),
      });
      const w = dir * a * r * 0.86;
      d.x = x0 + n * w;
      d.z = z0 + c * w;
    };
    yield 0.5;
    d.go({ paddle: 0.7 }, 0.25);
    d.go({ paddle: 0 }, 0.3, 0.45);
    yield 0.6;
    d.go({ ...HEAD, fol: 0 }, 0.55);
    const p = POSES.down;
    unfold(d, 0.8, 0);
    liftTail(d);
    d.go({ lr: p.lr, lf: p.lf }, 0.4, 0.35);
    yield T - 1.24 + 0.1;
    d.drive = null;
    d.set({ pr: 0, cr: 0, sr: 0 });
    d.posture = 'down';
    d.go({ look: 1 }, 0.3);
    if (rounds > 1) {
      // and over again, back to where it was
      d.go({ wag: 0.5, wagF: 4.2 }, 0.3);
      yield 0.55;
      yield* TRICKS.roll(d, rounds - 1);
      return;
    }
    yield 0.25;
    happy(d, 2);
    yield 0.4;
    yield* to(d, 'sit', 0.85);
    yield 0.3;
  },
  *dead(d) {
    // "bang!"
    watch(d);
    yield* face(d);
    yield* to(d, 'down', 0.8);
    yield 0.15;
    const q = -side(d); // its legs and its face are to be seen, not its back
    const N = q > 0 ? 'R' : 'L';
    const O = q > 0 ? 'L' : 'R';
    d.go({ nk: 0.22, hp: 0.1, earB: 0.4 }, 0.12);
    yield 0.14;
    fold(d);
    layTail(d);
    d.go({ pr: q * 1.62, look: 0, fol: 1, gh: 1, lr: 0, lf: 0, wag: 0.02 }, 0.75);
    d.go({ nk: -0.3, hp: -0.5, nw: -q * 0.2, hw: -q * 0.2 }, 0.8, 0.12); // the nose sinks toward the paws
    d.go(
      {
        ...feet(FEET, { spl: 0 }),
        ...feet(['F' + N], { bx: 13, by: 4, bz: 6, bm: -0.2, bp: -0.5 }),
        ...feet(['F' + O], { bx: 18, by: 6, bz: -13, bm: -0.3, bp: -0.6 }),
        ...feet(['H' + N], { bx: 7, by: 5, bz: 6, bm: 0.25, bp: -0.35 }),
        ...feet(['H' + O], { bx: 3, by: 4, bz: -13, bm: 0.2, bp: -0.35 }),
      },
      0.65,
      0.1,
    );
    d.go({ jaw: 0.35, tong: 0.7 }, 0.4, 0.5);
    d.go({ blink: 1 }, 0.3, 0.62);
    d.go({ breath: 0.8 }, 0.4);
    d.go({ earB: 0 }, 0.3, 0.5);
    d.posture = 'side';
    yield 2.35;
    d.go({ blink: 0.55 }, 0.3);
    yield 0.7;
    d.go({ blink: 1 }, 0.15);
    yield 0.6;
    d.go({ wag: 0.16, wagF: 3 }, 0.25);
    yield 0.8;
    d.go({ wag: 0 }, 0.2);
    yield 0.5; // a peek, and the tail gives it away
    d.go({ breath: 1, blink: 0, jaw: 0, tong: 0 }, 0.2);
    yield* to(d, 'sit', 0.8);
    happy(d, 2);
    yield 0.5;
  },
  *belly(d) {
    watch(d);
    yield* face(d);
    yield* to(d, 'down', 0.85);
    const q = side(d);
    d.go({ look: 0, fol: 1, nr: q * 0.2, lr: 0, lf: 0, earU: 0 }, 0.35);
    fold(d);
    layTail(d);
    d.go(
      {
        ...feet(F2, { bx: 3, by: 17, bz: 1.5, bm: -1.25, bp: -1.5, spl: 0.1 }),
        ...feet(H2, { bx: 9, by: 12, bz: 5, bm: 0.5, bp: -0.4, spl: 0.7 }),
      },
      0.6,
      0.3,
    );
    d.go({ pr: q * 2.92 }, 0.95, 0.1);
    d.go({ hp: 0.1, nk: 0.1 }, 0.6, 0.4);
    d.posture = 'back';
    yield 1.05;
    d.go({ paddle: 1, wag: 0.3, wagF: 3.2, pant: 0.9, squint: 0.5 }, 0.4);
    yield 3.4;
    d.go({ paddle: 0, pant: 0, squint: 0, wag: 0.2 }, 0.35);
    yield 0.3;
    yield* to(d, 'sit', 0.85);
    happy(d, 1.6);
    yield 0.4;
  },
  *beg(d) {
    watch(d);
    yield* face(d);
    yield* to(d, 'sit');
    yield 0.1;
    d.go({ nk: -0.12, px: -1, lr: 2 }, 0.26);
    yield 0.2;
    d.go({ ...feet(F2, { free: 1 }) }, 0.25);
    // the paws fold first and then rise along the chest
    d.go({ ...feet(F2, { bm: -1.5, bp: -2.25 }) }, 0.3);
    d.go({ ...feet(F2, { bx: -1.5 }) }, 0.2);
    d.go({ ...feet(F2, { bx: 1.5, bz: -1.2 }) }, 0.35, 0.2);
    d.go({ ...feet(F2, { by: 21 }) }, 0.5);
    d.go({ pp: 1.46, sp: 0.02, cp: -0.1, px: -5, lr: 3, nk: 0.02, hp: 0 }, 0.62);
    d.go({ wob: 1 }, 0.5, 0.4);
    d.go({ wag: 0.3, wagF: 3.6 }, 0.4);
    yield 3.1;
    d.go({ wob: 0 }, 0.25);
    d.go(
      {
        pp: POSES.sit.pp,
        sp: POSES.sit.sp,
        cp: POSES.sit.cp,
        px: POSES.sit.px,
        lr: POSES.sit.lr,
        nk: 0.06,
      },
      0.5,
    );
    d.go({ ...feet(F2, { bx: 0, bz: 0 }) }, 0.4);
    d.go({ ...feet(F2, { by: 3 }) }, 0.42);
    d.go({ ...feet(F2, { bm: 0, bp: 0 }) }, 0.26, 0.18);
    d.go(feet(F2, { free: 0 }), 0.25, 0.26);
    yield 0.55;
    happy(d, 1.8);
    yield 0.3;
  },
  *bow(d) {
    watch(d);
    yield* face(d);
    yield* to(d, 'stand', 0.85);
    d.go({ px: -3, nk: 0.08 }, 0.2);
    yield 0.12;
    d.go(
      {
        px: -5,
        py: -3,
        pp: -0.36,
        sp: -0.16,
        cp: -0.02,
        gf: 0.9,
        lf: 5.5,
        nk: 0.36,
        hp: 0.12,
        earB: -0.1,
      },
      0.62,
      0.06,
    );
    d.brisk = 1.5;
    d.go({ ...feet(F2, { hx: 14, hz: 1.4 }) }, 0.4);
    d.go({ ...feet(F2, { met: 1.18 }) }, 0.4, 0.2);
    d.go({ ...feet(H2, { hx: -1.5, hz: 1 }) }, 0.4);
    d.go({ wag: 0.4, wagF: 4.2, wig: 0.8, tu: 0.12, pant: 1 }, 0.4, 0.15);
    yield 2.6;
    d.go({ px: 0, py: 0, pp: 0, sp: 0, cp: 0, gf: 0, lf: 0, nk: 0, hp: 0 }, 0.5);
    d.go({ ...feet(FEET, { met: 0 }) }, 0.4, 0.12);
    d.go({ ...feet(FEET, GROUND) }, 0.4, 0.26);
    d.go({ wag: 0.25, wagF: 3, wig: 0, tu: 0, earB: 0 }, 0.8);
    d.go({ pant: 0 }, 0.8, 1.5);
    yield 0.7;
    d.brisk = 1;
  },
  *shake(d) {
    yield* to(d, 'stand', 0.85);
    d.go({ look: 0, nk: -0.32, hp: -0.05, py: -2, earB: 0.1, ...feet(FEET, { hz: 1.1 }) }, 0.35);
    yield 0.32;
    d.go({ shake: 1 }, 0.28);
    yield 1.35;
    d.go({ shake: 0 }, 0.38);
    yield 0.3;
    d.go({ look: 1, nk: 0, hp: 0, py: 0, earB: 0, ...feet(FEET, { hz: 0 }) }, 0.45);
    yield 0.6;
  },
  *tilt(d) {
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'sit');
    watch(d);
    yield* face(d);
    const q = Math.random() < 0.5 ? 1 : -1;
    d.go({ pant: 0, earU: 1 }, 0.25);
    d.go({ hr: q * 0.46, nr: q * 0.1, hw: -q * 0.08, nk: 0.1 }, 0.34, 0.08);
    yield 1.5;
    d.go({ hr: -q * 0.42, nr: -q * 0.1, hw: q * 0.08 }, 0.38);
    yield 1.4;
    d.go({ hr: 0, nr: 0, hw: 0, nk: d.posture === 'sit' ? 0.06 : 0, earU: 0.2 }, 0.4);
    d.go({ wag: 0.4, wagF: 3.8 }, 0.3);
    d.go({ wag: 0.12, wagF: 2.5, earU: 0 }, 0.8, 1.2);
    yield 0.5;
  },
  *jump(d) {
    watch(d);
    yield* to(d, 'stand', 0.8);
    const hops = [21, 27]; // centimetres
    d.go({ earB: 0.3 }, 0.24);
    // It sinks onto its hind legs first, and then throws up its chest.
    d.go({ py: -10.5, px: -3, pp: 0.03, sp: -0.1, cp: -0.06, nk: -0.12, hp: 0.14 }, 0.34);
    yield 0.36;
    for (const [i, high] of hops.entries()) {
      yield* hop(d, high, i === hops.length - 1);
    }
    d.go({ earB: 0 }, 0.4);
    yield 0.15;
    happy(d, 1.8);
    yield 0.3;
  },
  *walk(d) {
    // round a ring behind its spot, away from the trainer, and home again
    watch(d);
    yield* to(d, 'stand', 0.9);
    d.go({ px: 2, look: 0.35, wag: 0.24, wagF: 2, earU: 0 }, 0.5); // it leans into its first step
    yield 0.15;
    const way = ring(d, {
      R: 74,
      fast: 78 * (0.6 + 0.4 * d.s),
      start: 62,
      stop: 60,
      tight: 36,
      ahead: 40,
    });
    d.brisk = 1.24;
    d.go({ px: 0 }, 0.5, 0.4);
    yield* follow(d, way, 0.5);
    d.go({ wag: 0.15, wagF: 2.6 }, 0.6);
    yield 0.4;
  },
  *run(d) {
    // the same ring in a canter, as street dogs go: both hind paws, both front paws, and then a moment in which none of
    // them is on the ground
    watch(d);
    yield* to(d, 'stand', 0.9);
    d.go({ look: 0.3, wag: 0.06, wagF: 2.2, earU: 0, tu: 0.1, py: -5, px: -2, pp: 0.05 }, 0.26);
    yield 0.26;
    const s = d.s;
    const way = ring(d, {
      R: 96,
      fast: 245 * (0.5 + 0.5 * s),
      start: 330,
      stop: 230,
      tight: 60,
      ahead: 60,
    });
    d.go({ py: 0, px: 0, pp: 0, pant: 0.9 }, 0.4);
    const left = way.side > 0; // the inner front paw lands last, and the inner hind paw first
    const lands = left ? [0.35, 0.52, 0.14, 0] : [0.52, 0.35, 0, 0.14];
    d.steps = { often: 2, planted: 0.5, lands, first: left ? 0 : 1, leg: STRIDE, much: 0 };
    const still = {
      ...{ pp: 0, py: 0, sp: 0, cp: 0, nk: 0, hp: 0 },
      ...feet(F2, { hx: 0 }),
      ...feet(H2, { hx: 0 }),
    };
    const was = { ...still };
    way.tick = (speed) => {
      const f = min(speed / way.fast, 1);
      const much = f * f * (3 - 2 * f);
      d.steps.often = 1.8 + 0.45 * f;
      d.steps.planted = 0.6 - 0.3 * f;
      d.steps.much = much;
      /** A wave with its top at this moment of a round. */
      const top = (at) => cos((d.phase - at) * 2 * PI);
      const now = {
        py: much * (3.6 * top(0.8) + 1), // the hips are highest while it flies, and sink onto the hind legs
        pp: much * (0.075 * top(0.14) - 0.035), // the chest goes up over the hind legs, and down over the front ones
        sp: much * (0.14 * top(0.32) - 0.02), // the back is round while the hind legs come forward, and long when they have pushed
        cp: much * (0.09 * top(0.25) - 0.02),
        nk: much * (0.09 * top(0.05) - 0.14),
        hp: much * 0.05 * top(0.1),
        ...feet(F2, { hx: -4 * much }),
        ...feet(H2, { hx: 3 * much }),
      };
      // on top of what these controls do anyway
      for (const k in now) {
        d.v[k] += now[k] - was[k];
        was[k] = now[k];
      }
    };
    yield* follow(d, way, 0.45);
    d.steps = null;
    d.go(still, 0.3);
    happy(d, 2.2);
    yield 0.5;
  },
  *pet(d) {
    // leans into the hand
    if (d.posture === 'side' || d.posture === 'back') {
      d.go({ wag: 0.5, wagF: 4, paddle: 0.8, squint: 0.6 }, 0.3);
      yield 1.8;
      d.go({ paddle: 0, squint: 0, wag: 0.15 }, 0.4);
      yield 0.4;
      return;
    }
    const q = Math.random() < 0.5 ? 1 : -1;
    d.go(
      {
        earB: 0.9,
        squint: 0.75,
        hr: q * 0.3,
        nk: d.posture === 'sit' ? 0.16 : 0.08,
        hp: 0.16,
        wag: 0.55,
        wagF: 3.8,
        wig: d.posture === 'stand' ? 0.6 : 0.2,
      },
      0.3,
    );
    yield 1.1;
    d.go({ hr: -q * 0.16, blink: 0.8 }, 0.5);
    yield 0.9;
    d.go(
      { blink: 0, squint: 0.2, hr: 0, hp: 0, nk: d.posture === 'sit' ? 0.06 : 0, earB: 0.1 },
      0.5,
    );
    d.go({ tong: 0.7, jaw: 0.35 }, 0.15, 0.3);
    d.go({ tong: 0, jaw: 0 }, 0.2, 0.5);
    yield 0.8;
    d.go({ earB: 0, squint: 0, wag: 0.15, wagF: 2.6, wig: 0 }, 0.6);
    yield 0.3;
  },
  *rise(d) {
    yield* to(d, 'stand');
    yield 0.3;
  },
  *nap(d) {
    // keeps the person company while they work: lies down, watches for a while, then dozes off
    yield 0.25;
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'down');
    yield* face(d, 1.9);
    yield* to(d, 'down', 1.15);
    d.go({ wag: 0.04, wagF: 1.6, earU: 0, pant: 0, tu: -0.1 }, 1.2);
    yield rand(4, 7);
    const q = NAP.side(d);
    d.go(...NAP.head(q));
    d.go(...NAP.tail(q, d.info.tailPose));
    d.go({ breath: 0.8 }, 3);
    yield 2.2;
    d.go({ breath: 1.15 }, 0.6);
    d.go({ breath: 0.7 }, 2.5, 1);
    yield rand(2, 5);
    d.go({ blink: 0.45 }, 1.5);
    yield 1.8;
    d.go({ blink: 0.1 }, 0.5);
    yield rand(0.8, 2);
    d.go({ blink: 0.6 }, 1.4);
    yield 1.6;
    d.go({ blink: 1, squint: 0.2 }, 1.8);
    yield 3;
    while (true) {
      // asleep: now and then an ear, an eye or a sigh
      yield rand(7, 16);
      const k = Math.random();
      if (k < 0.3) {
        d.go({ earU: 0.6 }, 0.15);
        d.go({ earU: 0 }, 0.5, 0.5);
      } else if (k < 0.55) {
        d.go({ breath: 1.3 }, 0.5);
        d.go({ breath: 0.7 }, 2, 1.4);
      } else if (k < 0.75) {
        d.go({ blink: 0.35, earU: 0.5 }, 0.35);
        yield rand(1, 2.4);
        d.go({ blink: 1, earU: 0 }, 0.9);
      } else if (k < 0.9) {
        d.go({ tong: 0.4, jaw: 0.16 }, 0.2);
        d.go({ tong: 0, jaw: 0 }, 0.25, 0.24);
      } else {
        d.go({ ts: q * 0.9 }, 0.6);
        d.go({ ts: q * 0.5 }, 0.9, 0.6);
      }
    }
  },
  *settle(d) {
    // lies down with its head up and half-closed eyes, for breathing together
    yield 0.25;
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'down');
    yield* face(d, 1.6);
    yield* to(d, 'down', 1.1);
    d.go({ wag: 0.03, wagF: 1.6, earB: 0.3, squint: 0.5, blink: 0.25, nk: 0.02, pant: 0 }, 1.5);
    while (true) {
      yield rand(5, 9);
      d.go({ blink: 0.85 }, 0.8);
      d.go({ blink: 0.25 }, 0.9, 1.6);
    }
  },
  *gaze(d, sec = 18) {
    // looks at something far away
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'down');
    yield* to(d, 'sit', 0.9);
    const q = side(d);
    d.go(
      { look: 0, nw: q * 0.42, hw: q * 0.5, nk: 0.16, hp: 0.06, earU: 0.9, pant: 0, wag: 0.05 },
      0.8,
    );
    yield 1;
    for (let t = 1; t < sec; t += 3) {
      d.go({ hw: q * rand(0.34, 0.62), hp: rand(0, 0.12), earU: rand(0.4, 1) }, 0.45);
      yield 3;
    }
    d.go({ look: 1, nw: 0, hw: 0, nk: 0.06, hp: 0, earU: 0 }, 0.6);
    yield 0.5;
    happy(d, 1.6);
    yield 0.4;
  },
  *treat(d) {
    // catches a biscuit out of the air; d.toss tells the page where the biscuit is on its way
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'down', 0.85);
    watch(d);
    yield* face(d, 1.1);
    if (d.posture === 'stand') yield* to(d, 'sit', 0.85);
    const n0 = d.posture === 'sit' ? 0.06 : 0;
    d.go({ nk: n0 + 0.12, hp: 0.1, wag: 0.5, wagF: 4.2 }, 0.3);
    yield 0.42;
    const T = 0.66;
    d.toss = { t0: d.t, T };
    d.go({ nk: n0 + 0.24, hp: 0.24 }, 0.34, 0.14);
    d.go({ jaw: 1, tong: 0.1, earB: 0.3 }, 0.2, 0.3);
    yield T;
    d.toss = null;
    d.go({ jaw: 0.06, nk: n0 + 0.3 }, 0.07);
    d.go({ nk: n0 + 0.04, hp: -0.04, earB: 0, squint: 0.35 }, 0.3, 0.08);
    yield 0.3;
    for (let i = 0; i < 6; i++) {
      d.go({ jaw: 0.34, hr: (i % 2 ? 1 : -1) * 0.05 }, 0.1);
      yield 0.12;
      d.go({ jaw: 0.04 }, 0.1);
      yield 0.13;
    }
    d.go({ squint: 0, hr: 0, nk: n0, hp: 0 }, 0.4);
    for (let i = 0; i < 2; i++) {
      d.go({ tong: 0.75, jaw: 0.3 }, 0.14);
      yield 0.2;
      d.go({ tong: 0, jaw: 0 }, 0.16);
      yield 0.24;
    }
    happy(d, 2);
    yield 0.5;
  },
  *drink(d) {
    // a bowl of water; d.bowl is how far it has appeared
    if (d.posture === 'side' || d.posture === 'back') yield* to(d, 'down');
    yield* face(d, 1.25);
    yield* to(d, 'stand', 0.9);
    const t0 = d.t;
    d.drive = () => {
      d.bowl = min((d.t - t0) / 0.35, 1);
      if (d.bowl === 1) d.drive = null;
    };
    d.go({ earU: 0.5, look: 0.2 }, 0.3);
    yield 0.5;
    d.go(
      { look: 0, nk: d.dip.nk, hp: -0.78, px: 2, py: -5, cp: -0.25, earU: 0, wag: 0.1, wagF: 2 },
      1,
    );
    yield 1.1;
    for (let i = 0; i < 17; i++) {
      d.go({ tong: 0.95, jaw: 0.32, hp: -0.81 }, 0.1);
      yield 0.125;
      d.go({ tong: 0.12, jaw: 0.12, hp: -0.75 }, 0.1);
      yield 0.125;
    }
    d.go({ tong: 0, jaw: 0 }, 0.15);
    d.go({ nk: 0.05, hp: 0, px: 0, py: 0, cp: 0, look: 1 }, 0.7);
    yield 0.75;
    for (let i = 0; i < 2; i++) {
      d.go({ tong: 0.8, jaw: 0.35 }, 0.13);
      yield 0.2;
      d.go({ tong: 0, jaw: 0 }, 0.15);
      yield 0.22;
    }
    const t1 = d.t;
    d.drive = () => {
      d.bowl = 1 - min((d.t - t1) / 0.35, 1);
      if (d.bowl === 0) d.drive = null;
    };
    happy(d, 1.8);
    yield 0.6;
    d.go({ nk: 0 }, 0.3);
    yield 0.2;
  },
  *turnTo(d, a) {
    yield* turn(d, a);
    yield 0.2;
  },
};

function brake(d) {
  // a dog in full flight needs a few steps to stop
  let v = hypot(d.vx, d.vz) * Math.sign(d.vx * cos(d.yaw) - d.vz * sin(d.yaw) || 1);
  let w = d.w;
  if (abs(v) < 12 && abs(w) < 0.6) return null;
  return (dt) => {
    const k = Math.exp(-dt * 7);
    v *= k;
    w *= k;
    d.yaw += w * dt;
    d.x += cos(d.yaw) * v * dt;
    d.z -= sin(d.yaw) * v * dt;
    if (abs(v) < 6 && abs(w) < 0.35) d.drive = null;
  };
}
export function play(d, name, ...args) {
  // start a trick from whatever the dog is doing now
  const air = d.v.jy > 0.5;
  const side = d.posture === 'side' || d.posture === 'back';
  d.drive = air ? d.drive : side ? null : brake(d);
  d.queue = [];
  clear(d, side);
  const low = d.posture === 'stand' && d.v.gf > 0.25;
  const base = POSES[d.posture];
  if (base) {
    d.go(base, 0.45);
    if (low) {
      d.queue = d.queue.filter((q) => !/_(hx|hz|yw)$/.test(q.k));
      d.go(feet(ALL, { hx: 0, hz: 0, yw: 0 }), 0.35, 0.22);
    }
  }
  if (!air) d.go({ jy: 0, ...feet(ALL, { up: 0, pit: 0 }) }, 0.2);
  d.v.pr = wrap(d.v.pr);
  d.go({ wag: 0.16, wagF: 2.6, pant: 0, gait: 0, breath: 1 }, 0.5);
  d.wait = low ? 0.4 : 0;
  d.busy = true;
  d.name = name;
  d.path = d.steps = null;
  d.brisk = 1;
  d.glued = 0;
  d.toss = null;
  d.bowl = 0;
  d.script = (function* () {
    while (d.drive) yield 0.02;
    yield* TRICKS[name](d, ...args);
  })();
}
