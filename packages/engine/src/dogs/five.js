// The five dogs: proportions, coat lengths and markings, read off the photos and video.
// Colour rules get a point c on the body and return [root colour, tip colour, where the tip colour starts].
//   c.x c.y c.z   body position in body units (withers near y 55, c.z always positive, c.side tells left from right)
//   c.hx c.hy c.hz  head position (x 0 back of skull, 11.6 stop, 20 nose; y 0 lip line, 5 crown)
import { ss, lerp, clamp, mix3, noise, fbm } from '../body/shape.js';
const { abs, max, sqrt, sin } = Math;
const hex = (h) =>
  [1, 3, 5].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
const pal = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]));
const line = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [a, b] = pts[i - 1];
      const [c, d] = pts[i];
      return lerp(b, d, ss(a, c, x));
    }
  }
  return pts.at(-1)[1];
};
const sq = (v) => v * v;
const rim = (c) => (c.pt && c.pt.kind === 'lid' && c.pt.s > 0 ? ss(0.4, 0.16, c.pt.t) : 1); // the dark line follows the edge of the upper lid, so a closed eye looks closed

const S = pal({
  black: '#17130f',
  brown: '#2e211a',
  sheen: '#201e1f',
  tan: '#b08255',
  cream: '#e2d0b0',
  white: '#f3eee4',
  grey: '#8f8781',
});
const R = pal({
  red: '#6d422b',
  bright: '#83573b',
  haunch: '#977556',
  dark: '#1a1311',
  brown: '#44291d',
  white: '#efece6',
  cream: '#d9bf9c',
  speck: '#2a2422',
  tan: '#b08058',
});
const B = pal({
  tan: '#ab6f41',
  deep: '#87502c',
  head: '#b4804e',
  pale: '#d6b68f',
  white: '#f0ebdf',
  cream: '#e9dcc2',
  ear: '#6d3a1d',
  dark: '#3a2a20',
});
const T = pal({
  gold: '#8c6a45',
  pale: '#9a7d58',
  dark: '#1a1311',
  brown: '#3f2c20',
  grey: '#857b70',
  white: '#cfc7ba',
});
const F = pal({
  fawn: '#8b6d48',
  light: '#a68a62',
  deep: '#694d36',
  ear: '#59402b',
  white: '#efe9dd',
  cream: '#ccb48c',
});

