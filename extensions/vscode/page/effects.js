// What moves around the dog. Every effect is a function of the beat t alone, so it can be slow, fast or stand still,
// and it needs no memory. back() is painted behind the dog and front() before it, with the brush b. About the dog, s
// knows: x and floor (the middle between its paws), head (where its crown is), W and H (the scene), and front(dx, w):
// the left edge of something w wide that stands dx in front of its middle.
const { min, max, abs, floor, round, sin, cos, PI } = Math;
const TAU = 2 * PI;
const mod = (a, n) => ((a % n) + n) % n;
/** Always the same chance (0 to 1) for the same number. */
const chance = (i) => {
  const v = sin(i * 127.1 + 311.7) * 43758.5453;
  return v - floor(v);
};
const COLOURS = ['p', 't', 'o', 'i', 'b', 'y'];

/** Three thin clouds that rise in curls. */
function steam(b, t, x, y, c = 'l') {
  for (let k = -1; k < 2; k++) {
    for (let j = 0; j < 12; j++) {
      const a = mod(j + t * 1.3 + k * 5, 16);
      if (a < 5.5 - j * 0.22) {
        b.dot(x + k * 4 + sin(j * 0.75 + t * 0.5 + k * 2) * 1.3, y - j, c, j < 7 ? 2 : 1, 1);
      }
    }
  }
}
/** Something flies from one place to another in a bow; u goes from 0 to 1. */
const bow = (u, [x, y], [X, Y], high) => [
  x + (X - x) * u,
  y + (Y - y) * u - high * 4 * u * (1 - u),
];
/** Which of the three pictures of a spark, for how much of its life is over: it grows, and gets smaller again. */
const glow = (life) => {
  const away = abs(life - 0.525);
  if (away > 0.225) return 2;
  return away > 0.075 ? 1 : 0;
};
/** Small lights that come and go around the dog. */
function sparkle(b, t, s, n, wide = 40, high = 60) {
  for (let i = 0; i < n; i++) {
    const a = floor(t / 3 + i / n);
    const life = (t / 3 + i / n) % 1;
    const q = i * 13 + a * 7;
    b.art(
      'spark',
      glow(life),
      s.x + (chance(q) - 0.5) * 2 * wide - 3,
      s.floor - 8 - chance(q + 1) * high,
    );
  }
}

