// The strips of a dog for VS Code: every picture of every clip in small pixels and few colours. It walks on the spot there,
// and somebody looks at it from the side.
import { camera, dome, at as way, see } from './light.js';
import { Numbers } from './shrink.js';
import { TURNS, Stage } from './moves/act.js';
import { POINTS, bothEyes, bounds, heads, small, some } from './small.js';
import { boxOf, pack } from './pack.js';

const { abs, floor, max, min, round, sin, PI } = Math;
export const FINE = 2; // so many pixels of a dog are one of the page, where hats, eyes and steps are measured
const EYE = [66, 5, 218]; // the camera: degrees round and up, and how far away
const AIM = [0, 27, 0];
/** points: to the unit; cx, cy: where the spot that it looks at is in the picture. */
export const stripCamera = (points, W, H, cx, cy) => camera(...EYE, AIM, points, W, H, cx, cy);
const FLAT = stripCamera(POINTS, 0, 0, 0, 0); // small pixels, from the spot it looks at
const AROUND = sin((EYE[0] * PI) / 180) / EYE[2]; // as much of a step is seen from there

/** All clips, those first that a dog needs most. */
export const CLIPS = (
  'sit stand down sleep stand-sit sit-stand sit-down down-sit down-sleep sleep-down go step trot sniff ' +
  'wag jump spin bow shake tilt pet gaze wave beg five roll'
).split(' ');
/** What a puppy can do. */
export const PUPPY = 'sit trot sniff stand-sit sit-stand tilt wag jump spin'.split(' ');
const READING = ['sit', 'tilt', 'stand-sit', 'sit-stand', 'down-sit', 'sit-down']; // with glasses
const CARRYING = ['trot']; // with a ball in its mouth
const BARE = ['sleep', 'down-sleep', 'sleep-down', 'sniff', 'shake', 'roll']; // without a hat
/** Pictures that show every colour a dog has, also those of its tongue: the clip, and how far into it. */
const SAMPLES = [
  ...[['stand', 0], ['sit', 0.4], ['sleep', 0], ['trot', 0.4], ['wag', 0.5], ['spin', 0.3]], // prettier-ignore
  ...[['wave', 0.5], ['pet', 0.5], ['roll', 0.35], ['roll', 0.6], ['jump', 0.4], ['spin', 0.6]], // prettier-ignore
];

/** A dog on this stage. dog: see dog.js; over: so many points in a row are painted for one pixel; sky: from so many
 * directions comes light. Small pixels do not show the difference between this and twice the work. */
export class Strips {
  eye = EYE;
  constructor(dog, { over = 3, sky = 24 } = {}) {
    Object.assign(this, { dog, over, sky: dome(sky) });
    this.stage = new Stage(dog.skeleton(way(...EYE).map((v, i) => v * EYE[2] + AIM[i])), 'strips');
  }

  /** How the dog is in picture i of a clip, and what moves in its face. */
  moment(name, i) {
    const row = this.stage.clip(name).rows[i];
    return { pose: this.dog.pose(row), controls: row.subarray(TURNS) };
  }

  /** Paints these pictures of a clip on one grid. each(small picture, its pose, number) gets one after the other. */
  paint(rows, each) {
    const { dog, over, sky } = this;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const row of rows) {
      bounds(dog, FLAT, dog.pose(row)).forEach((v, k) => {
        box[k] = k < 2 ? min(box[k], v) : max(box[k], v);
      });
    }
    const [x, y, X, Y] = box;
    const [W, H] = [(X - x) * over, (Y - y) * over];
    const cam = stripCamera(POINTS * over, W, H, -x * over, -y * over);
    rows.forEach((row, i) => {
      const pose = dog.pose(row);
      each(small(dog.paint(cam, pose, row.subarray(TURNS), { sky }), cam, over), pose, i);
    });
    return { x, y, w: X - x, h: Y - y };
  }

  /** Some pixels of all its colours, see palette() in shrink.js. part: which of so many equal shares of the work. */
  samples(part = 0, parts = 1) {
    const names = SAMPLES.filter(
      ([name], i) => i % parts === part && !(this.dog.look.pup && !PUPPY.includes(name)),
    );
    return names.flatMap(([name, share]) => {
      const { rows } = this.stage.clip(name);
      let out;
      this.paint([rows[floor((rows.length - 1) * share)]], (picture) => {
        out = some(picture);
      });
      return out;
    });
  }

  /** One clip in these colours: its pictures, and what the page has to know about them. done(share): how far it is. */
  clip(name, colours, done) {
    const { about, rows } = this.stage.clip(name);
    const numbers = new Numbers(colours);
    const pictures = [];
    const seen = []; // its eyes
    const mouths = [];
    const half = (v) => round(v) / FINE;
    const { x, y, w, h } = this.paint(rows, (picture, pose, i) => {
      pictures.push(numbers.picture(picture));
      seen.push(bothEyes(FLAT, pose, rows[i].subarray(TURNS)));
      mouths.push(...see(FLAT, this.dog.mouth(pose)).slice(0, 2).map(half));
      done?.((i + 1) / rows.length);
    });
    // two by two pixels are one unit of the page: the corner of a picture has to be on a whole one
    let [l, t, r, b] = boxOf(pictures, w, h);
    l -= abs((l + x) % 2);
    t -= abs((t + y) % 2);
    r += (r - l) % 2;
    b += (b - t) % 2;
    const clip = { n: rows.length, fps: about.fps, w: r - l, h: b - t, x: x + l, y: y + t };
    if (!BARE.includes(name)) clip.head = heads(pictures, w, [x, y], seen, FINE);
    if (READING.includes(name)) {
      clip.eyes = seen.flatMap((both) => both.flatMap(([u, v]) => [half(u), half(v)]));
    }
    if (CARRYING.includes(name)) clip.mouth = mouths;
    if (about.gone) {
      // it walks on the spot: so far has the ground moved, and from where to where it repeats
      clip.gone = about.gone.map((g) => round(((g * AROUND * POINTS) / FINE) * 10) / 10);
      clip.loop = about.loop;
    }
    return { about: clip, bytes: pack(pictures, w, [l, t, r, b]) };
  }
}
