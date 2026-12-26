// The live dog: grows it, puts it in its place, runs the picture and lets it do tricks.
// Knows nothing about timers or lists; the panel tells it which dog, which mood and which trick.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { dogOf, lookKey } from '../dogs/own.js';
import { Rig } from '../body/rig.js';
import { dressDog, U } from '../live/fur.js';
import { Actor } from '../moves/motion.js';
import { play } from '../moves/tricks.js';
import { Moods } from '../moves/moods.js';
import { Stage, PLACES } from '../live/places.js';
import { dressStage } from '../live/weather.js';
import { Props } from '../live/props.js';
import { keep, fetchKept } from '../shelf.js';
import { curtain } from '../scenery.js';
import { Calm } from '../routine.js';

const { min, max, atan, tan, exp, PI, hypot } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// How much to draw. "auto" starts high and steps down by itself when the computer cannot keep up.
const LEVELS = [
  { hair: 1, dpr: 2, shade: 0.22, grass: 1 },
  { hair: 0.72, dpr: 1.5, shade: 0.16, grass: 0.7 },
  { hair: 0.5, dpr: 1.25, shade: 0.1, grass: 0.45 },
  { hair: 0.34, dpr: 1, shade: 0, grass: 0.25 },
];
const PLANS = {
  auto: { hairs: 100000, level: 0, fps: 60, idle: 24 },
  light: { hairs: 60000, level: 3, fps: 30, idle: 20 },
  full: { hairs: 200000, level: 0, fps: 60, idle: 60 },
};
const NAP_FPS = 12;
const GRASS = 14000;
const CRAWLS = 0.12; // seconds from one picture to the next: that is no movement any more
const BORED = 240; // after four quiet minutes the dog lies down and the picture slows