export const FX = {
  // ---- in the kitchen
  cook: {
    front(b, t, s) {
      const x = s.front(26, 20);
      const y = s.floor - 17;
      b.art('flame', t, x + 2, s.floor - 4);
      b.art('pot', t / 2, x, y);
      steam(b, t, x + 9, y - 3);
      const u = mod(t, 11) / 4;
      if (u < 1) {
        const [X, Y] = bow(u, [s.head.x + s.face * 6, s.head.y + 12], [x + 7, y - 1], 12);
        b.art(['carrot', 'onion', 'tomato'][floor(t / 11) % 3], 0, X, Y - 4);
      } else if (u < 1.4) {
        b.dot(x + 4, y - 3, 'n');
        b.dot(x + 15, y - 4, 'n');
        b.dot(x + 10, y - 6, 'n');
      }
    },
  },
  cup: {
    front(b, t, s) {
      const x = s.front(27, 16);
      b.art('cup', 0, x, s.floor - 12);
      steam(b, t * 0.8, x + 5, s.floor - 15);
    },
  },
  noodle: {
    front(b, t, s) {
      const x = s.front(25, 32);
      b.big('noodles', t / 2, x, s.floor - 22);
      steam(b, t * 0.8, x + 13, s.floor - 24);
    },
  },
  // ---- music
  music: {
    back(b, t, s) {
      for (let i = 0; i < 9; i++) {
        b.dot(s.x - 40 + i * 9, s.floor - 1, COLOURS[(i * 2 + floor(t / 2)) % 6], 8, 2);
      }
    },
    front(b, t, s) {
      for (let i = 0; i < 4; i++) {
        const a = mod(t / 14 + i / 4, 1);
        const left = i % 2 ? 1 : -1;
        if (a < 0.9) {
          b.art(
            i % 3 ? 'note' : 'notes',
            0,
            s.x + left * (24 + a * 16 + sin(a * 9 + i) * 3) - 3,
            s.floor - 22 - a * 48,
            { hue: COLOURS[i] },
          );
        }
      }
    },
  },
  // ---- in space
  space: {
    back(b, t, s) {
      stars(b, t, s);
      planets(b, t, s, false);
    },
    front(b, t, s) {
      planets(b, t, s, true);
    },
  },
  hyper: {
    back(b, t, s) {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const r = mod(t * 7 + chance(i) * 60, 62) + 6;
        const n = 1 + r / 9;
        const c = 'pbbbuuuu'[floor(r / 10)];
        for (let k = 0; k < n; k++) {
          b.dot(s.x + cos(a) * (r + k) * 1.3, s.floor - 34 + sin(a) * (r + k) * 0.8, c);
        }
      }
    },
  },
  // ---- magic
  magic: {
    back(b, t, s) {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU + t * 0.12;
        const y = sin(a);
        if (y < 0.1) b.dot(s.x + cos(a) * 36, s.floor - 2 + y * 5, i % 4 ? 'p' : 'y', 2, 1);
      }
    },
    front(b, t, s) {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU + t * 0.12;
        const y = sin(a);
        if (y >= 0.1) b.dot(s.x + cos(a) * 36, s.floor - 2 + y * 5, i % 4 ? 'p' : 'y', 2, 1);
      }
      sparkle(b, t, s, 5, 38, 52);
    },
  },
  burst: {
    back(b, t, s) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + t * 0.08;
        for (let r = 24; r < 33 + 3 * sin(t * 0.7 + i * 2); r += 1) {
          b.dot(s.head.x + cos(a) * r, s.head.y + 10 + sin(a) * r, 'o', 2, 2);
        }
      }
    },
  },
  // ---- in the garden
  garden: {
    front(b, t, s) {
      const x = s.front(26, 22);
      b.big('plant', min(t / 7, 3), x, s.floor - 28);
      for (let i = 0; i < 4; i++) {
        const a = mod(t / 9 + i / 4, 1);
        if (a < 0.8) {
          b.dot(x + 10 + sin(i * 9 + a * 5) * 10, s.floor - 22 - a * 22, i % 2 ? 'y' : 'n', 1, 2);
        }
      }
      if (t > 14) {
        const a = t * 0.32;
        b.art('butterfly', t, s.x + sin(a) * 38 - 4, s.floor - 48 + sin(a * 2.3) * 12);
      }
    },
  },
  // ---- the weather
  rain: {
    front(b, t, s) {
      for (let i = 0; i < 22; i++) {
        const y = mod(t * 9 + chance(i) * 70, 60);
        const x = s.x - 36 + i * 3.5;
        if (y < 55) {
          b.dot(x, s.floor - 58 + y, i % 3 ? 'b' : 't', 1, 4);
        } else {
          b.dot(x - 2, s.floor - 1, 't');
          b.dot(x + 2, s.floor - 1, 't');
          b.dot(x, s.floor - 3, 'b');
        }
      }
      cloud(b, t, s);
    },
  },
  storm: {
    back(b, t, s) {
      const k = floor(t / 7);
      if (mod(t, 7) < 2.4) {
        b.big('bolt', 0, s.x + (k % 2 ? 26 : -38), s.floor - 60 + chance(k) * 14);
      }
    },
    front(b, t, s) {
      FX.rain.front(b, t, s);
    },
  },
  snow: {
    front(b, t, s) {
      for (let i = 0; i < 14; i++) {
        const y = mod(t * 1.7 + chance(i) * 76, 76);
        const x = s.x - 42 + i * 6.4 + sin(t * 0.3 + i) * 3;
        if (i % 3) b.dot(x, s.floor - 74 + y, 'v', 2, 2);
        else b.art('flake', 0, x, s.floor - 74 + y);
      }
      const n = min(t / 8, 3) | 0;
      for (let i = -42; i < 44; i++) {
        const h = min(n, 1 + round(1 + sin(i * 0.4) + sin(i * 0.17)));
        if (h > 0) b.dot(s.x + i, s.floor + 1 - h, 'v', 1, h);
      }
    },
  },
  wind: {
    front(b, t, s) {
      for (let i = 0; i < 5; i++) {
        const x = mod(t * 5 + chance(i) * 110, 110) - 55;
        const y = s.floor - 12 - chance(i + 9) * 52 + sin(t * 0.7 + i * 2) * 4;
        if (i < 3) b.art('leaf', 0, s.x + x, y, { flip: mod(floor(t) + i, 4) < 2 });
        else b.dot(s.x + x, y, 'l', 12, 1);
      }
    },
  },
  fog: {
    back(b, t, s) {
      for (let i = 0; i < 3; i++) {
        b.art('mist', 0, s.x - 56 + mod(t * 0.8 + i * 37, 84), s.floor - 56 + i * 20);
      }
    },
    front(b, t, s) {
      for (let i = 0; i < 3; i++) {
        b.art('mist', 0, s.x + 30 - mod(t * 0.6 + i * 31, 84), s.floor - 46 + i * 20, {
          flip: true,
        });
      }
    },
  },
  // ---- science and machines
  lab: {
    front(b, t, s) {
      const x = s.front(26, 22);
      b.big('flask', t / 2, x, s.floor - 24);
      for (let i = 0; i < 5; i++) {
        const a = mod(t / 9 + chance(i), 1);
        const y = s.floor - 26 - a * 40;
        const c = i % 2 ? 'p' : 't';
        const X = x + 9 + sin(a * 7 + i) * 5;
        if (a > 0.93) {
          for (const [u, v] of [
            [-3, 0],
            [4, 0],
            [0, -3],
            [1, 4],
          ]) {
            b.dot(X + u, y + v, c);
          }
        } else if (a > 0.25) {
          b.dot(X, y - 1, c, 3, 1);
          b.dot(X, y + 3, c, 3, 1);
          b.dot(X - 1, y, c, 1, 3);
          b.dot(X + 3, y, c, 1, 3);
          b.dot(X, y, 'u');
        } else {
          b.dot(X, y, c, 2, 2);
        }
      }
    },
  },
  gears: {
    front(b, t, s) {
      const x = s.front(25, 38);
      b.big('gears', t, x, s.floor - 28);
      steam(b, t, x + 12, s.floor - 31, 'g');
      if (mod(t, 6) < 2) {
        for (const [u, v, c] of [
          [20, 17, 'y'],
          [23, 20, 'o'],
          [18, 14, 'y'],
          [25, 15, 'y'],
        ]) {
          b.dot(x + u, s.floor - v, c, 2, 1);
        }
      }
    },
  },
  forge: {
    front(b, t, s) {
      const x = s.front(25, 32);
      const k = mod(t / 2, 1);
      const hit = k >= 0.5;
      b.big('anvil', hit ? 1 : 0, x, s.floor - 28);
      if (hit || k < 0.25) {
        for (let i = 0; i < 9; i++) {
          const u = (hit ? k - 0.5 : k + 0.5) * 1.33 + 0.12;
          const a = (i - 4) * 5;
          b.dot(
            x + 13 + a * u * 1.6,
            s.floor - 14 - 22 * 4 * u * (1 - u) * chance(i + 2) + u * 6,
            i % 2 ? 'y' : 'o',
            i % 3 ? 1 : 2,
            i % 3 ? 1 : 2,
          );
        }
      }
    },
  },
  digits: {
    back(b, t, s) {
      for (let i = 0; i < 13; i++) {
        const x = s.x - 44 + i * 7;
        const v = 3 + chance(i) * 4;
        const y = mod(t * v + chance(i + 40) * 90, 90);
        for (let k = 0; k < 5; k++) {
          const Y = s.floor - 78 + y - k * 7;
          if (Y > s.floor - 76 && Y < s.floor - 4) {
            letter(b, floor(chance(i * 31 + k + floor(t / 3)) * 6), x, Y, 'unnNN'[k]);
          }
        }
      }
    },
  },
  mesh: {
    back(b, t, s) {
      for (let v = 0; v < 7; v++) {
        for (let u = 0; u < 12; u++) {
          const X = s.x - 46 + u * 8.4 + sin(t * 0.3 + v * 0.9) * 3;
          const Y = s.floor - 62 + v * 9 + sin(t * 0.35 + u * 0.8) * 3;
          b.dot(X, Y, (u + v) % 2 ? 'p' : 't', 2, 2);
          for (let k = 1; k < 4; k++) {
            b.dot(
              X + k * 2.1,
              Y + ((sin(t * 0.35 + (u + 1) * 0.8) - sin(t * 0.35 + u * 0.8)) * 3 * k) / 4,
              'P',
            );
          }
        }
      }
    },
  },
  // ---- out and about: the ground goes by, and s.gone says how far the dog has come
  road: {
    back(b, t, s) {
      road(b, s, 0);
    },
    front(b, t, s) {
      road(b, s, 1);
      if (s.moving) {
        for (let i = 0; i < 3; i++) {
          const a = mod(t * 0.7 + i / 3, 1);
          b.dot(
            s.x - s.face * (22 + a * 14),
            s.floor - 1 - a * 5 - i,
            'S',
            a < 0.5 ? 2 : 1,
            a < 0.5 ? 2 : 1,
          );
        }
      }
    },
  },
  moonwalk: {
    back(b, t, s) {
      FX.music.back(b, t, s);
    },
    front(b, t, s) {
      FX.music.front(b, t, s);
      road(b, s, 1);
    },
  },
  flutter: {
    back(b, t, s) {
      for (let i = 0; i < 5; i++) b.art('bloom', 0, s.x - 52 + i * 23, s.floor - 5);
    },
    front(b, t, s) {
      const a = t * 0.32;
      b.big('butterfly', t, s.x + sin(a) * 42 - 9, s.floor - 60 + sin(a * 2.3) * 14);
    },
  },
  sheep: {
    back(b, t, s) {
      road(b, s, 0);
      flock(b, t, s, 0);
    },
    front(b, t, s) {
      flock(b, t, s, 1);
      road(b, s, 1);
    },
  },
  goose: {
    front(b, t, s) {
      const u = mod(t / 26 + 0.12, 1);
      const x = s.x + s.face * (66 - u * 132);
      const cry = mod(t, 9) < 2;
      b.big('goose', cry ? 1 : 0, x - 12, s.floor - 24 - (floor(t) % 2), { flip: s.face > 0 });
      if (cry) {
        for (let i = 0; i < 3; i++) {
          b.dot(x - s.face * (16 + i * 4), s.floor - 21 - i, 'o', 1, 3 + i * 2);
        }
      }
    },
  },
  dig: {
    back(b, t, s) {
      const x = s.front(24, 0);
      const n = min(t / 4, 4);
      for (let i = 0; i < 14; i++) {
        const u = mod(t / 5 + i / 14, 1);
        const [X, Y] = bow(
          u,
          [x, s.floor - 2],
          [s.x - s.face * (30 + chance(i) * 20), s.floor - 2],
          16 + chance(i + 5) * 26,
        );
        b.dot(X, Y, i % 3 ? 'c' : 'C', i % 2 ? 2 : 1, i % 2 ? 2 : 1);
      }
      // it leaves the heap behind, and there comes another one
      const far = mod(s.gone + 24, 100);
      const high = min(n * 2.4, far * 0.6, 9);
      if (high > 2) b.big('heap', 0, s.x - s.face * (20 + far) - 14, s.floor - high);
    },
    front(b, t, s) {
      if (t > 14) b.big('bone', 0, s.front(22, 24), s.floor - 12 - min((t - 14) * 2, 4));
    },
  },
  // ---- on the water
  sea: {
    back(b, t, s) {
      wave(b, t * 0.5 + 2, s, 9, 'B');
    },
    front(b, t, s) {
      b.art('boat', 0, s.x - 22 + (s.face > 0 ? 0 : -2), s.floor - 11 + round(sin(t * 0.55) * 1.2));
      wave(b, t * 0.7, s, 4, 'b');
      const u = mod(t, 15) / 5;
      if (u < 1) {
        const [X, Y] = bow(u, [s.x + s.face * 32, s.floor], [s.x + s.face * 48, s.floor], 16);
        b.art('fish', 0, X - 3, Y - 4, { flip: s.face > 0 });
      }
    },
  },
  swirl: {
    back(b, t, s) {
      for (let arm = 0; arm < 3; arm++) {
        for (let i = 0; i < 44; i++) {
          const r = 5 + i * 1.15;
          const a = r * 0.1 + (arm * TAU) / 3 - t * 0.3;
          b.dot(
            s.x + cos(a) * r * 1.15,
            s.floor - 31 + sin(a) * r * 0.66,
            ['b', 't', 'u'][arm],
            i > 34 ? 1 : 2,
            i > 34 ? 1 : 2,
          );
        }
      }
    },
  },
  // ---- eggs
  egg: {
    front(b, t, s) {
      const k = mod(t, 48);
      const x = s.front(40, 24);
      const cracks = min(floor(k / 10), 2); // 0 whole, 1 cracked, 2 a chick
      const shakes = cracks < 2 && mod(k, 5) < 2;
      b.big('egg', cracks, x + (shakes ? (floor(k) % 2) * 2 - 1 : 0), s.floor - 22);
      if (k > 22) {
        for (let i = 0; i < 2; i++) {
          const a = mod(k / 8 + i / 2, 1);
          b.art('heart', 0, x + 6 + i * 8, s.floor - 28 - a * 16);
        }
      }
    },
  },
  // ---- silly
  dizzy: {
    back(b, t, s) {
      ring(b, t, s, false);
    },
    front(b, t, s) {
      ring(b, t, s, true);
    },
  },
  lift: {
    back(b, t, s) {
      const up = 5 + 3 * sin(t * 0.5);
      const w = round(26 - up);
      b.dot(s.x - w, s.floor, 'd', w * 2, 1);
      b.dot(s.x - w + 5, s.floor + 1, 'd', w * 2 - 10, 1);
    },
    front(b, t, s) {
      for (let i = 0; i < 6; i++) {
        const a = mod(t / 7 + i / 6, 1);
        b.dot(s.x + (chance(i) - 0.5) * 46, s.floor - a * 10, i % 2 ? 'u' : 'p', 1, 2);
      }
    },
  },
  // ---- ideas
  ponder: {
    front(b, t, s) {
      const x = s.front(22, 33);
      const y = max(s.head.y - 18, 1);
      const what = ['bone', '?', 'bulb', 'heart', 'dots'][floor(t / 9) % 5];
      const cx = x + 16;
      const cy = y + 8;
      const near = s.front(18, 5);
      b.art('thought', 0, x, y);
      b.dot(near, y + 17, 'k', 5, 4);
      b.dot(near + 1, y + 18, 'w', 3, 2);
      if (what === 'bone') {
        b.art('bone', 0, cx - 6, cy - 3);
      } else if (what === 'bulb') {
        b.art('bulb', mod(t, 9) > 3 ? 1 : 0, cx - 5, cy - 5);
      } else if (what === 'heart') {
        b.big('heart', 0, cx - 5, cy - 5);
      } else if (what === '?') {
        b.art('mark', 0, cx - 3, cy - 3);
      } else {
        for (let i = 0; i < 3; i++) {
          b.dot(cx - 7 + i * 6, cy - 1 - (floor(t) % 3 === i ? 3 : 0), 'd', 3, 3);
        }
      }
    },
  },
  paint: {
    front(b, t, s) {
      const x = s.front(24, 30);
      b.big('easel', min(t / 9, 2), x, s.floor - 28);
      const a = floor(t);
      if (t < 20) {
        b.dot(x + 5 + mod(a * 7, 19), s.floor - 22 + (a % 4) * 3, COLOURS[a % 6], 3, 2);
      } else {
        sparkle(b, t, { ...s, x: x + 15 }, 3, 20, 26);
      }
    },
  },
  puzzle: {
    front(b, t, s) {
      const u = min(mod(t, 18) / 6, 1);
      const x = s.front(24, 30);
      const gap = round((1 - u) * 10);
      const y = s.floor - 12 - round((1 - u) * 8);
      b.art('jigsaw', 1, x + 9 + gap, y - round((1 - u) * 6));
      b.art('jigsaw', 0, x, y);
      if (u === 1 && mod(t, 18) < 11) sparkle(b, t, { ...s, x: x + 13 }, 4, 18, 16);
    },
  },
  // ---- at work
  read: {
    front(b, t, s) {
      const turn = mod(t, 16) > 14.5;
      b.art('paper', turn ? 1 : 0, s.front(4, 22), s.floor - 15);
    },
  },
  type: {
    front(b, t, s) {
      const x = s.front(17, 40);
      const y = s.floor - 23;
      for (let i = 0; i < 9; i++) {
        const a = mod(t / 9 + i / 9, 1);
        const q = floor(t / 9 + i / 9) * 9 + i;
        if (a > 0.06) {
          letter(
            b,
            floor(chance(q) * 6),
            x + 18 + (chance(q + 3) - 0.5) * 44 * a + sin(a * 6 + i),
            y - 5 - a * 44,
            COLOURS[q % 6],
          );
        }
      }
      b.big('laptop', floor(t * 2) % 7 < 2 ? 1 : 0, x, y);
    },
  },
  look: {
    front(b, t, s) {
      const u = abs(mod(t / 14, 2) - 1);
      const x = s.front(17, 24) + (u - 0.5) * 18;
      for (let i = 0; i < 4; i++) paw(b, s.front(20 + i * 10, 5), s.floor - 3 - (i % 2) * 5, 'g');
      b.big('lens', 0, x, s.floor - 25 - round(sin(t * 0.45) * 1.5));
    },
  },
  run: {
    back(b, t, s) {
      for (let i = 0; i < 4; i++) {
        if (s.moving) {
          b.dot(
            s.x - s.face * (30 + mod(t * 9 + i * 13, 26)) - 4,
            s.floor - 18 - i * 11,
            'g',
            8,
            1,
          );
        }
      }
    },
    front(b, t, s) {
      b.dot(s.x - 34, s.floor + 1, 'd', 68, 1);
      for (let i = 0; i < 9; i++) {
        b.dot(s.x - 34 + mod(i * 8 - s.face * s.gone, 66), s.floor + 1, 'l', 3, 1);
      }
      b.big('term', t / 2, s.front(28, 36), s.floor - 24);
    },
  },
  test: {
    front(b, t, s) {
      const lamp = { good: 2, bad: 3 }[s.light] ?? floor(t / 2) % 2;
      b.big('lamp', lamp, s.front(30, 16), s.floor - 28);
    },
  },
  web: {
    back(b, t, s) {
      const x = s.front(26, 26) + 13;
      for (let i = 0; i < 3; i++) {
        const r = 16 + mod(t * 0.8 + i * 5, 15);
        for (let k = -6; k < 7; k++) {
          b.dot(x + sin(k * 0.15) * r, s.floor - 15 - cos(k * 0.15) * r, 't', 2, 1);
        }
      }
    },
    front(b, t, s) {
      b.big('globe', t / 2, s.front(26, 26), s.floor - 26);
    },
  },
  list: {
    front(b, t, s) {
      b.big('list', min(t / 4, 3), s.front(26, 24), s.floor - 26);
    },
  },
  ask: {
    front(b, t, s) {
      const x = s.front(19, 26);
      const y = max(s.head.y - 20, 1) - (floor(t) % 6 === 0 && s.head.y > 22 ? 1 : 0);
      b.big('ask', 0, x, y, { flip: s.face < 0 });
      b.big('mark', 0, x + 7, y + 3);
    },
  },
  box: {
    front(b, t, s) {
      b.big('box', t / 2, s.front(25, 32), s.floor - 26);
      for (let i = 0; i < 2; i++) {
        const u = mod(t / 8 + i / 2, 1);
        if (u < 0.8) {
          const [X, Y] = bow(
            u,
            [s.front(8, 10), s.floor - 36],
            [s.front(36, 10), s.floor - 20],
            14,
          );
          b.dot(X, Y, 'k', 10, 12);
          b.dot(X + 1, Y + 1, 'w', 8, 10);
          b.dot(X + 3, Y + 3, 'g', 4, 1);
          b.dot(X + 3, Y + 6, 'g', 4, 1);
        }
      }
    },
  },
  party: {
    front(b, t, s) {
      for (let i = 0; i < 30; i++) {
        const y = t * (2.2 + chance(i)) + chance(i + 7) * 40 - 34;
        const x = max(2, min(s.W - 4, s.x + (chance(i + 3) - 0.5) * 100 + sin(t * 0.5 + i) * 3));
        if (y > 0 && y < 74) {
          b.dot(
            x,
            s.floor - 74 + y,
            COLOURS[i % 6],
            floor(t + i) % 2 ? 2 : 1,
            floor(t + i) % 2 ? 1 : 2,
          );
        } else if (y >= 74 && i % 3) {
          b.dot(x, s.floor + (i % 2), COLOURS[i % 6], 2, 1);
        }
      }
      b.big('bone', 0, s.front(27, 24), s.floor - 13);
    },
  },
};

