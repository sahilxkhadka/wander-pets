// Dogs that people make themselves: what can be chosen, and how the choices become a dog.
import { DOGS } from './five.js';
import { ss, lerp, clamp, mix3, noise } from '../body/shape.js';

const hex = (h) =>
  [1, 3, 5].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

export const BODY = [
  ['size', 'Size', 'Small', 'Large'],
  ['legs', 'Legs', 'Short', 'Long'],
  ['build', 'Build', 'Slim', 'Sturdy'],
  ['muzzle', 'Muzzle', 'Short', 'Long'],
  ['fur', 'Fur', 'Short', 'Fluffy'],
];
export const PLACE = {
  snow: 'Snowy pines',
  meadow: 'Summer meadow',
  woods: 'Autumn woods',
  room: 'Living room',
  beach: 'Beach at sunrise',
};
export const MARKS = {
  shadow: 'Tan points',
  bodhi: 'White chest and legs',
  rusty: 'White blaze',
  tiger: 'Brindle',
  toffee: 'White bib',
  plain: 'Plain',
};
export const COAT = {
  natural: ['As it is', null],
  black: ['Black', '#1d1917'],
  brown: ['Brown', '#3f2a1e'],
  red: ['Red', '#7c4a2e'],
  gold: ['Golden', '#b28c5c'],
  cream: ['Cream', '#d9c09a'],
  white: ['White', '#ebe4d6'],
  grey: ['Grey', '#8b8e93'],
};
export const EARS = {
  tip: 'Tipped',
  up: 'Upright',
  half: 'Half folded',
  side: 'To the side',
  long: 'Long and hanging',
};
export const TAIL = {
  curl: 'Curled over',
  up: 'Held up',
  level: 'Straight out',
  low: 'Hanging',
};
export const EYES = {
  brown: ['Brown', ['#2c160a', '#48260f', '#120804'], '#4a2810'],
  amber: ['Amber', ['#6a4320', '#a8752f', '#3a210d'], '#a06c2c'],
  blue: ['Blue', ['#5f86a3', '#a9c6d8', '#23394a'], '#8fb4cc'],
};
export const NOSE = {
  black: ['Black', '#1b1818'],
  brown: ['Brown', '#6b433a'],
  pink: ['Pink', '#a8706a'],
};
export const COLLAR = {
  none: ['None', null],
  red: ['Red', '#a3271f'],
  blue: ['Blue', '#1f4d8a'],
  green: ['Green', '#2f6b3c'],
  yellow: ['Yellow', '#d29a22'],
  purple: ['Purple', '#5d3a86'],
  black: ['Black', '#1c1b1d'],
};

const EAR = {
  tip: {
    base: [2.5, 4, 3],
    up: [-0.12, 0.86, 0.5],
    face: [0.78, -0.05, 0.62],
    len: 8.6,
    w: 2.75,
    cup: 1.5,
    curl: 0.15,
    folds: [[0.52, 2.1, 0.08]],
  },
  up: {
    base: [2.6, 3.8, 3],
    up: [-0.14, 0.9, 0.42],
    face: [0.86, 0, 0.5],
    len: 7.1,
    w: 2.8,
    cup: 1.5,
    curl: 0.08,
    taper: 1.35,
    folds: [],
  },
  half: {
    base: [2.4, 4, 3.2],
    up: [-0.18, 0.78, 0.62],
    face: [0.72, -0.05, 0.68],
    len: 9.6,
    w: 2.6,
    cup: 1.45,
    curl: 0.2,
    folds: [[0.6, 1.95, 0.11]],
  },
  side: {
    base: [2.9, 3.3, 3.7],
    up: [-0.32, 0.3, 0.9],
    face: [0.3, -0.8, 0.3],
    len: 10.4,
    w: 3.1,
    cup: 1.05,
    curl: 0.4,
    taper: 2.2,
    folds: [[0.13, 1.75, 0.09]],
  },
  long: {
    base: [2.9, 2.7, 3.9],
    up: [-0.2, 0.16, 0.96],
    face: [0.25, -0.9, 0.28],
    len: 13.2,
    w: 3.5,
    cup: 0.8,
    curl: 0.3,
    taper: 2.4,
    folds: [[0.1, 1.75, 0.1]],
  },
};
const TAILS = {
  curl: { up: 1.75, curl: 0.5, side: 0.15 },
  up: { up: 1.05, curl: 0.4, side: 0.12 },
  level: { up: 0.65, curl: 0.3, side: 0.1 },
  low: { up: 0.2, curl: 0.28, side: 0.08 },
};
const EARS_OF = { shadow: 'tip', bodhi: 'side', rusty: 'side', tiger: 'side', toffee: 'half' };
const TAIL_OF = { shadow: 'curl', bodhi: 'curl', rusty: 'up', tiger: 'level', toffee: 'up' };
const PLAIN = { root: hex('#8a5c36'), tip: hex('#7a4c2a') };
// how bright the main colour of each coat is; whatever is much brighter than that is a marking and keeps its colour
const MAIN = {
  shadow: 0.0145,
  bodhi: 0.2,
  rusty: 0.078,
  tiger: 0.165,
  toffee: 0.17,
  plain: lum(PLAIN.tip),
};

