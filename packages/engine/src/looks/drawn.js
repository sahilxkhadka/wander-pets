// The drawn dog: the same skeleton, the same tricks and the same choices as the live one, painted flat with a pen outline.
// About two thousand patches and tufts painted by raster.js, so it needs no graphics card and little time.
import * as THREE from 'three';
import { dogOf, lookKey } from '../dogs/own.js';
import { BONES, JAW_OPEN } from '../body/anatomy.js';
import { Rig } from '../body/rig.js';
import { Actor } from '../moves/motion.js';
import { play } from '../moves/tricks.js';
import { Moods } from '../moves/moods.js';
import { PLACES } from '../dogs/places.js';
import { Scenery, copyOf, curtain } from '../scenery.js';
import { Raster, ink } from './raster.js';
import { Calm, upTo } from '../routine.js';

const { min, max, abs, sin, cos, sqrt, hypot, PI, round, floor, exp, atan2 } = Math;
const RAD = PI / 180;
const AIM = 27; // so high above the ground is what the camera looks at, in centimetres
const DEEP = { shadow: 1.25, bodhi: 0.84, rusty: 0.72, tiger: 0.42, toffee: 0.8 };
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const EARS = 0.05;
const SUN = 8;
const SKY = 4;
const TONES = SUN * SKY;
const NEAR = 1e4;
const WHITE = 0xffffffff;
const BORED = 240;
const FPS = { trick: 24, idle: 12, nap: 6 };
const LONG = 12; // milliseconds: a picture that takes longer is painted with fewer points from then on
const FEWER = 0.75;
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const M1 = new THREE.Matrix4();
const film = (c) => {
  const a = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return round(clamp(a <= 0.0031308 ? a * 12.92 : 1.055 * a ** (1 / 2.4) - 0.055) * 255);
}; // the same film curve as the live picture
const CURVE = Float32Array.from({ length: 1025 }, (_, i) => film((i / 1024) ** 2 * 4));
const develop = (c) => CURVE[min(sqrt(c * 0.25) * 1024, 1024) | 0]; // looked up instead of worked out
const css = (r, g, b) => ink(film(r), film(g), film(b));

export class DrawnView {
  /** scene: the element to fill. on: as for the live view. */
  constructor(scene, on, opt = {}) {
    this.kind = 'drawn';
    this.on = on;
    this.test = opt.test || {};
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.set = new Scenery(scene, 'paint', opt.cutout);
    const layer = () => {
      const c = document.createElement('canvas');
      c.className = 'wander-cast';
      this.set.box.append(c);
      return c;
    };
    this.dim = layer().getContext('2d');
    this.dim.canvas.style.opacity = 0.52;
    this.canvas = layer();
    this.r = new Raster(this.canvas);
    this.fine = 1; // less on a computer that takes too long
    this.takes = 0;
    this.set.resized = () => this.fit();
    this.fit();
    this.now = null;
    this.want = null;
    this.mood = 'free';
    this.breath = null;
    this.quietFor = 0;
    this.calm = new Calm();
    this.held = false;
    this.mouse = [0, 0];
    this.look = [0, 0];
    this.camera = new THREE.PerspectiveCamera();
    this.last = performance.now();
    this.pointer();
    if (!this.test.still) this.loop();
  }
  fit(fixed) {
    const { w, h } = this.set;
    if (!w) return;
    const ratio = (this.ratio =
      fixed ||
      this.fine * min((devicePixelRatio || 1) > 1.3 ? 2.5 : 2, max(sqrt(16e5 / (w * h)), 1.25)));
    this.r.resize(round(w * ratio), round(h * ratio));
    this.dim.canvas.width = Math.ceil(w / 4);
    this.dim.canvas.height = Math.ceil(h / 4);
    if (this.now && !this.test.still) this.draw();
  } // painted larger than it is shown, which makes the edges smooth
  sculpt(dog) {
    clearTimeout(this.spare);
    this.worker =
      this.worker ||
      new Worker(new URL('../body/grow-worker.js', import.meta.url), { type: 'module' });
    const job = (this.job = (this.job || 0) + 1);
    const w = this.worker;
    return new Promise((ok, no) => {
      const hear = (e) => {
        if (e.data.job !== job) return;
        w.removeEventListener('message', hear);
        clearTimeout(this.spare);
        this.spare = setTimeout(() => {
          w.terminate();
          this.worker = null;
        }, 15000);
        e.data.error ? no(Error(e.data.error)) : ok(e.data.r);
      };
      w.addEventListener('message', hear);
      w.onerror = (e) => no(Error(e.message || 'the worker stopped'));
      w.postMessage({ dog, sketch: true, job });
    });
  }

