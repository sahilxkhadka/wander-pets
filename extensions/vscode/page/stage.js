// The stage: how large the dogs are, where they stand, and the one canvas they are all painted on. Only what has
// changed is painted, and only when something has.
import { busy, changed, drawWith } from './clock.js';
import { BEND, FX } from './effects.js';
import * as looks from './looks.js';

const { min, max, round, ceil, floor } = Math;

// In units:
const FEET = 34; // from the middle of a dog down to a little below its feet
export const SIDE = 48; // and to its side
const LOW = 86; // the lowest scene
const TALL = 94; // the highest scene

// On the page, in pixels:
const EDGE = 9; // the edge of the news in a low view
const LINE = 21; // and each line of it
const NEWS = 122; // all of the news in a higher view
const MORE = 52; // one more line and row of buttons, where the view is narrow
const PLACE = 92; // the place of each dog when there are several

const AFLOAT = new Set(['lift', 'sea', 'over']); // here the dog does not stand on the ground
const NONE = [1e9, 1e9, 0, 0];
const join = (a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])];

/** How high something is that was dropped from there so many seconds ago. */
function bounce(high, t, g = 480) {
  let long = Math.sqrt((2 * high) / g);
  if (t < long) return high - (g * t * t) / 2;
  t -= long;
  long *= 2;
  for (let k = 0; k < 4; k++) {
    long *= 0.62;
    if (t < long) return (g * t * (long - t)) / 2;
    t -= long;
  }
  return 0;
}

export class Stage {
  dogs = [];
  places = 1;

  // how large it is
  W = 0; // units
  H = 0;
  z = 1; // a unit on the page
  f = looks.FINE; // pixels in a unit
  look = 'pixels';
  T = looks.theme();

  // how much may move
  motion = 'lively';
  there = true; // the window is in front
  till = 0; // so long an agent is at work
  moves = false; // somebody wants it to move, whatever the system says
  saving = false; // the computer runs on its battery
  less = matchMedia('(prefers-reduced-motion: reduce)');
  fuel = 8; // a dog needs it to perform
  filled = performance.now();

  // the parts of the paper that have been painted, and that have to be painted again
  used = NONE;
  wiped = NONE;

