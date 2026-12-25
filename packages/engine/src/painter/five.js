// How the five dogs look. Read off photos of five street dogs.
//
// A look holds
//   shape    the body, see SHAPE in body.js: what is left out is as in the model
//   long     how long the hair is at a place on the skin, in centimetres; for the places see placesOn() in coat.js
//   colour   the colours of the root and the tip of a hair there, and where on the hair the one becomes the other;
//            it can get a dye: a function that turns each colour of the coat into another, but not those of the markings
//   nose, iris, rim, mouth, collar   colours; rim: the edge of the eyelids and the lips; without collar it wears none
//   hair     how the hair lies, see HAIR in coat.js
//   tail     how high it is held, how much it curls, and to which side
//   lids     how far the eyelids hang, from 0 to 1; glint: how large the light in its eyes is
//   pose     how it sits and lies, see fit() in moves.js
import { clip, lerp, light, line, mix, ss } from './maths.js';
import { noise, patches } from './coat.js';

const { abs, exp, max, sqrt } = Math;
const colours = (all) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, light(v)]));
/** Hair of another colour over the rest: the one that covers most wins. */
function over(first) {
  const o = { k: 0, to: first };
  o.put = (much, colour) => {
    if (clip(much) > o.k) [o.k, o.to] = [clip(much), colour];
  };
  return o;
}

const same = (colour) => colour;
/** How much of a marking there is. Its soft edge would look grey beside a coat that has been dyed black, so it is harder. */
const edge = (much, dye) => (dye === same ? much : ss(0.15, 0.85, much));

const B = colours({
  ...{ tan: '#9b6437', deep: '#743f22', head: '#a87545', pale: '#c69c6e', white: '#ece5d7' },
  ...{ cream: '#ddceb2', ear: '#6a371b', dark: '#2c211b', eyes: '#4a2e1c' },
});
function bodhi(q, dye) {
  const { hx, hy, hz, nx, ny, nz, y } = q;
  const n = q.n1 * 0.6 + q.n2 * 0.35;
  let c = mix(B.tan, B.deep, clip(0.24 + ss(0, 0.9, ny) * 0.62 + n * 0.5));
  // the face: golden, redder on the bridge of the nose, paler on the cheeks; dark lips, brows and a line on the forehead
  const f = clip(q.head + q.ear);
  if (f) {
    let h = mix(B.head, B.tan, clip(0.38 + n * 0.6 + ss(12, 4, hx) * 0.15));
    h = mix(h, B.pale, ss(5, 1.2, hy) * ss(15, 9, hx) * 0.55);
    h = mix(h, B.tan, ss(12, 13.6, hx) * ss(2.6, 4.2, hy) * 0.7);
    h = mix(h, B.eyes, ss(1.6, 1.05, q.eye) * 0.85);
    const lips = ss(3, 1.2, hy + n * 0.6) * ss(12.6, 15, hx) * 0.86;
    const brows = ss(1, 0.2, abs(hz - 1.9)) * ss(8.3, 9.4, hy) * ss(11.4, 10, hy) * ss(8, 10, hx);
    const middle = ss(0.7, 0.1, hz + n * 0.3) * ss(7.8, 9, hy) * ss(4, 7, hx) * ss(12.4, 10.6, hx);
    const dark = max(
      ss(17.4, 19.2, hx + n * 0.8) * 0.7,
      lips,
      brows * 0.42 * (1 + q.n3),
      middle * 0.34,
    );
    h = mix(h, B.dark, clip(dark));
    h = mix(h, mix(B.ear, B.deep, clip(0.3 + n)), ss(0.25, 0.7, q.ear));
    c = mix(c, h, f);
  }
  // the white: throat, chest, legs, belly and tail
  const k = clip(
    max(
      clip(q.neck + q.head * ss(3, 0, hx)) * ss(0.05, 0.4, nx * 0.8 - ny * 0.55 + n * 0.3),
      q.head * ss(1.4, 0.2, hy) * ss(12, 8.5, hx) * 0.9,
      q.jaw * ss(0.3, 0.7, q.head) * 0.75 * ss(13.5, 10, hx),
      clip(q.w('chest', 'neck', 'fSc', 'fUp')) * ss(0.12, 0.5, nx + n * 0.25) * ss(60, 54, y),
      clip(q.trunk) * ss(0.45, 0.85, -ny + n * 0.25) * ss(9, 6, q.z + n),
      clip(q.fore * 1.4) * ss(31, 25, y + n * 4 - ss(0.2, 0.8, nx) * 4),
      q.fore * ss(-0.1, -0.5, nz) * ss(42, 34, y),
      clip(q.hind * 1.4) *
        max(ss(18.5, 14, y + n * 3), ss(0.4, 0.8, nx * 0.5 - nz * 0.9 + n * 0.2) * ss(27, 19, y)),
      q.hind * ss(-0.5, -0.8, nz) * ss(30, 24, y),
      q.tail * ss(0.06, 0.3, q.tailt + n * 0.08),
    ),
  );
  const m = edge(k, dye);
  const white = mix(B.white, B.cream, clip(0.25 + n * 0.5 + (q.tail > 0.5) * 0.3));
  const root = mix(dye(mix(c, B.pale, 0.35 * (1 - f) + 0.1)), white, m);
  return {
    root: mix(root, dye(B.ear), ss(0.4, 0.8, q.ear) * 0.6 * (1 - m)).map((v) => v * 0.92),
    tip: mix(dye(c), white, m),
    band: 0.35,
  };
}

