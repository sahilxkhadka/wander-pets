// Lets a dog act out its clips and says where every bone is in every picture. No picture is drawn here.
import { Quaternion, Vector3 } from 'three';
import { BONES, CALM, breathAt, play, rng, to } from '../../moves/index.js';
import { PaintedActor, PaintedRig, fit } from './skeleton.js';
import { ARGS, CYCLE, SCENES, SETS } from './scenes.js';

const { PI, abs, atan2, ceil, cos, hypot, max, min, round, sin } = Math;
const STEP = 1 / 30;
const wrap = (a) => atan2(sin(a), cos(a));
const smooth = (t) => t * t * (3 - 2 * t);
const rounded = (v, by) => round(v * by) / by;

const V = new Vector3();
const Q = new Quaternion();
/** So many numbers of a row are places (x, y, z) and turns (x, y, z, w) of bones. */
export const TURNS = BONES.length * 7;

/** One dog that acts. dog: what Dog.skeleton() says about it; set: which clips there are, 'films' or 'strips'. */
export class Stage {
  #acted = {}; // the clips so far
  constructor(dog, set) {
    this.dog = dog;
    this.clips = SETS[set];
    this.films = set === 'films';
    this.body = {
      J: dog.J,
      size: dog.size,
      skin: { ...dog.skin, sw: Array.from(dog.skin.sw) },
      R: dog.eyer,
    };
    this.low = this.dip();
    this.begins = {};
  }

  /** Its skeleton. Every clip gets a new one, so that nothing of the clip before is left in ears and tail. */
  skeleton() {
    const { info, fur } = this.dog;
    const rig = new PaintedRig(this.body, { ...info, coat: { len: { spine: fur } } });
    rig.stand();
    rig.settle();
    fit(rig, info.pose);
    return rig;
  }

  /** How far this dog has to lower its neck so that its nose is near the ground, and how far in front of it that is: there
   * the bowl stands. */
  dip() {
    const rig = this.skeleton();
    const C = rig.C;
    const at = new Vector3();
    let nk = -1.1;
    Object.assign(C, { px: 2, py: -5, cp: -0.25, hp: -0.78 });
    for (; nk > -2.2; nk -= 0.08) {
      C.nk = nk;
      rig.solve(0);
      at.fromArray(this.dog.nose).sub(rig.rest.head).applyQuaternion(rig.q.head).add(rig.p.head);
      if (at.y < 6.4 * rig.s) break;
    }
    return { nk, x: at.x + 9 * rig.s };
  }

  /** Acts one clip, picture by picture. Chance is the same every time, so a clip that is acted again stays the same. */
  *take(name) {
    const { dog } = this;
    const clip = this.clips[name];
    const seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    let chance = rng(7);
    const rig = this.skeleton();
    const real = Math.random;
    const withChance = (what) => {
      Math.random = () => chance();
      try {
        return what();
      } finally {
        Math.random = real;
      }
    };
    const a = withChance(() => new PaintedActor(rig, dog.info));
    a.sink = 0;
    a.dip = this.low;
    a.t = 0;
    a.aim.fromArray(dog.eye);
    a.turn = (q) => play(a, 'turnTo', q);
    const tick = (dt) =>
      withChance(() => {
        const n = ceil(dt / STEP - 1e-6);
        for (let i = 0; i < n; i++) a.update(dt / n);
      });
    const run = (script) => {
      a.script = script;
      a.wait = 0;
      a.busy = true;
    };
    const quiet = () => {
      a.idleT = 9;
      a.glance = { t: 9, y: 0, p: 0 };
    };

    // first the rest that the clip begins with
    quiet();
    if (clip.from === 'sleep' || name === 'down-sleep') {
      play(a, 'nap');
      let still = 0;
      for (let i = 0; i < 1500; i++) {
        tick(STEP);
        if (name === 'down-sleep' ? a.v.gh > 0.004 : a.v.blink > 0.995 && (still += STEP) > 3.5) {
          break;
        }
      }
    } else {
      run(
        (function* () {
          yield* to(a, clip.from, 0.7);
          a.go({ nk: clip.from === 'stand' ? 0 : 0.06, hp: 0 }, 0.4);
          yield 2.4;
        })(),
      );
      while (a.script) tick(STEP);
    }
    if (name !== 'down-sleep') chance = rng(seed); // the same up to here, so that the dog always sleeps with its tail on the same side
    quiet();
    a.breathT = -PI / 2;
    a.x = a.z = a.yaw = 0;
    if (clip.from === 'stand') a.plantAll();
    tick(STEP);
    rig.settle();

    // then the clip itself
    const dt = 1 / clip.fps;
    const fixed = clip.sec && clip.sec * clip.fps;
    let end = null;
    if (name === 'calm') {
      a.script = null;
      play(a, 'settle');
      for (let i = 0; i < 78; i++) tick(STEP); // it lies there already, with its eyes half closed
    } else if (SCENES[name]) {
      run(SCENES[name](a));
    } else if (clip.sec) {
      a.idleT = 0.9;
      a.glance = { t: 1.4, y: 0, p: 0 };
    } else if (name !== 'down-sleep') {
      play(a, name, ...(ARGS[name] || [])); // the way to sleep has begun above
    }
    for (let i = 0; i < 700; i++) {
      const t = i * dt;
      if (fixed ? i >= fixed : end !== null && i >= end) return;
      if (fixed && clip.sec - t < 1.5) a.glance = { t: 9, y: 0, p: 0 };
      if (fixed && clip.sec - t < 3.2 && a.idleT < 3) a.idleT = 9;
      if (name === 'down-sleep' && end === null && a.v.blink > 0.995) end = i + 12;
      if (!fixed && end === null && !a.script) {
        // it is done: if it is not where it began, it goes back there
        quiet();
        const far = hypot(a.x, a.z) + abs(wrap(a.yaw)) * 20;
        end = i + round((far > 0.4 ? 0.9 : 0.4) * clip.fps);
        if (far > 0.4) {
          const { x, z, t: t0 } = a;
          const yaw = wrap(a.yaw);
          a.yaw = yaw;
          a.drive = () => {
            const s = min((a.t - t0) / 0.7, 1);
            const k = 1 - smooth(s);
            a.x = x * k;
            a.z = z * k;
            a.yaw = yaw * k;
            if (s >= 1) a.drive = null;
          };
        }
      }
      if (name === 'calm') a.breathing = breathAt(CALM, t).full;
      yield { t, a, rig };
      tick(dt);
    }
  }

