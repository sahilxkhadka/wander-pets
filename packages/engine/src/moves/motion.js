// How a dog moves: eased controls, a stepping engine that plants the feet, reflexes (breathing, blinking, looking) and the tricks.
import * as THREE from 'three';
import { FEET, CONTROLS } from '../body/rig.js';
import { noise } from '../body/shape.js';
const { sin, cos, abs, min, max, exp, PI, atan2, hypot, floor } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const wrap = (a) => {
  a = (a + PI) % (2 * PI);
  return (a < 0 ? a + 2 * PI : a) - PI;
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[floor(Math.random() * a.length)];

// More controls, on top of those of the skeleton (CONTROLS in body/rig.js): what goes on by itself once it has been turned on.
// Most of them go from 0 to 1.
const HABITS = {
  wag: 0.1, // how far the tail goes to each side
  wagF: 2.4, // how fast
  wig: 0, // how much the hips go along
  pant: 0, // panting, with the tongue out
  look: 1, // how much the head turns to whoever is there
  wave: 0, // the lifted paw waves
  shake: 0, // the whole coat is shaken
  breath: 1, // how deep it breathes
  wob: 0, // keeping its balance on two legs
  paddle: 0, // the paws in the air, on its back
  calm: 1, // the small movements of somebody who only stands there
  gait: 0, // how it goes: 0 walks, 1 trots
  bend: 0, // the body bent into a turn
};
/** The controls of a foot. In a trick they have the name of the foot in front: FR_up is the right front paw, see feet(). */
const FC = {
  hx: 0, // where the paw stands: further forward, further out, and turned out
  hz: 0,
  yw: 0,
  met: 0, // how far the wrist or the heel is bent, and the paw tipped
  pit: 0,
  up: 0, // lifted, in centimetres
  free: 0, // 1: the paw does not stand, it is carried with the body
  bx: 0, // where it is then, against the body, in centimetres
  by: 0,
  bz: 0,
  bm: 0, // and how the wrist is bent, the paw tipped and turned
  bp: 0,
  br: 0,
  spl: 0, // the elbow or the knee out to the side
};
const AIM = /_(hx|hz|yw)$/;
export const feet = (ids, o) =>
  Object.fromEntries(ids.flatMap((f) => Object.entries(o).map(([k, v]) => [f + '_' + k, v])));

export class Actor {
  constructor(rig, info) {
    this.rig = rig;
    this.info = info;
    this.s = rig.s;
    this.t = 0;
    this.v = {};
    this.tw = {};
    this.queue = [];
    this.script = null;
    this.wait = 0;
    this.posture = 'stand';
    this.busy = false;
    this.say = null;
    this.name = '';
    for (const o of [CONTROLS, HABITS]) Object.assign(this.v, o);
    for (const f of FEET) for (const k in FC) this.v[f + '_' + k] = FC[k];
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.vx = 0;
    this.vz = 0;
    this.w = 0;
    this.pvx = 0;
    this.pvz = 0;
    this.pw = 0;
    this.drive = null;
    this.path = null; // a trick that knows its way says where the dog will be at time t: { x, z, yaw }
    this.steps = null; // and it can have steps of its own, see step()
    this.pivot = -9 * this.s;
    this.phase = 0;
    this.stepping = false;
    this.ft = rig.legs.map((_L) => ({
      x: 0,
      z: 0,
      yaw: 0,
      y: 0,
      roll: 0,
      swing: 0,
      air: false,
      from: [0, 0, 0],
      dx: 0,
      dist: 0,
    }));
    this.wagT = 0;
    this.pantT = 0;
    this.breathT = 0;
    this.blinkAt = 1.5;
    this.blinkT = -1;
    this.look = { yaw: 0, pit: 0, vy: 0, vp: 0, ty: 0, tp: 0 };
    this.glance = { t: 1, y: 0, p: 0 };
    this.aim = new THREE.Vector3(200, 60, 60);
    this.flick = [0, 0];
    this.eye = { y: 0, p: 0 };
    this.idleT = 2;
    this.lean = 0;
    this.last = 0;
    this.patience = 18;
    this.brisk = 1; // how much shorter and quicker its steps are than usual
    this.effort = new Float32Array(8); // how hard each leg works: first when it pushes, then when it is thrown forward
    this.glued = 0; // until this moment the hind paws stay on the ground
    this.over = 0; // so far below what it looks at does the nose point
    this.pace = { planted: 0.68, often: 1.75, least: 0.9 }; // small steps on the spot: how much of one a paw is on the ground, and steps a second; least: the slowest walk
    rig.wagA = (i) => {
      const k = this.v.wag * (1 + i * 0.13);
      return sin(this.wagT - i * 0.5) * k;
    };
    this.plantAll();
    this.place();
  }
  // ---- eased controls: every change starts from the current value and speed, so any move can interrupt any other
  go(to, dur = 0.5, delay = 0) {
    for (const k in to) {
      if (!(k in this.v)) throw Error('unknown control ' + k);
      this.queue.push({ k, to: to[k], dur, at: this.t + delay });
    }
    return this;
  }
  set(to) {
    for (const k in to) {
      this.v[k] = to[k];
      delete this.tw[k];
    }
    return this;
  }
  ease() {
    if (this.queue.length) {
      this.queue = this.queue.filter((q) => {
        if (q.at > this.t + 1e-6) return true;
        const w = this.tw[q.k];
        this.tw[q.k] = {
          a: this.v[q.k],
          b: q.to,
          v: w ? w.vel : 0,
          t0: this.t,
          d: max(q.dur, 0.02),
          vel: 0,
        };
        return false;
      });
    }
    for (const k in this.tw) {
      const w = this.tw[k];
      const s = (this.t - w.t0) / w.d;
      if (s >= 1) {
        this.v[k] = w.b;
        delete this.tw[k];
        continue;
      }
      const s2 = s * s;
      const s3 = s2 * s;
      const h = s3 * (10 - 15 * s + 6 * s2);
      const g = s - s3 * (6 - 8 * s + 3 * s2);
      const dh = 30 * s2 * (1 - s) ** 2;
      const dg = 1 - s2 * (18 - 32 * s + 15 * s2);
      this.v[k] = w.a + (w.b - w.a) * h + w.v * w.d * g;
      w.vel = ((w.b - w.a) * dh) / w.d + w.v * dg;
    }
  }
  // ---- where things are
  place() {
    const r = this.rig.root;
    const c = cos(this.yaw);
    const s = sin(this.yaw);
    r.position.set(this.x - this.pivot * c, -(this.sink || 0), this.z + this.pivot * s);
    r.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    r.updateMatrixWorld(true);
  }
  home(i, tau = 0, goal) {
    // the spot under the body where foot i belongs, tau seconds from now, or at the end of the present move
    const L = this.rig.legs[i];
    const R = this.rig.rest;
    const v = this.v;
    const f = FEET[i];
    const s = this.s;
    const then =
      tau && this.path
        ? this.path(this.t + tau)
        : {
            x: this.x + this.pvx * tau,
            z: this.z + this.pvz * tau,
            yaw: this.yaw + this.pw * tau,
          };
    const yw = then.yaw;
    const bend = goal?.bend ?? v.bend;
    const at = (k) => (goal && goal[f + k] !== undefined ? goal[f + k] : v[f + k]);
    let a;
    let bx;
    let bz;
    let ox;
    if (L.front) {
      const w1 = v.pw + v.sw + bend * 0.5;
      const w2 = w1 + v.cw + bend * 0.5;
      const l1 = R.spine.x - R.pelvis.x;
      const l2 = R.chest.x - R.spine.x;
      bx = R.pelvis.x + l1 * cos(v.pw) + l2 * cos(w1);
      bz = -l1 * sin(v.pw) - l2 * sin(w1);
      a = w2;
      ox = L.D0.x - R.chest.x;
    } else {
      bx = R.pelvis.x;
      bz = 0;
      a = v.pw - bend * 0.25;
      ox = L.D0.x - R.pelvis.x;
    }
    ox += at('_hx') * s;
    const oz = L.D0.z + at('_hz') * s * L.sd;
    const x = bx + ox * cos(a) + oz * sin(a) - this.pivot;
    const z = bz - ox * sin(a) + oz * cos(a);
    const c = cos(yw);
    const n = sin(yw);
    return [then.x + x * c + z * n, then.z - x * n + z * c, yw + a + at('_yw') * -L.sd];
  }
  plantAll() {
    this.ft.forEach((F, i) => {
      [F.x, F.z, F.yaw] = this.home(i);
      F.air = false;
      F.y = F.roll = F.swing = 0;
    });
  }
  // ---- feet: planted until the body asks them to move, then they swing to where they will be needed
  // this.steps: how many rounds of all four a second (often), how much of a round a paw is on the ground (planted), when in
  // a round each of them lands (lands: in the order of FEET, from 0 to 1), and which one goes first. A leap has more:
  // leg: what a front and a hind leg do on the ground and in the air, see STRIDE in tricks.js, and much: how much of it
  step(dt) {
    const g = this.v.gait;
    const s = this.s;
    const own = this.steps;
    const speed = hypot(this.vx, this.vz) + abs(this.w) * 17 * s;
    const moving = !!own || speed > 6;
    const off = own
      ? own.lands.map((q) => (1 - q) % 1)
      : [lerp(0.75, 0.5, g), lerp(0.25, 0, g), lerp(0.5, 0, g), lerp(0, 0.5, g)];
    const duty = own ? own.planted : moving ? lerp(0.64, 0.44, g) : this.pace.planted;
    let goal = null;
    if (!moving || own) {
      goal = {};
      const aims = (k) => AIM.test(k) || (own && k === 'bend');
      for (const k in this.tw) if (aims(k)) goal[k] = this.tw[k].b;
      for (const q of this.queue) if (aims(q.k) && q.at - this.t < 0.12) goal[q.k] = q.to;
    }
    const freq = own
      ? own.often
      : moving
        ? clamp(
            lerp(0.72 + (speed * 0.0062) / s, 1.35 + (speed * 0.0043) / s, g),
            this.pace.least,
            3.1,
          ) * this.brisk
        : this.pace.often * this.brisk;
    let any = false;
    let far = 0;
    const err = this.ft.map((F, i) => {
      const h = this.home(i, 0, goal);
      const e = hypot(h[0] - F.x, h[1] - F.z) + abs(wrap(h[2] - F.yaw)) * 5 * s;
      if (this.v[FEET[i] + '_free'] < 0.4) {
        if (e > 1.6 * s) any = true;
        far = max(far, e);
      }
      return e;
    });
    const run = moving || any || this.ft.some((F) => F.air);
    if (!run) {
      this.stepping = false;
      return;
    }
    if (!this.stepping) {
      this.stepping = true;
      const k = own ? own.first : err.indexOf(max(...err));
      this.phase = (duty - off[k] + 1) % 1;
    } // the foot furthest from home goes first
    this.phase = (this.phase + dt * freq * (moving ? 1 : 1 + clamp((far / s - 5) / 9) * 0.5)) % 1;
    const much = own?.leg ? own.much : 0;
    this.ft.forEach((F, i) => {
      const L = this.rig.legs[i];
      F.leg = null;
      if (this.t < this.glued && !L.front) {
        [F.x, F.z, F.yaw] = this.home(i);
        return;
      }
      const p = (this.phase + off[i]) % 1;
      const free = this.v[FEET[i] + '_free'];
      if (free > 0.5) {
        [F.x, F.z, F.yaw] = this.home(i);
        F.air = false;
        F.y = F.roll = F.swing = 0;
        return;
      }
      if (p >= duty) {
        const q = (p - duty) / (1 - duty);
        if (!F.air) {
          if (q > 0.5 || (!moving && err[i] < 1.6 * s)) {
            F.roll *= 0.8;
            return;
          }
          F.air = true;
          F.from = [F.x, F.z, F.yaw];
          F.q0 = q;
          F.to = null;
        }
        const r = clamp((q - F.q0) / (1 - F.q0));
        const tau = ((1 - q) * (1 - duty)) / freq + (moving ? (duty / freq) * 0.5 : 0);
        const want = this.home(i, tau, goal);
        const T = (F.to = F.to || want);
        const near = 1 - exp(-dt * 22);
        const [hx, hz, hy] =
          ((T[0] += (want[0] - T[0]) * near),
          (T[1] += (want[1] - T[1]) * near),
          (T[2] += wrap(want[2] - T[2]) * near),
          T);
        const leg = much && own.leg[L.front ? 0 : 1].air;
        const e = lerp(r * r * (3 - 2 * r), leg ? leg.go(r) : 0, much);
        F.dist = hypot(hx - F.from[0], hz - F.from[1]);
        F.x = lerp(F.from[0], hx, e);
        F.z = lerp(F.from[1], hz, e);
        F.yaw = F.from[2] + wrap(hy - F.from[2]) * e;
        const k = clamp(F.dist / (16 * s) + 0.12);
        const low = 1 - 0.65 * clamp(max(this.v.gr, this.v.gf)); // a dog that sits or lies only shuffles
        const hi = (L.front ? 5.6 : 4.4) * lerp(1, 1.35, g) * k * s * low;
        F.y = sin(r * PI) * hi + 1.2 * s * k * (1 - r) * r * 4 * 0.3;
        F.roll =
          k *
          (1 - 0.9 * min(L.front ? this.v.gf : this.v.gr, 1)) *
          (-(L.front ? 0.45 : 0.5) * (1 - ss(0, 1, r)) -
            (L.front ? 0.75 : 0.4) * sin(r * PI) * (1 - r) * 1.6 +
            0.1 * sin(r * PI) * r);
        F.swing = 1;
        if (leg) {
          F.y = lerp(F.y, leg.up(r) * s, much);
          F.leg = { met: leg.met(r), pit: leg.pit(r), much, push: 0, throw: sin(PI * r) ** 2 };
          F.leg.under = 0.85 * ss(0, 0.3, r) * (1 - ss(0.6, 1, r));
        }
      } else {
        if (F.air) {
          F.air = false;
          F.y = 0;
        }
        F.swing = 0;
        const q = p / duty;
        const lift = moving ? ss(0.74, 1, q) * clamp(speed / 40) : 0;
        F.roll = -lift * (L.front ? 0.45 : 0.5);
        F.y = lift * 1.2 * s;
        if (much) {
          const leg = own.leg[L.front ? 0 : 1].ground;
          F.y *= 1 - much;
          F.leg = { met: leg.met(q), pit: leg.pit(q), much, push: sin(PI * q), throw: 0, under: 0 };
        }
      }
    });
  }
  // ---- one tick
  update(dt) {
    dt = min(dt, 0.05);
    this.t += dt;
    const v = this.v;
    const s = this.s;
    const rig = this.rig;
    const C = rig.C;
    if (this.script) {
      this.wait -= dt;
      let n = 0;
      while (this.wait <= 0 && this.script && n++ < 20) {
        const r = this.script.next();
        if (r.done) {
          this.script = null;
          this.busy = false;
          this.last = this.t;
          this.onDone && this.onDone();
        } else {
          this.wait += r.value || 0;
        }
      }
    } else {
      this.idle(dt);
    }
    this.ease();
    const ox = this.x;
    const oz = this.z;
    const oy = this.yaw;
    if (this.drive) this.drive(dt);
    if (dt > 0) {
      this.vx = (this.x - ox) / dt;
      this.vz = (this.z - oz) / dt;
      this.w = (this.yaw - oy) / dt;
      const k = 1 - exp(-dt * 14);
      this.pvx += (this.vx - this.pvx) * k;
      this.pvz += (this.vz - this.pvz) * k;
      this.pw += (this.w - this.pw) * k;
    }
    this.step(dt);
    this.place();
    for (const k in CONTROLS) C[k] = v[k];
    this.reflexes(dt);
    const c = cos(this.yaw);
    const n = sin(this.yaw);
    const rp = rig.root.position;
    this.ft.forEach((F, i) => {
      const L = rig.legs[i];
      const f = rig.F[i];
      const K = FEET[i] + '_';
      const wx = F.x - rp.x;
      const wz = F.z - rp.z;
      const lx = wx * c - wz * n;
      const lz = wx * n + wz * c;
      const [hx, hz] = this.home(i);
      const ax = hx - rp.x;
      const az = hz - rp.z;
      const dx = lx - (ax * c - az * n);
      f.x = lx;
      f.z = lz;
      // in a bend the paws are left behind on the outer side; a leg in the air swings under its hip or shoulder again
      if (F.leg) f.z = lerp(lz, ax * n + az * c, F.leg.under * F.leg.much);
      f.y = F.y + v[K + 'up'] * s + v.jy * s;
      f.yaw = wrap(F.yaw - this.yaw);
      const met = v[K + 'met'];
      f.met = met + F.roll * 0.8 + (this.stepping ? (dx * (L.front ? 0.019 : 0.01)) / s : 0);
      f.met -= met * ss(1, 11, -dx / s); // the hock only goes down once the foot has come forward
      f.pit = v[K + 'pit'] + (F.swing ? F.roll * 0.5 : 0);
      if (F.leg) {
        f.met = lerp(f.met, F.leg.met, F.leg.much);
        f.pit = lerp(f.pit, F.leg.pit, F.leg.much);
      }
      // muscles need a moment to swell and to go slack
      const soon = 1 - exp(-dt * 30);
      ['push', 'throw'].forEach((what, k) => {
        const to = F.leg ? F.leg[what] * F.leg.much : 0;
        this.effort[i * 2 + k] += (to - this.effort[i * 2 + k]) * soon;
      });
      f.load = this.effort[i * 2];
      f.glide = F.leg?.much ?? 0;
      for (const k of ['free', 'bx', 'by', 'bz', 'bm', 'bp', 'br', 'spl']) f[k] = v[K + k];
    });
    this.overlay(dt);
    const T = rig.tail;
    if (this.w) {
      for (const q of T) q.dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.w * dt * 0.8);
    } // the tail trails behind a turn
    rig.solve(dt);
    rig.root.updateMatrixWorld(true);
    rig.follow(dt);
  }
  // ---- things a dog does without being asked: breathe, blink, look, sway with its own steps
  reflexes(dt) {
    const v = this.v;
    const C = this.rig.C;
    const t = this.t;
    const sp = hypot(this.vx, this.vz) + abs(this.w) * 12;
    const m = this.stepping ? clamp(sp / 45) : 0;
    const w = this.phase * 2 * PI;
    const g = v.gait;
    this.wagT += dt * 2 * PI * v.wagF * 0.6;
    this.pantT += dt * 2 * PI * 3.7;
    this.breathT += dt * 2 * PI * lerp(0.26, 0.6, clamp(v.pant)) * v.breath;
    const pant = sin(this.pantT) * v.pant;
    const br = sin(this.breathT) * 0.5 + 0.5;
    this.breathing = (br * lerp(0.5, 0.4, v.pant) + pant * 0.05) * v.breath;
    // walking and trotting
    C.py += m * (lerp(0.4 * cos(w * 2 + 0.6), 1.1 * cos(w * 2 + 1.2), g) - 0.5);
    C.pz += m * 0.5 * sin(w + 0.4) * (1 - g);
    C.pr += m * 0.024 * sin(w) * (1 - g * 0.5);
    C.pw += m * 0.03 * sin(w) + v.bend * -0.25;
    C.pp += m * 0.012 * cos(w * 2);
    C.sr -= m * 0.012 * sin(w);
    C.sw += -m * 0.03 * sin(w) + v.bend * 0.5;
    C.cr -= m * 0.02 * sin(w);
    C.cw += -m * 0.03 * sin(w) + v.bend * 0.5;
    C.cp -= m * 0.012 * cos(w * 2);
    C.nk += m * (-0.08 + 0.02 * cos(w * 2) * (1 - g));
    C.hp += m * (0.05 - 0.03 * cos(w * 2));
    // leaning into the turn
    this.lean +=
      (clamp(
        (((this.vx * cos(this.yaw) - this.vz * sin(this.yaw)) * this.pw) / 981) * 0.62,
        -0.2,
        0.2,
      ) -
        this.lean) *
      (1 - exp(-dt * 6));
    C.pr -= this.lean;
    C.pz -= this.lean * 30;
    C.nr += this.lean * 0.5;
    // standing is never quite still
    const st = (1 - m) * v.calm;
    C.px += 0.35 * sin(t * 0.41) * st;
    C.pz += (0.5 * sin(t * 0.55) + 0.25 * sin(t * 1.3)) * st;
    C.cr += 0.008 * sin(t * 0.8) * st;
    C.sp += 0.0015 * pant;
    C.cp += (br - 0.5) * 0.012 * v.breath;
    // happy hips follow the tail
    C.pw += v.wig * sin(this.wagT - 0.5) * 0.042;
    C.pz += v.wig * sin(this.wagT - 0.4) * 0.4;
    C.sw -= v.wig * sin(this.wagT - 0.5) * 0.042;
    C.cw -= v.wig * sin(this.wagT - 0.7) * 0.012;
    // mouth
    C.jaw = max(C.jaw, v.pant * (0.72 + 0.13 * sin(this.pantT)));
    C.tong = max(C.tong, v.pant * (0.76 + 0.08 * sin(this.pantT)));
    this.flop = pant;
    // gaze: the head turns in quick, separate moves and the eyes get there first
    const L = this.look;
    const rig = this.rig;
    const hp = rig.p.head;
    const at = new THREE.Vector3()
      .copy(this.aim)
      .applyMatrix4(rig.root.matrixWorld.clone().invert())
      .sub(hp);
    const G = this.glance;
    G.t -= dt;
    if (G.t < 0) {
      const away = Math.random() < 0.3;
      G.y = away ? rand(-0.8, 0.8) : rand(-0.05, 0.05);
      G.p = away ? rand(-0.25, 0.15) : rand(-0.03, 0.03);
      G.t = away ? rand(0.6, 1.6) : rand(1.5, 4.5);
    }
    let ty = atan2(-at.z, at.x);
    let tp = atan2(at.y, hypot(at.x, at.z)) - this.over;
    if (abs(ty) > 2.5) ty = (L.ty >= 0 ? 1 : -1) * 1.1;
    ty = clamp(ty + G.y, -1.3, 1.3);
    tp = clamp(tp + G.p, -0.55, 0.6) * (1 - abs(ty) * 0.15);
    if (hypot(ty - L.ty, tp - L.tp) > 0.09) {
      L.ty = ty;
      L.tp = tp;
    }
    const n = max(1, Math.ceil(dt / 0.01));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      L.vy += ((L.ty - L.yaw) * 62 - L.vy * 13.5) * h;
      L.vp += ((L.tp - L.pit) * 62 - L.vp * 13.5) * h;
      L.yaw += L.vy * h;
      L.pit += L.vp * h;
    }
    const k = v.look;
    C.hw += L.yaw * k;
    C.hp += L.pit * k * 0.8 + 0.01 * pant;
    C.nk += L.pit * k * 0.25;
    C.hr += L.yaw * -0.1 * k + noise(t * 0.17, 8, 2) * 0.05 * v.calm;
    C.nk += noise(t * 0.13, 1, 5) * 0.05 * st;
    const ey = clamp(ty - L.yaw, -0.32, 0.32) * k;
    const ep = clamp(tp - L.pit, -0.22, 0.22) * k;
    this.eye.y += (ey - this.eye.y) * (1 - exp(-dt * 30));
    this.eye.p += (ep - this.eye.p) * (1 - exp(-dt * 30));
    C.ey += this.eye.p;
    C.ex = this.eye.y;
    // blink, more often when the head turns
    this.blinkAt -= dt * (1 + min(abs(L.vy), 3) * 0.5);
    if (this.blinkAt < 0) {
      this.blinkAt = Math.random() < 0.15 ? 0.22 : rand(1.6, 5.5);
      this.blinkT = 0;
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const b = this.blinkT / 0.2;
      C.blink = max(
        C.blink,
        b < 1
          ? sin((min(b * 1.5, 1.5 - b * 0.5 + 0.0001 > 1 ? b * 1.5 : 1) * PI) / 2) *
              (b < 0.5 ? 1 : 1 - ss(0.5, 1, b))
          : 0,
      );
      if (b >= 1) this.blinkT = -1;
    }
    // ears twitch
    ['R', 'L'].forEach((S, i) => {
      if (this.flick[i] > 0) this.flick[i] -= dt;
      else if (Math.random() < dt * 0.1) this.flick[i] = 0.28;
      C['earB' + S] = this.flick[i] > 0 ? sin((this.flick[i] / 0.28) * PI * 2) * 0.35 : 0;
    });
    C.earB += m * 0.12;
  }
  overlay(dt) {
    // trick motions that are waves rather than poses
    const v = this.v;
    const C = this.rig.C;
    const F = this.rig.F;
    const t = this.t;
    if (v.wave > 0) {
      const a = (this.waveT = (this.waveT || 0) + dt * 2 * PI * 2.35);
      const f = F[this.lead ? 1 : 0];
      const q = v.wave;
      f.by += q * (sin(a) * 5.6 + 1.5);
      f.bx += q * cos(a) * 1.6;
      f.bm += q * 0.42 * sin(a - 1.1);
      f.bp += q * (0.5 * sin(a - 0.9) - 0.1);
      C.cr += q * 0.018 * sin(a) * (this.lead ? -1 : 1);
      C.hp += q * 0.02 * sin(a - 0.5);
    } else {
      this.waveT = 0;
    }
    if (v.shake > 0) {
      // a twist that starts at the nose and runs to the tail
      const a = (this.shakeT = (this.shakeT || 0) + dt * 2 * PI * 4.2);
      // the head begins and is still first; shoulders, hips and tail come after it
      const late = (this.shaken ??= [0, 0, 0]);
      const k = 1 - exp(-dt * 11);
      const q = v.shake;
      late.forEach((was, i) => (late[i] += ((i ? late[i - 1] : q) - was) * k));
      const [chest, hips, tail] = late;
      C.hr += q * 0.72 * sin(a);
      C.nr += q * 0.34 * sin(a - 0.25);
      C.cr += chest * 0.3 * sin(a - 0.9);
      C.sr += hips * 0.2 * sin(a - 1.4);
      C.pr += hips * 0.19 * sin(a - 2);
      C.pz += hips * 0.8 * sin(a - 1.8);
      C.squint = max(C.squint, q);
      C.blink = max(C.blink, q * 0.85);
      C.ts += tail * 0.5 * sin(a - 2.8);
    } else {
      this.shakeT = 0;
      this.shaken = null;
    }
    if (v.wob > 0) {
      const q = v.wob;
      C.pp += q * 0.025 * sin(t * 2.1);
      C.pr += q * 0.05 * sin(t * 1.6 + 1);
      C.cp += q * 0.03 * sin(t * 2.7);
      for (let i = 0; i < 2; i++) {
        F[i].by += q * 1.3 * sin(t * 3.1 + i * 2.2);
        F[i].bm += q * 0.18 * sin(t * 3.4 + i * 1.7);
      }
    }
    if (v.paddle > 0) {
      const q = v.paddle;
      F.forEach((f, i) => {
        const a = t * (4.6 + i * 0.5) + i * 1.9;
        f.bx += q * 2.2 * sin(a);
        f.by += q * 1.8 * cos(a * 0.9);
        f.bm += q * 0.22 * sin(a - 0.8);
      });
      C.sw += q * 0.16 * sin(t * 3.4);
      C.cw -= q * 0.2 * sin(t * 3.4 - 0.4);
      C.pr += q * 0.1 * sin(t * 3.4 + 0.8);
    }
  }
  idle(dt) {
    // between tricks: small shifts, a sniff, a lick of the lips, and turning round to keep the watcher in view
    this.idleT -= dt;
    if (this.idleT > 0) return;
    this.idleT = rand(2.2, 5);
    const r = Math.random();
    const base = this.posture === 'sit' ? 0.06 : 0;
    if (this.posture === 'stand' && this.turn) {
      const L = new THREE.Vector3().copy(this.aim).sub(this.rig.root.position);
      const a = wrap(atan2(-L.z, L.x) - this.yaw);
      if (abs(a) > 1.75) {
        this.turn(a * 0.8);
        return;
      }
    }
    if (this.t - this.last > this.patience && this.wish) {
      this.patience = rand(14, 28);
      this.wish(
        pick(
          { stand: ['sit', 'sit', 'bow', 'shake'], sit: ['down', 'rise'], down: ['sit', 'rise'] }[
            this.posture
          ] || ['rise'],
        ),
      );
      return;
    } // nobody asks for anything: it makes itself comfortable
    if (this.posture === 'side' || this.posture === 'back') return;
    if (r < 0.22) {
      this.go({ tong: 0.5, jaw: 0.3 }, 0.14);
      this.go({ tong: 0, jaw: 0 }, 0.16, 0.2);
      this.go({ tong: 0.4, jaw: 0.25 }, 0.12, 0.5);
      this.go({ tong: 0, jaw: 0 }, 0.16, 0.66);
    } // licks its lips
    else if (r < 0.4) {
      this.go({ hr: pick([-1, 1]) * rand(0.1, 0.26), earU: 0.7 }, 0.35);
      this.go({ hr: 0, earU: 0 }, 0.5, rand(1, 2));
    } else if (r < 0.55 && this.posture === 'stand') {
      this.go({ look: 0.1, nk: -0.75, hp: -0.55 }, 0.7);
      this.go({ hp: -0.45, nw: 0.15 }, 0.4, 0.8);
      this.go({ hp: -0.55, nw: -0.1 }, 0.4, 1.3);
      this.go({ look: 1, nk: 0, hp: 0, nw: 0 }, 0.7, 1.9);
      this.idleT += 2;
    } // a sniff at the ground
    else if (r < 0.75) {
      this.go({ wag: 0.42, wagF: 3.6 }, 0.4);
      this.go({ wag: 0.12, wagF: 2.4 }, 0.8, rand(1, 2.2));
    } else if (r < 0.88) {
      this.go({ pant: 0.9 }, 0.5);
      this.go({ pant: 0 }, 0.6, rand(2.5, 4.5));
    } else {
      this.go({ earU: 1, nk: base + 0.12 }, 0.2);
      this.go({ earU: 0, nk: base }, 0.6, 1.4);
    }
  }
}