const stars = (b, t, s) => {
  for (let i = 0; i < 18; i++) {
    const k = mod(floor(t / 2) + i, 7);
    b.dot(
      s.x + (chance(i) - 0.5) * 104,
      s.floor - 6 - chance(i + 50) * 68,
      k ? 'g' : 'u',
      i % 5 ? 1 : 2,
      i % 5 ? 1 : 2,
    );
  }
};
function planets(b, t, s, near) {
  [
    ['planet', 46, 12, 0, 0.16, 10, 8],
    ['world', 33, 9, 2.2, 0.27, 5, 5],
    ['moon', 41, 18, 4.1, 0.21, 4, 4],
  ].forEach(([n, rx, ry, a, v, w, h]) => {
    const q = a + t * v;
    const y = sin(q);
    if (y > 0 === near) b.big(n, 0, s.x + cos(q) * rx - w, s.floor - 36 + y * ry - h);
  });
}
const cloud = (b, t, s) =>
  b.big('cloud', 0, s.x - 20 + round(sin(t * 0.2) * 2), max(s.floor - 90, -3));
function ring(b, t, s, near) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + t * 0.6;
    const y = sin(a);
    if (y > 0 === near) {
      b.art('star', y > 0.5 || y < -0.5 ? 0 : 1, s.head.x + cos(a) * 14 - 2, s.head.y - 3 + y * 3);
    }
  }
}
/** Bushes, flowers and hydrants that go by, far ones slowly. */
function road(b, s, near) {
  const row = near
    ? [
        ['shroom', 0],
        ['bloom', 60],
        ['bloom', 97],
      ]
    : [
        ['bush', 14],
        ['hydrant', 76],
        ['bush', 128],
      ];
  const all = near ? 150 : 190;
  for (const [n, at] of row) {
    const x = mod(at - s.face * s.gone * (near ? 1.15 : 0.8), all) - all / 2 + s.x;
    if (abs(x - s.x) < 74) {
      b[near ? 'art' : 'big'](
        n,
        0,
        x,
        s.floor + (near ? 2 : 0) - { shroom: 6, bloom: 6, bush: 12, hydrant: 20 }[n],
      );
    }
  }
  if (near) {
    for (let i = 0; i < 8; i++) {
      const x = mod(i * 14 + chance(i) * 9 - s.face * s.gone, 112) - 56;
      b.dot(s.x + x, s.floor + 1, i % 3 ? 'n' : 'N', 4, 1);
    }
  }
}
function flock(b, t, s, near) {
  const room = s.face > 0 ? s.W - s.x : s.x;
  const ahead = min(37, room - 38); // all of them can be seen in a narrow view too
  for (let i = 0; i < 3; i++) {
    if (i % 2 === near) {
      const hop = abs(sin(t * 0.8 + i * 1.3));
      b.big(
        'sheep',
        s.moving ? t * 2 + i : 0,
        s.x + s.face * (ahead + i * 10) - 13 + sin(t * 0.3 + i * 2) * 3,
        s.floor - 16 - (s.moving ? hop * 6 : 0) - (near ? 0 : 6),
        { flip: s.face < 0 },
      );
    }
  }
}
const wave = (b, t, s, high, c) => {
  for (let i = -52; i < 53; i++) {
    const h = high + round(sin(i * 0.23 + t) * 1.6 + sin(i * 0.11 - t * 0.6));
    b.dot(s.x + i, s.floor + 3 - h, i % 9 === 0 ? 'w' : c, 1, 1);
    b.dot(s.x + i, s.floor + 4 - h, c, 1, h);
  }
};
const LETTER = [
  ['.ff', '.f.', 'f..', '.f.', '.ff'],
  ['ff.', '.f.', '..f', '.f.', 'ff.'],
  ['..f', '.f.', 'f..', '.f.', '..f'],
  ['f..', '.f.', '..f', '.f.', 'f..'],
  ['.f.', '...', '.f.', '.f.', 'f..'],
  ['...', 'fff', '...', 'fff', '...'],
];
const letter = (b, i, x, y, c) =>
  LETTER[i].forEach((row, v) => {
    for (let u = 0; u < 3; u++) if (row[u] === 'f') b.dot(round(x) + u, round(y) + v, c);
  });
