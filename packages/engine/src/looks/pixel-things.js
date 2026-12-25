// What the pixel dog wears, and the small signs around it: a hat on some days of the year, headphones while a sound is
// playing, hearts when it is petted, and a few letters when it sleeps. A picture is made of letters, each one a colour.
const { min, max, round, ceil, abs, sin } = Math;
const INK = {
  k: [42, 34, 38],
  w: [251, 247, 239],
  l: [207, 211, 216],
  d: [83, 92, 102],
  r: [229, 72, 77],
  R: [163, 38, 43],
  y: [255, 210, 74],
  p: [255, 170, 176],
};
const word = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const NUMBER = Object.fromEntries(Object.keys(INK).map((c, i) => [c, i + 1]));
const WORDS = [0, ...Object.values(INK).map(word)];
const art = (s) => {
  const rows = s.trim().split(/\s+/);
  const w = rows[0].length;
  return { w, h: rows.length, grid: Uint8Array.from(rows.join(''), (c) => NUMBER[c] ?? 0) };
};

const SANTA = `
....kkkkk......
..kkrrrrrkk....
.kwkrrrrrrrk...
kwwwkrrrrrrRk..
kwwwkrrrrrrrRk.
.kkk.krrrrrrRk.
...kkkkkkkkkkkk
..kwwwwwwwwwwlk
..kwwwwwwwwwwlk
...kkkkkkkkkkk.`;
const PARTY = `
.....kyk....
.....kkk....
....krrk....
....kryrk...
...kyyrrk...
...krryyrk..
..krrrryrk..
..kyyrrrryk.
.krryyrrrrk.
.kkkkkkkkkk.`;
const PHONES = `
......kkkkkkkkk......
....kkdddddddddkk....
..kkddkkkkkkkkkddkk..
.kddkk.........kkddk.
.kdk.............kdk.
kkkkk...........kkkkk
krrRk...........kRrrk
krrRk...........kRrrk
krrRk...........kRrrk
.kkkk...........kkkk.`;
const HEART = art(`
..kk.kk..
.krrkrrk.
krprrrrrk
krprrrrRk
.krrrrRk.
..krrRk..
...kRk...
....k....`);
const Z = [
  art(`
kkkkkk
kwwwwk
kkkwkk
.kwkk.
kwwwwk
kkkkkk`),
  art(`
kkkkkkkk
kwwwwwwk
kkkkwwkk
..kwwkk.
.kwwkk..
kwwkkkkk
kwwwwwwk
kkkkkkkk`),
];

/** Twice as large, with corners cut the way the edges run, so that it does not look blown up (the rule is known as EPX). */
function twice({ w, h, grid }) {
  const out = new Uint8Array(w * h * 4);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : grid[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = at(x, y);
      const a = at(x, y - 1);
      const b = at(x + 1, y);
      const c = at(x - 1, y);
      const d = at(x, y + 1);
      const i = (y * w * 2 + x) * 2;
      out[i] = c === a && c !== d && a !== b ? a : p;
      out[i + 1] = a === b && a !== c && b !== d ? b : p;
      out[i + w * 2] = d === c && d !== b && c !== a ? c : p;
      out[i + w * 2 + 1] = b === d && b !== a && d !== c ? d : p;
    }
  }
  return { w: w * 2, h: h * 2, grid: out };
}
/** The same on a head that leans, by so many points up for ten to the right. dx, dy: how far its corner has moved. */
function leaning({ w, h, grid }, lean) {
  if (!lean) return { w, h, grid, dx: 0, dy: 0 };
  const m = ceil((max(w, h) * abs(lean)) / 10) + 1;
  const W = w + m * 2;
  const H = h + m * 2;
  const out = new Uint8Array(W * H);
  for (let V = 0, i = 0; V < H; V++) {
    for (let U = 0; U < W; U++, i++) {
      const y = V - m;
      const x = U - m;
      const v = round(y + ((x - w / 2) * lean) / 10);
      const u = round(x - ((y - h) * lean) / 10);
      if (u >= 0 && v >= 0 && u < w && v < h) out[i] = grid[v * w + u];
    }
  }
  return { w: W, h: H, grid: out, dx: -m, dy: -m };
}
const hats = { santa: twice(art(SANTA)), party: twice(art(PARTY)), phones: twice(art(PHONES)) };
const leant = new Map();
const hat = (name, lean) => {
  const key = `${name}${lean}`;
  if (!leant.has(key)) leant.set(key, leaning(hats[name], lean));
  return leant.get(key);
};

/** The hat of the day, if it is a day for one. */
export const hatOf = (d = new Date(), day = (d.getMonth() + 1) * 100 + d.getDate()) =>
  day >= 1224 && day <= 1226 ? 'santa' : day === 1231 || day === 101 ? 'party' : null;

/** Paints all of it over the dog. data: the picture, w by h; ox, oy: where the middle of the place is in it. Returns the part it has used. */
export function adorn({ data, w, h, ox, oy }, { clip, about, k, wears }) {
  let box = null;
  const put = (p, x, y) => {
    x = round(x + (p.dx ?? 0));
    y = round(y + (p.dy ?? 0));
    for (let v = max(-y, 0); v < p.h && v + y < h; v++) {
      for (let u = max(-x, 0); u < p.w && u + x < w; u++) {
        const c = p.grid[v * p.w + u];
        if (c) data[(v + y) * w + u + x] = WORDS[c];
      }
    }
    const b = [max(x, 0), max(y, 0), min(x + p.w, w), min(y + p.h, h)];
    box = box ? box.map((o, i) => (i < 2 ? min(o, b[i]) : max(o, b[i]))) : b;
  };
  const { head, n, fps } = about;
  if (head && wears) {
    const [x, y, lean] = head.slice(k * 3, k * 3 + 3);
    const p = hats[wears];
    put(hat(wears, lean), ox + x - p.w / 2, oy + y - p.h + (wears === 'phones' ? 12 : 4));
  }
  if (clip === 'pet' && head) {
    const t = k / n;
    for (const [from, dx, wide] of [
      [0.16, 34, 5],
      [0.32, 46, 4],
      [0.48, 30, 6],
      [0.6, 42, 4],
    ]) {
      const a = (t - from) / 0.34;
      if (a > 0 && a < 1) {
        put(HEART, ox + head[0] + dx + sin(a * 7 + dx) * wide - 4, oy + head[1] + 8 - a * 40);
      }
    }
  } // they rise beside its head
  if (clip === 'sleep') {
    const t = k / fps;
    for (let i = 0; i < 3; i++) {
      const a = (t / 5.5 + i / 3) % 1;
      if (t > i * 1.8 && n / fps - t > 1.2 * (1 - a)) {
        put(
          Z[a > 0.45 ? 1 : 0],
          ox + about.x + about.w * 0.62 + a * 26 + sin(a * 6) * 3,
          oy + about.y + 26 - a * 44,
        );
      }
    }
  }
  return box;
}