const S = colours({
  ...{ black: '#1b191b', brown: '#3a2b24', sheen: '#29272a', tan: '#9c6b43', cream: '#d9bd96' },
  ...{ white: '#f3ece0', grey: '#6d6663' },
});
const STRIP = [
  [10.8, 1.9],
  [13, 1.5],
  [17, 1.05],
  [20, 0.95],
];
const MUZZLE = [
  ...[[3.2, -4.2], [3.8, -0.6], [4.5, 2.4], [5.6, 2.9], [6.5, 1.2], [7.1, -0.9], [8, -0.7]], // prettier-ignore
  ...[[9.4, 0.4], [10.6, 1.3], [12, 2], [13, 2.6]], // prettier-ignore
];
function shadow(q, dye) {
  const { hx, nx, ny, nz, y } = q;
  const n = q.n1 * 0.5 + q.n2 * 0.35;
  const hy = q.hy * 0.708 - 2.75;
  const hz = q.hz * 0.95;
  const f = clip(q.head + q.ear) > 0.3;
  const o = over(S.tan);
  // sun-browned ends in the mane
  const tip = mix(
    S.sheen,
    S.brown,
    clip((q.neck + q.w('chest') * ss(8, 20, q.x)) * 0.3 + 0.04 + n * 0.22),
  );
  if (f) {
    // the face: a black strip on the nose, tan muzzle and cheeks, two pale dots above the eyes
    const strip = line(STRIP, hx);
    const low = line(MUZZLE, hx + n * 0.3);
    const much =
      ss(0.25, -0.25, hy - low + n * 0.2) *
      ss(strip - 0.2, strip + 0.2, hz + n * 0.12) *
      (hx < 11 ? ss(1.4, 2, hz + (hy < -2 ? 3 : 0)) : 1);
    const pale = ss(8.5, 6, hx) * 0.8 + ss(0.2, -2, hy) * 0.75 + 0.18 + n * 0.2;
    const tan = mix(S.tan, S.cream, clip(pale));
    o.put(
      much * max(ss(0.6, 0.92, q.head), ss(6, 8, hx)),
      mix(tan, S.white, ss(-1, -2, hy) * ss(13, 17, hx) * 0.9),
    );
    const dot = sqrt(
      ((hx - 10.55) * 1.1) ** 2 + ((hz - 1.75) * 1.05) ** 2 + ((q.hy - 9.35) * 0.75) ** 2,
    );
    o.put(ss(1.1, 0.82, dot + n * 0.06) * 0.96, mix(S.cream, S.tan, 0.3));
  }
  if (q.jaw * q.head > 0.4) o.put(0.92 * ss(6.5, 9, hx), mix(S.cream, S.white, 0.4));
  if (q.ear > 0.4) {
    o.put(q.earin * 0.8, mix(S.tan, S.brown, clip(0.8 + n * 0.4)));
    if (q.earin < 0.3) o.k = 0;
  }
  // throat, a pale line across the chest, legs and paws
  const chest = ss(34, 35.5, y + n) * ss(39.5, 37.5, y + n) * ss(0.3, 0.6, nx) * ss(8, 6, q.z);
  o.put(q.w('chest', 'neck') * chest, S.cream);
  o.put(
    clip(q.fore * 1.4) * ss(29, 24, y + n * 2 + max(nx, 0) * 5 * ss(14, 22, y)),
    mix(S.tan, S.cream, clip(ss(-0.1, -0.7, nx) * 0.5 + 0.1 + n * 0.15)),
  );
  o.put(
    clip(q.hind * 1.4) *
      max(ss(17, 13.5, y + n), ss(0.2, 0.6, nx * 0.8 - nz * 0.6) * ss(34, 28, y)),
    mix(S.tan, S.cream, clip(0.5 + n * 0.25)),
  );
  const paw = clip((q.fore + q.hind) * ss(8.5, 5.5, y + n * 1.5));
  if (paw) {
    o.to = mix(o.to, S.white, paw);
    o.k = max(o.k, paw);
  }
  o.put(
    (q.trunk * ss(0.6, 0.92, -ny) + q.hind * ss(-0.3, -0.75, nz) * ss(24, 30, y)) * 0.7,
    mix(S.cream, S.grey, 0.5),
  );
  o.put(q.tail * ss(0.4, 0.95, -ny) * 0.16 * ss(0.05, 0.3, q.tailt), S.brown);
  return {
    root: mix(dye(S.black), mix(o.to, S.grey, 0.1), edge(o.k, dye)),
    tip: mix(dye(tip), o.to, edge(o.k, dye)),
    band: 0.5,
  };
}

