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
  d.go({ px: 4, nk: -0.16 }, 0.3 * k);
  d.go({ gr: 0, lr: 0 }, 0.35 * k);
  d.go({ pp: 0, sp: 0, cp: 0, py: 0 }, 0.62 * k, 0.06 * k);
  d.go(feet(H2, GROUND), 0.45 * k, SIT.stay * k);
  d.go(feet(F2, GROUND), 0.5 * k, 0.2 * k);
  d.go({ px: 0, nk: 0 }, 0.4 * k, 0.4 * k);
  d.go({ pr: 0, cr: 0, pz: 0, pw: 0, sw: 0, cw: 0 }, 0.4 * k);
  yield 0.45 * k;
  d.posture = 'stand';
  yield 0.3 * k;
}
function* lieDown(d, k) {
  const p = POSES.down;
  d.go({ nk: -0.35, hp: -0.12 }, 0.4 * k);
  d.go(feet(F2, DOWN.front), 0.78 * k);
  d.go({ pp: p.pp, sp: p.sp, cp: p.cp }, 0.85 * k, 0.05 * k);
  d.go({ gf: 1, lf: p.lf, lr: p.lr, px: p.px }, 0.8 * k, 0.1 * k);
  d.go(feet(H2, DOWN.hind), 0.6 * k, 0.2 * k);
  d.go({ nk: 0.05, hp: 0 }, 0.55 * k, 0.5 * k);
  yield 0.4 * k;
  d.posture = 'down';
  yield 0.55 * k;
}
function* pushUp(d, k) {
  const p = POSES.sit;
  d.go({ nk: 0.12 }, 0.3 * k);
  d.go({ gf: 0, lf: 0, lr: p.lr }, 0.5 * k);
  d.go({ pp: p.pp, sp: p.sp, cp: p.cp, px: p.px }, 0.7 * k);
  d.go(feet(F2, { met: 0, pit: 0, up: 0, free: 0, spl: 0 }), 0.55 * k);
  d.go(feet(F2, { hx: SIT.front.hx, hz: 0, yw: 0 }), 0.34 * k, 0.5 * k);
  d.go(feet(H2, SIT.hind), 0.6 * k);
  d.go({ nk: 0.06 }, 0.3 * k, 0.4 * k);
  yield 0.5 * k;
  d.posture = 'sit';
  yield 0.46 * k; // the chest comes up first, then the paws walk back under it
}
function* rollBackUp(d, k) {
  // from the side or the back to lying upright
  const turns = Math.round(d.v.pr / (2 * PI)) * 2 * PI;
  d.go({ pr: turns, cr: 0, sr: 0, sw: 0, cw: 0, paddle: 0 }, 0.8 * k);
  d.go({ ...HEAD, look: 1 }, 0.7 * k, 0.2 * k);
  d.go({ ...FACE, ...TAIL }, 0.5 * k);
  const p = POSES.down;
  d.go({ py: p.py, pp: p.pp, sp: p.sp, cp: p.cp, gr: 1, gf: 1, lr: p.lr, lf: p.lf }, 0.7 * k);
  d.go(
    {
      ...feet(F2, DOWN.front),
      ...feet(H2, DOWN.hind),
    },
    0.5 * k,
    0.42 * k,
  );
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
      { [f + '_bx']: 24.5, [f + '_by']: 26, [f + '_bz']: 4, [f + '_bm']: 0.9, [f + '_bp']: -0.35 },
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
  *roll(d) {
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
    d.go(
      {
        ...feet(F2, { free: 1, bx: 4, by: 15, bm: -1.1, bp: -1.2, spl: 0 }),
        ...feet(H2, { free: 1, bx: 11, by: 13, bm: 0.55, bp: -0.5, spl: 0.2 }),
      },
      0.45,
      0.06,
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
    d.go({ paddle: 0 }, 0.3, 0.5);
    yield 0.75;
    d.go({ ...HEAD, fol: 0 }, 0.55);
    const p = POSES.down;
    d.go(
      {
        ...feet(F2, DOWN.front),
        ...feet(H2, DOWN.hind),
      },
      0.45,
      0.12,
    );
    d.go({ lr: p.lr, lf: p.lf }, 0.4, 0.2);
    yield T - 1.39 + 0.1;
    d.drive = null;
    d.set({ pr: 0, cr: 0, sr: 0 });
    d.posture = 'down';
    d.go({ look: 1 }, 0.3);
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
    const q = side(d);
    const N = q > 0 ? 'R' : 'L';
    const O = q > 0 ? 'L' : 'R';
    d.go({ nk: 0.22, hp: 0.1, earB: 0.4 }, 0.12);
    yield 0.14;
    d.go({ pr: q * 1.5, look: 0, fol: 1, gh: 1, lr: 0, lf: 0, wag: 0.02 }, 0.75);
    d.go(
      {
        ...feet(FEET, { free: 1, spl: 0 }),
        ...feet(['F' + N], { bx: 5, by: 3, bz: 0, bm: 0.1, bp: -0.3 }),
        ...feet(['F' + O], { bx: 9, by: 4, bz: -5, bm: 0.1, bp: -0.3 }),
        ...feet(['H' + N], { bx: 7, by: 5, bz: 0, bm: 0.25, bp: -0.35 }),
        ...feet(['H' + O], { bx: 3, by: 4, bz: -5, bm: 0.2, bp: -0.35 }),
      },
      0.6,
    );
    d.go({ jaw: 0.35, tong: 0.7 }, 0.4, 0.5);
    d.go({ blink: 1 }, 0.3, 0.62);
    d.go({ breath: 0.5 }, 0.4);
    d.go({ earB: 0 }, 0.3, 0.5);
    d.posture = 'side';
    yield 2.35;
    d.go({ blink: 0.55 }, 0.3);
    yield 0.7;
    d.go({ blink: 1 }, 0.15);
    yield 0.6;
    d.go({ wag: 0.3, wagF: 2.6 }, 0.2);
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
    d.go(
      {
        ...feet(F2, { free: 1, bx: 3, by: 17, bz: 1.5, bm: -1.25, bp: -1.5, spl: 0.1 }),
        ...feet(H2, { free: 1, bx: 9, by: 12, bz: 5, bm: 0.5, bp: -0.4, spl: 0.7 }),
      },
      0.5,
      0.05,
    );
    d.go({ pr: q * 2.92 }, 0.95, 0.1);
    d.go({ hp: 0.1, nk: 0.1 }, 0.6, 0.4);
    d.posture = 'back';
    yield 1.05;
    d.go({ paddle: 1, wag: 0.5, wagF: 3.8, pant: 0.9, squint: 0.5 }, 0.4);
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
    d.go({ nk: -0.12, px: 1.6 }, 0.22);
    yield 0.2;
    d.go({ ...feet(F2, { free: 1 }) }, 0.25);
    d.go({ ...feet(F2, { bx: 1.5, by: 25, bz: -1.2, bm: -1.5, bp: -2.25 }) }, 0.55);
    d.go({ pp: 1.5, sp: 0.02, cp: -0.1, px: -1.5, lr: 0.6, nk: 0.02, hp: 0 }, 0.62);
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
    d.go({ ...feet(F2, { bx: 0, by: 3, bz: 0, bm: 0, bp: 0 }) }, 0.4);
    d.go(feet(F2, { free: 0 }), 0.25, 0.24);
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
      0.5,
    );
    d.go({ ...feet(F2, { hx: 14, hz: 1.4, met: 1.18 }) }, 0.45);
    d.go({ ...feet(H2, { hx: -1.5, hz: 1 }) }, 0.4);
    d.go({ wag: 0.7, wagF: 4.8, wig: 0.8, tu: 0.5, pant: 1 }, 0.4, 0.15);
    yield 2.6;
    d.go({ px: 0, py: 0, pp: 0, sp: 0, cp: 0, gf: 0, lf: 0, nk: 0, hp: 0 }, 0.5);
    d.go({ ...feet(FEET, { met: 0 }) }, 0.42, 0.05);
    d.go({ ...feet(FEET, GROUND) }, 0.4, 0.26);
    d.go({ wag: 0.25, wagF: 3, wig: 0, tu: 0, earB: 0 }, 0.8);
    d.go({ pant: 0 }, 0.8, 1.5);
    yield 0.7;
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
    for (let i = 0; i < 2; i++) {
      d.go({ py: -11, pp: 0.06, nk: -0.1, hp: 0.12, earB: 0.3 }, 0.24);
      yield 0.25;
      const H = i ? 31 : 24;
      const T = 2 * Math.sqrt((2 * H * d.s) / 981) * 1.12;
      const t0 = d.t;
      d.go({ py: 1, pp: 0.16, nk: 0.22 }, 0.09);
      d.go({ pp: -0.08, nk: 0, earB: -0.3 }, T * 0.6, T * 0.4); // a true ballistic arc
      d.drive = () => {
        const s = min((d.t - t0 - 0.07) / T, 1);
        if (s > 0) {
          const k = 4 * s * (1 - s);
          d.set({
            jy: H * k,
            ...feet(F2, { up: 7 * k, hx: 2 * k, met: -0.7 * k, pit: -0.6 * k }),
            ...feet(H2, {
              up: 4 * k * (s < 0.5 ? 0.6 : 1),
              hx: -3 * k * (1 - s) + 3 * k * s,
              met: 0.1 * k,
              pit: -0.7 * k * (1 - s),
            }),
          });
        }
        if (s >= 1) d.drive = null;
      };
      yield T + 0.07;
      d.drive = null;
      d.set({ jy: 0, ...feet(FEET, { up: 0, hx: 0, met: 0, pit: 0 }) });
      d.go({ py: -7.5, pp: -0.04, earB: 0.2 }, 0.12);
      yield 0.13;
      if (i) d.go({ py: 0, pp: 0, nk: 0, hp: 0, earB: 0 }, 0.42);
    }
    yield 0.3;
    happy(d, 1.8);
    yield 0.3;
  },
  *walk(d, laps = 1, trot = 0) {
    // round a ring behind its spot, away from the trainer, and home again
    watch(d);
    yield* to(d, 'stand', 0.9);
    const R = trot ? 92 : 74;
    const V = trot ? 178 : 78 * (0.6 + 0.4 * d.s);
    const acc = trot ? 210 : 110;
    const tight = 1 / (trot ? 58 : 36);
    const at = Math.atan2(d.aim.z, d.aim.x);
    const heading = (q) => q * 0.8 - at;
    const q = abs(wrap(heading(1) - d.yaw)) <= abs(wrap(heading(-1) - d.yaw)) ? 1 : -1;
    const y0 = heading(q);
    const cx = -sin(y0) * R * q;
    const cz = -cos(y0) * R * q;
    const along = () => {
      const x = (d.x - cx) * q;
      const z = (d.z - cz) * q;
      return hypot(x, z) < 4 ? d.yaw : Math.atan2(x, z);
    }; // the ring's own heading beside the dog
    let v = 0;
    let y = along();
    let left = 2 * PI * laps - q * wrap(y - y0);
    if (left < 3.6) left += 2 * PI;
    left *= R;
    d.go(
      {
        gait: trot,
        look: 0.35,
        wag: trot ? 0.12 : 0.24,
        wagF: trot ? 2.2 : 2,
        earU: 0,
        tu: trot ? 0.1 : 0,
      },
      0.7,
    );
    if (trot) d.go({ pant: 0.9 }, 0.8, 0.6);
    d.drive = (dt) => {
      const ahead = y + (q * (trot ? 58 : 40)) / R;
      const tx = cx + sin(ahead) * R * q - d.x;
      const tz = cz + cos(ahead) * R * q - d.z;
      const k = max(
        -tight,
        min(
          tight,
          (2 * sin(max(-1.5, min(1.5, wrap(Math.atan2(-tz, tx) - d.yaw))))) / hypot(tx, tz),
        ),
      );
      v = min(v + acc * dt, V, Math.sqrt(1.6 * acc * max(left, 0.01)) + 2);
      const s = min(v * dt, max(left, 0));
      d.yaw += (k * s) / 2;
      d.x += cos(d.yaw) * s;
      d.z -= sin(d.yaw) * s;
      d.yaw += (k * s) / 2;
      const n = along();
      left -= wrap(n - y) * q * R;
      y = n;
      const b = left > (trot ? 50 : 22) ? k * 27 : 0;
      d.v.bend += (b - d.v.bend) * (1 - Math.exp(-dt * 6));
      d.v.nw = d.v.bend / 3;
    };
    while (left > (trot ? 50 : 22)) yield 0.05;
    d.go({ look: 1, gait: 0, tu: 0 }, 0.6);
    while (left > 0.4) yield 0.03;
    d.drive = null;
    d.go({ bend: 0, nw: 0 }, 0.3);
    yield 0.35;
    trot ? happy(d, 2.2) : d.go({ wag: 0.15, wagF: 2.6 }, 0.6);
    yield 0.3;
  },
  *run(d) {
    yield* TRICKS.walk(d, 2, 1);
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
  d.toss = null;
  d.bowl = 0;
  d.script = (function* () {
    while (d.drive) yield 0.02;
    yield* TRICKS[name](d, ...args);
  })();
}