export const DOGS = [
  {
    id: 'shadow',
    name: 'Shadow',
    set: 'snow',
    blurb: 'black and tan',
    shape: {
      long: 1,
      size: 0.86,
      legs: 0.93,
      girth: 1.32,
      depth: 1.05,
      bone: 1.03,
      neck: 1.2,
      neckW: 1.12,
      muscle: 1.1,
      neckLen: 0.82,
      neckUp: 1,
      head: {
        size: 1.14,
        skullW: 1.05,
        stop: 1.12,
        muzLen: 0.88,
        muzW: 0.88,
        muzH: 0.9,
        nose: 0.95,
        cheek: 1,
        eye: 0.84,
        eyeTilt: 0.16,
      },
      tail: { len: 34, r: 0.95 },
    },
    ears: {
      base: [2.5, 4, 3],
      up: [-0.12, 0.86, 0.5],
      face: [0.78, -0.05, 0.62],
      len: 8.6,
      w: 2.75,
      cup: 1.5,
      curl: 0.15,
      folds: [[0.52, 2.1, 0.08]],
    },
    coat: {
      len: {
        pelvis: 4.8,
        spine: 4.4,
        chest: 4.2,
        neck: 5.2,
        head: 1.15,
        jaw: 1.3,
        ear: 1.3,
        fUp: 3.4,
        fLow: 1.7,
        fMeta: 1,
        fPaw: 0.85,
        hLow: 2.2,
        tail: 5,
      },
      feather: { ruff: 1.9, belly: 2, fore: 3.2, breech: 4.6, tail: 7.5, ear: 1.8, cheek: 2.6 },
      earIn: 1.8,
      tailTop: 0.75,
      tailTip: 0.9,
      wide: 0.075,
    },
    skin: {
      nose: hex('#1a1717'),
      rim: hex('#0d0a09'),
      lip: hex('#171110'),
      mouth: hex('#7c3f3a'),
      ear: hex('#6b4a3c'),
      claw: '#2b2320',
    },
    iris: ['#2e180b', '#4a2811', '#130904'],
    pupil: 0.5,
    tailPose: { up: 1.35, curl: 0.62, side: 0.22 },
    color(c, r) {
      const { hx, hy, hz, x, y, z, nx, ny, nz } = c;
      const n = noise(...c.p.map((v) => v * 0.5)) * 0.5 + noise(...c.p.map((v) => v * 1.7)) * 0.3;
      const root = S.black;
      let tip = S.sheen;
      let k = 0;
      let to = S.tan;
      const band = 0.5;
      const ruff = c.neck + c.W('chest') * ss(12, 24, x);
      tip = mix3(tip, S.brown, clamp(ruff * 0.34 + 0.05 + n * 0.25)); // sun-browned ends in the mane
      if (c.head + c.ear > 0.3) {
        const strip = line(
          [
            [10.8, 1.5],
            [13, 1.15],
            [17, 0.82],
            [20, 0.75],
          ],
          hx,
        );
        const low = line(
          [
            [2.8, -4.2],
            [3.7, -1.2],
            [4.5, 1.5],
            [5.4, 2],
            [6.1, 0.7],
            [6.8, -1.6],
            [8, -1.35],
            [9.4, -0.1],
            [10.6, 0.9],
            [12, 1.6],
            [13, 2.4],
          ],
          hx + n * 0.3,
        );
        k = ss(0.16, -0.16, hy - low + n * 0.15) * ss(strip - 0.12, strip + 0.16, hz + n * 0.1);
        if (hx < 11) k = max(k * ss(1.4, 2, hz + (hy < -2 ? 3 : 0)), 0);
        to = mix3(S.tan, S.cream, clamp(ss(12.5, 8.5, hx) * 0.55 + ss(-1, -2.6, hy) * 0.6 + 0.1));
        to = mix3(to, S.white, ss(-1.1, -2.1, hy) * ss(13, 17, hx) + ss(1.95, 1.6, c.nose) * 0.5);
        const spot = sqrt(sq((hx - 9.5) * 0.9) + sq((hz - 1.72) * 1.02) + sq((hy - 4) * 0.35));
        const b = ss(0.82, 0.62, spot + n * 0.08);
        if (b > k) {
          k = b;
          to = S.cream;
        }
        if (c.W('jaw') > 0.4) {
          k = max(k, ss(0.2, -0.4, ny));
          to = mix3(S.cream, S.white, 0.5);
        }
        if (c.ear > 0.4) {
          k = c.pt?.kind === 'earIn' ? 0.75 : 0;
          to = mix3(S.tan, S.brown, 0.55 + n * 0.4);
        }
      }
      if (c.neck > 0.3 || (c.head > 0.3 && hx < 3)) {
        const th =
          ss(0.25, 0.6, nx * 0.5 - ny * 0.8) *
          ss(-7.6, -4.4, hy + n * 1.4) *
          ss(3.4, 1.4, hz + n) *
          0.7;
        if (th > k) {
          k = th;
          to = mix3(S.tan, S.cream, 0.35 + n * 0.3);
        }
      }
      const ch =
        c.W('chest', 'fSc', 'fUp', 'neck') *
        ss(33.4, 35, y + n) *
        ss(39.5, 37.4, y + n) *
        ss(0.12, 0.4, nx) *
        ss(9, 7, z);
      if (ch > k) {
        k = ch;
        to = S.cream;
      }
      const legF = c.W('fLow', 'fMeta', 'fPaw') + c.W('fUp') * ss(33, 28, y);
      if (legF > 0.2) {
        const f = ss(29, 25.5, y + n * 2 + max(nx, 0) * 5.5 * ss(16, 24, y)) * clamp(legF * 1.4);
        if (f > k) {
          k = f;
          to = mix3(S.tan, S.cream, ss(-0.1, -0.7, nx) * 0.55 + 0.1 + n * 0.1);
        }
      }
      const legH = c.W('hLow', 'hMeta', 'hPaw');
      if (legH > 0.2) {
        const f =
          clamp(legH * 1.3) *
          max(ss(18.5, 15.5, y + n), ss(0.15, 0.6, nx * 0.8 - nz * 0.7) * ss(35, 30, y));
        if (f > k) {
          k = f;
          to = mix3(S.tan, S.cream, 0.55 + n * 0.2);
        }
      }
      const paw = (c.fore + c.hind) * ss(7, 5, y + n * 1.4);
      if (k > 0 || paw > 0) to = mix3(to, S.white, clamp(paw));
      const bel = c.body * ss(0.55, 0.9, -ny) + c.W('hUp') * ss(-0.2, -0.7, nz);
      if (bel > k) {
        k = clamp(bel) * 0.8;
        to = mix3(S.cream, S.grey, 0.5);
      }
      if (c.tail > 0.3) {
        const u = ss(0.1, 0.8, -ny) * 0.5 * ss(0.05, 0.3, c.tailT) + ss(0.12, 0.02, c.tailT) * 0.25;
        tip = mix3(tip, S.grey, u * r);
      }
      k = clamp(k);
      return [mix3(root, mix3(to, S.grey, 0.12), k), mix3(tip, to, k), band];
    },
  },
  {
    id: 'bodhi',
    name: 'Bodhi',
    set: 'meadow',
    lids: 0.34,
    blurb: 'tan and white',
    shape: {
      long: 0.94,
      size: 0.95,
      legs: 1.02,
      girth: 1.12,
      depth: 1,
      tuck: 0.1,
      bone: 1.18,
      neck: 1.14,
      neckW: 1.08,
      neckLen: 0.84,
      neckUp: 0.92,
      muscle: 1.15,
      head: {
        size: 1.31,
        skullW: 1.12,
        dome: 0.97,
        stop: 1.05,
        muzLen: 0.84,
        muzW: 1.12,
        muzH: 1.14,
        cheek: 1.2,
        brow: 1.15,
        eye: 0.78,
        eyeTilt: -0.03,
      },
      tail: { len: 35, r: 1.05 },
    },
    ears: {
      base: [3.6, 3.9, 4.3],
      up: [0.02, 0.86, 0.5],
      face: [0.5, -0.2, 0.84],
      len: 8.2,
      w: 3.5,
      cup: 0.95,
      curl: 0.15,
      taper: 1.7,
      folds: [[0.25, 2.45, 0.08]],
    },
    coat: {
      len: {
        pelvis: 1.9,
        spine: 1.8,
        chest: 1.9,
        neck: 2.6,
        head: 1,
        jaw: 0.9,
        ear: 0.75,
        fUp: 1.4,
        fLow: 0.85,
        fMeta: 0.75,
        fPaw: 0.65,
        hLow: 1,
        tail: 4,
      },
      feather: { ruff: 0.5, belly: 0.5, fore: 0.7, breech: 1.7, tail: 2.6, cheek: 0.7, ear: 0.1 },
      earIn: 0.8,
      tailTop: 0.9,
      tailTip: 1,
      clump: 0.5,
      mess: 0.8,
    },
    skin: {
      nose: hex('#1c1817'),
      rim: hex('#120d0b'),
      lip: hex('#1d1513'),
      mouth: hex('#8a4a44'),
      ear: hex('#8a5e4c'),
      claw: '#3a302a',
    },
    iris: ['#2d170a', '#46250f', '#110804'],
    pupil: 0.5,
    tailPose: { up: 1.75, curl: 0.5, side: 0.15 },
    color(c) {
      const { hx, hy, hz, x, y, nx, ny, nz } = c;
      const n = noise(...c.p.map((v) => v * 0.35)) * 0.6 + noise(...c.p.map((v) => v * 1.3)) * 0.3;
      let root = B.pale;
      let tip = mix3(B.tan, B.deep, clamp(0.25 + ss(0.2, 0.9, ny) * 0.35 + n * 0.35));
      let k = 0;
      const band = 0.25;
      if (c.head + c.ear > 0.3) {
        tip = mix3(B.head, B.tan, clamp(0.4 + n * 0.4 + ss(6, 2, hx) * 0.3));
        tip = mix3(tip, B.pale, ss(0.8, -1.6, hy) * ss(12, 7, hx) * 0.6);
        const mask = ss(16.2, 19.3, hx + n * 0.8 + ss(0.4, -1.8, hy) * 1.6) * 0.92;
        const worry =
          ss(0.7, 0.1, abs(hz - 1.2 - (hy - 3) * 0.15) + n * 0.2) *
            ss(2.6, 3.4, hy) *
            ss(5.2, 4.2, hy) *
            ss(8.4, 9.8, hx) *
            0.34 +
          ss(0.5, 0, hz + n * 0.15) * ss(7, 9.5, hx) * ss(12.4, 11, hx) * 0.3;
        const liner = ss(1.75, 1.2, c.eye) * 0.75 * rim(c);
        const d = clamp(max(mask, worry * rim(c), liner));
        tip = mix3(tip, B.dark, d);
        root = mix3(root, B.dark, d * 0.8);
        if (c.ear > 0.4) {
          tip = mix3(B.ear, B.deep, clamp(0.25 + n * 0.4));
          root = B.ear;
          if (c.pt?.kind === 'earIn') tip = mix3(tip, B.pale, 0.4);
        }
        if (c.W('jaw') > 0.4) {
          const j = ss(-0.1, -0.6, ny) * ss(15, 12, hx);
          k = max(k, j * 0.8);
        }
      }
      const throat = max(
        (c.neck + c.head * ss(4, 1, hx)) * ss(0.2, 0.5, nx * 0.75 - ny * 0.7 + n * 0.2),
        (c.neck + c.head) * ss(-3.6, -4.8, hy) * ss(-0.3, 0.1, nx - ny * 0.6) * ss(18, 14, hx),
      );
      k = max(k, throat);
      const collar =
        c.neck *
        ss(0.6, 0.3, abs(x - 20.5 - (y - 55) * 0.55 + n * 2.2) / 5.2) *
        ss(66, 60, y + n * 3) *
        (c.side < 0 ? 1 : 0.75);
      k = max(k, collar); // white rising behind the cheeks
      k = max(
        k,
        c.W('chest', 'neck', 'fSc', 'fUp') * ss(0.32, 0.62, nx + n * 0.18) * ss(60, 52, y),
      ); // chest
      k = max(k, c.body * ss(0.45, 0.8, -ny + n * 0.2)); // belly
      const f = c.W('fUp', 'fLow', 'fMeta', 'fPaw');
      if (f > 0.2) k = max(k, clamp(f * 1.3) * ss(27.5, 23.5, y + n * 3 + ss(0.1, 0.8, nx) * 2)); // forelegs
      const h = c.W('hUp', 'hLow', 'hMeta', 'hPaw');
      if (h > 0.2) {
        k = max(
          k,
          clamp(h * 1.3) *
            max(ss(29, 24, y + n * 3), ss(0.25, 0.6, nx - nz * 0.35 + n * 0.2) * ss(47, 40, y)),
          c.W('hUp') * ss(-0.1, -0.5, nz),
        );
      } // hind legs, running up the front of the thigh
      if (c.tail > 0.3) {
        const t = ss(0.08, 0.3, c.tailT + n * 0.06);
        k = max(k, t);
      }
      k = clamp(k);
      const w = c.tail > 0.3 ? mix3(B.cream, B.white, 0.4) : B.white;
      return [mix3(root, w, k), mix3(tip, w, k), band];
    },
  },
  {
    id: 'rusty',
    name: 'Rusty',
    set: 'woods',
    lids: 0.16,
    blurb: 'red and white',
    shape: {
      long: 0.96,
      size: 0.93,
      legs: 0.97,
      girth: 1.16,
      depth: 1.02,
      bone: 1.1,
      neck: 1.2,
      neckW: 1.14,
      muscle: 1.1,
      neckLen: 0.84,
      neckUp: 0.95,
      head: {
        size: 1.29,
        skullW: 1.1,
        dome: 1,
        stop: 1.05,
        muzLen: 0.92,
        muzW: 0.98,
        muzH: 1,
        cheek: 1.2,
        eye: 0.84,
        eyeTilt: 0.13,
      },
      tail: { len: 34, r: 1 },
    },
    ears: {
      base: [2.5, 3.9, 3.4],
      up: [-0.12, 0.3, 0.95],
      face: [0.5, -0.85, 0.15],
      len: 10,
      w: 2.75,
      cup: 1.35,
      curl: 0.1,
      folds: [[0.55, 1.25, 0.13]],
    },
    coat: {
      len: {
        pelvis: 3.3,
        spine: 3.1,
        chest: 3,
        neck: 4.2,
        head: 1.2,
        jaw: 1.3,
        ear: 1,
        fUp: 1.9,
        fLow: 1.2,
        fMeta: 0.85,
        fPaw: 0.75,
        hUp: 3,
        hLow: 1.6,
        tail: 4.4,
      },
      feather: { ruff: 1.4, belly: 1.3, fore: 2, breech: 3.2, tail: 3.6, cheek: 3, ear: 0.7 },
      earIn: 1.2,
      tailTop: 0.8,
      tailTip: 0.95,
    },
    skin: {
      nose: hex('#1d1a1a'),
      rim: hex('#100b0a'),
      lip: hex('#1a1312'),
      mouth: hex('#80443f'),
      ear: hex('#5e4238'),
      claw: '#3b322d',
    },
    iris: ['#2c160a', '#48260f', '#120804'],
    pupil: 0.5,
    tailPose: { up: 0.35, curl: 0.32, side: 0.12 },
    collar: '#8f2a22',
    color(c) {
      const { hx, hy, hz, x, y, z, nx, ny } = c;
      const n = noise(...c.p.map((v) => v * 0.3)) * 0.6 + noise(...c.p.map((v) => v * 1.1)) * 0.35;
      const fine = noise(...c.p.map((v) => v * 3.1));
      let k = 0;
      let w = R.white;
      // sable: red hair with black ends, heaviest on the neck and shoulders
      let dk = clamp(
        0.42 + ss(0.1, 0.9, ny) * 0.28 + (c.neck + c.W('chest', 'fSc')) * 0.32 + n * 0.45,
      );
      let base = mix3(R.red, R.bright, clamp(0.3 + n * 0.6));
      const ha = c.W('hUp', 'hLow') + c.W('pelvis') * ss(-14, -24, x) * ss(53, 46, y);
      base = mix3(base, R.haunch, clamp(ha * 0.85));
      dk *= 1 - clamp(ha * 0.85 * ss(0.7, 0.1, ny));
      if (c.fore > 0.3) {
        dk *= 1 - clamp(c.W('fLow', 'fMeta', 'fPaw')) * 0.9;
        base = mix3(base, R.tan, clamp(c.W('fLow', 'fMeta')) * 0.55);
      }
      if (c.head + c.ear > 0.3) {
        base = mix3(R.red, R.bright, clamp(0.25 + n * 0.5 + ss(0, -2, hy) * 0.3));
        const temple = ss(7, 3.5, hx) * ss(4.6, 1, hy) * ss(2.2, 4, hz) * 0.8;
        const crown = ss(1.5, 0.35, abs(hz - 0.75)) * ss(4, 7, hx) * ss(12.4, 10.6, hx) * 0.38;
        const liner = ss(2.05, 1.15, c.eye) * 0.9 * rim(c);
        const side = ss(10.2, 11.6, hx) * ss(16, 14.6, hx) * 0.55;
        const brow = ss(1.15, 0.4, sqrt(sq(hx - 9.3) + sq(hz - 2.5) + sq((hy - 4.1) * 0.6)));
        dk = clamp(
          max(temple, crown, liner, side) +
            n * 0.35 +
            0.34 -
            brow * 0.5 -
            ss(-0.2, -1.8, hy) * ss(11, 8, hx) * 0.35,
        );
        const bw = line(
          [
            [3.5, -0.3],
            [6.5, -0.16],
            [9, 0.03],
            [11.6, 0.16],
            [13, 0.36],
            [14.6, 0.8],
            [16, 1.35],
            [17.5, 2],
            [19, 3],
          ],
          hx,
        );
        k =
          ss(bw + 0.14, bw - 0.1, hz + n * 0.12 + fine * 0.06) *
          ss(3.4, 4.6, hx) *
          ss(-2.6, -1.6, hy + (hx > 15 ? 2 : 0));
        const lipw = ss(15.8, 18.2, hx + n) * ss(0.3, -0.7, hy) * 0.85;
        k = max(k, lipw);
        const speck =
          ss(0.3, 0.55, noise(...c.p.map((v, i) => v * 4.2 + i * 7))) * ss(12.6, 14.5, hx);
        w = mix3(R.white, R.speck, clamp(speck * 0.7 + ss(2.05, 1.7, c.nose) * 0.35));
        if (c.ear > 0.4) {
          k = 0;
          dk = clamp(ss(0.02, 0.4, c.pt ? c.pt.t : 0) + 0.25 + n * 0.3) * 0.97;
        }
        if (c.W('jaw') > 0.4) {
          k = max(k, ss(0.1, -0.5, ny) * 0.75 * ss(4, 8, hx));
          w = mix3(R.cream, R.white, 0.5);
        }
      }
      const bib =
        (c.W('chest') + c.neck) *
        ss(0.42, 0.8, nx - ny * 0.25 + n * 0.12) *
        ss(4.6, 1.8, z + n * 1.6) *
        ss(60, 50, y) *
        0.85;
      if (bib > k) {
        k = bib;
        w = mix3(R.cream, R.tan, 0.35 + n * 0.4);
      }
      const cut = c.side > 0 ? 9.5 : 17;
      const fl = c.W('fLow', 'fMeta', 'fPaw') * ss(cut + 3.4, cut - 1, y + n * 2.4);
      if (fl > k) {
        k = fl;
        w = R.white;
      }
      const hf = c.W('hMeta', 'hPaw') * ss(9.5, 6, y + n * 2);
      if (hf > k) {
        k = hf;
        w = mix3(R.white, R.cream, 0.3);
      }
      const bel = c.body * ss(0.6, 0.92, -ny) * 0.7;
      if (bel > k) {
        k = bel;
        w = R.cream;
      }
      if (c.tail > 0.3) {
        base = mix3(R.haunch, R.bright, 0.55);
        dk = clamp(ss(0.2, 0.9, ny) * 0.5 * ss(0.5, 0.1, c.tailT) + 0.12 + n * 0.2);
        const e = ss(0.72, 0.95, c.tailT) * 0.3;
        if (e > k) {
          k = e;
          w = R.cream;
        }
      }
      k = clamp(k);
      const root = mix3(base, R.brown, dk * 0.45);
      const tip = mix3(base, R.dark, clamp(dk * 1.15));
      return [mix3(root, w, k), mix3(tip, w, k), lerp(0.5, 0.3, dk)];
    },
  },
  {
    id: 'tiger',
    name: 'Tiger',
    set: 'room',
    blurb: 'brindle',
    shape: {
      long: 0.93,
      size: 0.8,
      legs: 1.02,
      girth: 0.95,
      depth: 0.96,
      tuck: 0.35,
      bone: 1.24,
      neck: 0.94,
      neckW: 0.98,
      neckLen: 0.88,
      neckUp: 0.98,
      muscle: 0.92,
      head: {
        size: 1.2,
        skullW: 0.98,
        dome: 1.1,
        stop: 1.02,
        muzLen: 1.04,
        muzW: 0.95,
        muzH: 0.98,
        cheek: 0.85,
        eye: 0.96,
        nose: 1.1,
        eyeTilt: 0.12,
      },
      tail: { len: 33, r: 0.82, tip: 0.55 },
    },
    ears: {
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
    coat: {
      len: {
        pelvis: 1.35,
        spine: 1.3,
        chest: 1.35,
        neck: 1.35,
        head: 0.7,
        jaw: 0.6,
        ear: 0.6,
        fUp: 1,
        fLow: 0.8,
        fMeta: 0.65,
        fPaw: 0.6,
        hLow: 0.9,
        tail: 1.5,
      },
      feather: {
        ruff: 0.15,
        belly: 0.2,
        fore: 0.25,
        breech: 0.8,
        tail: 0.7,
        cheek: 0.25,
        ear: 0.1,
      },
      earIn: 0.5,
      clump: 0.35,
      mess: 0.7,
      lift: 0.85,
      tailTop: 0.9,
    },
    skin: {
      nose: hex('#19181b'),
      rim: hex('#0f0b0b'),
      lip: hex('#1a1515'),
      mouth: hex('#7f4540'),
      ear: hex('#4b342b'),
      claw: '#241d1a',
    },
    iris: ['#241207', '#3c1f0c', '#0e0603'],
    pupil: 0.62,
    tailPose: { up: 0.75, curl: 0.3, side: 0.1 },
    color(c, r) {
      const { hx, hy, hz, x, y, z, nx, ny, p } = c;
      const n = noise(p[0] * 0.28, p[1] * 0.28, p[2] * 0.28);
      const m = noise(p[0] * 1.6, p[1] * 1.6, p[2] * 1.6 + 5);
      const g = mix3(T.gold, T.pale, clamp(0.18 + n * 0.4 + ss(0, -0.8, ny) * 0.2));
      let d;
      // stripes run down from the spine, broken and uneven; on the head they follow the hair
      if (c.head + c.ear > 0.4) {
        const w = fbm(hx * 0.35, hy * 0.45, c.sz * 0.45) * 2.2;
        const v = noise(hx * 0.34 + w, hz * 2.1 + w * 0.8, 3);
        const t = noise(p[0] * 0.9, p[1] * 1.3, p[2] * 1.3 + 20);
        d =
          ss(
            -0.3,
            0.5,
            v * 0.45 +
              t * 0.45 +
              m * 0.45 +
              noise(hx * 0.9, hz * 3.4 + w, 9) * 0.45 +
              ss(2.4, 0.3, hz) * ss(5, 9, hx) * ss(12.5, 10.5, hx) * 0.25 -
              ss(1.1, 0.2, abs(c.eye - 2)) * 0.3,
          ) * 0.78;
        d = max(
          d * lerp(0.35, 1, rim(c)),
          ss(1.7, 1.1, c.eye) * 0.9 * rim(c),
          ss(15, 18.6, hx + m) * ss(-0.9, 0.9, hy) * 0.8,
        );
      } else {
        const leg = clamp(c.fore + c.hind);
        const a = lerp(x * 0.8 + (y - 45) * 0.1 * (x > 0 ? 1 : -1), y * 0.72, ss(0.35, 0.75, leg));
        const w = fbm(p[0] * 0.13, p[1] * 0.16, p[2] * 0.16 + 3) * 2.6;
        if (c.broad) {
          d =
            ss(
              0.05,
              0.75,
              sin(a * 0.86 + w * 0.55 + (z > 0 ? 0 : 1.7)) +
                noise(a * 0.3, y * 0.1, z * 0.06 + 13) * 0.9 +
                ss(0.3, 1, ny) * 0.25,
            ) * 0.86;
        } // the drawn dog has room for fewer, more even stripes
        else {
          d = ss(
            -0.14,
            0.22,
            noise(a * 1.05 + w, y * 0.07 + w * 0.3, 7) * 0.7 +
              noise(a * 2.3 + w * 1.5, y * 0.13, z * 0.13 + 13) * 0.55 +
              m * 0.3 +
              ss(0.3, 1, ny) * 0.14,
          );
        }
      }
      let tip = mix3(g, T.dark, clamp(d * 0.97));
      let root = mix3(T.pale, T.brown, clamp(0.25 + d * 0.6));
      let k = 0;
      if (c.ear > 0.4) {
        const e = clamp(0.55 + m * 0.3 + ss(0.2, 0.8, c.pt ? c.pt.t : 0) * 0.3);
        tip = mix3(T.brown, T.dark, e);
        root = T.brown;
      }
      if (c.head > 0.4) {
        k = ss(14.2, 17.4, hx + m * 0.8) * ss(0.3, -1.1, hy + m * 0.3) * 0.8;
        if (c.W('jaw') > 0.4) k = max(k, ss(0.1, -0.5, ny) * 0.7);
      } // frosted lips
      const w = r < 0.55 ? T.grey : T.white;
      if (c.W('chest') > 0.4) {
        k = max(k, ss(2.6, 1.2, z + m) * ss(0.72, 0.92, nx) * ss(46, 42, y) * 0.8);
      }
      const toe = c.W('fPaw', 'hPaw') * ss(3.6, 1.8, y + m) * 0.45;
      k = max(k, toe);
      if (c.tail > 0.3) tip = mix3(tip, T.dark, ss(0.45, 0.85, c.tailT) * 0.9);
      k = clamp(k);
      return [mix3(root, T.grey, k * 0.8), mix3(tip, w, k), 0.32];
    },
  },
  {
    id: 'toffee',
    name: 'Toffee',
    set: 'beach',
    lids: 0.22,
    blurb: 'fawn and white',
    shape: {
      long: 0.95,
      size: 0.94,
      legs: 0.97,
      girth: 1.25,
      depth: 1.03,
      bone: 1,
      neck: 1.18,
      neckW: 1.16,
      muscle: 1.1,
      neckLen: 0.82,
      neckUp: 1,
      head: {
        size: 1.27,
        skullW: 1.12,
        dome: 1,
        stop: 0.95,
        muzLen: 0.84,
        muzW: 1.1,
        muzH: 1.06,
        cheek: 1.18,
        nose: 0.96,
        eye: 0.77,
        eyeTilt: 0.12,
      },
      tail: { len: 34, r: 1 },
    },
    ears: {
      base: [2.4, 4, 3.2],
      up: [-0.18, 0.78, 0.62],
      face: [0.72, -0.05, 0.68],
      len: 9.6,
      w: 2.6,
      cup: 1.45,
      curl: 0.2,
      folds: [[0.6, 1.95, 0.11]],
      left: { up: [-0.3, 0.5, 0.84], face: [0.6, -0.35, 0.6], folds: [[0.62, 1.6, 0.13]] },
    },
    coat: {
      len: {
        pelvis: 3.2,
        spine: 3.1,
        chest: 3.1,
        neck: 3.8,
        head: 1.1,
        jaw: 1.1,
        ear: 0.8,
        fUp: 1.4,
        fLow: 1,
        fMeta: 0.8,
        fPaw: 0.7,
        hLow: 1.3,
        tail: 4.4,
      },
      feather: { ruff: 1, belly: 1, fore: 1.1, breech: 2.8, tail: 3.8, cheek: 2.8, ear: 0.3 },
      earIn: 0.9,
      tailTop: 0.85,
      tailTip: 0.95,
    },
    skin: {
      nose: hex('#6b433a'),
      rim: hex('#5a3a2c'),
      lip: hex('#6d4438'),
      mouth: hex('#9a5a50'),
      ear: hex('#a07a66'),
      claw: '#8a7258',
    },
    iris: ['#6a4320', '#93672f', '#3a210d'],
    pupil: 0.42,
    tailPose: { up: 0.6, curl: 0.42, side: 0.12 },
    collar: '#a3271f',
    color(c) {
      const { hx, hy, x, y, z, nx, ny } = c;
      const n = noise(...c.p.map((v) => v * 0.3)) * 0.6 + noise(...c.p.map((v) => v * 1.2)) * 0.3;
      let root = mix3(F.light, F.cream, 0.12);
      let tip = mix3(F.fawn, F.deep, clamp(0.16 + n * 0.5 + c.neck * 0.25));
      let k = 0;
      let w = F.white;
      const band = 0.3;
      if (c.head + c.ear > 0.3) {
        tip = mix3(
          F.light,
          F.fawn,
          clamp(0.55 + n * 0.45 + ss(0.4, -2, hy) * 0.35 + ss(5, 1, hx) * 0.4),
        );
        tip = mix3(tip, F.deep, ss(1.65, 1.15, c.eye) * 0.5 * rim(c));
        if (c.ear > 0.4) {
          tip = mix3(F.ear, F.deep, clamp(0.2 + n * 0.5));
          root = F.deep;
          if (c.pt?.kind === 'earIn') tip = mix3(tip, F.cream, 0.35);
        }
        k = ss(15.4, 17.6, hx + n) * ss(-0.6, -1.8, hy) * 0.4;
        if (c.W('jaw') > 0.4) k = max(k, ss(0.1, -0.5, ny) * ss(11, 15, hx) * 0.6);
      }
      // the blaze: narrow at the throat, spreading over the breast and out along its lower edge
      const front = ss(0.2, 0.55, nx - ny * 0.35);
      const bw = line(
        [
          [29, 8],
          [32, 6.6],
          [35, 3.6],
          [41, 2.3],
          [48, 1.7],
          [56, 1.3],
          [63, 0.8],
        ],
        y,
      );
      const bl =
        (c.W('chest', 'fUp', 'fSc') + c.neck) *
        front *
        ss(bw + 0.9, bw - 0.7, z + n * 1.3) *
        ss(66, 60, y);
      k = max(k, bl);
      k = max(k, c.body * ss(0.55, 0.9, -ny) * ss(-6, 6, x) * 0.95);
      const bel = c.body * ss(0.6, 0.92, -ny) * 0.6;
      if (bel > k) {
        k = bel;
        w = F.cream;
      }
      const cut = c.side > 0 ? 5 : 7.4;
      const fp = c.W('fLow', 'fMeta', 'fPaw') * ss(cut + 1.3, cut - 0.8, y + n * 1.6);
      if (fp > k) {
        k = fp;
        w = F.white;
      }
      const hp = c.W('hMeta', 'hPaw') * ss(6.6, 4.4, y + n * 1.6);
      if (hp > k) {
        k = hp;
        w = F.white;
      }
      if (c.tail > 0.3) {
        tip = mix3(F.fawn, F.light, 0.4 + n * 0.4);
        const e = ss(0.8, 0.96, c.tailT) * 0.6;
        if (e > k) {
          k = e;
          w = F.cream;
        }
      }
      k = clamp(k);
      return [mix3(root, w, k), mix3(tip, w, k), band];
    },
  },
];