const R = colours({
  ...{ red: '#5f3823', bright: '#85552f', haunch: '#8d633d', dark: '#1b1513', brown: '#33241c' },
  ...{ white: '#ece7de', cream: '#bfa07a', speck: '#2a2422', tan: '#91623a' },
});
const BLAZE = [
  ...[[3.5, -0.3], [6.5, -0.12], [9, 0.02], [11.2, 0.14], [12.6, 0.42]], // prettier-ignore
  ...[[13.8, 0.9], [15, 1.45], [16.5, 1.95], [18, 2.4], [19, 2.8]], // prettier-ignore
];
function rusty(q, dye) {
  const { hx, nx, ny, y, p } = q;
  const n = q.n1 * 0.55 + q.n2 * 0.4;
  const hy = q.hy * 0.708 - 2.75;
  const hz = q.hz * 0.95;
  const f = clip(q.head + q.ear) > 0.3;
  const jaw = q.jaw * q.head > 0.4;
  const o = over(R.white);
  // red hair with black ends, heaviest on the neck and shoulders
  let dark = clip(
    0.5 +
      ss(-0.2, 0.9, ny) * 0.26 +
      (q.neck + q.w('chest', 'fSc')) * 0.26 +
      n * 0.22 +
      noise(p[0] * 0.9, p[1] * 1.4, p[2] * 1.4, 31) * 0.3 +
      noise(p[0] * 2.2, p[1] * 3.4, p[2] * 3.4, 32) * 0.2,
  );
  let base = mix(R.red, R.bright, clip(0.35 + n * 0.6));
  const haunch = clip(
    q.w('hUp', 'hLow') * ss(48, 28, y + n * 6) + q.w('pelvis') * ss(-26, -38, q.x + n * 4) * 0.6,
  );
  base = mix(base, R.haunch, haunch * 0.8);
  dark *= 1 - haunch * 0.8 * ss(0.75, 0.2, ny);
  dark *= 1 - clip(q.w('fLow', 'fMeta', 'fPaw')) * 0.9;
  base = mix(base, R.tan, clip(q.w('fLow', 'fMeta')) * 0.5);
  if (f) {
    base = mix(R.red, R.bright, clip(0.35 + n * 0.5 + ss(0, -2, hy) * 0.3));
    dark = clip(
      max(
        ss(7.5, 4, hx) * ss(5.5, 2, hy) * ss(1.8, 3.6, hz) * 0.85, // the temples
        ss(1.8, 0.5, abs(hz - 1.05)) * ss(2, 5, hx) * ss(13.4, 11.5, hx) * 0.6, // beside the blaze
        ss(1.75, 1.05, q.eye) * 0.85,
        ss(11, 12.4, hx) * ss(16.6, 15.2, hx) * 0.45,
      ) +
        n * 0.35 +
        0.26 -
        ss(-0.2, -1.8, hy) * ss(11, 8, hx) * 0.3,
    );
  }
  if (q.ear > 0.4) dark = clip(0.8 + n * 0.3 + ss(0, 0.4, q.eart) * 0.3);
  if (f && q.ear < 0.4) {
    // the blaze: a thin line on the forehead that opens into a white muzzle with dark speckles
    const wide = line(BLAZE, hx);
    const specks = ss(0.06, 0.42, noise(p[0] * 2.9, p[1] * 2.9, p[2] * 2.9, 9));
    o.put(
      ss(wide + 0.2, wide - 0.12, hz + n * 0.12 + q.n3 * 0.06) *
        ss(3.4, 4.6, hx) *
        ss(-0.4, 0.6, hy + (hx > 14 ? 3 : 0)),
      mix(R.white, R.speck, clip(specks * ss(12, 14.5, hx) * 0.8 + ss(14, 18, hx) * 0.1)),
    );
  }
  if (f) {
    const specks = ss(0.1, 0.5, noise(p[0] * 3.2, p[1] * 3.2, p[2] * 3.2, 12));
    o.put(
      ss(15.8, 18, hx + n) * ss(0.4, -0.6, hy) * 0.75,
      mix(R.white, R.speck, clip(0.12 + specks * 0.5)),
    );
  }
  if (jaw) {
    o.put(ss(10, 14, hx) * 0.9, R.white);
    o.put(0.5 * ss(4, 8, hx), R.cream);
  }
  o.put(
    q.w('chest', 'neck') *
      ss(0.45, 0.8, nx - ny * 0.25 + n * 0.15) *
      ss(5, 2.2, q.z + n * 1.6) *
      ss(58, 48, y) *
      0.85,
    mix(R.cream, R.tan, clip(0.3 + n * 0.4)),
  );
  const cut = q.side > 0 ? 5.5 : 21; // one white paw, and one white leg
  o.put(q.w('fLow', 'fMeta', 'fPaw') * ss(cut + 3.4, cut - 1, y + n * 2.4), R.white);
  o.put(q.w('hMeta', 'hPaw') * ss(10, 6.5, y + n * 2), mix(R.white, R.cream, 0.3));
  o.put(q.trunk * ss(0.6, 0.92, -ny) * 0.7, R.cream);
  if (q.tail > 0.3) {
    base = mix(R.haunch, R.bright, 0.75);
    dark = clip(ss(0.2, 0.9, ny) * 0.45 * ss(0.5, 0.1, q.tailt) + 0.1 + n * 0.2);
  }
  o.put(q.tail * ss(0.72, 0.95, q.tailt) * 0.15, R.cream);
  return {
    root: mix(dye(mix(base, R.brown, dark * 0.45)), o.to, edge(o.k, dye)),
    tip: mix(dye(mix(base, R.dark, clip(dark * 1.1))), o.to, edge(o.k, dye)),
    band: lerp(0.5, 0.3, dark),
  };
}

