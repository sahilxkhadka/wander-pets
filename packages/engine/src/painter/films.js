// The films of a dog for the web page: every picture of every clip, for both looks at once. The dog lives in a place there
// and walks about in it.
import { add, after, long, rot, sub } from './maths.js';
import { see } from './light.js';
import { PAPER } from '../dogs/names.js';
import { PLACES, Place, tintOf } from './place.js';
import { COLOURS, Numbers } from './shrink.js';
import { POINTS, bothEyes, bounds, heads, small, some } from './small.js';
import { Stage, TURNS } from './moves/act.js';
import { biscuit, bowl } from './things.js';
import { boxOf, pack } from './pack.js';

const { ceil, floor, hypot, max, min, round } = Math;
const SPAN = [0.9, 0.5]; // what the still picture of a place shows, to each side and up and down, in units
const [HOME, Y] = SPAN.map((v) => v * POINTS);
const FREE = 1.5 * POINTS; // without a place no picture ends, and neither may the shadow of a dog that runs
// In these clips the pixel dogs need every picture, elsewhere every second one is enough.
const QUICK = 'stand-sit sit-down down-sit sit-stand wag jump spin shake walk run gaze'.split(' ');
// How far its sides go out, in centimetres.
const BREATH = {
  sleep: 3.6,
  dead: 2.8,
  down: 2.8,
  sit: 2,
  calm: 1.9,
  'down-sleep': 3.6,
  'sleep-down': 3.6,
};
export const [SHADES, DARKEST] = [15, 0.8]; // so many steps has the shadow of a pixel dog
/** In these clips a hat can sit on its head. */
const HATS =
  'stand sit stand-sit sit-stand sit-down down-sit down wag jump spin bow tilt pet gaze wave beg five treat calm'.split(
    ' ',
  );
const LEAPS = ['jump']; // here the head would leave the picture, and the camera has to know how high the dog reaches

/** Pictures that show every colour a dog has, also those of its tongue: the clip, and how far into it. */
const SAMPLES = [
  ...[['stand', 0], ['sit', 0.4], ['sleep', 0], ['walk', 0.4], ['wag', 0.5], ['spin', 0.3]], // prettier-ignore
  ...[['wave', 0.5], ['pet', 0.5], ['roll', 0.35], ['belly', 0.6], ['jump', 0.4], ['drink', 0.5]], // prettier-ignore
];

/** A part of a picture made larger, smoothly: what is at (x, y) in it comes to the corner. */
function wider({ dark, w, h }, x, y, W, H, by) {
  const out = new Float32Array(W * H);
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : dark[j * w + i]);
  for (let v = 0; v < H; v++) {
    const b = (v + 0.5) / by - 0.5 + y;
    if (b <= -1 || b >= h) continue;
    const j = floor(b);
    const t = b - j;
    for (let u = 0; u < W; u++) {
      const a = (u + 0.5) / by - 0.5 + x;
      if (a <= -1 || a >= w) continue;
      const i = floor(a);
      const s = a - i;
      out[v * W + u] =
        (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) +
        (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
    }
  }
  return out;
}

export class Films {
  /**
   * dog: see dog.js; place: the name of one of the places; over: so many points in a row are painted for one small pixel;
   * sky: from so many directions comes light.
   */
  constructor(dog, place, { over = 3, sky = 24 } = {}) {
    this.dog = dog;
    this.place = new Place(place, { sky });
    this.X = place === PAPER ? FREE : HOME;
    this.over = over;
    this.stage = new Stage(dog.skeleton(this.place.from), 'films');
  }

  /** What else is in a picture: a biscuit on its way, or the bowl. */
  around(pose, controls, about, i) {
    const [, , , , , , lap, , flown, large] = controls;
    const { S } = this.dog.body;
    const out = [];
    if (flown >= 0) {
      const { o, u, f } = this.place.camera(1, 1, 1, 0, 0);
      const to = this.dog.mouth(pose);
      const from = add(o, add(f, u, -0.34), long(sub(to, o)) * 0.42);
      const R = after(
        after(rot([1, 0, 0], flown * 5 + 1), rot([0, 1, 0], flown * 3)),
        rot([0, 0, 1], flown * 7.5),
      );
      const high = 60 * flown * (1 - flown);
      out.push(...biscuit(add(add(from, sub(to, from), flown), [0, high, 0]), R));
    }
    if (large > 0) {
      const size = large ** 2 * (3 - 2 * large) * (0.75 + 0.25 * S.size);
      out.push(...bowl([about.bowl, 0, 0], size, min(lap * 1.4, 1), i / about.fps));
    }
    return out;
  }
  /** Bone by bone to skin and hair. */
  pose(name, row) {
    const controls = row.subarray(TURNS);
    return this.dog.pose(row, controls[7] * (BREATH[name] ?? 1.6));
  }
  /** How everything is in picture i of a clip: the dog, what moves in its face, and what else is there. */
  moment(name, i) {
    const { about, rows } = this.stage.clip(name);
    const pose = this.pose(name, rows[i]);
    const controls = rows[i].subarray(TURNS);
    return { pose, controls, things: this.around(pose, controls, about, i) };
  }