  async show(dog) {
    const info = dogOf(dog);
    const key = `${lookKey(dog)}|${info.set}`;
    this.dog = dog;
    if (this.want === key) return this.here === key && this.on.ready(dog);
    this.want = key;
    const slow = setTimeout(() => this.on.busy(`Drawing ${info.name}`), 350);
    try {
      const old = this.now;
      const g = old && old.look === lookKey(dog) ? old.g : await this.sculpt(dog);
      if (this.want !== key) return;
      const up =
        old && (old.info.set !== info.set || old.info.id !== info.id) ? this.curtain() : null;
      await this.set.set(info.set);
      const P = (this.place = PLACES[info.set]);
      this.stand(P);
      const rig = new Rig(g, info);
      rig.follow = () => {};
      rig.stand();
      rig.settle();
      const actor = new Actor(rig, info);
      const d = {
        info,
        g,
        rig,
        actor,
        look: lookKey(dog),
        art: this.colours(g, info, P, DEEP[typeof dog === 'string' ? dog : dog.marks]),
      };
      const lip = (d.lip = V1.set(g.noseAt[0], g.noseAt[1], g.noseAt[2] || 0)
        .sub(rig.rest.head)
        .add(V2.set(-2.2, -2.4, 0).multiplyScalar(g.hs))
        .clone());
      actor.sink = P.sink * 0.35;
      actor.dip = reach(rig, lip);
      actor.turn = (a) => play(actor, 'turnTo', a);
      actor.wish = (n) => {
        if (!this.still.matches) play(actor, n);
      };
      actor.onDone = () => this.done(d);
      this.now = d;
      this.busy = true;
      const big = rig.s;
      const y = this.see(V1.set(0, AIM * (0.4 + (0.6 * big) / 0.93), 0));
      this.set.frame({
        zoom: 1 / ((0.42 + (0.58 * max(big, 0.8)) / 0.93) * (big > 0.95 ? 1.04 : 1)),
        y: y[1],
      });
      if (old) {
        actor.yaw = old.actor.yaw;
        actor.plantAll();
      }
      for (let i = 0; i < 30; i++) this.tick(1 / 30);
      this.busy = false;
      this.draw();
      if (up) up.rise();
      this.here = key;
      this.on.ready(this.dog);
      this.feel(this.mood, true);
      if (this.mood === 'free' && !this.test.quiet && !old) this.play('wag');
    } catch (e) {
      this.want = null;
      console.error('Wander Pets:', e);
      this.on.fail(this.now ? 'dog' : 'start');
    } finally {
      clearTimeout(slow);
      this.on.busy(null);
    }
  }
  stand(P) {
    const { az, el, dist } = P.cam;
    const a = az * RAD;
    const e = el * RAD;
    const c = this.camera;
    c.position.set(cos(a) * cos(e) * dist, AIM + sin(e) * dist, sin(a) * cos(e) * dist);
    c.lookAt(0, AIM, 0);
    c.updateMatrixWorld();
    const s = P.el * RAD;
    const b = P.az * RAD;
    this.sun = [cos(s) * cos(b), sin(s), cos(s) * sin(b)];
  }
  see(v) {
    const c = v.applyMatrix4(this.camera.matrixWorldInverse);
    return [c.x / -c.z, c.y / -c.z, -c.z];
  }