const T = colours({
  ...{ gold: '#7a5632', pale: '#8d6c42', dark: '#1b1411', brown: '#38271b', grey: '#6f6257' },
  white: '#d8d0c2',
});
function tiger(q, dye) {
  const { hx, ny, p } = q;
  const n = q.n1;
  const m = noise(p[0] * 1.5, p[1] * 1.5, p[2] * 1.5, 5);
  const hy = q.hy * 0.708 - 2.75;
  const hz = q.hz * 0.95;
  const f = clip(q.head + q.ear) > 0.4;
  const g = mix(T.gold, T.pale, clip(0.25 + n * 0.4 + ss(0, -0.8, ny) * 0.3));
  let d;
  if (f) {
    const wave = patches(hx * 0.4, q.hy * 0.4, p[2] * 0.4, 4) * 1.6;
    const stripes =
      noise(hx * 0.3 + wave, hz * 1.5 + wave * 0.8, 3, 2) * 0.55 +
      noise(p[0] * 0.8, p[1] * 1.1, p[2] * 1.1, 20) * 0.45 +
      m * 0.35 +
      ss(2.6, 0.4, hz) * ss(5, 9, hx) * ss(13, 11, hx) * 0.3 +
      noise(p[0] * 0.34, p[1] * 0.34, p[2] * 0.34, 77) * 0.5 -
      ss(1.1, 0.2, abs(q.eye - 2.1)) * 0.4;
    d = max(
      0.16 + 0.84 * ss(-0.5, 0.5, stripes) * 0.9,
      ss(1.7, 1, q.eye) * 0.9,
      ss(12.6, 17, hx + m) * ss(-2.2, 0.4, hy) * 0.92,
      ss(1.5, 0.5, hz + m * 0.5) * ss(11.5, 13, hx) * 0.6,
    );
  } else {
    // brindle: fine dark streaks that run down from the back, broken and uneven
    const leg = clip(q.fore + q.hind);
    const along = lerp(q.x + (q.y - 45) * 0.22 * Math.sign(q.x + 6), q.y, ss(0.35, 0.75, leg));
    const wave = patches(p[0] * 0.2, p[1] * 0.24, p[2] * 0.24, 3) * 2.4;
    const stripes =
      noise(along * 1.5 + wave, q.y * 0.12 + wave * 0.4, q.z * 0.16 + 7, 6) * 0.6 +
      noise(along * 3.1 + wave * 1.6, q.y * 0.3, q.z * 0.3, 13) * 0.55 +
      noise(p[0] * 0.45, p[1] * 0.45, p[2] * 0.45, 41) * 0.4 +
      m * 0.3;
    const more = ss(0.2, 1, ny) * 0.35 + leg * 0.16 + q.neck * 0.16 - ss(0, -0.9, ny) * 0.25;
    d = 0.3 + 0.68 * ss(-0.75, 0.3, stripes + more);
  }
  const ear = q.ear > 0.4;
  if (ear) d = clip(0.97 + m * 0.15);
  if (q.tail > 0.4) d = max(d, ss(0.4, 0.8, q.tailt) * 0.9);
  const k = clip(
    max(
      f ? ss(14.4, 17.6, hx + m * 0.8) * ss(-0.6, -1.9, hy + m * 0.3) * 0.45 : 0,
      f ? q.jaw * ss(9, 13, hx) * ss(-1, -2.2, hy) * 0.5 : 0,
      q.w('chest') * ss(2.8, 1.2, q.z + m) * ss(0.7, 0.92, q.nx) * ss(48, 42, q.y) * 0.8,
      q.w('fPaw', 'hPaw') * ss(3.4, 1.6, q.y + m) * 0.4,
      q.tail * ss(0.88, 0.93, q.tailt),
    ),
  );
  const white = mix(T.grey, T.white, clip(0.5 + m + (q.tail > 0.4)));
  const tip = ear
    ? dye(mix(T.dark, T.brown, clip(0.35 + m * 0.6)))
    : mix(dye(mix(g, T.dark, clip(d * 0.95))), white, edge(k, dye));
  const root = tip.map((v) => v * 0.85);
  return {
    root: ear ? root : mix(root, dye(mix(T.gold, T.dark, clip(0.35 + d))), 0.3),
    tip,
    band: 0.3,
  };
}

