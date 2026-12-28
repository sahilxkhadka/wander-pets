// Puts a dog together: body, coat, eyes, tongue and collar; lets it move; and paints it.
import { BONES } from '../moves/index.js';
import {
  add,
  clip,
  cross,
  dot,
  lerp,
  light,
  long,
  mix,
  rot,
  ss,
  sub,
  times,
  turn,
  unit,
} from './maths.js';
import { normals, soften } from './model.js';
import { build } from './body.js';
import { comb, grow, placesOn } from './coat.js';
import { dome } from './light.js';
import { Mesh, ball, grid } from './mesh.js';

const { PI, abs, acos, atan2, cos, exp, floor, hypot, max, min, sin, sqrt } = Math;
const RAD = PI / 180;
const OPEN = 0.41; // the model holds its mouth open: so far does the jaw turn to shut it
const BALL = ball();
const BONE = Object.fromEntries(BONES.map((bone, i) => [bone, i]));
const NUMBERS = 7; // of a bone in a picture: where it is, and its turn as a quaternion
const EFFORT = BONES.length * NUMBERS + 10; // from here on a row says how hard the legs work
const HID = new WeakMap(); // what was hidden in the last dog of a model

export class Dog {
  /** look: see five.js; hairs: how many it has; quick: for a first impression, where the mouth and the eye sockets may be
   * those of the dog before. */
  constructor(fur, model, look, { hairs = 120000, quick = false } = {}) {
    Object.assign(this, { fur, model, look });
    const b = (this.body = build(model, look.shape));
    const { n, F, head, hx, eye } = model;
    const s = b.S.size;
    let front = 0;
    for (let i = 1; i < n; i++) if (b.V[i * 3] > b.V[front * 3]) front = i;
    b.nose = [...b.V.subarray(front * 3, front * 3 + 3)];
    b.N = normals(b.V, F);
    const shut = this.shut();
    const hid = (quick && HID.get(model)) || this.hidden(shut);
    HID.set(model, hid);
    b.hairy = hid.map((v) => 1 - clip(v * 1.3));
    const lips = soften(
      model,
      hid.map((v, i) => (eye[i] > 2.2 && head[i] > 0.5 ? v : 0)),
      4,
    );
    b.lips = lips.map((v, i) => ss(0.02, 0.16, v) * ss(8, 12, hx[i]));
    const on = placesOn(model);
    this.furlen = Float64Array.from({ length: n }, (_, i) => look.long(on.point(i)) * s);
    if (look.collar) this.ring = this.collar(shut);
    b.comb = comb(model, b);
    grow(model, b, look, hairs, ...fur.hairs(hairs));
    this.hairs = hairs;
    this.bare(on, hid);
    this.hang();
  }