/** The choices a new dog starts from, taken from one of the five. */
export const startFrom = (id) => {
  const d = DOGS.find((d) => d.id === id) || DOGS[0];
  return {
    base: d.id,
    place: d.set,
    marks: d.id,
    coat: 'natural',
    ears: 'own',
    tail: 'own',
    eyes: 'own',
    nose: 'own',
    collar: d.collar ? 'red' : 'none',
    size: 0,
    legs: 0,
    build: 0,
    muzzle: 0,
    fur: 0,
  };
};

/** Check a dog that comes from storage or from a code somebody pasted. Returns null if it is not a dog. */
export function clean(o) {
  if (!o || typeof o !== 'object' || !DOGS.some((d) => d.id === o.base)) return null;
  const name = String(o.name || '')
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim()
    .slice(0, 24);
  const out = { ...startFrom(o.base) };
  const one = (k, list) => {
    if (Object.hasOwn(list, o[k]) || (o[k] === 'own' && out[k] === 'own')) out[k] = o[k];
  };
  one('place', PLACE);
  one('marks', MARKS);
  one('coat', COAT);
  one('ears', EARS);
  one('tail', TAIL);
  one('eyes', EYES);
  one('nose', NOSE);
  one('collar', COLLAR);
  for (const [k] of BODY) if (Number.isFinite(o[k])) out[k] = clamp(Math.round(o[k]), -100, 100);
  out.name = name || 'My dog';
  out.id = /^own-[a-z0-9]{4,20}$/.test(o.id) ? o.id : null;
  return out;
}

/** One of the five by its name, or a home-made dog with everything filled in that was left out. Null if there is none. */
export function known(dog) {
  if (typeof dog !== 'string') return clean(dog);
  return DOGS.some((d) => d.id === dog) ? dog : null;
}