const paw = (b, x, y, c) => {
  b.dot(x, y, c, 1, 1);
  b.dot(x + 2, y - 1, c);
  b.dot(x + 4, y, c);
  b.dot(x + 1, y + 1, c, 3, 2);
};

/** What happens to the dog itself: each gets its picture { grid, w, h, x, y } and gives one back. The picture is in
 * pixels, s.f of them to a unit. */
export const BEND = {
  lift: (p, t, { f }) => ({ ...p, y: p.y - round((6 + 3 * sin(t * 0.5)) * f) }),
  sea: (p, t, { f }) => ({ ...p, y: p.y + (round(sin(t * 0.55) * 1.2) - 4) * f }),
  /** On its head, from the ceiling. */
  over: (p, t, s) => {
    const g = new Uint8Array(p.w * p.h);
    for (let v = 0; v < p.h; v++) {
      g.set(p.grid.subarray(v * p.w, (v + 1) * p.w), (p.h - 1 - v) * p.w);
    }
    return { ...p, grid: g, y: (s.H - 1) * s.f - p.y - p.h };
  },
  /** Flat and wide, and high again. */
  smoosh(p, t) {
    const k = [1, 0.86, 0.66, 0.56, 0.66, 0.86, 1.06, 1.06][floor(mod(t * 1.5, 8))];
    const h = round(p.h * k);
    const w = round(p.w * (1 + (1 - k) * 0.55));
    const g = new Uint8Array(w * h);
    for (let v = 0, i = 0; v < h; v++) {
      for (let u = 0; u < w; u++) {
        g[i++] = p.grid[min(floor(v / k), p.h - 1) * p.w + min(floor((u * p.w) / w), p.w - 1)];
      }
    }
    return { ...p, grid: g, w, h, x: p.x - round((w - p.w) / 2), y: p.y + p.h - h };
  },
  /** As if seen through hot air. */
  wobble(p, t, { f }) {
    const m = 4 * f;
    const w = p.w + m * 2;
    const g = new Uint8Array(w * p.h);
    for (let v = 0; v < p.h; v++) {
      g.set(
        p.grid.subarray(v * p.w, (v + 1) * p.w),
        v * w + m + round(sin((v * 0.22) / f + t * 0.8) * 2.6 * f),
      );
    }
    return { ...p, grid: g, w, x: p.x - m };
  },
};