  /** The points of the skin with the mouth shut. */
  shut() {
    const { V, J } = this.body;
    const { jaw } = this.model.bones;
    const R = rot([0, 0, 1], OPEN);
    const out = V.slice();
    for (let i = 0; i < jaw.length; i++) {
      if (!jaw[i]) continue;
      const v = [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
      out.set(mix(v, add(turn(R, sub(v, J.jaw)), J.jaw), jaw[i]), i * 3);
    }
    return out;
  }

  /** How much every point is shut in: the inside of the mouth and of the eye sockets. */
  hidden(V) {
    const { n, F, head, ear, hx } = this.model;
    const N = normals(V, F);
    const { D } = dome(60);
    const out = V.map((v, i) => v + N[i] * 0.12);
    const mid = add(this.body.J.head, [8, 0, 0]);
    const S = new Float32Array(D.length).fill(1 / 60);
    const light = this.fur.ambient(
      out,
      N,
      F,
      { n: 60, D, S },
      { res: 700, mid, half: 16, bias: 0.1, fade: 9, ground: 1, closed: false },
    );
    return Float64Array.from({ length: n }, (_, i) => {
      if (head[i] <= 0.5 || ear[i] >= 0.1) return 0;
      const far = hypot(V[i * 3] - mid[0], V[i * 3 + 1] - mid[1], V[i * 3 + 2] - mid[2]);
      return ss(0.12, 0.05, light[i * 3]) * ss(15, 13, far) * ss(6.5, 8.5, hx[i]);
    });
  }

  /** A leather band around the neck: its points and faces, and how much of it each bone carries. */
  collar(V) {
    const { model, body: b } = this;
    const { n, ear, head } = model;
    const { J, S } = b;
    const s = S.size;
    const TURNS = 56;
    const up = unit([0.42, 0.9, 0]);
    const back = [-up[1], up[0], 0];
    let mid = add(mix(J.neck, J.head, 0.36), back, 0.8 * s);
    const high = 1.9 * s;
    const at = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
    const near = [];
    for (let i = 0; i < n; i++) {
      const q = sub(at(i), mid);
      if (abs(dot(q, up)) >= 1.5 * s || ear[i] >= 0.1 || head[i] >= 0.7) continue;
      if (abs(V[i * 3 + 2]) < 11 * s && abs(dot(q, back)) < 14 * s) near.push(i);
    }
    for (let t = 0; t < 3; t++) {
      const d = near.map((i) => dot(sub(at(i), mid), back));
      mid = add(mid, back, (max(...d) + min(...d)) / 2);
    }
    const seen = near.map((i) => {
      const q = sub(at(i), mid);
      const d = dot(q, back);
      return [atan2(q[2], d), hypot(q[2], d)];
    });
    let R = Array.from({ length: TURNS }, (_, k) => {
      let far = 0;
      for (const [a, r] of seen) {
        const d = abs(((((k / TURNS) * 2 * PI - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
        far = max(far, r * exp(-((d / 0.16) ** 2)));
      }
      return far;
    });
    for (let t = 0; t < 4; t++) {
      R = R.map((r, k) => (R.at(k - 1) + 2 * r + R[(k + 1) % TURNS]) / 4);
    }
    const thick = near.reduce((sum, i) => sum + this.furlen[i], 0) / near.length;
    const PROFILE = [
      ...[[-0.5, -0.35], [-0.5, 0.28], [-0.2, 0.42]], // prettier-ignore
      ...[[0.2, 0.42], [0.5, 0.28], [0.5, -0.35]], // prettier-ignore
    ];
    const P = [];
    for (let k = 0; k < TURNS; k++) {
      const a = (k / TURNS) * 2 * PI;
      const out = add(times(back, cos(a)), [0, 0, 1], sin(a));
      const far = R[k] + 0.25 * s + thick * 0.13;
      for (const [x, y] of PROFILE) P.push(...add(add(mid, out, far + y * s), up, x * high));
    }
    const faces = [];
    const m = PROFILE.length;
    for (let k = 0; k < TURNS; k++) {
      const [a, c] = [k * m, ((k + 1) % TURNS) * m];
      for (let i = 0; i < m - 1; i++) {
        // seen from outside the points of a face go round against the clock
        faces.push(a + i, a + i + 1, c + i, c + i, a + i + 1, c + i + 1);
      }
    }
    // every point of it hangs where the forty nearest points of the skin hang
    const W = new Float32Array((P.length / 3) * BONES.length);
    for (let k = 0; k < P.length / 3; k++) {
      const p = P.slice(k * 3, k * 3 + 3);
      const order = near
        .map((i) => [long(sub(at(i), p)), i])
        .sort((a, c) => a[0] - c[0])
        .slice(0, 40);
      BONES.forEach((bone, j) => {
        const w = model.bones[bone];
        W[k * BONES.length + j] = order.reduce((sum, [, i]) => sum + w[i], 0) / order.length;
      });
    }
    b.band = { mid, up, high };
    return { P: Float32Array.from(P), F: faces, hold: holdOf(W, P.length / 3) };
  }

  /** The colour of the skin and of everything without hair, and how wet it is. */
  bare(on, hid) {
    const { model, look, body } = this;
    const { n, eye, hy, hx, hz, head, nose } = model;
    this.C = new Float32Array(n * 3);
    this.M = new Float32Array(n * 3);
    const all = Array.from({ length: n }, (_, i) => {
      const { root, tip } = look.colour(on.point(i));
      return [root, tip];
    });
    // the lids have the colour of the hair around the eyes
    const near = all.filter((_, i) => eye[i] > 1.5 && eye[i] < 2.3 && hy[i] > 7.4);
    this.lid = near.reduce((sum, [, tip]) => add(sum, tip, 0.8 / near.length), [0, 0, 0]);
    const [rim, mouth, tipOfNose, hole] = [look.rim, look.mouth, look.nose, '#050404'].map(light);
    all.forEach(([root, tip], i) => {
      const eyes = eye[i] > 2.2;
      const z = abs(hz[i]);
      const nostril =
        exp(-(((hy[i] - 3.55) / 0.45) ** 2 + ((z - 1) / 0.32) ** 2)) +
        0.6 * exp(-((z / 0.16) ** 2)) * ss(3.4, 2.9, hy[i]); // and the groove below them
      const inside = eyes * ss(0.45, 0.9, hid[i]) * ss(12, 9, hy[i]) * ss(17, 13, hx[i]);
      let c = add(times(root, 0.55), tip, 0.25);
      let m = [0, 0, 1];
      const paint = (much, colour, wet, sharp) => {
        c = mix(c, colour, much);
        m = mix(m, [wet, sharp, 0], much);
      };
      paint(max(eyes * ss(0.02, 0.2, hid[i]), body.lips[i]) * 0.9, rim, 0.12, 24);
      paint(inside, mouth, 0.5, 30);
      paint(head[i] > 0.5 ? ss(1.6, 1.3, eye[i]) : 0, this.lid, 0, 1);
      paint(nose[i], tipOfNose, 0.14, 20);
      paint(nose[i] * nostril, hole, 0.02, 10);
      this.C.set(c, i * 3);
      this.M.set(m, i * 3);
    });
  }

  /** Hangs the skin on the bones that move it, and the ears on their own. */
  hang() {
    const { model, body: b } = this;
    const { n, bones, ears, eart } = model;
    const { line } = b.ears.R;
    Object.assign(b.J, {
      ear: line[0],
      earTip: line[floor(line.length * 0.42)],
      earEnd: line.at(-1),
    });
    const W = new Float32Array(n * BONES.length);
    for (let i = 0; i < n; i++) {
      const row = W.subarray(i * BONES.length, (i + 1) * BONES.length);
      BONES.forEach((bone, k) => {
        row[k] = bones[bone][i];
      });
      for (const s of 'RL') {
        const k = ears[s].W[i] * ss(-0.35, 0.1, eart[i]);
        if (!k) continue;
        const t = ss(0.25, 0.6, eart[i]);
        for (let j = 0; j < row.length; j++) row[j] *= 1 - k;
        row[BONE[`ear${s}`]] += k * (1 - t);
        row[BONE[`earTip${s}`]] += k * t;
      }
    }
    this.hold = holdOf(W, n);
    this.rest = BONES.flatMap((bone) => {
      if (b.J[bone]) return b.J[bone];
      const [x, y, z] = b.J[bone.slice(0, -1)];
      return [x, y, bone.endsWith('R') ? z : -z];
    });
    // the big muscle of the thigh
    this.bulge = {};
    for (const s of 'RL') {
      const [up, low] = [bones[`hUp${s}`], bones[`hLow${s}`]];
      this.bulge[s] = soften(
        model,
        up.map((v, i) => ss(0.35, 0.95, v) * (1 - ss(0, 0.25, low[i]))),
        40,
      );
    }
    // The muscles that one sees at work when it runs: those that push, and those that throw a leg forward. Every one lies on
    // one bone, on its front (1) or on its back (-1), and is thickest somewhere along it: 0 is its upper end, 1 the lower.
    const muscle = (bone, next, face, top, wide) => {
      const [a, z] = [b.J[bone], b.J[next]];
      const line = sub(z, a);
      const reach = dot(line, line);
      return (s) => {
        const w = bones[`${bone}${s}`];
        return w.map((v, i) => {
          if (v < 0.02) return 0;
          const p = [b.V[i * 3], b.V[i * 3 + 1], abs(b.V[i * 3 + 2])];
          const t = dot(sub(p, a), line) / reach;
          const on = face ? ss(-0.25, 0.6, b.N[i * 3] * face) : 1;
          const outside = 0.35 + 0.65 * ss(-0.3, 0.3, b.N[i * 3 + 2] * (s === 'R' ? 1 : -1));
          return ss(0.05, 0.6, v) * exp(-(((t - top) / wide) ** 2)) * on * outside;
        });
      };
    };
    const [triceps, blade] = [
      muscle('fUp', 'fLow', -1, 0.35, 0.5),
      muscle('fSc', 'fUp', 0, 0.55, 0.5),
    ];
    const [seat, thigh] = [
      muscle('hUp', 'hLow', -1, 0.3, 0.5),
      muscle('hUp', 'hLow', 1, 0.45, 0.45),
    ];
    const [calf, forearm] = [
      muscle('hLow', 'hMeta', -1, 0.22, 0.3),
      muscle('fLow', 'fMeta', 0, 0.18, 0.25),
    ];
    const sum = (...parts) =>
      soften(
        model,
        parts[0][0].map((_, i) => parts.reduce((all, [much, k]) => all + much[i] * k, 0)),
        8,
      );
    this.muscles = ['R', 'L'].flatMap((s) => [
      sum([triceps(s), 2.4], [forearm(s), 0.8]),
      sum([blade(s), 1.5]),
    ]);
    this.muscles.push(
      ...['R', 'L'].flatMap((s) => [sum([seat(s), 2.4], [calf(s), 1.5]), sum([thigh(s), 1.8])]),
    );
    // and what moves when it breathes
    this.side = soften(
      model,
      bones.spine.map((v, i) => {
        const trunk = v + 0.85 * bones.chest[i] + 0.3 * bones.pelvis[i];
        return trunk * (0.25 + 0.75 * abs(b.N[i * 3 + 2])) * ss(0.95, 0.2, b.N[i * 3 + 1]);
      }),
      20,
    );
  }

  /** What the skeleton that moves it has to know about it, see moves/act.js. eye: where somebody looks at it from. */
  skeleton(eye) {
    const { body: b, look, model, hold } = this;
    const { J, S, V } = b;
    const long_ = this.furlen.filter((_, i) => model.trunk[i] > 0.9);
    return {
      J,
      eye,
      size: S.size,
      eyer: b.eyer,
      nose: b.nose,
      fur: long_.reduce((sum, v) => sum + v, 0) / long_.length,
      info: { tailPose: look.tail, lids: look.lids ?? 0, pose: look.pose ?? {} },
      skin: { n: model.n, pos: V, ...hold.four() },
    };
  }

  /**
   * The skin, the lie of the hair, both eyes, the jaw and the collar in one picture, and the turn of the head.
   * bones: the numbers of all bones, or a whole row of numbers with how hard its legs work, see moves/act.js; breath: how far its sides are out, in centimetres.
   */
  pose(bones, breath = 0) {
    const { body: b, model, rest, hold } = this;
    const { n } = model;
    const move = new Float64Array(BONES.length * 12); // for every bone its turn, and where it goes
    for (let k = 0; k < BONES.length; k++) {
      const at = bones.subarray(k * NUMBERS, (k + 1) * NUMBERS);
      const R = turnOf(at[3], at[4], at[5], at[6]);
      const from = turn(R, [rest[k * 3], rest[k * 3 + 1], rest[k * 3 + 2]]);
      move.set([...R, at[0] - from[0], at[1] - from[1], at[2] - from[2]], k * 12);
    }
    const V = new Float32Array(n * 3);
    const T = new Float32Array(n * 3);
    const N = new Float32Array(n * 3);
    const m = new Float64Array(12);
    for (let i = 0; i < n; i++) {
      hold.mix(move, i, m);
      put(V, i, m, b.V, true);
      put(T, i, m, b.comb);
      put(N, i, m, b.N);
    }
    const R = (bone) => [...move.subarray(BONE[bone] * 12, BONE[bone] * 12 + 9)];
    const t = (bone) => [...move.subarray(BONE[bone] * 12 + 9, BONE[bone] * 12 + 12)];
    const out = (much, k) => {
      for (let i = 0; i < n * 3; i++) V[i] += N[i] * much[(i / 3) | 0] * k;
    };
    for (const s of 'RL') {
      // the thigh swells when the leg is folded
      const [a, c] = [R(`hUp${s}`), R(`hLow${s}`)];
      const trace = a.reduce((sum, v, i) => sum + v * c[i], 0);
      const k = ss(0.35, 1.5, acos(clip((trace - 1) / 2, -1, 1))) * 1.8 * b.S.size;
      if (k > 0.01) out(this.bulge[s], k);
    }
    const effort = bones.subarray(EFFORT, EFFORT + 8);
    effort.forEach((k, i) => k > 0.01 && out(this.muscles[i], k * b.S.size));
    if (breath) out(this.side, breath);
    let ring = null;
    if (this.ring) {
      const { P, hold: held } = this.ring;
      ring = new Float32Array(P.length);
      for (let i = 0; i < P.length / 3; i++) {
        held.mix(move, i, m);
        put(ring, i, m, P, true);
      }
    }
    const [head, jaw] = [R('head'), R('jaw')];
    const eyes = b.eyes.map((p) => add(turn(head, p), t('head')));
    return { V, T, R: head, eyes, jaw: { R: jaw, t: t('jaw') }, ring };
  }

  /** The front of its mouth, below the nose. */
  mouth({ R, eyes }) {
    const { nose, S, eyes: were } = this.body;
    return add(turn(R, sub(add(nose, [-1.6, -3.2, 0], S.size), were[0])), eyes[0]);
  }

  // ---- eyes, eyelids and tongue: made anew for every picture

  /** One eye. k: 1 for the right one, -1 for the left; at: where it is; R: how the head is turned. */
  eye(mesh, k, at, R, [ex, ey], cam) {
    const { look, body } = this;
    let way = unit([0.93, 0.24, 0.34 * k]);
    way = turn(rot([0, 1, 0], ex), turn(rot(cross(way, [0, 1, 0]), ey), way));
    const Q = rot(cross([1, 0, 0], way), acos(clip(way[0], -1, 1)));
    const iris = light(look.iris);
    const to = unit(sub(cam.o, at));
    const mirror = unit(add(add(to, cam.u, 0.3), cam.r, 0.1));
    const large = look.glint ?? 1;
    const { P, F } = BALL;
    const up = P.map((p) => turn(R, turn(Q, p)));
    const colours = P.map(([x], i) => {
      const bright = lerp(0.4, 1.1, ss(0.9, 0.7, x)); // x is 1 in the middle of the pupil
      let c = mix([0.05, 0.035, 0.03], times(iris, bright), ss(0.62, 0.7, x));
      c = mix(c, [0.003, 0.003, 0.003], ss(0.865, 0.895, x));
      const glint = 0.8 * ss(1 - 0.01 * large, 1 - 0.0045 * large, dot(up[i], mirror)); // the light in it
      return mix(c, [0.9, 0.9, 0.9], glint);
    });
    const points = up.map((p) => add(at, p, body.eyer));
    mesh.add(points, F, up, colours, 0.42, 300);
  }

  /** The lids of an eye: shells over the ball, their dark edge in front; between them an almond that rises to the outside. */
  lids(mesh, k, at, R, shut, squint) {
    const { look, body } = this;
    const [ROWS, COLUMNS] = [8, 15];
    const forward = unit([0.86, 0.33, 0.47 * k]);
    const up = unit(add([0, 1, 0], forward, -forward[1]));
    const across = cross(up, forward);
    const closed = -26 * RAD; // the way the opening faces
    const [fur, rim] = [times(this.lid, 0.85), times(light(look.rim), 0.8)];
    for (const upper of [true, false]) {
      const edge = upper
        ? lerp((look.pup ? 40 : 34) * RAD - squint * 0.28, closed, shut)
        : lerp(-30 * RAD + squint * 0.18, closed, shut);
      const [points, ways, colours] = [[], [], []];
      for (let i = 0; i < ROWS; i++) {
        const back = (i / (ROWS - 1)) ** 1.3 * (1.5 + (upper ? 0.75 * shut : 0)) * (upper ? 1 : -1);
        for (let j = 0; j < COLUMNS; j++) {
          const s = (-84 + (168 * j) / (COLUMNS - 1)) * RAD;
          const a = edge * cos(s * lerp(0.93, 0.4, shut)) - k * sin(s) * 0.06 + back;
          const d = add(times(forward, cos(s) * cos(a)), up, cos(s) * sin(a));
          const way = turn(R, add(d, across, sin(s)));
          ways.push(way);
          points.push(add(at, way, body.eyer * 1.05));
          colours.push(i < 1.5 ? rim : fur);
        }
      }
      mesh.add(points, grid(ROWS, COLUMNS), ways, colours, 0, 1);
    }
  }

  /** The tongue: it lies in the lower jaw and hangs over its edge. out: how far, from 0 to 1. */
  tongue(mesh, out, jaw) {
    const { tongue: way, S } = this.body;
    const s = S.size * S.head;
    const [M, ROUND] = [26, 12];
    const reach = [0];
    for (let i = 1; i < way.length; i++) reach.push(reach[i - 1] + long(sub(way[i], way[i - 1])));
    const edge = reach.at(-1) + 0.15 * s;
    const line = [];
    let last = 0;
    for (let i = 0; i < M; i++) {
      const q = (i / (M - 1)) * (edge + 6.2 * s * out);
      if (q <= edge) {
        let k = 1;
        while (k < reach.length - 1 && reach[k] < q) k++;
        const inside = mix(
          way[k - 1],
          way[k],
          clip((q - reach[k - 1]) / (reach[k] - reach[k - 1])),
        );
        line.push(add(inside, [0, lerp(0.2, 1.05, ss(0.3, 1, q / edge)) * s, 0]));
      } else {
        const a = -min(0.25 + ((q - edge) / s) * 0.42, 1.5);
        line.push(add(line[i - 1], [cos(a), sin(a), 0], q - last));
      }
      last = q;
    }
    const [pale, deep] = [light('#b8656b'), light('#83393f')];
    const [points, colours] = [[], []];
    line.forEach((p, i) => {
      const u = i / (M - 1);
      const [a, c] = [line[max(i - 1, 0)], line[min(i + 1, M - 1)]];
      const t = unit(sub(c, a));
      const up = [-t[1], t[0], 0];
      const tip = sqrt(clip(1 - clip((u - 0.72) / 0.29) ** 2, 0.02, 1));
      const wide = s * 1.45 * tip * lerp(0.8, 1.1, ss(0.4, 0.8, u)) * lerp(0.1, 1, ss(0, 0.12, u));
      const thick = lerp(0.02, 1, ss(0, 0.1, u));
      for (let j = 0; j < ROUND; j++) {
        const r = (j / ROUND) * 2 * PI;
        const groove = sin(r) > 0 ? exp(-((cos(r) / 0.22) ** 2)) * 0.13 * s : 0;
        const q = add(add(p, up, thick * (sin(r) * 0.24 * s - groove)), [0, 0, 1], cos(r) * wide);
        points.push(add(turn(jaw.R, q), jaw.t));
        colours.push(mix(deep, pale, ss(0.15, 0.6, u)));
      }
    });
    mesh.add(points, grid(M, ROUND, true), null, colours, 0.3, 26);
  }

  /** Paints it. pose: see pose(); controls: lids, gaze and tongue, see moves/act.js; lit, sky: the light, see light.js;
   * things: what else is there, see things.js. Gives the large picture, see fur.js. */
  paint(cam, pose, controls, { lit, sky, things = [] } = {}) {
    const { fur, model, look, C, M, furlen, ring } = this;
    const [right, left, narrow, ex, ey, , tongue] = controls;
    const squint = narrow + (look.lids ?? 0) * (1 - narrow); // some dogs never open their eyes wide
    const mesh = new Mesh();
    mesh.first(pose.V, model.F, fur.normals(pose.V, model.F), C, M);
    [
      [1, right],
      [-1, left],
    ].forEach(([k, shut], i) => {
      this.eye(mesh, k, pose.eyes[i], pose.R, [ex, ey], cam);
      this.lids(mesh, k, pose.eyes[i], pose.R, shut, squint);
    });
    if (tongue > 0.02) this.tongue(mesh, tongue, pose.jaw);
    if (ring) {
      const points = Array.from({ length: ring.P.length / 3 }, (_, i) => [
        ...pose.ring.subarray(i * 3, i * 3 + 3),
      ]);
      const colour = light(look.collar);
      mesh.add(
        points,
        ring.F,
        null,
        points.map(() => colour),
        0.05,
        14,
      );
    }
    for (const thing of things) mesh.add(...thing);
    const all = mesh.all();
    const hull = new Float32Array(all.V.length / 3);
    for (let i = 0; i < model.n; i++) hull[i] = furlen[i] * 0.55;
    const T = new Float32Array(all.V.length);
    T.set(pose.T);
    const { deep = 0.45, skin = 0.45 } = look.hair ?? {}; // how dark it is between the hairs
    return fur.picture(cam, { ...all, hull, T }, { ...lit, deep, skin }, sky);
  }
}

/** The turn of a quaternion as a matrix. */
const turnOf = (x, y, z, w) => [
  ...[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
  ...[2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
  ...[2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
];

/** Turns point i of a list, and moves it too if asked. */
function put(out, i, m, from, move = false) {
  const [x, y, z] = [from[i * 3], from[i * 3 + 1], from[i * 3 + 2]];
  for (let k = 0; k < 3; k++) {
    const v = m[k * 3] * x + m[k * 3 + 1] * y + m[k * 3 + 2] * z;
    out[i * 3 + k] = move ? v + m[9 + k] : v;
  }
}

/** Which bones hold which points. W: for every point how much each bone holds of it. */
function holdOf(W, n) {
  const many = BONES.length;
  const start = new Int32Array(n + 1);
  const [bone, much] = [[], []];
  for (let i = 0; i < n; i++) {
    let all = 0;
    for (let k = 0; k < many; k++) all += W[i * many + k];
    for (let k = 0; k < many; k++) {
      const w = W[i * many + k];
      if (w > 0) {
        bone.push(k);
        much.push(w / all);
      }
    }
    start[i + 1] = bone.length;
  }
  return {
    /** What the bones do to point i, together. */
    mix(move, i, out) {
      out.fill(0);
      for (let k = start[i]; k < start[i + 1]; k++) {
        const from = bone[k] * 12;
        const w = much[k];
        for (let j = 0; j < 12; j++) out[j] += move[from + j] * w;
      }
    },
    /** The four strongest bones of every point, for the skeleton of the engine. */
    four() {
      const si = new Uint16Array(n * 4);
      const sw = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        const all = [];
        for (let k = start[i]; k < start[i + 1]; k++) all.push([much[k], bone[k]]);
        all.sort((a, b) => b[0] - a[0]);
        for (let k = 0; k < min(all.length, 4); k++) {
          sw[i * 4 + k] = Math.round(all[k][0] * 255);
          si[i * 4 + k] = all[k][1];
        }
      }
      return { si, sw };
    },
  };
}
