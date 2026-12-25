// How a dog looks that somebody made: its choices, see packages/engine/src/dogs/own.js, turned into a look for the painter.
import { COAT, COLLAR, clean } from '../dogs/own.js';
import { FIVE, puppy, shaped } from './five.js';
import { clip, lerp, light, line, mix, ss } from './maths.js';

const { max, min } = Math;
const bright = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

const EARS = {
  tip: FIVE.shadow.shape.ears,
  up: { size: 0.98, wide: 1.18, point: 0.28, set: [6, 12, 4], thick: 0.9 },
  half: FIVE.toffee.shape.ears,
  side: FIVE.bodhi.shape.ears,
  long: {
    ...{ size: 1.45, wide: 1.35, set: [78, 35, 0], out: 0.4, low: 1.8 },
    ...{ folds: [[0.14, 100, 0.1]], flat: [0.2, 0.45] },
  },
};
const TAILS = {
  curl: FIVE.bodhi.tail,
  up: { up: 0.85, curl: 0.36, side: 0.12 },
  level: FIVE.tiger.tail,
  low: { up: -1.55, curl: 0.22, side: 0.1 },
};
const EYES = { brown: '#3a1f0e', amber: '#8a5a26', blue: '#7ba3bf' };
/** The nose, and the edge of the lids and the lips, which goes with it. */
const NOSES = {
  black: ['#141110', '#120d0b'],
  brown: ['#4c312a', '#22130e'],
  pink: ['#8d5750', '#4a2c25'],
};

const PLAIN = { root: light('#8a5c36'), tip: light('#7a4c2a'), pale: light('#9c7048') };
/** One colour all over, a little darker on the back and on the ears. */
const plain = shaped((q, dye) => {
  const n = q.n1 * 0.6 + q.n2 * 0.35;
  const f = clip(q.head + q.ear);
  let tip = mix(PLAIN.pale, PLAIN.tip, clip(0.5 + ss(-0.7, 0.8, q.ny) * 0.4 + n * 0.45));
  tip = mix(tip, PLAIN.pale, f * ss(5, 1.5, q.hy) * 0.3);
  const dark = f * max(ss(1.6, 1.05, q.eye) * 0.75, ss(17, 19.3, q.hx + n * 0.8) * 0.5);
  const by = (1 - dark * 0.7) * lerp(1, 0.72, ss(0.3, 0.8, q.ear) * (1 - q.earin * 0.5));
  const root = mix(PLAIN.root, PLAIN.pale, 0.2);
  return { root: dye(root), tip: dye(tip.map((v) => v * by)), band: 0.35 };
}, 0.4);

/** How bright the main colour of each coat is. */
const MAIN = {
  ...{ shadow: 0.0165, bodhi: 0.165, rusty: 0.062, tiger: 0.1, toffee: 0.145 },
  plain: bright(PLAIN.tip),
};

/** Turns the main colour of a coat into another one, and keeps its lights and darks. */
function dyed(marks, coat) {
  if (!coat) return undefined;
  const to = light(coat);
  return (colour) => {
    const m = clip(bright(colour) / MAIN[marks], 0.05, 1.9);
    const by = m < 1 ? lerp(0.24, 1, m ** 0.8) : lerp(1, 1.35, m - 1);
    return to.map((v) => min(v * by, 0.95));
  };
}