  /** keep: remembers where the dog is; fail: is told what went wrong */
  constructor(scene, canvas, words, { keep, fail }) {
    Object.assign(this, { scene, canvas, words, keep, fail, g: canvas.getContext('2d') });
    drawWith(() => this.draw());
    new ResizeObserver(() => this.measure()).observe(document.documentElement); // it is as high as the view, and as wide as the view without its scroll bar
    new MutationObserver(() => {
      this.T = looks.theme();
      this.inks = null;
      for (const d of this.dogs) d.breed.coat.edge = null;
      if (this.look === 'code') this.measure();
      else this.all();
    }).observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'data-vscode-theme-id'],
    });
    void navigator
      .getBattery?.()
      .then((b) => {
        const look = () => {
          this.saving = !b.charging;
        };
        look();
        b.addEventListener('chargingchange', look);
      })
      .catch(() => {});
  }

  // ---- how much may move
  /** Nothing moves by itself: the picture only changes with the news. A window in the back can still be seen, for example
   * beside the one of an agent, so a lively dog goes on there for as long as an agent works. */
  get quiet() {
    const still = this.motion === 'still' || (this.less.matches && !this.moves);
    return still || !(this.there || (this.lively && performance.now() < this.till)) || busy();
  }
  /** Half as much is enough. */
  get spares() {
    return this.saving || !this.there;
  }
  /** The things around a dog go on slowly while it holds still. */
  get slow() {
    return !this.quiet && (!this.spares || this.lively);
  }
  /** The dog goes on for as long as an agent does, and has a life of its own in between. */
  get lively() {
    return this.motion === 'lively';
  }
  /** May a dog perform now? It costs fuel, and there is only a little more every second. What the person should notice
   * is free. */
  may(scene) {
    if (this.quiet) return false;
    const t = performance.now();
    this.fuel = min(this.fuel + (t - this.filled) / 4000, 8);
    this.filled = t;
    if (scene.call || this.lively) return true;
    if (this.fuel < 4) return false;
    this.fuel -= 4;
    return true;
  }
  /** An agent is at work, or no longer: then there is a moment left to show how it went. */
  works(on) {
    const { quiet } = this;
    if (on) this.till = Infinity;
    else if (this.till === Infinity) this.till = performance.now() + 8000;
    if (quiet) this.rouse();
  }
  /** It may be that the dogs can move again. */
  rouse() {
    if (this.quiet) return;
    for (const d of this.dogs) {
      d.next = min(d.next, performance.now());
      d.stir();
    }
  }
  /** The window is in front again, or no longer. */
  front(there) {
    if (there === this.there) return;
    this.there = there;
    if (there) this.rouse();
  }
  shown() {
    return new Promise((ok) => document.addEventListener('visibilitychange', ok, { once: true }));
  }

  // ---- how large everything is
  /** How far from the middle a dog may be and still be seen whole. */
  room(side = SIDE) {
    return max(this.W / 2 - side, 0);
  }
  within(v, r) {
    return max(-r, min(r, v));
  }
  /** So many dogs would like to be here. It says how many can. */
  invite(n) {
    const places = max(1, min(n, floor(innerWidth / PLACE)));
    if (places !== this.places) {
      this.places = places;
      this.measure();
    }
    return places;
  }
  /** The middle of a place. */
  place(i) {
    return this.places === 1 ? 0 : ((i + 0.5) * this.W) / this.places - this.W / 2 - 11;
  }

  /** How large a unit is on the page, and how many times as wide as the paper the canvas is then (0: just as wide).
   * A whole number of points on the screen for each pixel, if the dog is not much smaller with it than it could be; or
   * else it is scaled like a photo. */
  zoom(all, letters) {
    const { f } = this;
    const ratio = devicePixelRatio;
    const size = min(
      3,
      innerWidth / max(130, PLACE * this.places),
      max(all / LOW, min(2, (innerHeight - EDGE - LINE) / LOW)),
    );
    const points = (size * ratio) / f;
    const whole = floor(points + 0.02);
    if (f > 1) {
      const soft = whole < 1 || points > whole * 1.35;
      const z = soft ? size : (max(whole, 1) * f) / ratio;
      return { z, soft, s: soft && !letters ? (z * ratio) / f : 0 };
    }
    const soft = size > 1 && whole < ratio - 0.01;
    // large pixels keep their edges
    return { z: soft ? 1 : max(whole, 1) / ratio, soft, s: soft && !letters ? 3 : 0 };
  }
  /** Lays everything out. In a high view all of the news fits below the dog, in a low one the first line of it with a
   * button, and as many more lines as there is room for. Only the size of the view counts for this, not what the news
   * is, because the dog should not grow and shrink with it. */
  measure() {
    const { scene, canvas, words } = this;
    const wide = scene.clientWidth;
    const ratio = devicePixelRatio;
    const letters = this.look === 'code';
    this.f = this.look === 'dots' || this.look === 'large' ? 1 : looks.FINE;
    const { f } = this;
    if (!wide) return;
    const all = innerHeight - NEWS - (innerWidth < 360 ? MORE : 0);
    const { z, soft, s } = this.zoom(all, letters);
    const low = all < LOW * z;
    const rows = max(1, min(3, floor((innerHeight - LOW * z - EDGE) / LINE)));
    words.className = low ? 'low' : '';
    words.dataset.rows = rows;
    const high = low ? innerHeight - EDGE - rows * LINE : all;
    const W = ceil(wide / z);
    const H = max(soft ? LOW : LOW - 2, min(TALL, floor(high / z)));
    Object.assign(this, { z, W, H, scale: s });
    if (letters) {
      canvas.width = round(wide * ratio);
      canvas.height = round(H * z * ratio);
    } else {
      canvas.width = ceil(W * f * (s || 1));
      canvas.height = ceil(H * f * (s || 1));
    }
    const across = s ? canvas.width / s / f : W;
    const down = s ? canvas.height / s / f : H;
    scene.style.height = `${H * z}px`;
    canvas.style.height = `${down * z}px`;
    canvas.style.width = `${letters ? wide : across * z}px`;
    canvas.style.imageRendering = s ? 'auto' : '';
    this.g.imageSmoothingEnabled = f > 1;
    const paper = () => {
      const image = new ImageData(W * f, H * f);
      return { image, data: new Uint32Array(image.data.buffer), W: W * f, H: H * f, f };
    };
    this.paper = paper();
    this.over = letters ? paper() : null;
    this.small = s || letters ? new OffscreenCanvas(W * f, H * f).getContext('2d') : null;
    this.dogs.forEach((d) => {
      if (d.place !== undefined) d.home = this.place(d.place) + (d.aside ?? 0);
      if (['stand', 'sit', 'down', 'sleep'].includes(d.clip)) d.x = this.within(d.x, this.room());
    });
    this.used = this.whole;
    this.wiped = this.whole;
    this.draw();
  }
  /** All of the paper. */
  get whole() {
    return [0, 0, this.paper.W, this.paper.H];
  }

  // ---- painting
  all() {
    if (!this.paper) return; // nothing has been laid out yet
    this.wiped = this.whole;
    changed();
  }
  remove(dog) {
    dog.stop();
    this.dogs = this.dogs.filter((d) => d !== dog);
    this.wiped = join(this.wiped, dog.box ?? NONE);
    changed();
  }
  draw() {
    const { g, T, look, paper, over, scale: s, small } = this;
    if (!paper) return;
    const { W, H } = paper;
    const inks = (this.inks ??= looks.inks(T));
    const dogs = this.dogs.filter((d) => d.breed.strips.get(d.clip)?.strip);
    let all = NONE;
    let part = this.wiped;
    const clear = (p) => {
      for (let v = this.used[1]; v < this.used[3]; v++) {
        p.data.fill(0, v * W + this.used[0], v * W + this.used[2]);
      }
    };
    clear(paper);
    if (over) clear(over);
    for (const d of dogs) {
      const back = new looks.Brush(paper, look, inks, T);
      const front = over ? new looks.Brush(over, look, inks, T) : back;
      this.paint(d, back, front);
      const b = over ? join(back.box, front.box) : back.box;
      const box = [max(b[0], 0), max(b[1], 0), min(b[2], W), min(b[3], H)];
      if (d.changed || !d.box || box.some((v, i) => v !== d.box[i])) {
        part = join(part, join(box, d.box ?? NONE));
      }
      d.box = box;
      d.changed = false;
      all = join(all, box);
    }
    this.used = all[2] > all[0] ? all : [0, 0, 0, 0];
    this.wiped = NONE;
    if (over) {
      this.letters(dogs);
      return;
    }
    // only what changed
    const [l, t, r, b] = part;
    const across = min(r, W) - max(l, 0);
    const down = min(b, H) - max(t, 0);
    if (across <= 0 || down <= 0) return;
    (small ?? g).putImageData(paper.image, 0, 0, l, t, across, down);
    if (!small) return;
    const x = max(floor(l * s) - 2, 0);
    const y = max(floor(t * s) - 2, 0);
    const w = min(ceil(r * s) + 2, ceil(W * s)) - x;
    const h = min(ceil(b * s) + 2, ceil(H * s)) - y;
    g.clearRect(x, y, w, h);
    g.drawImage(small.canvas, x / s, y / s, w / s, h / s, x, y, w, h);
  }
  /** The dogs as letters: what is behind them, then they, then what is before them. */
  letters(dogs) {
    const { g, z, T, W, H, f, small, canvas } = this;
    const k = devicePixelRatio;
    const layer = (p) => {
      small.clearRect(0, 0, p.W, p.H);
      small.putImageData(p.image, 0, 0);
      g.drawImage(small.canvas, 0, 0, W * z, H * z);
    };
    g.setTransform(k, 0, 0, k, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    layer(this.paper);
    for (const d of dogs) looks.code(d.picture, g, z / f, d.picture.coat, T);
    layer(this.over);
  }

  /** One dog, what is around it and what it wears. Its picture is in pixels, everything else in units. */
  paint(d, back, front) {
    const { W, H, f, look, T } = this;
    const { scene, clip, at, t } = d;
    const c = d.clips[clip];
    const { strip } = d.breed.strips.get(clip);
    const left = d.face > 0;
    const x = round((W / 2 + d.x) * f) / f;
    const size = strip.w * strip.h;
    if (d.sheet?.length !== size) d.sheet = new Uint8Array(size);
    const now = strip.picture(at, d.sheet);
    const k = f / looks.FINE;
    const { hat, high } = this.hatOf(d);
    const on = c.head;
    // where it begins at the top, with its hat
    const head = min(
      floor(now.head * k),
      high && on ? floor((on[at * 3 + 1] - c.top - high) * f) : 1e9,
    );
    const foot = floor(now.foot * k);
    const my = c.y * k;
    let p = { grid: now.grid, w: strip.w, h: strip.h, coat: d.breed.coat };
    if (k < 1) p = looks.halved(p, p.coat);
    if (!left) p = looks.turned(p);
    p.x = x * f + (left ? c.x * k : -c.x * k - p.w);
    p.y = (H - FEET) * f + my;
    if (p.y + head < f) p.y += min(f - p.y - head, max((H - 4) * f - p.y - foot, 0));
    else p.y = min(p.y, (H - 2) * f - foot); // it jumps as high as the room allows, and rolls on the floor
    const up = p.y / f - (H - FEET + c.top);
    const crown = on
      ? {
          x: x + d.face * on[at * 3],
          y: H - FEET + on[at * 3 + 1] + up,
          lean: d.face * on[at * 3 + 2],
        }
      : { x: x + d.face * 10, y: H - 70, lean: 0 };
    const s = {
      x,
      f,
      face: d.face,
      floor: H - 4,
      W,
      H,
      gone: d.gone,
      moving: d.moving,
      light: d.light,
      head: crown,
      front: (dx, w) => (left ? min(x + dx, W - w - 1) : max(x - dx - w, 1)),
    };
    const free = d.small || d.ball || d.walks;
    const fx = free ? null : FX[scene.fx];
    const bend = free ? null : BEND[scene.bend];
    if (bend) {
      const y = p.y;
      p = bend(p, t, s);
      crown.y = scene.bend === 'over' ? H - crown.y : crown.y + (p.y - y) / f;
    }
    if (scene.tint && !free) p.coat = d.breed.tinted(floor(t / 8));
    fx?.back?.(back, t, s);
    d.picture = p;
    const colours = look === 'pixels' || look === 'large';
    if (colours && !AFLOAT.has(bend && scene.bend)) {
      looks.shade(p, this.paper, (H - 5) * f, T);
      back.used(p.x - 9 * f, (H - 11) * f, p.w + 18 * f, 11 * f);
    }
    if (d.ball?.lies) this.ball(d, null, back);
    back.used(p.x - 1, p.y - 1, p.w + 2, p.h + 2);
    if (colours) looks.pixels(p, this.paper, p.coat, T);
    else if (look === 'dots') looks.dots(p, this.paper, p.coat, T);
    if (hat && scene.bend !== 'over' && scene.bend !== 'smoosh') {
      this.wear(d, hat, c, crown, up, x, front);
    }
    fx?.front?.(front, t, s);
    if (d.ball && !d.ball.lies) {
      // only the trot says where its mouth is. When it is down, that is as far below its crown.
      const { mouth, head } = d.clips.trot;
      const m = c.mouth
        ? { x: x + d.face * c.mouth[at * 2], y: H - FEET + c.mouth[at * 2 + 1] + up }
        : { x: crown.x + d.face * (mouth[0] - head[0]), y: crown.y + mouth[1] - head[1] };
      this.ball(d, m, front);
    }
    this.marks(d, front, x, !!hat);
  }
  /** The ball: it flies and jumps on, or the dog has it in its mouth, or it lies there. A bone gets shorter while the
   * dog is down with it. */
  ball({ ball, clip, at: now, face, clips }, mouth, b) {
    const { held, lies, x, side, speed, high, at, thing } = ball;
    const t = (performance.now() - at) / 1000;
    const u = held ? mouth.x : this.W / 2 + x + (lies ? 0 : side * speed * t);
    const v = held ? mouth.y : this.H - 6 - (this.quiet && lies ? 0 : bounce(high, t));
    if (!thing) {
      b.art('ball', 0, u - 3, v - 3);
      return;
    }
    const bites =
      held && clip === 'bow' ? [0.3, 0.45, 0.6].filter((s) => now > s * clips.bow.n) : [];
    // what is left of it is what sticks out of its mouth
    if (bites.length < 3) {
      b.big(thing, bites.length, u - 12, v - (held ? 6 : 8), { flip: face > 0 });
    }
  }
  /** What a dog wears, and how high above the crown of its head that begins. */
  hatOf({ small, scene, hat: own }) {
    const hat = small ? null : (scene.hat ?? own);
    if (!hat || hat === 'glasses') return { hat, high: 0 };
    return { hat, high: looks.size(hat)[1] - (hat === 'phones' ? 6 : 2) };
  }
  wear(d, hat, c, crown, up, x, b) {
    const { at, face } = d;
    if (hat === 'glasses') {
      if (!c.eyes) return;
      const [x1, y1, x2, y2] = c.eyes.slice(at * 4, at * 4 + 4);
      const y = this.H - FEET + up;
      b.glasses(x + face * x1, y + y1, x + face * x2, y + y2);
      return;
    }
    if (!c.head) return;
    const [w] = looks.size(hat);
    b.art(hat, 0, crown.x - (w >> 1), crown.y - this.hatOf(d).high, {
      lean: crown.lean,
      flip: face < 0,
    });
  }
  /** The signs beside a dog, so that a look is enough: something is broken, it likes that, it sleeps. */
  marks(d, b, x, hat) {
    const { H } = this;
    const { clip, at, face, clips } = d;
    const top = max(-clips.sit.top, -(clips.tilt ?? clips.sit).top);
    const put = (n, right, high) =>
      b.art(n, 0, x + (face > 0 ? right : -right - looks.size(n)[0]), max(H - FEET - high, 1), {
        own: true,
      });
    if (clip === 'sleep') {
      put('z', 46, 0);
      if ((at >> 3) % 2) put('Z', 52, 8);
    }
    if (clip === 'pet') {
      for (const [k, right] of [
        [8, 19],
        [17, 25],
        [26, 18],
      ]) {
        if (at >= k && at < k + 14) put('love', right, (top + (at - k) / 2) | 0);
      }
    }
    if (d.sign && d.sits) {
      // above its head, or beside it with a hat and in a low view
      if (!hat && top + 9 < H - FEET) put('!', 14, top + 9);
      else put('!', 27, top + 3);
    }
  }
}