  /** For portraits: where its face is while it stands, and how far they reach to every side. */
  face() {
    const [row] = this.stage.clip('stand').rows;
    const flat = this.place.camera(POINTS, 0, 0, 0, 0);
    const eyes = bothEyes(flat, this.pose('stand', row), row.subarray(TURNS));
    const [[x1, y1], [x2, y2]] = eyes;
    const wide = hypot(x1 - x2, y1 - y2);
    return [(x1 + x2) / 2, wide * 0.1 - (y1 + y2) / 2, 0.1 * POINTS].map(
      (v) => round((v / POINTS) * 1e3) / 1e3,
    );
  }

  /** How dark the ground is in a picture. cam: of all of the ground that the still picture shows, if nothing else is said. */
  shadow({ pose, things }, cam = this.place.camera(POINTS, this.X * 2, Y * 2, this.X, Y)) {
    const { dog, place } = this;
    let [V, F] = [pose.V, dog.model.F];
    if (things.length === 2) {
      // the bowl, but not the biscuit
      const [points, faces] = things[0];
      const n = V.length / 3;
      V = Float32Array.from([...V, ...points.flat()]);
      F = Int32Array.from([...F, ...faces.map((k) => k + n)]);
    }
    return place.shade(dog.fur, V, F, cam, middleOf(pose.V));
  }

  /**
   * What there is to know about a clip before it is painted: how long it is, which part of the picture of the place it
   * needs, and where the dog goes. only: numbers of single pictures, if not all are wanted.
   */
  plan(name, only) {
    const { X, dog, place } = this;
    const { about, rows } = this.stage.clip(name);
    const flat = place.camera(POINTS, 0, 0, 0, 0);
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const wide = ([l, t, r, b]) => {
      box[0] = min(box[0], l);
      box[1] = min(box[1], t);
      box[2] = max(box[2], r);
      box[3] = max(box[3], b);
    };
    const shadows = [];
    const way = [];
    rows.forEach((_, i) => {
      if (only && !only.includes(i)) return;
      const now = this.moment(name, i);
      const { pose, things } = now;
      wide(bounds(dog, flat, pose));
      for (const [points] of things) {
        for (const p of points) {
          const [x, y] = see(flat, p);
          wide([floor(x) - 2, floor(y) - 2, ceil(x) + 2, ceil(y) + 2]);
        }
      }
      const s = (shadows[i] = this.shadow(now));
      if (s.w) wide([s.x - X, s.y - Y, s.x + s.w - X, s.y + s.h - Y]);
      if (i % round(about.fps / 4)) return;
      way.push(see(flat, trunkOf(dog.model, pose.V))[0] / POINTS);
    });
    const W = min(ceil((min(box[2], X) - max(box[0], -X)) / 8) * 8, X * 2);
    const H = min(ceil((min(box[3], Y) - max(box[1], -Y)) / 8) * 8, Y * 2);
    const [x, y] = [min(max(box[0], -X), X - W), min(max(box[1], -Y), Y - H)];
    return {
      ...{ name, shadows, x, y, W, H, n: rows.length, fps: about.fps },
      step: QUICK.includes(name) ? 1 : 2, // the pixel dog needs every one or every second picture
      goes: max(...way) - min(...way) > 0.06,
      box: [x, -y, W, H].map((v) => round((v / POINTS) * 1e4) / 1e4),
    };
  }

  /** Paints picture i of a clip. */
  paint(plan, i) {
    const { dog, over, place } = this;
    const { name, x, y, W, H } = plan;
    const { pose, controls, things } = this.moment(name, i);
    const cam = place.camera(POINTS * over, W * over, H * over, -x * over, -y * over);
    const { lit, sky } = place;
    const paper = dog.paint(cam, pose, controls, { lit, sky, things });
    place.hides(paper, cam);
    return { paper, cam, pose, controls, shadow: plan.shadows[i], x, y, W, H };
  }

  /** What was just painted, for a film: the dog over its shadow, see-through, in bytes. size: points for a small pixel. */
  film({ cam, shadow, x, y, W, H }, size = this.over / 2) {
    const dark = shadow.w
      ? wider(shadow, x + this.X - shadow.x, y + Y - shadow.y, W * size, H * size, size)
      : new Float32Array(W * size * H * size);
    return this.dog.fur.frame(cam, this.over / size, dark, this.place.tint);
  }