// How hair of a length lies, in centimetres on the back: read off the five dogs.
const LIE = {
  lift: [[1, 0.28], [1.9, 0.34], [3.6, 0.6], [5.6, 0.85], [9, 0.78]], // prettier-ignore
  side: [[1.35, 0.06], [1.9, 0.07], [3.6, 0.155], [5.6, 0.17], [9, 0.2]], // prettier-ignore
  bend: [[1.35, 0.75], [3.6, 0.85], [9, 0.85]], // prettier-ignore
  droop: [[1.9, 0.05], [3.6, 0.15], [5.6, 0.2], [9, 0.42]], // prettier-ignore
  curl: [[1.35, 0.02], [1.9, 0.03], [3.6, 0.055], [5.6, 0.07], [9, 0.09]], // prettier-ignore
  clump: [[1.35, 0.1], [1.9, 0.3], [3.6, 0.42], [5.6, 0.5], [9, 0.55]], // prettier-ignore
  tuft: [[1.9, 1], [3.6, 1.05], [5.6, 1.3], [9, 1.6]], // prettier-ignore
  deep: [[1.35, 0.72], [1.9, 0.66], [3.6, 0.52], [5.6, 0.45], [9, 0.42]], // prettier-ignore
  skin: [[1.35, 0.85], [1.9, 0.8], [3.6, 0.6], [5.6, 0.45], [9, 0.42]], // prettier-ignore
};
const LONG = 5.6;
const LENGTH = { bodhi: 1.9, shadow: 5.6, rusty: 3.7, tiger: 1.35, toffee: 3.5 };
const PLAINEST = { ...{ bend: 0.75, droop: 0.05, curl: 0.05, tuft: 1 }, deep: 0.45, skin: 0.45 };

/** dog: one of the five by name, a home-made dog, or one of them as a puppy: { puppy: dog }. */
export function lookOf(dog) {
  if (typeof dog === 'string') return FIVE[dog];
  if (dog.puppy) return puppy(lookOf(dog.puppy));
  const d = clean(dog);
  if (!d) throw Error('This is not a dog.');
  const base = FIVE[d.base];
  const S = { ears: {}, ...base.shape };
  const v = (part) => d[part] / 100;
  /** So many times as much, at one end of a slider and at the other. */
  const by = (part, low, high) => lerp(1, v(part) < 0 ? low : high, Math.abs(v(part)));
  const build = v('build');
  // twice as long, or half; but hair that is long already does not become a carpet
  const want = LENGTH[d.base] * 2.1 ** v('fur');
  const length = want < LONG ? want : LONG + (want - LONG) * 0.45;
  const fur = length / LENGTH[d.base];
  const hair = { ...base.hair };
  for (const [name, at] of Object.entries(LIE)) {
    const was = hair[name] ?? PLAINEST[name];
    hair[name] = max(was + line(at, length) - line(at, LENGTH[d.base]), 0.01);
  }
  const [nose, rim] = d.nose === 'own' ? [base.nose, base.rim] : NOSES[d.nose];
  const marks = d.marks === 'plain' ? plain : FIVE[d.marks].colour;
  const dye = dyed(d.marks, COAT[d.coat][1]);
  return {
    ...base,
    shape: {
      ...S,
      size: S.size * by('size', 0.78, 1.16),
      legs: S.legs * by('legs', 0.68, 1.16),
      wide: S.wide * by('build', 0.8, 1.22),
      depth: (S.depth ?? 1) * by('build', 0.92, 1.09),
      tuck: max((S.tuck ?? 0) - build * 2.4, 0),
      neckw: S.neckw * by('build', 0.86, 1.16),
      bone: S.bone * by('build', 0.86, 1.16),
      thigh: S.thigh * by('build', 0.92, 1.12),
      skull: S.skull * by('build', 0.93, 1.08),
      cheek: (S.cheek ?? 0) + max(build, 0) * 0.4,
      muzlen: S.muzlen * by('muzzle', 0.6, 1.3),
      muzw: S.muzw * by('muzzle', 1.06, 0.95),
      ears: d.ears === 'own' ? S.ears : EARS[d.ears],
    },
    long: (q) => {
      // the face, the ears and the lower legs change less than the rest
      const less = clip(q.head + q.ear + (q.fore + q.hind) * ss(30, 16, q.y));
      return base.long(q) * lerp(fur, fur ** 0.4, less);
    },
    colour: (q) => marks(q, dye),
    ...{ nose, rim, hair },
    iris: d.eyes === 'own' ? base.iris : EYES[d.eyes],
    tail: d.tail === 'own' ? base.tail : TAILS[d.tail],
    collar: COLLAR[d.collar][1],
    over: line([[1.9, 0], [3.5, 0.6], [6, 0.8]], length), // prettier-ignore
  };
}