const Y = colours({
  ...{ fawn: '#82603e', light: '#93734d', deep: '#5c4029', ear: '#4e311f', white: '#ebe3d3' },
  cream: '#bfa57e',
});
const Y_ROOT = mix(Y.light, Y.cream, 0.15);
const Y_LINER = Y.deep.map((v) => v * 0.55);
function toffee(q, dye) {
  const { hx, nx, ny, y } = q;
  const n = q.n1 * 0.55 + q.n2 * 0.35;
  const hy = q.hy * 0.708 - 2.75;
  const hz = q.hz * 0.95;
  const f = clip(q.head + q.ear) > 0.3;
  const ear = q.ear > 0.4;
  let tip;
  if (ear) {
    tip = mix(mix(Y.ear, Y.deep, clip(0.25 + n * 0.5)), Y.cream, q.earin * 0.35);
  }
  if (f && !ear) {
    const brows = ss(1, 0.2, abs(hz - 1.6)) * ss(8.6, 9.6, hx) * ss(11.8, 10.6, hx);
    tip = mix(
      mix(Y.light, Y.fawn, clip(0.8 + n * 0.45 + ss(5, 1, hx) * 0.35)),
      Y_LINER,
      max(ss(1.5, 1.05, q.eye) * 0.8, brows * ss(3.4, 4.2, hy) * 0.25),
    );
  }
  tip ??= mix(
    mix(Y.fawn, Y.light, ss(0.1, -0.7, ny + n * 0.3) * 0.8),
    Y.deep,
    clip(0.08 + n * 0.45 + q.neck * 0.16 + ss(0.2, 1, ny) * 0.5),
  );
  const k = clip(
    max(
      f ? ss(15.4, 17.8, hx + n) * ss(-0.4, -1.7, hy) * 0.45 : 0,
      f ? q.jaw * ss(10, 15, hx) * 0.6 : 0,
      q.w('chest', 'neck') *
        ss(0.4, 0.72, nx - ny * 0.2 + n * 0.2) *
        ss(3.8, 1.6, q.z + n * 2) *
        ss(54, 48, y),
      (q.neck + q.head) * ss(0.6, 0.9, -ny + n * 0.15) * 0.45,
      q.trunk * ss(0.55, 0.9, -ny) * 0.8,
      clip(q.w('fMeta', 'fPaw') * 1.3) * ss(8.5, 5, y + n * 2.5),
      clip(q.w('hMeta', 'hPaw') * 1.3) * ss(7.5, 4.5, y + n * 2),
      q.tail * ss(0.8, 0.95, q.tailt) * 0.5,
    ),
  );
  const white = mix(Y.white, Y.cream, clip(0.15 + n * 0.4));
  return {
    root: mix(dye(ear ? Y.deep : Y_ROOT), white, edge(k, dye)),
    tip: mix(dye(tip), white, edge(k, dye)),
    band: 0.32,
  };
}

/** What the bones of a face do to its colour. The sides of the muzzle, the hollow behind it and the corners of the eyes are
 * in the shade, the brows and the cheekbones stand out: so a face stays a face also in few pixels. */