  // ---- paint: every patch gets its colours for five strengths of sun and three of sky, mixed when first needed
  colours(g, info, P, deep = 0.8) {
    const n = g.quads.length / 4;
    const q = g.quads;
    const sh = P.shade;
    const up = sin(P.el * RAD);
    const full = P.sun.map((v) => ((v * P.power) / PI) * (P.box ? 0.62 : 0.92));
    const S = full.map((v) => v * deep);
    const A = full.map(
      (v, i) => (max((v * up * sh[i]) / (1 - sh[i]), 0.2) * (P.box ? 0.5 : 1.35) + 0.06) * deep,
    );
    const rnd = (k) => {
      const x = sin(k * 91.17) * 43758.5;
      return x - Math.floor(x);
    };
    const light = Array.from({ length: TONES }, (_, t) => {
      const s = Math.floor(t / SKY) / (SUN - 1);
      const k = 0.7 + 0.2 * (t % SKY);
      return [0, 1, 2].map((i) => A[i] * k + S[i] * s);
    });
    const pot = (base) => ({
      base,
      list: new Uint32Array((base.length / 3) * TONES),
      get(i, t) {
        return (this.list[i * TONES + t] ||= css(
          ...[0, 1, 2].map((k) => base[i * 3 + k] * light[t][k]),
        ));
      },
    });
    const base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = 0.97 + rnd(i) * 0.06;
      for (let k = 0; k < 3; k++) {
        base[i * 3 + k] = ((g.col[q[i * 4] * 3 + k] * 3 + g.col[q[i * 4 + 2] * 3 + k]) / 4) * v;
      }
    }
    // the pen follows every edge between a patch that faces us and one that does not
    const pairs = new Map();
    const edge = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        const a = q[i * 4 + k];
        const b = q[i * 4 + ((k + 1) % 4)];
        const id = a < b ? a * 65536 + b : b * 65536 + a;
        const o = pairs.get(id);
        if (o === undefined) pairs.set(id, i);
        else edge.push(a, b, o, i);
      }
    }
    const solid = (rgb) => light.map((l) => css(...rgb.map((v, k) => (v * l[k]) / deep)));
    const hexOf = (h) => new THREE.Color(h).toArray();
    const nq = g.nose.quads.length / 4;
    return {
      base,
      amb: A,
      sunny: S,
      tuft: pot(g.tufts.C),
      edges: new Uint32Array(edge),
      nose: solid(info.skin.nose.map((v) => v * 1.15 + 0.004)),
      band: g.band && solid(hexOf(info.collar)),
      iris: css(...hexOf(info.iris[1]).map((v) => v * 0.95 + 0.004)),
      rim: css(...info.skin.rim.map((v) => v * 0.5)),
      pen: new Uint32Array(n),
      tag: solid([0.62, 0.56, 0.45]),
      shadow: `rgb(${P.shade.map((v, i) => round(255 * v ** 1.25 * [0.5, 0.55, 0.7][i])).join()})`,
      tongue: [css(0.95, 0.24, 0.24), css(0.55, 0.1, 0.11)],
      nq,
    };
  }

  // ---- moving
  tick(dt) {
    const d = this.now;
    const a = d.actor;
    const c = this.camera;
    const k = 1 - exp(-dt * 6);
    this.look[0] += (this.mouse[0] - this.look[0]) * k;
    this.look[1] += (this.mouse[1] - this.look[1]) * k;
    a.aim
      .copy(c.position)
      .addScaledVector(V1.setFromMatrixColumn(c.matrixWorld, 0), this.look[0] * 85)
      .addScaledVector(V1.setFromMatrixColumn(c.matrixWorld, 1), this.look[1] * 45);
    a.update(dt);
    if (a.toss && this.toss !== a.toss) {
      this.toss = a.toss;
      this.from = V1.set(0, -0.34, -1)
        .applyQuaternion(c.quaternion)
        .multiplyScalar(90)
        .add(c.position)
        .clone();
    }
    if (a.toss) a.toss.at = min((a.t - a.toss.t0) / a.toss.T, 1);
    const [x] = this.see(
      V1.copy(d.rig.p.spine).lerp(d.rig.p.chest, 0.7).applyMatrix4(d.rig.root.matrixWorld),
    );
    const lead = clamp(((x - (this.wasX ?? x)) / dt) * 0.3, -0.18, 0.18);
    const to = this.set.follow(
      x + (this.lead = (this.lead || 0) + (lead - (this.lead || 0)) * min(dt * 6, 1)),
    );
    this.wasX = x;
    this.pan = (this.pan || 0) + (to - (this.pan || 0)) * (1 - exp(-dt * 8));
    this.up =
      a.v.jy > 0 && !this.still.matches
        ? upTo(
            this.see(V1.copy(d.rig.p.head).applyMatrix4(d.rig.root.matrixWorld))[1] + EARS,
            this.set.above,
          ) * min(a.v.jy / 12, 1)
        : 0; // it leaps, and the camera looks up with it
  }
  go() {
    this.last = performance.now();
    this.loop();
  }
  loop() {
    if (this.holds()) return;
    const a = this.now && this.now.actor;
    const f = !a
      ? 10
      : this.mood === 'rest' && a.name === 'nap' && a.v.blink > 0.4
        ? FPS.nap
        : a.busy && a.name !== 'nap'
          ? FPS.trick
          : FPS.idle;
    this.timer = setTimeout(
      () => {
        if (this.over) return;
        requestAnimationFrame((t) => {
          if (this.over) return;
          const raw = (t - this.last) / 1000;
          this.last = t;
          if (this.now && !this.away) this.step(clamp(raw, 0.001, 0.25));
          this.loop();
        });
      },
      1000 / f - 6,
    );
  }
  step(dt) {
    const a = this.now.actor;
    let left = dt;
    while (left > 0.0005) {
      const h = min(left, 0.034);
      this.tick(h);
      left -= h;
    }
    const start = performance.now();
    this.draw();
    this.adapt(performance.now() - start);
    if (this.mood === 'free' && !a.busy) {
      this.quietFor += dt;
      if (this.quietFor > BORED) {
        this.quietFor = 0;
        play(a, 'nap');
      }
    }
  }

  /** Paints with fewer points when that takes too long. ms: how long the last picture took. */
  adapt(ms) {
    this.takes += (ms - this.takes) * 0.1;
    if (this.takes < LONG || this.ratio * FEWER < 1) return;
    this.takes = 0;
    this.fine *= FEWER;
    this.fit();
  }

  // ---- drawing
  /** Work out where every point is: bones first, then the skin on its bones, then the picture. */
  skin(k, P, N) {
    const B = this.bones;
    const { pos, nor, si, sw, n } = k;
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const w = i * 4;
      const x = pos[p];
      const y = pos[p + 1];
      const z = pos[p + 2];
      let X = 0;
      let Y = 0;
      let Z = 0;
      let T = 0;
      for (let k = 0; k < 3; k++) {
        const f = sw[w + k];
        if (f < 8) break;
        const b = si[w + k] * 12;
        T += f;
        X += f * (B[b] * x + B[b + 1] * y + B[b + 2] * z + B[b + 3]);
        Y += f * (B[b + 4] * x + B[b + 5] * y + B[b + 6] * z + B[b + 7]);
        Z += f * (B[b + 8] * x + B[b + 9] * y + B[b + 10] * z + B[b + 11]);
      }
      P[p] = X / T;
      P[p + 1] = Y / T;
      P[p + 2] = Z / T;
      const b = si[w] * 12;
      const u = nor[p];
      const v = nor[p + 1];
      const q = nor[p + 2];
      N[p] = B[b] * u + B[b + 1] * v + B[b + 2] * q;
      N[p + 1] = B[b + 4] * u + B[b + 5] * v + B[b + 6] * q;
      N[p + 2] = B[b + 8] * u + B[b + 9] * v + B[b + 10] * q;
    }
  }
  carry(list, bone, out) {
    const B = this.bones;
    const b = BONES.indexOf(bone) * 12;
    const r = this.now.rig.rest[bone];
    void r;
    for (let p = 0; p < list.length; p += 3) {
      const x = list[p];
      const y = list[p + 1];
      const z = list[p + 2];
      out[p] = B[b] * x + B[b + 1] * y + B[b + 2] * z + B[b + 3];
      out[p + 1] = B[b + 4] * x + B[b + 5] * y + B[b + 6] * z + B[b + 7];
      out[p + 2] = B[b + 8] * x + B[b + 9] * y + B[b + 10] * z + B[b + 11];
    }
  }
  pose() {
    // bone matrices straight into the camera's own space
    const { rig, g } = this.now;
    const B = (this.bones = this.bones || new Float32Array(BONES.length * 12));
    const C = M1.multiplyMatrices(this.camera.matrixWorldInverse, rig.root.matrixWorld).elements;
    const breath = this.breath === null ? this.now.actor.breathing * 0.35 : this.breath * 0.3;
    void g;
    BONES.forEach((name, i) => {
      const q = rig.q[name];
      const p = rig.p[name];
      const r = rig.rest[name];
      const { x, y, z, w } = q;
      const k = name === 'chest' || name === 'spine' ? 1 + breath * 0.028 : 1;
      const R = [
        1 - 2 * (y * y + z * z),
        2 * (x * y - z * w),
        2 * (x * z + y * w),
        2 * (x * y + z * w),
        1 - 2 * (x * x + z * z),
        2 * (y * z - x * w),
        2 * (x * z - y * w),
        2 * (y * z + x * w),
        1 - 2 * (x * x + y * y),
      ].map((v) => v * k);
      const T = [
        p.x - (R[0] * r.x + R[1] * r.y + R[2] * r.z),
        p.y - (R[3] * r.x + R[4] * r.y + R[5] * r.z),
        p.z - (R[6] * r.x + R[7] * r.y + R[8] * r.z),
      ];
      const o = i * 12;
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) {
          B[o + a * 4 + b] = C[a] * R[b] + C[4 + a] * R[3 + b] + C[8 + a] * R[6 + b];
        }
        B[o + a * 4 + 3] = C[a] * T[0] + C[4 + a] * T[1] + C[8 + a] * T[2] + C[12 + a];
      }
    });
  }
  draw() {
    if (!this.now || this.busy || !this.set.w) return;
    this.set.move(this.pan || 0, undefined, this.up || 0);
    const { g, art } = this.now;
    const k = this.ratio;
    const U = this.set.unit * k;
    const ox = (this.set.cx - this.set.pan * this.set.unit) * k;
    const oy = this.set.cy * k;
    const R = this.r;
    const n = g.skin.n;
    this.pose();
    const P = (this.P = this.P && this.P.length === n * 3 ? this.P : new Float32Array(n * 3));
    const S = (this.S = this.S && this.S.length === n * 2 ? this.S : new Float32Array(n * 2));
    const N = (this.N = this.N && this.N.length === n * 3 ? this.N : new Float32Array(n * 3));
    this.skin(g.skin, P, N);
    for (let i = 0; i < n; i++) {
      const z = -P[i * 3 + 2];
      S[i * 2] = ox + (P[i * 3] / z) * U;
      S[i * 2 + 1] = oy - (P[i * 3 + 1] / z) * U;
    }
    const m = this.camera.matrixWorldInverse.elements;
    const turn = (v) => [
      m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
      m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
      m[2] * v[0] + m[6] * v[1] + m[10] * v[2],
    ];
    const [a0, a1, a2] = turn(this.sun);
    const [u0, u1, u2] = turn([0, 1, 0]);
    R.clear();
    this.shade();
    const tone = (x, y, z) => {
      const l = 1 / (sqrt(x * x + y * y + z * z) || 1);
      const s = (x * a0 + y * a1 + z * a2) * l * 1.05 + 0.1;
      const u = (x * u0 + y * u1 + z * u2) * l;
      return (
        round((s < 0 ? 0 : s > 1 ? 1 : s) * (SUN - 1)) * SKY +
        min(floor(((u + 1) * SKY) / 2), SKY - 1)
      );
    };
    // the light on every point, then the patches that face us
    const V = (this.V = this.V && this.V.length === n * 3 ? this.V : new Float32Array(n * 3));
    const { amb: Am, sunny: Su } = art;
    const q = (this.q = this.q || new Float32Array(12));
    for (let i = 0; i < n * 3; i += 3) {
      const x = N[i];
      const y = N[i + 1];
      const z = N[i + 2];
      const l = 1 / (sqrt(x * x + y * y + z * z) || 1);
      const s = clamp((x * a0 + y * a1 + z * a2) * l * 1.05 + 0.1);
      const u = 0.7 + 0.3 * ((x * u0 + y * u1 + z * u2) * l + 1);
      for (let k = 0; k < 3; k++) V[i + k] = develop(g.col[i + k] * (Am[k] * u + Su[k] * s));
    }
    const Q = g.quads;
    const nq = Q.length / 4;
    const face = (this.face =
      this.face && this.face.length === nq ? this.face : new Uint8Array(nq));
    const p = R.p;
    for (let i = 0; i < nq; i++) {
      const a = Q[i * 4];
      const b = Q[i * 4 + 1];
      const e = Q[i * 4 + 2];
      const d = Q[i * 4 + 3];
      const ax = S[a * 2];
      const ay = S[a * 2 + 1];
      const bx = S[b * 2];
      const by = S[b * 2 + 1];
      const ex = S[e * 2];
      const ey = S[e * 2 + 1];
      const dx = S[d * 2];
      const dy = S[d * 2 + 1];
      if ((ex - ax) * (dy - by) - (ey - ay) * (dx - bx) >= 0) {
        face[i] = 0;
        continue;
      }
      face[i] = 1;
      const A = a * 3;
      const B = b * 3;
      const E = e * 3;
      const D = d * 3;
      p[0] = ax;
      p[1] = ay;
      p[2] = bx;
      p[3] = by;
      p[4] = ex;
      p[5] = ey;
      p[6] = dx;
      p[7] = dy;
      for (let k = 0; k < 3; k++) {
        q[k] = V[A + k];
        q[k + 3] = V[B + k];
        q[k + 6] = V[E + k];
        q[k + 9] = V[D + k];
      }
      R.blend(q, NEAR + (P[A + 2] + P[B + 2] + P[E + 2] + P[D + 2]) / 4);
    }
    // pen lines
    const E = art.edges;
    for (let i = 0; i < E.length; i += 4) {
      const f = face[E[i + 2]];
      if (f === face[E[i + 3]]) continue;
      const a = E[i];
      const b = E[i + 1];
      const q = f ? E[i + 2] : E[i + 3];
      R.line(
        S[a * 2],
        S[a * 2 + 1],
        S[b * 2],
        S[b * 2 + 1],
        1.7 * k,
        (art.pen[q] ||= css(...[0, 1, 2].map((k) => art.base[q * 3 + k] * 0.3 + 0.004))),
        NEAR + (P[a * 3 + 2] + P[b * 3 + 2]) / 2 + 0.25,
      );
    }
    this.tufts(tone, U, ox, oy);
    this.head(U, ox, oy, tone);
    this.things(U, ox, oy);
    R.show();
  }
  tufts(tone, U, ox, oy) {
    // locks of fur, each a bent leaf
    const { g, art } = this.now;
    const T = g.tufts;
    const { si, sw } = g.skin;
    const B = this.bones;
    const R = this.r;
    const q = R.p;
    const M = (this.M = this.M || new Float32Array(12));
    for (let i = 0; i < T.n; i++) {
      const v = T.at[i] * 4;
      const b = si[v] * 12;
      const f = sw[v] / 255;
      const b2 = si[v + 1] * 12;
      const p = i * 3;
      for (let k = 8; k < 12; k++) M[k] = B[b + k] * f + B[b2 + k] * (1 - f);
      const n0 = T.N[p];
      const n1 = T.N[p + 1];
      const n2 = T.N[p + 2];
      const nz = M[8] * n0 + M[9] * n1 + M[10] * n2;
      if (nz < -0.12) continue;
      for (let k = 0; k < 8; k++) M[k] = B[b + k] * f + B[b2 + k] * (1 - f);
      const x = T.P[p];
      const y = T.P[p + 1];
      const z = T.P[p + 2];
      const f0 = T.F[p];
      const f1 = T.F[p + 1];
      const f2 = T.F[p + 2];
      const nx = M[0] * n0 + M[1] * n1 + M[2] * n2;
      const ny = M[4] * n0 + M[5] * n1 + M[6] * n2;
      const L = T.L[i] * 0.8;
      const w = clamp(0.5 + L * 0.13, 0.6, 1.5);
      const X = M[0] * x + M[1] * y + M[2] * z + M[3];
      const Y = M[4] * x + M[5] * y + M[6] * z + M[7];
      const Z = M[8] * x + M[9] * y + M[10] * z + M[11];
      const lift = 0.16;
      const ex = X + (M[0] * f0 + M[1] * f1 + M[2] * f2 + nx * lift) * L;
      const ey = Y + (M[4] * f0 + M[5] * f1 + M[6] * f2 + ny * lift) * L - L * 0.06;
      const ez = Z + (M[8] * f0 + M[9] * f1 + M[10] * f2 + nz * lift) * L;
      const sx = ox - (X / Z) * U;
      const sy = oy + (Y / Z) * U;
      const tx = ox - (ex / ez) * U;
      const ty = oy + (ey / ez) * U;
      const dx = tx - sx;
      const dy = ty - sy;
      const h = (((w * U) / -Z) * 0.5) / (sqrt(dx * dx + dy * dy) || 1);
      const px = -dy * h;
      const py = dx * h;
      q[0] = sx + px;
      q[1] = sy + py;
      q[2] = sx + dx * 0.525 + px * 0.8;
      q[3] = sy + dy * 0.5 + py * 0.8;
      q[4] = tx;
      q[5] = ty;
      q[6] = sx + dx * 0.5 - px * 0.7;
      q[7] = sy + dy * 0.525 - py * 0.7;
      q[8] = sx - px;
      q[9] = sy - py;
      R.fill(5, art.tuft.get(i, tone(nx, ny, nz)), NEAR + (Z + ez) / 2 + 0.5);
    }
  }
  /** Nose, eyes, tongue and collar. */
  head(U, ox, oy, tone) {
    const { g, art, rig, info } = this.now;
    const R = this.r;
    const C = rig.C;
    const hs = g.hs;
    const k = this.ratio;
    const buf = (k, n) =>
      this[k] && this[k].length === n ? this[k] : (this[k] = new Float32Array(n));
    const one = (x, y, z, bone) => {
      const o = [0, 0, 0];
      this.carry([x, y, z], bone, o);
      return o;
    };
    const at = (v) => [ox - (v[0] / v[2]) * U, oy + (v[1] / v[2]) * U];
    const mesh = (src, bone, name, quads, colours, lift) => {
      const P = buf(name, src.length);
      const S = buf(name + '2', (src.length / 3) * 2);
      const p = R.p;
      this.carry(src, bone, P);
      for (let i = 0; i < P.length / 3; i++) {
        S[i * 2] = ox - (P[i * 3] / P[i * 3 + 2]) * U;
        S[i * 2 + 1] = oy + (P[i * 3 + 1] / P[i * 3 + 2]) * U;
      }
      for (let i = 0; i < quads.length; i += 4) {
        const [a, b, e, d] = [quads[i], quads[i + 1], quads[i + 2], quads[i + 3]];
        if (
          (S[e * 2] - S[a * 2]) * (S[d * 2 + 1] - S[b * 2 + 1]) -
            (S[e * 2 + 1] - S[a * 2 + 1]) * (S[d * 2] - S[b * 2]) >=
          0
        ) {
          continue;
        }
        const ux = P[e * 3] - P[a * 3];
        const uy = P[e * 3 + 1] - P[a * 3 + 1];
        const uz = P[e * 3 + 2] - P[a * 3 + 2];
        const vx = P[d * 3] - P[b * 3];
        const vy = P[d * 3 + 1] - P[b * 3 + 1];
        const vz = P[d * 3 + 2] - P[b * 3 + 2];
        [a, b, e, d].forEach((v, i) => {
          p[i * 2] = S[v * 2];
          p[i * 2 + 1] = S[v * 2 + 1];
        });
        R.fill(
          4,
          colours[tone(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)],
          NEAR + (P[a * 3 + 2] + P[b * 3 + 2] + P[e * 3 + 2] + P[d * 3 + 2]) / 4 + lift,
        );
      }
    };
    {
      const W = (this.now.noseW =
        this.now.noseW || Float32Array.from(g.nose.pos, (v, i) => v * g.noseS + g.noseAt[i % 3]));
      mesh(W, 'head', 'nP', g.nose.quads, art.nose, 0.5);
      const hi = one(
        g.noseAt[0] + 0.75 * g.noseS,
        g.noseAt[1] + 0.8 * g.noseS,
        0.3 * g.noseS,
        'head',
      );
      if (hi[2] > one(g.noseAt[0] - g.noseS, g.noseAt[1], 0, 'head')[2]) {
        const s = (g.noseS * U) / -hi[2];
        R.oval(...at(hi), 0.4 * s, 0.2 * s, -0.2, WHITE, NEAR + hi[2] + 1.2, 0.5);
      }
    }
    if (g.band) {
      mesh(g.band.pos, 'neck2', 'bP', g.band.quads, art.band, 3.4);
      const t = one(g.band.tag[0] + 0.4, g.band.tag[1] - 1.6, g.band.tag[2], 'neck2');
      const [x, y] = at(t);
      const r = (1.25 * U) / -t[2];
      const z = NEAR + t[2] + 4;
      R.oval(x, y, r + 0.5 * k, r + 0.5 * k, 0, ink(40, 30, 15), z);
      R.oval(x, y, r - 0.5 * k, r - 0.5 * k, 0, art.tag[tone(0, 0.2, 1)], z);
    }
    const open = clamp(1 - max(C.blink, 0)) * (1 - C.squint * 0.45) * (1 - (info.lids || 0) * 0.35);
    for (const E of g.eyes) {
      const o = one(...E.c, 'head');
      const t = one(E.c[0] + E.f[0], E.c[1] + E.f[1], E.c[2] + E.f[2], 'head');
      const a = one(E.c[0] + E.a[0], E.c[1] + E.a[1], E.c[2] + E.a[2], 'head');
      const F = t.map((v, k) => v - o[k]);
      if (-(F[0] * o[0] + F[1] * o[1] + F[2] * o[2]) / hypot(...o) < 0.12) continue;
      const r = (g.R * U) / -o[2];
      const f = o.map((v, k) => v + F[k] * g.R * 0.8);
      const [x, y] = at(f);
      const ang = atan2(-(a[1] - o[1]), a[0] - o[0]);
      const wide = clamp(hypot(a[0] - o[0], a[1] - o[1]), 0.3, 1);
      const turn = abs(ang) > PI / 2 ? ang + PI : ang;
      const c = cos(turn);
      const s = sin(turn);
      const to = (u, v) => [x + u * c - v * s, y + u * s + v * c];
      const z = NEAR + f[2] + 1.4;
      if (open < 0.2) {
        R.curve(
          ...to(-r * wide * 1.02, -r * 0.05),
          ...to(0, r * 0.62),
          ...to(r * wide * 1.02, -r * 0.05),
          max(1.6 * k, r * 0.34),
          art.rim,
          z,
        );
        continue;
      }
      R.oval(x, y, r * wide * 1.24, r * (0.34 + 0.74 * open), turn, art.rim, z);
      R.oval(x, y, r * wide * 0.98, r * (0.1 + 0.76 * open), turn, art.iris, z);
      R.hold();
      const gx = sin(C.ex) * r * 0.8;
      const gy = -sin(C.ey) * r * 0.8;
      R.oval(...to(gx, gy), r * 0.62, r * 0.62, 0, ink(11, 7, 5), z, 1, true);
      const b = max(r * 0.2, 0.7 * k);
      R.oval(...to(gx + r * 0.24, gy - r * 0.3), b, b, 0, WHITE, z, 0.95, true);
    }
    if (C.tong > 0.06) {
      // lying in the mouth, over the lip, hanging out
      const jaw = (x, y) => {
        const s = x < 11.6 ? x : 11.6 + (x - 11.6) * g.muzLen;
        const dx = s - g.hinge[0];
        const dy = y - g.hinge[1];
        const a = cos(-JAW_OPEN);
        const b = sin(-JAW_OPEN);
        return [
          g.O[0] + (g.hinge[0] + dx * a - dy * b) * hs,
          g.O[1] + (g.hinge[1] + dx * b + dy * a) * hs,
          0,
        ];
      };
      const k = clamp(C.tong);
      const I = [
        [12, -1.9],
        [14.6, -1.75],
        [16.4, -1.62],
        [17, -1.58],
      ];
      const H = [
        [13, -1.6],
        [16.6, -1.2],
        [19.6, -2.2],
        [20.3, -5.3],
      ];
      const pts = I.map((p, i) =>
        one(...jaw(lerp(p[0], H[i][0], k), lerp(p[1], H[i][1], k)), 'jaw'),
      );
      const w = (1.05 * hs * g.muzW * 2 * U) / -pts[2][2];
      const z = NEAR + max(pts[1][2], pts[2][2]) + 1.5;
      const s = pts.map(at);
      for (const [col, f] of [
        [art.tongue[1], 1.22],
        [art.tongue[0], 1],
      ]) {
        R.curve(...s[1], ...s[2], ...s[3], w * f, col, z);
      }
    }
  }
  things(U, ox, oy) {
    // the biscuit and the bowl
    const { actor: a, rig } = this.now;
    const R = this.r;
    if (a.toss && this.from) {
      const s = a.toss.at || 0;
      const mouth = V2.copy(this.now.lip)
        .applyQuaternion(rig.q.head)
        .add(rig.p.head)
        .applyMatrix4(rig.root.matrixWorld);
      const v = V1.copy(this.from).lerp(mouth, s);
      v.y += 60 * s * (1 - s);
      const [x, y, z] = this.see(v);
      const r = (1.5 * U) / z;
      const c = cos(s * 7);
      const d = sin(s * 7);
      const X = ox + x * U;
      const Y = oy - y * U;
      const Z = NEAR + 500;
      for (const [col, f, t] of [
        [ink(122, 74, 28), 1.18, 1.35],
        [ink(201, 138, 69), 1, 1],
      ]) {
        R.line(X - r * c, Y - r * d, X + r * c, Y + r * d, r * t, col, Z);
        for (const [px, py] of [
          [-1.25, -0.5],
          [-1.25, 0.5],
          [1.25, -0.5],
          [1.25, 0.5],
        ]) {
          R.oval(
            X + (px * c - py * d) * r,
            Y + (px * d + py * c) * r,
            r * 0.62 * f,
            r * 0.62 * f,
            0,
            col,
            Z,
          );
        }
      }
    }
    if (a.bowl > 0) {
      const [x, y, z] = this.see(V1.set(a.x + cos(a.yaw) * a.dip.x, 0, a.z - sin(a.yaw) * a.dip.x));
      const e = a.bowl * a.bowl * (3 - 2 * a.bowl);
      const r = (9.6 * (0.75 + 0.25 * a.s) * e * U) / z;
      const X = ox + x * U;
      const Y = oy - y * U;
      const Z = NEAR - z - 2;
      const h = r * 0.46;
      const f = 0.17;
      const steel = ink(140, 148, 155);
      R.oval(X, Y, r, r * f, 0, steel, Z);
      R.shape([X - r, Y, X - r * 0.86, Y - h, X + r * 0.86, Y - h, X + r, Y], steel, Z);
      R.oval(X, Y - h, r * 0.9, r * f, 0, ink(201, 208, 214), Z);
      R.oval(X, Y - h * 0.94, r * 0.78, r * f * 0.78, 0, ink(92, 130, 150), Z);
    }
  }
  shade() {
    // the shadow: the body's thick parts laid flat on the ground, on a small canvas that is shown four times as large, so its edge is soft
    const d = this.dim;
    const { rig, art } = this.now;
    const k = 1 / 4;
    const U = this.set.unit * k;
    const ox = (this.set.cx - this.set.pan * this.set.unit) * k;
    const oy = this.set.cy * k;
    const s = rig.s;
    const M = rig.root.matrixWorld;
    const S = this.sun;
    const foot = (b) => {
      const v = V1.copy(rig.p[b]).applyMatrix4(M);
      const t = max(v.y, 0) / S[1];
      const [x, y, z] = this.see(v.set(v.x - S[0] * t, 0, v.z - S[2] * t));
      return [ox + x * U, oy - y * U, z];
    };
    d.clearRect(0, 0, d.canvas.width, d.canvas.height);
    d.lineCap = d.lineJoin = 'round';
    d.strokeStyle = art.shadow;
    d.filter = 'blur(1.1px)';
    const line = (list, r) => {
      const p = list.map(foot);
      d.lineWidth = max((r * 2 * s * U) / p[0][2], 0.8);
      d.beginPath();
      d.moveTo(p[0][0], p[0][1]);
      for (const q of p.slice(1)) d.lineTo(q[0], q[1]);
      d.stroke();
    };
    line(['pelvis', 'spine', 'chest'], 6.6);
    line(['chest', 'neck2', 'head'], 4.4);
    line(['head', 'head'], 4.6);
    line(['tail0', 'tail2', 'tail4'], 1.8);
    for (const S of ['R', 'L']) {
      line([`fUp${S}`, `fLow${S}`, `fMeta${S}`, `fPaw${S}`], 1.9);
      line([`hUp${S}`, `hLow${S}`, `hMeta${S}`, `hPaw${S}`], 2.1);
    }
  }

  // ---- pictures to keep, and the pointer
  layers(g, s, x, y) {
    const { w, h } = this.set;
    this.set.paper(g, s, x, y);
    g.setTransform(s, 0, 0, s, -x * s, -y * s);
    g.imageSmoothingQuality = 'high';
    g.globalAlpha = 0.52;
    g.drawImage(this.dim.canvas, 0, 0, this.dim.canvas.width * 4, this.dim.canvas.height * 4);
    g.globalAlpha = 1;
    g.drawImage(this.canvas, 0, 0, w, h);
  }
  portrait(px = 128) {
    // the face, on the colours of its place
    const { rig } = this.now;
    const o = document.createElement('canvas');
    const [x, y, z] = this.see(V1.copy(rig.p.head).applyMatrix4(rig.root.matrixWorld));
    const U = this.set.unit;
    const r = (17 * rig.s ** 0.7 * U) / z;
    o.width = o.height = px;
    this.draw();
    this.layers(
      o.getContext('2d'),
      px / (2 * r),
      this.set.cx + (x - this.set.pan) * U - r,
      this.set.cy - y * U - r,
    );
    return o.toDataURL('image/png');
  }
  photo() {
    const { w, h } = this.set;
    const o = document.createElement('canvas');
    const k = 3;
    o.width = round(w * k);
    o.height = round(h * k);
    this.fit(4.5);
    this.draw();
    this.layers(o.getContext('2d'), k, 0, 0);
    this.fit();
    this.draw();
    return new Promise((ok) => o.toBlob(ok, 'image/png'));
  }
  pointer() {
    const b = this.set.box;
    const at = (e) => {
      const r = b.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    b.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const [x, y] = at(e);
      this.mouse = [(x / this.set.w) * 2 - 1, 1 - (y / this.set.h) * 2];
    });
    b.addEventListener('pointerleave', () => {
      this.mouse = [0, 0];
    });
    b.addEventListener('click', (e) => {
      if (!this.now) return;
      const [x, y] = at(e);
      const { S, ratio: k } = this;
      let hit = false;
      for (let i = 0; S && i < S.length; i += 2) {
        if (hypot(S[i] / k - x, S[i + 1] / k - y) < 9) {
          hit = true;
          break;
        }
      }
      if (hit) this.play('pet');
    });
  }
  curtain() {
    if (!this.now) return null;
    const { set } = this;
    if (set.cutout) return curtain(set.scene, (g, k, x) => this.layers(g, k, x, 0));
    return set.curtain((sheet) => {
      for (const { canvas } of [this.dim, this]) {
        const copy = copyOf(canvas);
        copy.className = 'wander-cast';
        copy.style.opacity = canvas.style.opacity;
        sheet.append(copy);
      }
    });
  }
  setQuality() {
    return false;
  }
  remove() {
    this.over = true;
    clearTimeout(this.timer);
    clearTimeout(this.spare);
    if (this.worker) this.worker.terminate();
    this.set.remove();
  }
}
Object.defineProperties(DrawnView.prototype, Object.getOwnPropertyDescriptors(Moods));

function reach(rig, lip) {
  // how far this dog lowers its neck to reach a bowl, and how far in front of it the bowl stands
  const C = rig.C;
  const was = { ...C };
  const at = new THREE.Vector3();
  let nk = -1.1;
  Object.assign(C, { px: 2, py: -5, cp: -0.25, hp: -0.78 });
  for (; nk > -2.2; nk -= 0.08) {
    C.nk = nk;
    rig.solve(0);
    at.copy(lip).applyQuaternion(rig.q.head).add(rig.p.head);
    if (at.y < 6.4 * rig.s) break;
  }
  Object.assign(C, was);
  rig.solve(0);
  return { nk, x: at.x - -9 * rig.s };
}