  /** Some pixels of all its colours, see palette() in shrink.js. part: which of so many equal shares of the work. */
  samples(part = 0, parts = 1) {
    return SAMPLES.filter((_, i) => i % parts === part).flatMap(([name, share]) => {
      const { rows } = this.stage.clip(name);
      const i = floor((rows.length - 1) * share);
      const { paper, cam } = this.paint(this.plan(name, [i]), i);
      return some(small(paper, cam, this.over));
    });
  }
}

/** Collects the pictures of a clip for the pixel dog. colours: see palette() in shrink.js. */
export class PixelClip {
  constructor(films, plan, colours) {
    Object.assign(this, { films, plan });
    this.numbers = new Numbers(colours);
    this.pictures = [];
    this.reach = []; // from where to where the dog is, and how high
    this.seen = [];
  }
  /** One more picture, as Films.paint() gives it. */
  add({ paper, cam, pose, controls, shadow, x, y }) {
    const { X, over } = this.films;
    const picture = small(paper, cam, over);
    const { w, h, cover } = picture;
    const k = this.numbers.picture(picture);
    let [left, right, top] = [w, 0, h];
    for (let i = 0; i < k.length; i++) {
      if (cover[i] <= 0.5) continue;
      const u = i % w;
      if (u < left) left = u;
      if (u >= right) right = u + 1;
      if (top === h) top = (i / w) | 0;
    }
    this.reach.push([left + x, right + x, top + y]);
    const out = k.slice();
    for (let v = 0; v < shadow.h; v++) {
      const b = v + shadow.y - Y - y;
      if (b < 0 || b >= h) continue;
      for (let u = 0; u < shadow.w; u++) {
        const a = u + shadow.x - X - x;
        if (a < 0 || a >= w || out[b * w + a]) continue;
        const shade = round((min(shadow.dark[v * shadow.w + u], DARKEST) / DARKEST) * SHADES);
        if (shade) out[b * w + a] = COLOURS + shade;
      }
    }
    this.pictures.push(out);
    this.seen.push(bothEyes(cam, pose, controls, over));
  }
  /** What the page has to know about it, for both looks. */
  common() {
    const { plan, reach } = this;
    const fps = plan.fps / plan.step;
    const three = (v) => round((v / POINTS) * 1e3) / 1e3;
    let span;
    if (plan.goes) {
      // four times a second
      const many = ceil((reach.length / fps) * 4);
      span = Array.from({ length: many }, (_, i) => {
        const [l, r] = reach[min(round((i / 4) * fps), reach.length - 1)];
        return [three(l), three(r)];
      }).flat();
    } else {
      // once for the whole clip, so that the camera does not follow every turn of its head
      span = [three(min(...reach.map((r) => r[0]))), three(max(...reach.map((r) => r[1])))];
    }
    if (!LEAPS.includes(plan.name)) return { span };
    // how high the dog reaches in every picture; an ear that flaps does not count
    const high = (i) => -reach[min(max(i, 0), reach.length - 1)][2];
    const tops = reach.map((_, i) =>
      three((high(i - 2) + high(i - 1) * 4 + high(i) * 6 + high(i + 1) * 4 + high(i + 2)) / 16),
    );
    return { span, tops };
  }
  /** The clip for the pixel look: its pictures, and what the page has to know about them. */
  done() {
    const { plan, pictures, seen } = this;
    const { name, x, y, W, H, fps, step } = plan;
    const box = boxOf(pictures, W, H);
    const [l, t, r, b] = box;
    const about = {
      ...{ n: pictures.length, fps: fps / step },
      ...{ x: x + l, y: y + t, w: r - l, h: b - t },
      ...this.common(),
    };
    if (HATS.includes(name)) {
      const there = seen.map((both) => both.map(([u, v, ...more]) => [u + x, v + y, ...more]));
      about.head = heads(pictures, W, [x, y], there);
    }
    return { about, bytes: pack(pictures, W, box) };
  }
}

/** The shadows of the pixel dog: their colour in every place, and how dark each step is. */
export const SHADOWS = {
  tints: Object.fromEntries(
    Object.entries(PLACES).map(([name, about]) => [name, tintOf(about).map((v) => round(v * 255))]),
  ),
  dark: round((DARKEST / SHADES) * 1e4) / 1e4,
};

/** The middle of all points. */
function middleOf(V) {
  const out = [0, 0, 0];
  for (let i = 0; i < V.length; i++) out[i % 3] += V[i];
  return out.map((v) => v / (V.length / 3));
}
/** The middle of the trunk. */
function trunkOf({ trunk }, V) {
  const out = [0, 0, 0];
  let many = 0;
  for (let i = 0; i < trunk.length; i++) {
    if (trunk[i] <= 0.8) continue;
    for (let k = 0; k < 3; k++) out[k] += V[i * 3 + k];
    many++;
  }
  return out.map((v) => v / many);
}