const SHARE = 'wanderpets1:';
/** A short text that carries a dog to somebody else. */
export const toCode = (dog) => {
  const { id: _, ...rest } = clean(dog); // the id only means something where the dog was made
  return SHARE + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(rest))));
};
/** The dog in such a text, also when it stands in the middle of others or in a link. */
export const fromCode = (text) => {
  try {
    const all = String(text).slice(0, 4000);
    const plain = all.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(`0x${hex}`));
    const code = plain.match(/(?:wanderpets|gooddog)1:([A-Za-z0-9+/]+=*)/)?.[1]; // the project had another name first
    if (!code) return null;
    const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
    return clean(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
};

/** What decides how the dog is grown: two dogs with the same key look the same. */
export const lookKey = (d) =>
  typeof d === 'string'
    ? d
    : [
        d.base,
        d.marks,
        d.coat,
        d.ears,
        d.tail,
        d.eyes,
        d.nose,
        d.collar,
        d.size,
        d.legs,
        d.build,
        d.muzzle,
        d.fur,
      ].join('.');
/** One of the five under another name, wherever it stands? Then its id, else null. */
export function plainOf(d) {
  const o = startFrom(d.base);
  return Object.keys(o).every((k) => k === 'place' || o[k] === d[k]) ? d.base : null;
}
/** The same for a dog of either sort: the five have been painted and filmed, the others not. */
export const fiveOf = (dog) => (typeof dog === 'string' ? dog : plainOf(dog));
export const earsOf = (d) => (d.ears === 'own' ? EARS_OF[d.base] : d.ears);
export const tailOf = (d) => (d.tail === 'own' ? TAIL_OF[d.base] : d.tail);

function plain(c, _r) {
  const n = noise(...c.p.map((v) => v * 0.35)) * 0.6 + noise(...c.p.map((v) => v * 1.3)) * 0.3;
  const up = ss(-0.7, 0.8, c.ny);
  let tip = mix3(PLAIN.root, PLAIN.tip, clamp(0.35 + up * 0.5 + n * 0.35));
  const root = PLAIN.root;
  if (c.head + c.ear > 0.3) {
    tip = mix3(
      tip,
      PLAIN.tip.map((v) => v * 0.45),
      clamp(ss(1.7, 1.15, c.eye) * 0.7 + ss(17.2, 19.4, c.hx) * 0.5),
    );
    if (c.ear > 0.4) tip = tip.map((v) => v * 0.72);
  }
  return [root, tip, 0.3];
}
function dye(color, main, coat) {
  // turn the main colour into another one and keep lights, darks and markings
  if (!coat) return color;
  const C = hex(coat);
  const one = (v) => {
    const q = lum(v) / main;
    const k = ss(2.9, 4.1, q);
    const m = clamp(q, 0.05, 1.9);
    const f = m < 1 ? lerp(0.24, 1, m ** 0.8) : lerp(1, 1.35, m - 1);
    return mix3(
      C.map((x) => Math.min(x * f, 0.95)),
      v,
      k,
    );
  };
  return (c, r) => {
    const [a, b, t] = color(c, r);
    return [one(a), one(b), t];
  };
}

const cache = new Map();
/** The full description of a dog, for the sculptor: one of the five by its id, or one that was made. */
export function dogOf(d) {
  if (typeof d === 'string') return DOGS.find((x) => x.id === d);
  const key = d.id + lookKey(d) + d.name + d.place;
  if (cache.has(key)) return cache.get(key);
  const B = DOGS.find((x) => x.id === d.base);
  const S = B.shape;
  const H = S.head;
  const v = (k) => d[k] / 100;
  const by = (k, down, up = down) => 1 + v(k) * (v(k) < 0 ? down : up);
  const len = {};
  const feather = {};
  const f = 2.1 ** v('fur');
  const slight = f ** 0.4;
  const few = new Set(['head', 'jaw', 'ear', 'fMeta', 'fPaw', 'fLow', 'hLow']);
  for (const k in B.coat.len) len[k] = B.coat.len[k] * (few.has(k) ? slight : f);
  for (const k in B.coat.feather) feather[k] = B.coat.feather[k] * f ** (k === 'ear' ? 0.5 : 1);
  const ears = d.ears === 'own' ? B.ears : EAR[d.ears];
  const collar = COLLAR[d.collar][1];
  const nose = d.nose === 'own' ? B.skin.nose : hex(NOSE[d.nose][1]);
  const pale = d.nose === 'brown' || d.nose === 'pink';
  const out = {
    ...B,
    id: d.id || 'own',
    name: d.name,
    set: d.place,
    blurb: 'your own dog',
    collar,
    shape: {
      ...S,
      size: S.size * by('size', 0.2, 0.16),
      legs: S.legs * by('legs', 0.15, 0.08),
      girth: S.girth * by('build', 0.16, 0.17),
      depth: (S.depth || 1) * by('build', 0.04, 0.03),
      neckW: (S.neckW || 1) * by('build', 0.08, 0.1),
      neck: S.neck * by('build', 0.08, 0.08),
      muscle: S.muscle * by('build', 0.08, 0.1),
      bone: S.bone * by('build', 0.07, 0.1),
      tuck: clamp((S.tuck || 0) - v('build') * 0.25, 0, 0.6),
      head: { ...H, muzLen: H.muzLen * by('muzzle', 0.2, 0.16) },
    },
    ears,
    tailPose: d.tail === 'own' ? B.tailPose : TAILS[d.tail],
    coat: { ...B.coat, len, feather },
    skin: { ...B.skin, nose, ...(pale ? { rim: hex('#5a3a2c'), lip: hex('#6d4438') } : {}) },
    iris: d.eyes === 'own' ? B.iris : EYES[d.eyes][1],
    pupil: d.eyes === 'blue' ? 0.34 : B.pupil,
    color: dye(
      d.marks === 'plain' ? plain : DOGS.find((x) => x.id === d.marks).color,
      MAIN[d.marks],
      COAT[d.coat][1],
    ),
  };
  if (cache.size > 8) cache.clear();
  cache.set(key, out);
  return out;
}
