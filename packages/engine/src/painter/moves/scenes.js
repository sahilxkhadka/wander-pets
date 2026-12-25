// The clips that the painted dogs act. There are two sets of them:
//   films   for the web page, the React package and Chrome: the dog lives in a place and may walk about in it.
//   strips  for VS Code: it walks on the spot, and the ground moves instead.
import { CLIPS, TRICKS, to } from '../../moves/index.js';

const { min, max, sin, PI } = Math;

/** What the dog does in the clips that are not simply a trick. */
export const SCENES = {
  *'stand-sit'(d) {
    d.go({ look: 1, earU: 0.4 }, 0.3);
    yield* to(d, 'sit');
    d.go({ earU: 0 }, 0.5);
    yield 0.1;
  },
  *'sit-down'(d) {
    yield* to(d, 'down');
    yield 0.1;
  },
  *'down-sit'(d) {
    yield* to(d, 'sit');
    yield 0.1;
  },
  *'sit-stand'(d) {
    yield* to(d, 'stand');
    yield 0.1;
  },
  *sleep(d) {
    const q = d.v.ts < 0 ? -1 : 1;
    yield 2.6;
    d.go({ earU: 0.6 }, 0.15);
    d.go({ earU: 0 }, 0.5, 0.5);
    yield 3;
    d.go({ breath: 1.25 }, 0.5);
    d.go({ breath: 0.7 }, 1.6, 1.4);
    yield 2.2;
    d.go({ ts: q * 1.45 }, 0.6);
    d.go({ ts: q * 1.2 }, 0.9, 0.6);
    yield 9;
  },
  *'sleep-down'(d) {
    d.go({ blink: 0.3, earU: 0.7 }, 0.35);
    yield 0.3;
    d.go({ nk: 0.08, nw: 0, hp: 0, hw: 0, gh: 0, earB: 0, earU: 0.2, breath: 1 }, 0.8);
    d.go({ pw: 0, sw: 0, cw: 0, pr: 0 }, 0.9, 0.1);
    d.go({ look: 1, blink: 0, squint: 0 }, 0.5, 0.3);
    d.go({ tu: 0, tc: 0, ts: 0, wag: 0.16, wagF: 2.6 }, 0.9, 0.2);
    yield 0.95;
    d.go({ tong: 0.7, jaw: 0.3 }, 0.14);
    d.go({ tong: 0, jaw: 0, nk: 0.05 }, 0.2, 0.2);
    yield 0.5;
  },
  *calm(d) {
    yield* TRICKS.settle(d);
  },
  *run(d) {
    yield* TRICKS.walk(d, 1, 1);
  },
  *roll(d) {
    // over, and over again to where it was
    yield* TRICKS.roll(d);
    yield* TRICKS.roll(d);
  },
};
/** What some of the tricks are told. */
export const ARGS = { wave: [0], five: [0], spin: [2, 1], gaze: [10] };

// ---- walking on the spot

/** Pictures for one full step of all four paws, at 12 a second. */
export const CYCLE = { go: 10, step: 14, sniff: 12, trot: 6 };

function* stroll(d, name) {
  yield* to(d, 'stand', 0.9);
  const trot = name === 'trot';
  const nose = name === 'sniff';
  const s = d.s;
  const round = CYCLE[name] / 12;
  const fast = (trot ? (1 / round - 1.35) / 0.0043 : (1 / round - 0.72) / 0.0062) * s; // the speed at which a round takes that long
  let v = 0;
  let stop = false;
  d.mill = true;
  d.gone = 0;
  d.go(
    {
      gait: trot ? 1 : 0,
      look: nose ? 0 : 0.42,
      wag: trot ? 0.1 : 0.26,
      wagF: 1 / round / 0.6,
      calm: 0,
      breath: 0,
      earU: 0,
      tu: trot ? 0.12 : 0.05,
      pant: 0,
    },
    0.45,
  );
  if (nose) {
    d.go({ nk: d.dip.nk * 0.9, hp: -0.52, px: 2, py: -4.5, cp: -0.2, earU: 0, earB: 0 }, 0.7);
    yield 0.5;
  }
  d.drive = (dt) => {
    v = stop ? max(v - 190 * s * dt, 0) : min(v + 150 * s * dt, fast);
    d.x += v * dt;
    if (nose) d.v.hw = 0.16 * sin(d.phase * 2 * PI) * min(v / fast, 1);
  };
  yield (trot ? 1.5 : 1.25) + fast / (150 * s);
  const rounds = round * (trot ? 3 : 2);
  d.loop = [d.t, d.t + rounds];
  yield rounds;
  stop = true;
  if (nose) yield 0.25;
  d.go({ gait: 0, look: 1, calm: 1, breath: 1, nk: 0, hp: 0, px: 0, py: 0, cp: 0, tu: 0 }, 0.55);
  while (v > 0.5) yield 0.03;
  d.drive = null;
  d.go({ hw: 0, wag: 0.15, wagF: 2.6 }, 0.4);
  yield 0.75;
}
for (const name in CYCLE) {
  TRICKS[name] = function* (d) {
    yield* stroll(d, name);
  };
}

// ---- which clips there are, and how many pictures a second each of them gets

const all = (names, fps) =>
  Object.fromEntries(names.map((name) => [name, { ...CLIPS[name], fps: fps(name, CLIPS[name]) }]));

const SLOW = { sleep: 8, 'down-sleep': 16, gaze: 12 };
const NOT_IN_STRIPS = ['walk', 'run', 'dead', 'belly', 'treat', 'drink', 'calm'];
const FAST = [
  ...['go', 'step', 'trot', 'jump', 'spin', 'shake', 'wag'],
  ...['stand-sit', 'sit-stand', 'sit-down', 'down-sit'],
];

/** Pictures a second of a strip: many where much moves, few at rest. */
function ofStrip(name, clip) {
  if (FAST.includes(name)) return 24;
  if (name.includes('sleep') && SLOW[name]) return SLOW[name] / 2;
  return clip.sec ? 6 : 12;
}

export const SETS = {
  films: all(Object.keys(CLIPS), (name, clip) => SLOW[name] ?? (clip.sec ? 12 : 24)),
  strips: {
    ...all(
      Object.keys(CLIPS).filter((name) => !NOT_IN_STRIPS.includes(name)),
      ofStrip,
    ),
    ...Object.fromEntries(
      Object.keys(CYCLE).map((name) => [
        name,
        { from: 'stand', to: 'stand', fps: ofStrip(name, {}) },
      ]),
    ),
  },
};