  /**
   * All pictures of a clip as rows of numbers: place and turn of every bone; both eyelids, how narrow the eyes are, the
   * gaze to the side and up, jaw, tongue and breath; how far a biscuit has flown (-1: there is none), and how large the
   * bowl is; and how hard every leg works.
   */
  rowsOf(name) {
    const rows = [];
    const about = { gone: [], loop: null };
    for (const { a, t, rig } of this.take(name)) {
      const row = [];
      const root = rig.root;
      for (const b of BONES) {
        V.copy(rig.p[b]).applyQuaternion(root.quaternion).add(root.position);
        Q.copy(root.quaternion).multiply(rig.q[b]);
        row.push(V.x, V.y, V.z, Q.x, Q.y, Q.z, Q.w);
      }
      const C = rig.C;
      row.push(max(C.blink, 0), max(C.blink, C.wink), C.squint, C.ex, C.ey, C.jaw, C.tong);
      row.push(a.breathing, a.toss ? min((a.t - a.toss.t0) / a.toss.T, 1) : -1, a.bowl || 0);
      row.push(...a.effort);
      rows.push(row);
      about.gone.push(rounded(a.mill ? a.gone + a.x : 0, 1e4));
      if (a.loop && !about.loop && t >= a.loop[0] - a.t + t - 1e-6 && a.t >= a.loop[0] - 1e-6) {
        const first = rows.length - 1;
        about.loop = [first, first + round((a.loop[1] - a.loop[0]) * this.clips[name].fps)];
      }
    }
    return { rows, about };
  }

  /** A clip: what there is to know about it, and its rows of numbers. */
  clip(name) {
    return (this.#acted[name] ??= this.#act(name));
  }
  #act(name) {
    const clip = this.clips[name];
    const { rows, about } = this.rowsOf(name);
    if (about.loop) oneRound(name, clip.fps, rows, about);
    if (this.films) {
      const next = name === 'calm' ? name : clip.to;
      const goal = (this.begins[next] ??= this.rowsOf(next).rows[0]);
      land(rows, goal, round((clip.sec ? 1 : 0.4) * clip.fps));
    }
    return {
      about: {
        ...{ fps: clip.fps, from: clip.from, to: clip.to, n: rows.length },
        bowl: rounded(this.low.x, 100),
        ...(about.loop && about),
      },
      rows: rows.map((row) => Float32Array.from(row)),
    };
  }
}

/** The four places in a row where the turn of bone b is. */
const turnOf = (b) => [3, 4, 5, 6].map((k) => b * 7 + k);
/** Moves a row of numbers toward another one, by w from 0 to 1; many: how many of its numbers. */
function toward(row, goal, w, many = row.length) {
  for (let b = 0; b < BONES.length; b++) {
    const q = turnOf(b);
    const sign = q.reduce((s, i) => s + row[i] * goal[i], 0) < 0 ? -1 : 1; // a turn and its opposite are the same
    for (let i = b * 7; i < b * 7 + 3; i++) row[i] += (goal[i] - row[i]) * w;
    for (const i of q) row[i] += (sign * goal[i] - row[i]) * w;
    const long = hypot(...q.map((i) => row[i]));
    for (const i of q) row[i] /= long;
  }
  for (let i = TURNS; i < many; i++) row[i] += (goal[i] - row[i]) * w;
}

/** Every film ends in just the picture that the rest after it begins with. So one flows into the next, and a rest into
 * itself. */
function land(rows, goal, many) {
  for (let k = 1; k <= many; k++) {
    const row = rows[rows.length - many + k - 1];
    toward(row, goal, smooth(k / (many + 1)), TURNS + 8); // not the biscuit and the bowl
  }
}

/** Of a walk on the spot one round of all four paws is kept, about.loop, because the page repeats it. What comes before
 * flows into it. */
function oneRound(name, fps, rows, about) {
  const FLOW = 10;
  const { gone, loop } = about;
  const [begin, end] = loop;
  const round_ = (CYCLE[name] * fps) / 12;
  const first = end - round_;
  const least = { go: 0.9, trot: 1.5 }[name] ?? begin / fps;
  let a = begin;
  while (a - round_ >= least * fps) a -= round_;
  const far = first - a; // so many pictures are left out
  const way = gone[first] - gone[a];
  if (far) {
    for (let k = a - FLOW; k < a; k++) {
      toward(rows[k], rows[k + far], smooth((k - a + FLOW + 1) / (FLOW + 1)), TURNS);
    }
  }
  rows.splice(a, far);
  for (let i = first; i < gone.length; i++) gone[i] = rounded(gone[i] - way, 1e4);
  gone.splice(a, far);
  about.loop = [a, a + round_];
}