export const shaped =
  (colour, by = 0.44) =>
  (q, dye = same) => {
    const c = colour(q, dye);
    const { hx, hy, hz } = q;
    if (!(q.head > 0) || q.ear >= 0.3) return c;
    const spot = (x, y, z, r) =>
      exp(-(((hx - x) / r) ** 2 + ((hy - y) / r) ** 2 + ((hz - z) / r) ** 2));
    const side = ss(0.35, 0.95, abs(q.nz)) * ss(11, 13.5, hx) * ss(19.6, 17.5, hx);
    const hollow =
      exp(-(((hx - 11.6) / 1.5) ** 2)) * ss(1.6, 2.6, hz) * ss(8.2, 6, hy) * ss(0.5, 2.5, hy);
    const furrow = ss(0.75, 0.2, hz) * ss(6, 8, hx) * ss(12.5, 11, hx) * ss(8, 9, hy);
    const corners = 0.42 * spot(11.4, 7.4, 1.6, 1.05) + 0.14 * spot(10.2, 5.9, 3.6, 1.1);
    const dark = by * clip(side + 0.7 * hollow) + 0.3 * furrow + corners;
    const bright = 0.16 * spot(9.3, 10.1, 2.5, 1) + 0.12 * spot(8.2, 5, 5, 1.8);
    const k = 1 + clip(q.head) * (bright - clip(dark, 0, 0.62));
    return { root: c.root.map((v) => v * k), tip: c.tip.map((v) => v * k), band: c.band };
  };

// ---- how long the hair is where

const legs = (q, fore, hind) =>
  q.fore * lerp(...fore, ss(18, 36, q.y)) + q.hind * lerp(...hind, ss(16, 34, q.y));
/** Longer hair at the back of the thighs, and of the front legs. */
const breeches = (q, from, to) => q.hind * ss(from, 0.8, -q.nx) * ss(...to, q.y);
const fringe = (q) => q.fore * ss(0.2, 0.8, -q.nx) * ss(10, 18, q.y);
const rump = (q) => ss(0.3, -0.5, q.nx) * ss(-28, -36, q.x);
const face = (q, behind, front = 0.5) => q.head * lerp(behind, front, ss(9, 14, q.hx));
const brush = (q, from, to, at) => q.tail * lerp(from, to, ss(...at, q.tailt));

