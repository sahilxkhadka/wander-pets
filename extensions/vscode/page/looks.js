// How things are drawn. A picture is a small grid of colour numbers, 0 is nothing; each look turns it into something to
// see, with the colours and the font of the theme. The stage is measured in units. A dog has FINE pixels to the unit,
// and so has the paper it is painted on; for the looks with large pixels a paper has one, and the dog is halved for it.
import { ART, INK } from './props.js';

const { min, max, round, floor, ceil, abs, hypot, atan2 } = Math;
const clamp = (x) => max(0, min(1, x));
export const FINE = 2;
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

/** A colour (0 to 255 each) in Oklab: how light it is, and two numbers for the hue. */
function lab(colour) {
  const [r, g, b] = colour.map((v) => LINEAR[v]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
const one = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
const rgb = (css) => {
  one.clearRect(0, 0, 1, 1);
  one.fillStyle = css;
  one.fillRect(0, 0, 1, 1);
  return [...one.getImageData(0, 0, 1, 1).data.subarray(0, 3)];
};
const hex = (v) => `#${v.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
const word = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const mix = (a, b, t) => a.map((v, i) => round(v + (b[i] - v) * t));

/** The colours and the font of the theme. */
export function theme() {
  const s = getComputedStyle(document.body);
  const first = (...names) => {
    for (const n of names) {
      const c = n[0] === '-' ? s.getPropertyValue(n).trim() : n;
      if (c) return rgb(c);
    }
  };
  const bg = first('--vscode-sideBar-background', '--vscode-editor-background', '#181818');
  return {
    bg,
    fg: first('--vscode-foreground', '#cccccc'),
    dark: lab(bg)[0] < 0.6,
    strong:
      document.body.classList.contains('vscode-high-contrast') ||
      document.body.classList.contains('vscode-high-contrast-light'),
    font: s.getPropertyValue('--vscode-editor-font-family').trim() || 'monospace',
    warm: first('--vscode-debugTokenExpression-string', '--vscode-terminal-ansiYellow', '#ce9178'),
    pink: first('--vscode-debugTokenExpression-name', '--vscode-terminal-ansiMagenta', '#c586c0'),
    '!': first('--vscode-editorError-foreground', '--vscode-errorForeground', '#f14c4c'),
    heart: first('--vscode-charts-red', '--vscode-errorForeground', '#f14c4c'),
    z: first('--vscode-descriptionForeground', '--vscode-foreground', '#9d9d9d'),
  };
}

/** What the looks need to know about the colours of a dog. */
export function coat(colours) {
  const c = colours.map(rgb);
  const l = c.map(lab);
  const light = l.map((v) => v[0]);
  const lo = min(...light);
  const hi = max(...light);
  return {
    words: [0, ...c.map(word)],
    light: [0, ...light],
    tone: [0, ...light.map((v) => clamp((v - lo) / (hi - lo)))],
    pink: [false, ...l.map(([, a, b]) => a > 0.045 && abs(atan2(b, a) - 0.24) < 0.42)],
    warm: [0, ...l.map(([, a, b]) => hypot(a, b))],
  };
}

const cos = Math.cos;
const sin = Math.sin;
const FROM_LINEAR = (v) =>
  round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
/** The colours of a dog that has been enchanted: as light as before, but all of one hue. */
export function tinted(c, colours, hue) {
  const words = [
    0,
    ...colours.map(rgb).map((v) => {
      const [L] = lab(v);
      const C = 0.13 * (1 - abs(L * 2 - 1) * 0.6);
      const a = C * cos(hue);
      const b = C * sin(hue);
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
      const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
      const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      return word(
        [
          4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
          -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
          -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
        ].map(FROM_LINEAR),
      );
    }),
  ];
  return { ...c, words, edge: undefined, pink: c.pink.map(() => false) };
}

/** The colour of the outline beside each colour of a dog, or 0: only what would get lost against the theme has one. */
function outline(coat, T) {
  const back = lab(T.bg)[0];
  const ink = T.dark ? T.fg : [70, 56, 46];
  return coat.light.map((l, i) => {
    if (!i) return 0;
    if (T.strong) return word(T.fg);
    const lost = clamp((0.2 - abs(l - back)) / 0.14);
    return lost > 0.04 ? word(mix(T.bg, ink, (T.dark ? 0.3 : 0.42) * lost)) : 0;
  });
}
/** The dog in its own colours. */
export function pixels({ grid, w, h, x: ox, y: oy }, { data, W, H }, coat, T) {
  coat.edge ??= outline(coat, T);
  const { edge } = coat;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : grid[y * w + x]);
  for (let y = max(-1, -oy); y <= h && y + oy < H; y++) {
    for (let x = max(-1, -ox); x <= w && x + ox < W; x++) {
      const k = at(x, y);
      const c = k
        ? coat.words[k]
        : edge[at(x, y + 1)] || edge[at(x - 1, y)] || edge[at(x + 1, y)] || edge[at(x, y - 1)];
      if (c) data[(y + oy) * W + x + ox] = c;
    }
  }
}

/** A pixel (alpha, blue, green, red) with only so much of its light left. */
function darker(c, left) {
  if (!(c >>> 24)) return (((1 - left) * 255) << 24) >>> 0;
  const b = ((c >> 16) & 255) * left;
  const g = ((c >> 8) & 255) * left;
  const r = (c & 255) * left;
  return ((c & 0xff000000) | (b << 16) | (g << 8) | r) >>> 0;
}
/** The shade under a dog: darkest where its paws or its belly touch the ground, and gone when it is in the air. floor:
 * the row of its nearest paw. */
export function shade({ grid, w, h, x: ox, y: oy }, { data, W, H, f }, floor, T) {
  const near = 10 * f;
  const far = 30 * f;
  const m = 9 * f;
  const n = w + m * 2;
  const touch = new Float32Array(n);
  const above = new Float32Array(n);
  for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y >= 0 && !grid[y * w + x]) y--;
    if (y < 0) continue;
    const high = floor - oy - y;
    touch[x + m] = clamp(1.15 - high / near) ** 2;
    above[x + m] = clamp(1.1 - high / far);
  }
  const soft = (a, r) => {
    for (let k = 0; k < 2; k++) {
      const b = a.slice();
      let s = 0;
      for (let i = 0; i < n + r; i++) {
        s += (b[i] ?? 0) - (b[i - 2 * r - 1] ?? 0);
        if (i >= r) a[i - r] = s / (2 * r + 1);
      }
    }
  };
  soft(touch, 2 * f);
  soft(above, 4 * f);
  for (let v = -5 * f; v <= 4 * f; v++) {
    const y = floor + v - f;
    const a = clamp(1 - ((v + f / 2) / (4.6 * f)) ** 2) ** 2 * 1.15;
    if (!a || y < 0 || y >= H) continue;
    for (let i = 0; i < n; i++) {
      const X = ox + i - m;
      const t = a * (0.62 * touch[i] + 0.3 * above[i]) * (T.dark ? 1.15 : 0.5);
      if (t < 0.02 || X < 0 || X >= W) continue;
      const k = y * W + X;
      data[k] = darker(data[k], 1 - min(t, 0.8));
    }
  }
}
/** The same picture with half as many pixels each way. */
export function halved(p, { light }) {
  const w = p.w >> 1;
  const h = p.h >> 1;
  const b = new Uint8Array(w * h);
  const g = p.grid;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      // of four pixels the one that is neither the lightest nor the darkest
      const j = y * 2 * p.w + x * 2;
      const q = [g[j], g[j + 1], g[j + p.w], g[j + p.w + 1]].filter((k) => k);
      if (q.length > 1) b[i] = q.sort((k, l) => light[k] - light[l])[q.length >> 1];
    }
  }
  return { ...p, grid: b, w, h };
}

/** How light every point is, a little sharper than it was, so that faces stay faces. Below 0: nothing there. */
function tones(grid, w, h, coat, more) {
  const out = new Float32Array(w * h).fill(-1);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (!grid[i]) continue;
      let s = 0;
      let n = 0;
      for (let v = max(y - 1, 0); v <= min(y + 1, h - 1); v++) {
        for (let u = max(x - 1, 0); u <= min(x + 1, w - 1); u++) {
          const k = grid[v * w + u];
          if (k) {
            s += coat.tone[k];
            n++;
          }
        }
      }
      const t = coat.tone[grid[i]];
      out[i] = clamp(t + (t - s / n) * more);
    }
  }
  return out;
}

// The order in which the points of a square of 8 by 8 are filled when it gets darker (a Bayer matrix), from 0 to 1.
const BAYER = Float32Array.from({ length: 64 }, (_, i) => {
  let v = 0;
  for (let bit = 0; bit < 3; bit++) {
    const x = (i >> bit) & 1;
    const y = (i >> (bit + 3)) & 1;
    v = v * 4 + ((x ^ y) * 2 + y);
  }
  return (v + 0.5) / 64;
});
/** One ink, the colour of the text: light and shade are in how close the dots are. */
export function dots({ grid, w, h, x: ox, y: oy }, { data, W, H }, coat, T) {
  const ink = word(T.fg);
  const tongue = word(T.pink);
  const t = tones(grid, w, h, coat, 1.6);
  const { sheet } = coat;
  const on = (x, y) =>
    x >= 0 && y >= 0 && x < w && y < h && grid[y * w + x] > 0 && grid[y * w + x] !== sheet;
  const inside = (x, y) => on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1);
  const full = (v) => (T.dark ? 0.04 + 0.94 * v ** 1.25 : 0.03 + 0.95 * (1 - v) ** 1.1);
  for (let y = max(0, -oy); y < h && y + oy < H; y++) {
    for (let x = max(0, -ox); x < w && x + ox < W; x++) {
      const i = y * w + x;
      const v = t[i];
      if (v < 0) continue;
      const X = x + ox;
      const Y = y + oy;
      if (grid[i] === sheet) {
        data[Y * W + X] = 0;
      } else if (coat.pink[grid[i]]) {
        data[Y * W + X] = tongue;
      } else if (full(v) > BAYER[(Y & 7) * 8 + (X & 7)] || !inside(x, y)) {
        data[Y * W + X] = ink;
      }
    }
  }
}

const WORDS = [
  'const good=await dog.fetch(bug);',
  'if(!good)return sniff(track);',
  'for(const step of trail)run(step);',
  'export function wag(tail){while(happy)tail.swing()}',
]
  .join('')
  .replaceAll(' ', '\u00b7');
/** The rest of a division, never below 0. */
const modulo = (a, n) => ((a % n) + n) % n;
/** The dog as a piece of code, in the font of the editor. A letter stands for a few pixels, for more of them where the
 * pixels, z on the page, are small. */
export function code({ grid, w, h, x: ox, y: oy }, g, z, coat, T) {
  const s = max(1, round(2 / z));
  const CX = 2 * s;
  const CY = 3 * s;
  const t = tones(grid, w, h, coat, 1);
  g.font = `700 ${CY * z * 1.12}px ${T.font}`;
  g.textAlign = 'center';
  for (let y = -modulo(oy, CY); y < h; y += CY) {
    let n = modulo(((y + oy) / CY) * 31, WORDS.length);
    for (let x = -modulo(ox, CX); x < w; x += CX) {
      n = (n + 1) % WORDS.length;
      let light = 0;
      let warm = 0;
      let pink = 0;
      let c = 0;
      for (let v = max(y, 0); v < min(y + CY, h); v++) {
        for (let u = max(x, 0); u < min(x + CX, w); u++) {
          const i = v * w + u;
          const k = grid[i];
          if (k) {
            light += t[i];
            warm += coat.warm[k];
            pink += coat.pink[k];
            c++;
          }
        }
      }
      if (c < CX * CY * 0.45) continue;
      const v = light / c;
      const strong = T.dark ? 0.22 + 0.78 * v ** 1.1 : 0.42 + 0.58 * (1 - v);
      let ink = T.fg;
      if (pink > c * 0.4) ink = T.pink;
      else if (warm / c > 0.055) ink = T.warm;
      g.fillStyle = `rgb(${ink.join(' ')} / ${strong.toFixed(2)})`;
      g.fillText(WORDS[n], (x + ox + CX / 2) * z, (y + oy + CY * 0.86) * z);
    }
  }
}

// ---- the things around the dog: the pictures in props.js, and single pixels
const LETTERS = [...Object.keys(INK), 'f', 'u', 'h', '!', 'z', 'q', 'v', 'e'];
const NUMBER = Object.fromEntries(LETTERS.map((c, i) => [c, i + 1]));
/** The colours of all things in this theme. h is any colour that is asked for. */
export function inks(T) {
  const c = coat([
    ...Object.values(INK),
    hex(T.fg),
    T.dark ? '#ffffff' : '#c98a00',
    '#a874e8',
    hex(T['!']),
    hex(T.z),
    hex(T.heart),
    T.dark ? '#ffffff' : '#86b4e0',
    '#fbf7ef',
  ]);
  c.sheet = NUMBER.e;
  // white things on a white page have an edge
  const white = !T.dark && lab(T.bg)[0] > 0.8;
  c.edge = c.light.map((l, i) => (white && i && l > 0.8 ? word([96, 88, 84]) : 0));
  return c;
}
const SIGNS = '!zq'; // these have their own colour in every look
const grids = new Map();
/** A picture of a thing as a grid. */
function grid(name, frame, hue, times = 1) {
  const n = modulo(frame, ART[name].length);
  const key = `${name}|${n}|${hue ?? ''}|${times}`;
  let g = grids.get(key);
  if (!g) {
    g = times > 1 ? twice(grid(name, n, hue, times / 2)) : read(ART[name][n], hue);
    grids.set(key, g);
  }
  return g;
}
/** A picture in props.js, written with one letter for each pixel. */
function read(rows, hue = 'h') {
  const w = rows[0].length;
  const h = rows.length;
  const number = (c) => (c === '.' ? 0 : NUMBER[c === 'h' ? hue : c]);
  return { w, h, grid: Uint8Array.from(rows.join(''), number) };
}
/** Twice as large, with corners cut the way the edges run, so that it does not look blown up (the rule is known as
 * EPX). */
function twice({ w, h, grid: g }) {
  const out = new Uint8Array(w * h * 4);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : g[y * w + x]);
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
export const size = (name, frame = 0) => {
  const { w, h } = grid(name, frame);
  return [w, h];
};

/** Paints things onto the scene, at places in units of the stage. paper: its pixels; look: how. It remembers which part
 * of the paper it has used. */
export class Brush {
  constructor(paper, look, coat, T) {
    Object.assign(this, { paper, look, coat, T, ink: word(T.fg), box: [paper.W, paper.H, 0, 0] });
  }
  used(x, y, w, h) {
    const b = this.box;
    b[0] = min(b[0], x);
    b[1] = min(b[1], y);
    b[2] = max(b[2], x + w);
    b[3] = max(b[3], y + h);
  }
  /** One of the pictures in props.js. hue: the colour for h; flip: looking the other way; lean: so many pixels up for
   * ten to the right; own: in its own colours in every look. */
  art(name, frame, x, y, { hue, flip, lean, big, own } = {}) {
    const { f } = this.paper;
    let p = grid(name, floor(frame), hue, big ? f * 2 : f);
    x = round(x * f);
    y = round(y * f);
    if (flip) p = turned(p);
    if (lean) {
      const m = leaning(p, lean);
      x += m.dx;
      y += m.dy;
      p = m;
    }
    this.used(x - 1, y - 1, p.w + 2, p.h + 2);
    if (this.look === 'dots' && !own) dots({ ...p, x, y }, this.paper, this.coat, this.T);
    else plain({ ...p, x, y }, this.paper, this.coat);
  }
  /** The same twice as large. */
  big(name, frame, x, y, o) {
    this.art(name, frame, x, y, { ...o, big: true });
  }
  /** Glasses before two eyes: thin round frames, and the eyes can be seen through them. */
  glasses(x1, y1, x2, y2) {
    const { W, H, data, f } = this.paper;
    const { words } = this.coat;
    const dots = this.look === 'dots';
    const [gold, brown, dark, white] = [...'yYkw'].map((c) => (dots ? this.ink : words[NUMBER[c]]));
    if (x1 > x2) [x1, y1, x2, y2] = [x2, y2, x1, y1];
    [x1, y1, x2, y2] = [x1 * f, y1 * f, x2 * f, y2 * f];
    const wide = hypot(x2 - x1, y2 - y1);
    const r = min(max(wide * 0.4, 2 * f), 3 * f);
    const edge = f > 1 ? 1.5 : 0.6;
    const l = floor(x1 - r - 2 * f);
    const t = floor(min(y1, y2) - r - 2);
    const R = ceil(x2 + r + 2 * f);
    const B = ceil(max(y1, y2) + r + 2);
    this.used(l, t, R - l + 1, B - t + 1);
    for (let y = max(t, 0); y <= min(B, H - 1); y++) {
      for (let x = max(l, 0); x <= min(R, W - 1); x++) {
        const first = x < (x1 + x2) / 2;
        const u = x - (first ? x1 : x2);
        const v = y - (first ? y1 : y2);
        const d = hypot(u, v);
        const level = y1 + ((y2 - y1) * (x - x1)) / (wide || 1); // the line through both eyes
        const i = y * W + x;
        const inside = d < r;
        if (dots && d < r - 0.6) {
          data[i] = d < 1 ? this.ink : 0; // an empty glass with an eye in it
        } else if (abs(d - r) <= 0.6) {
          data[i] = v < r * 0.3 ? gold : brown; // the frames
        } else if (!inside && abs(y - level + r * 0.35) < 0.6) {
          data[i] = gold; // the bridge and the arms
        } else if (!inside && d <= r + edge) {
          data[i] = dark; // the edge around all this
        } else if (inside && abs(u + v + r * 0.75) < 0.8 && abs(u - v) < r * 0.6) {
          data[i] = white; // a gleam
        }
      }
    }
  }
  dot(x, y, c, w = 1, h = 1) {
    const { W, H, data, f } = this.paper;
    const k = this.look === 'dots' && !SIGNS.includes(c) ? this.ink : this.coat.words[NUMBER[c]];
    x = round(x * f);
    y = round(y * f);
    w *= f;
    h *= f;
    this.used(x, y, w, h);
    for (let v = max(y, 0); v < min(y + h, H); v++) {
      for (let u = max(x, 0); u < min(x + w, W); u++) data[v * W + u] = k;
    }
  }
}
/** The same picture looking the other way. */
export const turned = (p) => {
  const { w, h, grid: a } = p;
  const b = new Uint8Array(w * h);
  for (let v = 0, i = 0; v < h; v++) for (let u = w; u--;) b[i++] = a[v * w + u];
  return { ...p, grid: b };
};
/** The same picture on a head that leans. dx, dy: how far its corner has moved. */
function leaning({ w, h, grid: a }, lean) {
  const m = ceil((max(w, h) * abs(lean)) / 10) + 1;
  const W = w + m * 2;
  const H = h + m * 2;
  const b = new Uint8Array(W * H);
  for (let V = 0, i = 0; V < H; V++) {
    for (let U = 0; U < W; U++, i++) {
      const y = V - m;
      const x = U - m;
      const v = round(y + ((x - w / 2) * lean) / 10);
      const u = round(x - ((y - h) * lean) / 10);
      if (u >= 0 && v >= 0 && u < w && v < h) b[i] = a[v * w + u];
    }
  }
  return { w: W, h: H, grid: b, dx: -m, dy: -m };
}
function plain({ grid, w, h, x: ox, y: oy }, { data, W, H }, { words, edge }) {
  for (let y = max(-1, -oy); y <= h && y + oy < H; y++) {
    for (let x = max(-1, -ox); x <= w && x + ox < W; x++) {
      const inside = x >= 0 && y >= 0 && x < w && y < h;
      const k = inside ? grid[y * w + x] : 0;
      const i = (y + oy) * W + x + ox;
      if (k) {
        data[i] = words[k];
        continue;
      }
      const e =
        (y + 1 < h && x >= 0 && x < w && edge[grid[(y + 1) * w + x]]) ||
        (y > 0 && x >= 0 && x < w && edge[grid[(y - 1) * w + x]]) ||
        (x > 0 && y >= 0 && y < h && edge[grid[y * w + x - 1]]) ||
        (x + 1 < w && y >= 0 && y < h && edge[grid[y * w + x + 1]]);
      if (e) data[i] = e;
    }
  }
}