export class DogView {
  /** on: { busy(text|null), ready(dog), trick(name|null), fail(text), slow() when this computer cannot keep up } */
  constructor(canvas, on, opt = {}) {
    this.kind = 'live';
    this.canvas = canvas;
    this.on = on;
    this.test = opt.test || {};
    this.plan = PLANS[opt.quality] || PLANS.auto;
    this.level = this.plan.level;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: !!opt.cutout,
      powerPreference: 'low-power',
    }));
    r.toneMapping = THREE.CustomToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 6, 9000);
    this.stage = new Stage(r, this.scene);
    if (opt.cutout) this.stage.matte();
    this.props = new Props(this.scene);
    dressStage(this.stage, { grass: GRASS });
    this.orbit = new OrbitControls(this.camera, canvas);
    Object.assign(this.orbit, {
      enablePan: false,
      enableDamping: true,
      dampingFactor: 0.07,
      rotateSpeed: 0.55,
      zoomSpeed: 0.7,
      minDistance: 95,
      maxDistance: 420,
      minPolarAngle: 0.55,
      maxPolarAngle: PI / 2 - 0.035,
    });
    this.kennel = new Map();
    this.now = null;
    this.want = null;
    this.mood = 'free';
    this.breath = null;
    this.quietFor = 0;
    this.calm = new Calm();
    this.held = false;
    this.focus = new THREE.Vector3(0, 30, 0);
    this.aim = new THREE.Vector3();
    this.mouse = new THREE.Vector2();
    this.look = new THREE.Vector2();
    this.chase = 2.2;
    this.last = 0;
    this.slow = 0;
    this.seen = 0;
    this.crawled = 0;
    this.pointer();
    this.size();
    this.watch = new ResizeObserver(() => this.size());
    this.watch.observe(canvas.parentElement);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.over) return;
      this.lost = true;
      on.fail('lost');
    });
    if (!this.test.still) requestAnimationFrame((t) => this.frame(t));
  }

  // ---- growing a dog takes a few seconds of work, so it happens in a worker and the result is kept
  async grow(dog, rough) {
    const count = rough > 1 ? 45000 : this.test.hair || this.plan.hairs;
    const key = `${lookKey(dog)}|${count}|${rough}`;
    if (rough === 1) {
      const kept = await fetchKept(key);
      if (kept) return { ...kept, key };
    }
    const r = await this.sculpt({ dog, count, thick: 1, rough });
    r.count = count;
    if (rough === 1) keep(key, r);
    return { ...r, key };
  }
  sculpt(order) {
    if (this.worker && this.jobRunning) {
      this.worker.terminate();
      this.worker = null;
      this.jobRunning.no(Object.assign(Error('superseded'), { old: true }));
    } // only the newest wish counts
    this.worker =
      this.worker ||
      new Worker(new URL('../body/grow-worker.js', import.meta.url), { type: 'module' });
    const job = (this.job = (this.job || 0) + 1);
    const w = this.worker;
    return new Promise((ok, no) => {
      this.jobRunning = { no };
      const end = (f) => (v) => {
        if (this.job === job) this.jobRunning = null;
        f(v);
      };
      w.onmessage = (e) => {
        if (e.data.job === job) e.data.error ? end(no)(Error(e.data.error)) : end(ok)(e.data.r);
      };
      w.onerror = (e) => end(no)(Error(e.message || 'the worker stopped'));
      w.postMessage({ ...order, job });
    });
  }

  /** Show a dog: the id of one of the five, or a dog somebody made. rough > 1 gives a quick look. */
  async show(dog, rough = 1) {
    const info = dogOf(dog);
    const key = `${lookKey(dog)}|${this.plan.hairs}|${rough}|${info.set}`;
    if (this.want === key) return;
    this.want = key;
    const first = !this.now;
    this.on.busy(rough > 1 ? `Changing ${info.name}` : `Calling ${info.name}`);
    try {
      let d = this.kennel.get(key);
      const [grown] = await Promise.all([
        d ? null : this.grow(dog, rough),
        this.stage.load(info.set),
      ]);
      if (this.want !== key) return;
      if (!d) {
        d = this.raise(grown, info);
        d.key = key;
        this.kennel.set(key, d);
      }
      d.info = info;
      const old = this.now;
      const P = await this.stage.show(info.set);
      if (this.want !== key) return;
      if (!old) {
        // the graphics card gets ready for fur and place, and the page goes on meanwhile
        d.show(true);
        await this.renderer.compileAsync(this.scene, this.camera);
        if (this.want !== key) return;
      }
      if (old) old.show(false);
      this.now = d;
      d.show(true);
      d.used = Date.now();
      const same = old && old.place === d.place && rough + old.rough > 2;
      d.rough = rough;
      Object.assign(d.actor, { x: 0, z: 0, yaw: same ? old.actor.yaw : 0 });
      d.actor.plantAll();
      this.quality();
      if (!same) this.frameUp(P);
      this.renderer.toneMappingExposure = P.expose ?? 1;
      for (let i = 0; i < 30; i++) this.tick(1 / 30, true);
      d.rig.settle();
      this.tidy();
      this.on.busy(null);
      this.on.ready(dog);
      this.feel(this.mood, true);
      if (this.mood === 'free' && !this.test.quiet) this.play(first ? 'wag' : 'tilt');
      this.draw();
    } catch (e) {
      if (e.old) return;
      this.want = this.now ? this.now.key : null;
      this.on.busy(null);
      console.error('Wander Pets:', e);
      this.on.fail(this.now ? 'dog' : 'start');
    }
  }
  raise(g, info) {
    const rig = new Rig(g, info);
    const look = dressDog(g, rig, info, { segs: 5, furShadow: 0.22 });
    rig.stand();
    rig.settle();
    const dip = this.dip(g, rig);
    const actor = new Actor(rig, info);
    const d = { info, rig, look, actor, place: PLACES[info.set], count: g.count, rough: 1 };
    actor.sink = this.stage.cutout ? 0 : d.place.sink;
    actor.dip = dip;
    actor.turn = (a) => play(actor, 'turnTo', a);
    actor.wish = (n) => {
      if (!this.still.matches) play(actor, n);
    };
    actor.onDone = () => this.done(d);
    d.show = (v) => {
      rig.root.visible = look.group.visible = v;
    };
    d.show(false);
    d.lip = lipOf(g, rig);
    this.scene.add(rig.root, look.group);
    return d;
  }
  dip(g, rig) {
    // how far this dog has to lower its neck to reach a bowl, and how far in front of it the bowl stands
    const C = rig.C;
    const was = { ...C };
    const lip = lipOf(g, rig);
    const at = V1;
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
  tidy() {
    // two dogs at most stay in memory
    const spare = [...this.kennel.values()]
      .filter((d) => d !== this.now)
      .sort((a, b) => b.used - a.used);
    for (const d of spare.slice(1)) this.drop(d);
    for (const d of spare.slice(0, 1)) if (d.rough > 1) this.drop(d);
  }
  drop(d) {
    this.kennel.delete(d.key);
    this.scene.remove(d.rig.root, d.look.group);
    for (const g of [d.rig.root, d.look.group]) {
      g.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (m.material.map) m.material.map.dispose();
          m.material.dispose();
        }
      });
    }
    d.rig.lagTex.dispose();
  }
  frameUp(P) {
    const { az, el, far } = P.cam;
    const big = this.now.rig.s;
    const dist = P.cam.dist * (0.42 + (0.58 * max(big, 0.8)) / 0.93) * (big > 0.95 ? 1.04 : 1);
    const k = this.camera.aspect < 0.8 ? 0.95 : 1;
    const a = (az * PI) / 180;
    const e = (el * PI) / 180;
    const d = min(dist * k, far);
    const f = this.focus.set(0, 27 * (0.4 + (0.6 * big) / 0.93), 0);
    this.orbit.maxDistance = far;
    this.orbit.target.copy(f);
    this.camera.position.set(
      Math.cos(a) * Math.cos(e) * d,
      f.y + Math.sin(e) * d,
      Math.sin(a) * Math.cos(e) * d,
    );
    this.orbit.update();
  }

  // ---- the picture
  tick(dt, quiet) {
    const a = this.now.actor;
    const rig = this.now.rig;
    const cam = this.camera;
    const T = V1;
    const Q = V2;
    this.look.lerp(this.mouse, 1 - exp(-dt * 6));
    this.aim
      .copy(cam.position)
      .addScaledVector(T.setFromMatrixColumn(cam.matrixWorld, 0), this.look.x * 85)
      .addScaledVector(T.setFromMatrixColumn(cam.matrixWorld, 1), this.look.y * 45);
    a.aim.copy(this.aim);
    this.pose(dt);
    this.stage.tick(a, this.still.matches ? 0 : dt);
    this.props.tick(a, this.mouth(V3), cam, dt);
    if (!quiet || a.t < 2) {
      // the camera stands still, turns to follow the dog and steps along half the way
      T.copy(rig.p.spine).lerp(rig.p.chest, 0.7).applyMatrix4(rig.root.matrixWorld);
      Q.set(
        T.x * 0.92 + a.vx * 0.2,
        clamp(T.y * 0.55 + 6 + (rig.p.head.y - 40) * 0.18 + a.v.jy * 0.55, 15, 62),
        T.z * 0.92 + a.vz * 0.2,
      );
      this.chase +=
        ((a.v.jy > 0.5 ? 9 : hypot(a.vx, a.vz) > 25 ? 5 : 2.2) - this.chase) *
        (1 - exp(-dt * (a.v.jy > 0.5 ? 14 : 3)));
      T.copy(this.focus);
      this.focus.lerp(Q, 1 - exp(-dt * this.chase));
      T.subVectors(this.focus, T);
      this.orbit.target.add(T);
      T.x *= 0.55;
      T.z *= 0.55;
      cam.position.add(T);
    }
  }
  /** Move the dog on by dt and dress it accordingly: breath, lids, tongue and eyes. */
  pose(dt) {
    const { actor: a, rig, look: L } = this.now;
    a.update(dt);
    U.time.value = a.t;
    U.breath.value = this.breath === null ? a.breathing * 0.35 : 0.04 + this.breath * 0.3;
    U.floor.value = 0.1 - (a.sink || 0);
    L.lidA.value = rig.lidAngle;
    L.lick(clamp(rig.C.tong, 0, 1));
    L.eyes.forEach((e, i) => e.rotation.set(0, (i ? -1 : 1) * 0.2 + rig.C.ex, rig.C.ey));
  }
  mouth(out) {
    const { rig, lip } = this.now;
    return out
      .copy(lip)
      .applyQuaternion(rig.q.head)
      .add(rig.p.head)
      .applyMatrix4(rig.root.matrixWorld);
  }
  draw() {
    this.orbit.update();
    this.camera.position.y = max(this.camera.position.y, 7);
    this.lights();
    this.renderer.render(this.scene, this.camera);
  }
  lights() {
    const c = this.camera;
    c.updateMatrixWorld();
    U.sunV.value.copy(this.stage.dir).transformDirection(c.matrixWorldInverse);
    U.upV.value.set(0, 1, 0).transformDirection(c.matrixWorldInverse);
  }
  go() {
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }
  frame(t) {
    if (this.over || this.holds()) return;
    requestAnimationFrame((t) => this.frame(t));
    if (!this.now || this.away || this.lost) {
      this.last = t;
      return;
    }
    const a = this.now.actor;
    const asleep = this.mood === 'rest' && a.name === 'nap' && a.v.blink > 0.4;
    const cap = this.drag
      ? 60
      : asleep
        ? NAP_FPS
        : a.busy && a.name !== 'nap'
          ? this.plan.fps
          : this.plan.idle;
    const raw = (t - this.last) / 1000;
    if (raw < 1 / cap - 0.004) return;
    this.last = t;
    let left = clamp(raw, 0.001, 0.25);
    while (left > 0.0005) {
      const dt = min(left, 0.034);
      this.tick(dt);
      left -= dt;
    }
    this.draw();
    if (this.mood === 'free' && !a.busy) {
      this.quietFor += raw;
      if (this.quietFor > BORED) {
        this.quietFor = 0;
        play(a, 'nap');
      }
    }
    if (this.plan === PLANS.auto) this.adapt(raw, cap);
  }
  /** Draws less when the computer cannot keep up. raw: seconds since the last picture; cap: how many a second there should
   * be. */
  adapt(raw, cap) {
    const last = LEVELS.length - 1;
    this.crawled = raw > CRAWLS ? this.crawled + 1 : 0;
    if (this.crawled > (this.level < last ? 2 : 8)) {
      this.crawled = 0;
      if (this.level === last) return this.on.slow?.();
      this.level = last; // step by step it would take minutes
      return this.quality();
    }
    if (this.crawled) return; // one hitch says nothing
    this.slow += (raw * cap - this.slow) * 0.05;
    if (++this.seen > 70 && this.slow > 1.75 && raw > 0.03 && this.level < last) {
      this.level++;
      this.seen = 0;
      this.slow = 1;
      this.quality();
    }
  }
  quality() {
    const q = LEVELS[this.level];
    const g = this.stage.extras.grass;
    const sh = this.stage.sun.shadow;
    const s = this.level > 2 ? 1024 : 2048;
    this.renderer.setPixelRatio(min(devicePixelRatio || 1, q.dpr));
    this.size();
    if (this.now) {
      const f = this.now.look;
      const n = f.count;
      f.fur.geometry.instanceCount = (n * q.hair) | 0;
      if (f.furCast) {
        f.furCast.visible = q.shade > 0;
        f.furCast.geometry.instanceCount = (n * q.shade) | 0;
      }
      U.thick.value = (200000 / (this.now.count * q.hair)) ** 0.55;
    }
    if (g) g.geometry.instanceCount = (GRASS * q.grass) | 0;
    if (sh.mapSize.x !== s) {
      sh.mapSize.set(s, s);
      if (sh.map) sh.map.dispose();
      sh.map = null;
    }
  }
  setQuality(name) {
    const plan = PLANS[name] || PLANS.auto;
    if (plan === this.plan) return false;
    this.plan = plan;
    this.level = plan.level;
    this.quality();
    return true;
  }
  size(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    if (!w || !h) return;
    const c = this.camera;
    this.renderer.setSize(w, h, false);
    c.aspect = w / h;
    c.fov = clamp((2 * atan(tan((14.2 * PI) / 180) / c.aspect) * 180) / PI, 30, 52);
    c.setViewOffset(w, h, 0, h * 0.012, w, h);
    c.updateProjectionMatrix();
    this.stage.px.value = this.renderer.domElement.height / (2 * tan((c.fov * PI) / 360));
    if (this.now && !this.test.still) this.draw();
  }

  // ---- pictures to keep
  /** A square portrait as a PNG data address, for the list of dogs and the notifications. */
  portrait(px = 128) {
    const { rig, actor } = this.now;
    const c = new THREE.PerspectiveCamera(30, 1, 4, 9000);
    const head = V1.copy(rig.p.head).applyMatrix4(rig.root.matrixWorld);
    const f = V2.set(1, 0, 0)
      .applyQuaternion(rig.q.head)
      .setY(0)
      .normalize()
      .applyAxisAngle(UP, actor.yaw);
    const at = head.clone().addScaledVector(f, 5 * actor.s);
    const old = this.camera;
    c.position.copy(at).addScaledVector(f.clone().applyAxisAngle(UP, -0.45), 74 * actor.s ** 0.6);
    c.position.y += 3;
    c.lookAt(at);
    this.camera = c;
    const pr = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(px, px, false);
    c.updateMatrixWorld();
    U.sunV.value.copy(this.stage.dir).transformDirection(c.matrixWorldInverse);
    U.upV.value.set(0, 1, 0).transformDirection(c.matrixWorldInverse);
    this.renderer.render(this.scene, c);
    const url = this.canvas.toDataURL('image/png');
    this.camera = old;
    this.renderer.setPixelRatio(pr);
    this.size();
    this.draw();
    return url;
  }
  /** The picture on screen as a PNG file. */
  photo() {
    const pr = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(3);
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
    this.stage.px.value = this.renderer.domElement.height / (2 * tan((this.camera.fov * PI) / 360));
    this.draw();
    const p = new Promise((ok) => this.canvas.toBlob(ok, 'image/png'));
    this.renderer.setPixelRatio(pr);
    this.size();
    this.draw();
    return p;
  }

  curtain() {
    return this.now && !this.lost
      ? curtain(this.canvas.parentElement, (g, k, x) => {
          this.draw();
          const { clientWidth: w, clientHeight: h } = this.canvas;
          g.drawImage(this.canvas, -x * k, 0, w * k, h * k);
        })
      : null;
  }
  remove() {
    this.over = true;
    for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, this.up);
    if (this.watch) this.watch.disconnect();
    if (this.worker) this.worker.terminate();
    for (const d of [...this.kennel.values()]) this.drop(d);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (this.canvas.remove) this.canvas.remove();
  }
  pointer() {
    const c = this.canvas;
    const ray = new THREE.Raycaster();
    const at = new THREE.Vector2();
    const ndc = (e) => {
      const r = c.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
    };
    let down = null;
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.mouse.set(...ndc(e));
    });
    c.addEventListener('pointerleave', () => this.mouse.set(0, 0));
    c.addEventListener('pointerdown', (e) => {
      down = [e.clientX, e.clientY, e.timeStamp];
      this.drag = true;
      this.quietFor = 0;
    });
    this.up = () => {
      this.drag = false;
    };
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, this.up);
    c.addEventListener('pointerup', (e) => {
      if (
        !down ||
        !this.now ||
        hypot(e.clientX - down[0], e.clientY - down[1]) > 7 ||
        e.timeStamp - down[2] > 450
      ) {
        return;
      }
      ray.setFromCamera(at.set(...ndc(e)), this.camera);
      if (
        this.stage.u.ball.value.some(
          (b) => b.w > 1 && ray.ray.distanceSqToPoint(V1.set(b.x, b.y, b.z)) < (b.w * 1.3) ** 2,
        )
      ) {
        this.play('pet');
      }
    });
  }
}
Object.defineProperties(DogView.prototype, Object.getOwnPropertyDescriptors(Moods));
const lipOf = (g, rig) =>
  new THREE.Vector3(g.noseAt[0], g.noseAt[1], g.noseAt[2] || 0)
    .sub(rig.rest.head)
    .add(new THREE.Vector3(-2.2, -2.4, 0).multiplyScalar(g.hs));
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