export const FIVE = {
  bodhi: {
    shape: {
      ...{ size: 0.93, wide: 1.4, depth: 1.05, tuck: 1.8, legs: 0.9, bone: 1.3, thigh: 1.18 },
      ...{ neck: 0.76, neckw: 1.44, tail: 0.8, tailw: 1.5, paw: 1.06, head: 1.12, skull: 1.24 },
      ...{ fore: 0.7, stop: 0.6, tip: 0.8, lips: 0.3, chin: 0.6, muzlen: 0.88, muzw: 1.24 },
      ...{ front: 0.96, pinch: 0.06, cheek: 0.35, brow: 0.12, nose: 0.9 },
      ears: {
        ...{ size: 1.06, wide: 1.3, point: 0.35, set: [45, -20, 0], out: 0.3, low: 1.2 },
        ...{ folds: [[0.18, 120, 0.07]], flat: [0.25, 0.4] },
      },
    },
    long: (q) =>
      q.trunk * (1.9 + 0.5 * rump(q)) +
      q.neck * 2.5 +
      face(q, 0.95, 0.45) +
      q.ear * 0.55 +
      brush(q, 4.5, 9, [0.05, 0.3]) * lerp(1, 0.8, ss(0.75, 1, q.tailt)) +
      legs(q, [0.75, 1.5], [0.75, 1.7]) +
      1.1 * breeches(q, 0.2, [20, 30]),
    colour: shaped(bodhi, 0.38),
    ...{ nose: '#141110', iris: '#3a1f0e', rim: '#15100e', mouth: '#46292a' },
    hair: { lift: 0.34, brush: 1.1, clump: 0.3, side: 0.07, curl: 0.03, deep: 0.66, skin: 0.8 },
    tail: { up: 1.6, curl: 0.62, side: 0.15 },
    lids: 0.8,
  },
  shadow: {
    shape: {
      ...{ size: 0.88, wide: 1.42, depth: 1.12, tuck: 3, legs: 0.86, bone: 1.24, thigh: 1.16 },
      ...{ neck: 0.78, neckw: 1.5, tail: 0.8, tailw: 1.1, paw: 1, head: 1.16, skull: 1.36 },
      ...{ fore: 0.8, stop: 0.85, tip: 0.7, lips: 0.12, chin: 0.4, muzlen: 0.88, muzw: 1.04 },
      ...{ front: 0.96, pinch: 0.1, cheek: 0.7, brow: 0.12, eye: 1.2 },
      ears: {
        ...{ size: 1.14, wide: 1.15, set: [14, 22, 10], folds: [[0.6, 130, 0.09]] },
        ...{ flat: [0.62, 0.5], thick: 0.9 },
      },
    },
    long: (q) =>
      q.trunk * (5.6 + 1.2 * ss(0, -0.9, q.ny) + 2.2 * rump(q)) +
      q.neck * (7.2 + 1.2 * ss(0.2, 0.8, q.nx)) +
      face(q, 1.2) +
      q.head * 2.8 * ss(6.5, 3.5, q.hx) * ss(7.5, 4, q.hy) * ss(3, 4.5, q.hz) +
      q.ear * (1.2 + q.earin * ss(0.5, 0, q.eart)) +
      brush(q, 5.5, 9, [0, 0.35]) * lerp(1, 0.8, ss(0.8, 1, q.tailt)) +
      legs(q, [0.95, 3], [0.95, 3.6]) +
      2.6 * fringe(q) +
      3.6 * breeches(q, 0.1, [18, 28]),
    colour: shaped(shadow),
    ...{ nose: '#121010', iris: '#573116', rim: '#0d0b0a', mouth: '#46292a' },
    ...{ glint: 2.1, lids: 0.1 },
    hair: {
      ...{ lift: 0.85, bend: 0.85, clump: 0.5, side: 0.17, curl: 0.07, droop: 0.2, tuft: 1.3 },
      ...{ shine: 1.4, ruff: 0.5 },
    },
    tail: { up: 1.1, curl: 0.56, side: 0.2 },
  },
  rusty: {
    shape: {
      ...{ size: 0.95, wide: 1.36, depth: 1.08, tuck: 2.4, legs: 0.9, bone: 1.25, thigh: 1.16 },
      ...{ neck: 0.78, neckw: 1.46, tail: 0.82, tailw: 1.25, paw: 1.04, head: 1.17, skull: 1.34 },
      ...{ fore: 0.75, stop: 0.75, tip: 0.8, lips: 0.25, chin: 0.6, muzlen: 0.88, muzw: 1.24 },
      ...{ front: 0.98, pinch: 0.08, cheek: 0.7, brow: 0.12, eye: 1.02 },
      ears: {
        ...{ size: 1.12, wide: 1.15, low: 1.1, set: [54, 48, 4], folds: [[0.52, 82, 0.13]] },
        ...{ flat: [0.5, 0.45], thick: 0.8 },
      },
    },
    long: (q) =>
      q.trunk * (3.7 + 0.8 * ss(0, -0.9, q.ny) + 1.4 * rump(q)) +
      q.neck * (5.8 + 0.8 * ss(0.2, 0.8, q.nx)) +
      face(q, 1.2) +
      q.head * 3.8 * ss(8, 4.5, q.hx) * ss(8.5, 5, q.hy) * ss(2.6, 4.2, q.hz) * ss(-2, 1, q.hx) +
      q.ear +
      brush(q, 5, 8.2, [0, 0.35]) +
      legs(q, [0.9, 2.1], [0.9, 2.7]) +
      1.5 * fringe(q) +
      2.4 * breeches(q, 0.1, [18, 28]),
    colour: shaped(rusty),
    ...{ nose: '#141111', iris: '#38190b', rim: '#100b0a', mouth: '#46292a' },
    hair: {
      ...{ lift: 0.65, bend: 0.86, clump: 0.35, side: 0.16, curl: 0.06, droop: 0.16, tuft: 1.1 },
      ...{ shine: 0.9, deep: 0.52, skin: 0.55, ruff: 1.2 },
    },
    tail: { up: -0.95, curl: 0.54, side: 0.12 },
    ...{ lids: 0.5, collar: '#6e231c', over: 0.5 },
  },
  tiger: {
    shape: {
      ...{ size: 0.84, wide: 1.18, tuck: 1, legs: 0.96, bone: 1.26, thigh: 1.06 },
      ...{ neck: 0.86, neckw: 1.24, tail: 0.85, tailw: 1.05, paw: 1.1, head: 1.18, skull: 1.24 },
      ...{ fore: 0.75, stop: 0.6, tip: 0.8, lips: 0.45, chin: 0.6, muzlen: 0.98, muzw: 1.28 },
      ...{ pinch: 0.06, cheek: 0.35, brow: 0.12, nose: 1.06, eye: 1.08 },
      ears: {
        ...{ size: 1.3, wide: 1.25, point: 0.2, set: [50, -10, 0], out: 0.4, low: 1.7 },
        ...{ folds: [[0.14, 114, 0.1]], flat: [0.22, 0.4] },
      },
    },
    long: (q) =>
      q.trunk * 1.35 +
      q.neck * 1.45 +
      face(q, 0.75, 0.4) +
      q.ear * 0.5 +
      q.tail * 1.5 +
      legs(q, [0.65, 1.1], [0.65, 1.25]) +
      0.5 * breeches(q, 0.2, [20, 30]),
    colour: shaped(tiger),
    ...{ nose: '#121114', iris: '#241207', rim: '#0f0b0b', mouth: '#46292a' },
    hair: { lift: 0.3, clump: 0.1, side: 0.06, curl: 0.02, shine: 0.55, deep: 0.72, skin: 0.85 },
    tail: { up: -0.95, curl: 0.33, side: 0.1 },
    lids: 0.3,
  },
  toffee: {
    shape: {
      ...{ size: 0.95, wide: 1.38, depth: 1.07, tuck: 2, legs: 0.9, bone: 1.2, thigh: 1.12 },
      ...{ neck: 0.77, neckw: 1.5, tail: 0.84, tailw: 1.2, paw: 1, head: 1.14, skull: 1.28 },
      ...{ fore: 0.7, stop: 0.75, tip: 0.8, lips: 0.25, chin: 0.6, muzlen: 0.97, muzw: 1.2 },
      ...{ front: 0.98, pinch: 0.08, cheek: 0.42, brow: 0.12, nose: 1.04, eye: 1.12 },
      ears: {
        ...{ size: 1.1, wide: 1.15, low: 0.4, set: [24, 10, 8], folds: [[0.45, 130, 0.09]] },
        ...{ flat: [0.55, 0.5], thick: 0.85, L: { set: [28, 0, 4], folds: [[0.4, 140, 0.1]] } },
      },
    },
    long: (q) =>
      q.trunk * (3.5 + 0.7 * ss(0, -0.9, q.ny) + 1.4 * rump(q)) +
      q.neck * (5.6 + 0.8 * ss(0.2, 0.8, q.nx)) +
      face(q, 1.1) +
      q.head * 3.4 * ss(7.5, 4, q.hx) * ss(8, 4.5, q.hy) * ss(2.6, 4.2, q.hz) * ss(-2, 1, q.hx) +
      q.ear * 0.9 +
      brush(q, 4.4, 7, [0, 0.35]) +
      legs(q, [0.8, 1.9], [0.8, 2.5]) +
      1.1 * fringe(q) +
      2.2 * breeches(q, 0.1, [18, 28]),
    colour: shaped(toffee),
    ...{ nose: '#4c312a', iris: '#3d2411', rim: '#22130e', mouth: '#46292a' },
    hair: {
      ...{ lift: 0.55, bend: 0.85, clump: 0.5, side: 0.15, curl: 0.05, droop: 0.14, shine: 1 },
      ...{ deep: 0.52, skin: 0.62, ruff: 0.8 },
    },
    tail: { up: -0.5, curl: 0.6, side: 0.14 },
    ...{ lids: 0.35, collar: '#8e2a22', over: 0.7 },
  },
};

/** The same dog at ten weeks: a big head with a short muzzle, large eyes and paws, short legs, a round belly and woolly
 * hair. */
export function puppy(look) {
  const { shape: s, tail } = look;
  const g = (name, k, first = 1) => ({ [name]: (s[name] ?? first) * k });
  const more = (name, by) => ({ [name]: (s[name] ?? 0) + by });
  return {
    ...look,
    shape: {
      ...s,
      ...{ ...g('size', 0.47), long: 0.8, ...g('wide', 1.04), ...g('depth', 1.02) },
      ...{ ...more('tuck', 1.6), ...g('legs', 0.76), ...g('bone', 1.2), ...g('thigh', 1.04) },
      ...{ ...g('neck', 0.84), ...g('neckw', 1.06), ...g('tail', 0.74), ...g('paw', 1.2) },
      ...{ ...g('head', 1.5), ...g('skull', 1.06), ...more('fore', 0.5), ...more('stop', 0.25) },
      ...{ ...g('muzlen', 0.62), ...g('muzw', 1.02), ...more('cheek', 0.25), ...g('eye', 1.22) },
      ...g('nose', 1.14),
      ears: { ...s.ears, size: (s.ears.size ?? 1) * 0.92 },
    },
    long: (q) => look.long(q) * 1.25 * (1 - 0.25 * q.head),
    lids: 0,
    tail: { up: tail.up * 0.7 + 0.1, curl: tail.curl * 0.8, side: tail.side },
    pup: true,
  };
}
