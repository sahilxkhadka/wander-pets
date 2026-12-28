// The skeleton and its solver: takes a set of controls (body, head, tail, feet...) and places every bone.
// Bones are kept flat (no nested transforms): each frame works out where every joint is and how it is turned.
import * as THREE from 'three';
import { BONES, BI, NB, JAW_OPEN, LID } from './anatomy.js';
const { sin, cos, sqrt, min, max, exp, PI, hypot } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quat = () => new THREE.Quaternion();
const AX = v3(1, 0, 0);
const AY = v3(0, 1, 0);
const AZ = v3(0, 0, 1);
const I = quat();
const q1 = quat();
const q2 = quat();
const m1 = new THREE.Matrix4();
const t1 = v3();
const t2 = v3();
const t3 = v3();
const t4 = v3();
// yaw to the dog's left, then nose up, then lean to the dog's right
export const turnQ = (out, yaw, pitch, roll) =>
  out
    .setFromAxisAngle(AY, yaw)
    .multiply(q1.setFromAxisAngle(AZ, pitch))
    .multiply(q1.setFromAxisAngle(AX, roll));
const liftAxis = (d) => {
  d.y = 0;
  return d.lengthSq() < 1e-6 ? d.set(0, 0, 1) : d.normalize().set(-d.z, 0, d.x);
}; // turning about it by a positive angle raises whatever points along d
const basis = (out, u, n) => {
  t4.crossVectors(n, u).normalize();
  return out.setFromRotationMatrix(m1.makeBasis(u, t4, t3.crossVectors(u, t4)));
};

const SWING = 11; // so fast a leg in the air turns at most, in radians a second

export const FEET = ['FR', 'FL', 'HR', 'HL'];
// Every control that a trick can move: angles in radians, and 0 is how the dog stands. Habits such as wagging, and the feet,
// have more of them in moves/motion.js.
export const CONTROLS = {
  px: 0, // the hips: forward, up and to the side, in centimetres
  py: 0,
  pz: 0,
  pp: 0, // and how they turn: nose up, to the left, and leaning to the right
  pw: 0,
  pr: 0,
  sp: 0, // the back, against the hips, in the same three directions
  sw: 0,
  sr: 0,
  cp: 0, // the chest, against the back
  cw: 0,
  cr: 0,
  nk: 0, // the neck: up, to the left, tilted
  nw: 0,
  nr: 0,
  hp: 0, // the head: nose up, to the left, tilted
  hw: 0,
  hr: 0,
  fol: 0, // whether the head keeps level when the body tips (0) or tips with it (1)
  jaw: 0, // the mouth open, from 0 to 1
  tong: 0, // the tongue out
  squint: 0, // the lids, from awake (0) to narrow (1)
  blink: 0, // both eyes closed
  wink: 0, // the left one closed
  ex: 0, // where the eyes look: to the left, and up
  ey: 0,
  earU: 0, // the ears: up, and back
  earB: 0,
  tu: 0, // the tail: up, how much more it curls, and to which side
  tc: 0,
  ts: 0,
  gr: 0, // what rests on the ground, from 0 to 1: the rear, the chest, the head
  gf: 0,
  gh: 0,
  lr: 0, // how far above the ground the rear and the chest then are, in centimetres
  lf: 0,
  jy: 0, // the whole dog in the air, in centimetres
};
export const FOOT = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pit: 0,
  met: 0,
  free: 0,
  bx: 0,
  by: 0,
  bz: 0,
  bm: 0,
  bp: 0,
  br: 0,
  spl: 0,
  load: 0,
  glide: 0,
}; // x..met: on the ground; bx..br: carried with the body; load and glide: how its shoulder blade goes along

export class Rig {
  constructor(d, info) {
    this.d = d;
    this.s = d.size;
    this.info = info;
    this.rest = {};
    this.bone = {};
    this.q = {};
    this.p = {};
    this.root = new THREE.Group();
    for (const b of BONES) {
      const base = d.J[b] || d.J[b.slice(0, -1)];
      const L = !d.J[b] && b.endsWith('L');
      this.rest[b] = v3(base[0], base[1], L ? -base[2] : base[2]);
      const o = (this.bone[b] = new THREE.Bone());
      o.name = b;
      o.position.copy(this.rest[b]);
      this.p[b] = o.position;
      this.q[b] = o.quaternion;
      this.root.add(o);
    }
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(BONES.map((b) => this.bone[b]));
    this.lag = new Float32Array(NB * 12);
    this.lagTex = new THREE.DataTexture(this.lag, NB, 3, THREE.RGBAFormat, THREE.FloatType);
    this.lagTex.needsUpdate = true;
    const R = this.rest;
    this.legs = FEET.map((id, i) => {
      const front = i < 2;
      const sd = i % 2 ? -1 : 1;
      const S = sd > 0 ? 'R' : 'L';
      const n = ['Up', 'Low', 'Meta', 'Paw'].map((k) => (front ? 'f' : 'h') + k + S);
      const [A, B, C, D] = n.map((k) => R[k]);
      const e = v3().subVectors(C, A).normalize();
      const u = v3().subVectors(B, A);
      const pole = u.clone().addScaledVector(e, -u.dot(e)).normalize();
      const nrm = v3().crossVectors(e, pole).normalize();
      const l1 = u.length();
      const l2 = C.distanceTo(B);
      const md = v3().subVectors(C, D);
      const l3 = md.length();
      u.normalize();
      const w = v3().subVectors(C, B).normalize();
      return {
        id,
        i,
        front,
        sd,
        n,
        par: front ? 'fSc' + S : 'pelvis',
        l1,
        l2,
        l3,
        D0: D.clone(),
        md: md.normalize(),
        ma: Math.atan2(md.y, md.x),
        q1: basis(quat(), u, nrm).invert(),
        q2: basis(quat(), w, nrm).invert(),
        toe: v3(4.4 * this.s, -D.y, 0),
        heel: v3(-1.2 * this.s, -D.y, 0),
        pos: D.clone(),
        wq: quat(),
      };
    });
    this.tail = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = R['tail' + i];
      const b = v3(...d.J['tail' + (i + 1)]);
      return {
        rest: v3().subVectors(b, a).normalize(),
        len: a.distanceTo(b),
        dir: v3().subVectors(b, a).normalize(),
        vel: v3(),
        r: this.tailWidth(i),
      };
    });
    this.support();
    this.C = { ...CONTROLS };
    this.F = FEET.map(() => ({ ...FOOT }));
    const ea = d.J.ear;
    const eb = d.J.earTip;
    const ec = d.J.earEnd;
    this.ears = [1, -1].map((sd) => ({
      r: [
        v3(eb[0] - ea[0], eb[1] - ea[1], (eb[2] - ea[2]) * sd),
        v3(ec[0] - eb[0], ec[1] - eb[1], (ec[2] - eb[2]) * sd),
      ],
      a: [v3(), v3()],
      v: [v3(), v3()],
      last: v3(),
      vel: v3(),
      first: true,
    }));
    this.vel = BONES.map(() => ({
      last: v3(),
      avg: v3(),
      v: v3(),
      off: v3(),
      spin: v3(),
      sv: v3(),
      q: quat(),
      first: true,
    }));
    this.lidAxis = null;
  }
  /** How thick the tail is at its i-th bone, with the fur: so far it stays above the ground. */
  tailWidth(i) {
    const { shape, coat } = this.info;
    return (
      lerp(2.6, 1.6, i / 5) * this.s * (shape.tail?.r ?? 1) + min(coat.len.tail ?? 1, 5) * 0.12
    );
  }
  /** How far the lower jaw turns, because a body is modelled with its mouth open. jaw: from 0, shut, to 1, wide open. */
  jawTurn(jaw) {
    return JAW_OPEN * (1 - jaw) + 0.05 * (1 - min(jaw * 4, 1));
  }
  support() {
    // points on the skin that can touch the ground, by body region
    const { pos, si, sw, n } = this.d.skin;
    const pick = (names, dirs) => {
      const ids = new Set(names.map((b) => BI[b]));
      const out = new Map();
      for (const d of dirs) {
        let best = -1e9;
        let k = -1;
        for (let i = 0; i < n; i += 3) {
          if (!ids.has(si[i * 4]) || sw[i * 4] < 130) continue;
          const v = pos[i * 3] * d[0] + pos[i * 3 + 1] * d[1] + pos[i * 3 + 2] * d[2];
          if (v > best) {
            best = v;
            k = i;
          }
        }
        if (k >= 0) {
          out.set(k, { b: BONES[si[k * 4]], v: v3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]) });
        }
      }
      return [...out.values()];
    };
    const ring = (xs, k = 12) =>
      xs.flatMap((x) =>
        Array.from({ length: k }, (_, i) => [x, cos((i / k) * 2 * PI), sin((i / k) * 2 * PI)]),
      );
    this.sup = {
      rear: pick(['pelvis'], [...ring([-0.9, -0.3, 0.3]), ...ring([-2.5], 6)]),
      front: pick(['chest', 'fScR', 'fScL'], ring([-0.5, 0, 0.5])),
      head: pick(['head', 'jaw'], ring([-0.8, 0, 0.8])),
    };
    for (const k in this.sup) for (const o of this.sup[k]) o.v.sub(this.rest[o.b]);
  }
  low(list) {
    let y = 1e9;
    for (const o of list) y = min(y, t1.copy(o.v).applyQuaternion(this.q[o.b]).y + this.p[o.b].y);
    return y;
  }
  stand() {
    this.legs.forEach((L, i) => Object.assign(this.F[i], FOOT, { x: L.D0.x, z: L.D0.z }));
    Object.assign(this.C, CONTROLS);
    return this;
  }
  child(b, par) {
    return this.p[b]
      .subVectors(this.rest[b], this.rest[par])
      .applyQuaternion(this.q[par])
      .add(this.p[par]);
  }

  solve(dt) {
    // controls -> bones. Positions are in the dog's own frame; root carries it around the world.
    const { C, q, p, rest, s, sup } = this;
    const fur = (this.info.coat.len.spine ?? 2) * 0.25;
    // trunk
    turnQ(q.pelvis, C.pw, C.pp, C.pr);
    p.pelvis.copy(rest.pelvis).add(t1.set(C.px, C.py, C.pz).multiplyScalar(s));
    if (C.gr > 0) p.pelvis.y += (fur + C.lr * s - this.low(sup.rear)) * C.gr;
    p.pelvis.y += C.jy * s;
    let fix = 0;
    const trunk = (k) => {
      this.child('spine', 'pelvis');
      q.spine.copy(q.pelvis).multiply(turnQ(q2, C.sw, C.sp, C.sr));
      if (fix) {
        q.spine.premultiply(
          q2.setFromAxisAngle(liftAxis(t1.copy(AX).applyQuaternion(q.pelvis)), fix * k),
        );
      }
      this.child('chest', 'spine');
      q.chest.copy(q.spine).multiply(turnQ(q2, C.cw, C.cp, C.cr));
      for (const S of ['R', 'L']) {
        this.child('fSc' + S, 'chest');
        q['fSc' + S].copy(q.chest);
      }
    };
    trunk(0);
    if (C.gf > 0) {
      for (let k = 0; k < 3; k++) {
        fix += clamp((fur + C.lf * s - this.low(sup.front)) / (24 * s), -0.4, 0.4);
        trunk(1);
      }
      trunk(C.gf);
    }
    // neck and head: level with the ground unless told to go with the body
    let drop = 0;
    const qc = q.chest;
    const stay = (out, w, yaw, pit, roll) =>
      out
        .copy(I)
        .slerp(qc, w)
        .multiply(turnQ(q2, yaw, pit, roll));
    const neck = (k) => {
      this.child('neck', 'chest');
      stay(q.neck, lerp(0.35, 1, C.fol), C.nw + C.hw * 0.3, C.nk + C.hp * 0.12, C.nr + C.hr * 0.1);
      stay(
        q.neck2,
        lerp(0.15, 1, C.fol),
        C.nw + C.hw * 0.62,
        C.nk * 1.08 + C.hp * 0.4,
        C.nr + C.hr * 0.35,
      );
      stay(q.head, C.fol, C.nw + C.hw, C.hp + C.nk * C.fol, C.nr + C.hr);
      if (drop) {
        const Q = quat().setFromAxisAngle(
          liftAxis(t1.set(1, 0, 0).applyQuaternion(q.neck)),
          drop * k,
        );
        q.neck.premultiply(Q);
        q.neck2.premultiply(Q);
        q.head.premultiply(Q.slerp(I, 0.3));
      }
      this.child('neck2', 'neck');
      this.child('head', 'neck2');
      this.child('jaw', 'head');
      q.jaw.copy(q.head).multiply(q2.setFromAxisAngle(AZ, this.jawTurn(C.jaw)));
    };
    // the head never sinks into the ground, and with gh it comes to rest on it
    neck(0);
    for (let k = 0; k < 4; k++) {
      const f = fur * 0.3 - this.low(sup.head);
      if (f < 0 && !(C.gh > 0) && !drop) break;
      drop += clamp(f / (27 * s), -0.5, 0.5);
      if (!(C.gh > 0)) drop = max(drop, 0);
      neck(1);
    }
    if (C.gh > 0 && drop < 0) neck(C.gh);
    this.dt = dt;
    this.legsSolve();
    this.tailSolve(dt);
    this.earSolve(dt);
    this.lids();
    return this;
  }
  scap(L) {
    this.q[L.par].copy(this.q.chest);
    const { load } = this.F[L.i];
    // the chest hangs between the shoulder blades: under a paw that carries much the blade rises
    if (load) {
      this.child(L.par, 'chest').add(
        t1.set(0, load * 1.3 * this.s, 0).applyQuaternion(this.q.chest),
      );
    }
    return L.par;
  }
  legsSolve() {
    const { F, q, p, rest, s } = this;
    for (const L of this.legs) {
      const f = F[L.i];
      const trunk = L.front ? 'chest' : 'pelvis';
      const [up, low, meta, paw] = L.n;
      // where the paw goes: on the ground, carried by the body, or in between
      const Pq = quat();
      const D = v3();
      const m = v3();
      turnQ(Pq, f.yaw, f.pit, 0);
      const piv = f.pit < 0 ? L.toe : L.heel;
      D.copy(piv)
        .applyQuaternion(Pq)
        .negate()
        .add(piv)
        .add(t1.set(f.x, f.y + L.D0.y, f.z));
      const a = L.ma + f.met;
      m.set(cos(a), sin(a), L.md.z).normalize().applyAxisAngle(AY, f.yaw);
      if (f.free > 0) {
        const Tq = q[trunk];
        const B = t1
          .set(f.bx * s, f.by * s, f.bz * s * L.sd)
          .add(L.D0)
          .sub(rest[trunk])
          .applyQuaternion(Tq)
          .add(p[trunk]);
        const a2 = L.ma + f.bm;
        const mb = t2.set(cos(a2), sin(a2), L.md.z).normalize().applyQuaternion(Tq);
        const Bq = q2.copy(Tq).multiply(turnQ(quat(), 0, f.bp, f.br * L.sd));
        D.lerp(B, f.free);
        m.lerp(mb, f.free).normalize();
        Pq.slerp(Bq, f.free);
        D.y = max(D.y, 2.6 * s);
      }
      // a leg folded up tight lays its hock (or wrist) down rather than pushing it into the hip (or shoulder)
      const hip = this.child(up, L.front ? this.scap(L) : 'pelvis');
      const near = (L.l1 + L.l2) * 0.36;
      const grounded = ss(0.35, 1, 1 - f.free);
      const at = (k) =>
        t2
          .copy(m)
          .applyAxisAngle(t3.set(0, 0, 1).applyAxisAngle(AY, f.yaw), k)
          .multiplyScalar(L.l3)
          .add(D)
          .distanceTo(hip);
      if (grounded > 0 && at(0) < near) {
        let lo = 0;
        let hi = 0;
        while (hi < 1.7 && at(hi) < near) {
          lo = hi;
          hi += 0.2;
        }
        for (let k = 0; k < 7; k++) {
          const h = (lo + hi) / 2;
          if (at(h) < near) lo = h;
          else hi = h;
        }
        m.applyAxisAngle(t3.set(0, 0, 1).applyAxisAngle(AY, f.yaw), hi * grounded);
        if (m.y < 0.06 && f.free < 0.1) {
          m.y = 0.06;
          m.normalize();
        }
      }
      const Cc = v3().copy(D).addScaledVector(m, L.l3);
      if (L.front) {
        // the shoulder blade swings with the leg
        const sc = L.par;
        const h = t1.copy(Cc).sub(p.chest).applyQuaternion(q2.copy(q.chest).invert());
        const fwd = h.x - (L.D0.x + L.md.x * L.l3 - rest.chest.x);
        const rise = h.y - (rest[meta].y - rest.chest.y);
        q[sc]
          .copy(q.chest)
          .multiply(
            q2.setFromAxisAngle(
              AZ,
              clamp(
                (fwd * 0.013 * (1 + f.glide)) / s + (max(rise, 0) * 0.008) / s,
                -0.32 - 0.13 * f.glide,
                0.5 + 0.1 * f.glide,
              ),
            ),
          );
        this.child(up, sc);
        // and slides a little toward a foot that is out of reach
        const over = Cc.distanceTo(p[up]) - (L.l1 + L.l2) * 0.985;
        if (over > 0) {
          p[up].addScaledVector(t1.subVectors(Cc, p[up]).normalize(), min(over, 2.2 * s));
        }
      } else {
        this.child(up, 'pelvis');
      }
      const A = p[up];
      const e = v3();
      const mx = (L.l1 + L.l2) * 0.997;
      const mn = (L.l1 + L.l2) * 0.33;
      for (let k = 0; k < 4; k++) {
        // within reach, and with paw and hock above the ground while the dog rolls about
        const d = e.subVectors(Cc, A).length();
        if (d < mn) {
          const w = 1 - ss(0, 1, d / mn);
          e.divideScalar(d || 1)
            .lerp(t2.set(L.front ? 0.3 : 0.1, -0.95, 0).applyQuaternion(q[trunk]), w)
            .normalize()
            .multiplyScalar(mn);
          Cc.addVectors(A, e);
        } else if (d > mx) {
          e.multiplyScalar(mx / d);
          Cc.addVectors(A, e);
        }
        const dip = min(Cc.y, Cc.y - m.y * L.l3) - 2.2 * s;
        if (dip > -0.05 || f.free < 0.02) break;
        Cc.y -= dip * min(f.free * 3, 1);
      }
      e.subVectors(Cc, A);
      let d = clamp(e.length(), mn, mx);
      e.normalize();
      const loose = ss(0, 0.5, f.free);
      if (this.dt > 0 && L.way && loose > 0) {
        // a leg in the air swings past the body, it never jumps to the other side
        const was = t2.copy(L.way).applyQuaternion(q[trunk]);
        const turn = was.angleTo(e);
        const most = (this.dt * SWING) / loose;
        if (turn > most) {
          t3.crossVectors(was, e);
          if (t3.lengthSq() < 1e-6) t3.set(0, 0, 1).applyQuaternion(q[trunk]);
          e.copy(was.applyAxisAngle(t3.normalize(), most));
          Cc.copy(A).addScaledVector(e, d);
          const under = 2.2 * s - min(Cc.y, Cc.y - m.y * L.l3);
          if (under > 0) {
            Cc.y += under * loose;
            d = clamp(e.subVectors(Cc, A).length(), mn, mx);
            e.normalize();
          }
        }
      }
      (L.way = L.way || v3()).copy(e).applyQuaternion(q2.copy(q[trunk]).invert());
      // a hinge only bends one way: elbows point back and stifles point forward, whatever the leg is doing
      const lat = t1.set(0, 0, 1).applyQuaternion(q[trunk]);
      const pole = v3()
        .crossVectors(lat, e)
        .multiplyScalar(L.front ? -1 : 1)
        .normalize();
      pole.addScaledVector(lat, L.sd * ((L.front ? 0.1 : 0.16) + f.spl));
      pole.addScaledVector(e, -pole.dot(e)).normalize();
      const x = (L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * d);
      const y = sqrt(max(L.l1 * L.l1 - x * x, 0));
      if (this.dt > 0 && L.pole) {
        const was = t2.copy(L.pole).applyQuaternion(q[trunk]);
        was.addScaledVector(e, -was.dot(e));
        if (was.lengthSq() > 0.04) {
          pole
            .lerp(was.normalize(), exp(-this.dt * lerp(13, 160, ss(0.36, 0.7, d / (L.l1 + L.l2)))))
            .addScaledVector(e, -pole.dot(e))
            .normalize();
        }
      }
      const bent =
        L.pole && t4.copy(L.pole).applyQuaternion(q[trunk]).addScaledVector(e, -t4.dot(e));
      if (loose > 0 && this.dt > 0 && bent?.lengthSq() > 0.04) {
        const turn = bent.normalize().angleTo(pole);
        const most = (this.dt * SWING * 1.4) / loose;
        if (turn > most) {
          t3.crossVectors(bent, pole);
          if (t3.lengthSq() < 1e-6) t3.copy(e);
          pole.copy(bent).applyAxisAngle(t3.normalize(), most);
        }
      }
      if (loose > 0 && y > 0.1) {
        // while the dog lies on its side the knee or the elbow rests on the ground, it does not go into it
        const up_ = t2.set(0, 1, 0).addScaledVector(e, -e.y);
        const steep = up_.length();
        if (steep > 0.05) {
          up_.divideScalar(steep);
          const have = pole.dot(up_);
          const need = min((3.4 * s - A.y - e.y * x) / (y * steep), 1);
          if (have < need) {
            const aside = t3.copy(pole).addScaledVector(up_, -have);
            if (aside.length() < 0.3 && L.pole) {
              aside.copy(L.pole).applyQuaternion(q[trunk]).addScaledVector(e, -aside.dot(e)); // the way it bends now
              aside.addScaledVector(up_, -aside.dot(up_));
            }
            if (aside.length() < 1e-3) aside.crossVectors(e, up_);
            aside.normalize();
            const to = lerp(have, need, loose);
            pole
              .copy(up_)
              .multiplyScalar(to)
              .addScaledVector(aside, sqrt(max(1 - to * to, 0)));
          }
        }
      }
      (L.pole = L.pole || v3()).copy(pole).applyQuaternion(q2.copy(q[trunk]).invert()); // a folded knee swings round, it never flips
      const nrm = v3().crossVectors(e, pole).normalize();
      p[low].copy(A).addScaledVector(e, x).addScaledVector(pole, y);
      p[meta].copy(Cc);
      q[up].copy(basis(quat(), t2.subVectors(p[low], A).normalize().clone(), nrm)).multiply(L.q1);
      q[low].copy(basis(quat(), t2.subVectors(Cc, p[low]).normalize().clone(), nrm)).multiply(L.q2);
      // metapodials: along m, turned half with the leg and half with the paw
      const half = quat().copy(q[low]).slerp(Pq, 0.6);
      const cur = t2.copy(L.md).applyQuaternion(half);
      q[meta].copy(q2.setFromUnitVectors(cur, m)).multiply(half);
      if (loose > 0 && this.dt > 0 && L.foot) {
        // and it does not flip round its own length either
        const was = half.copy(q[trunk]).multiply(L.foot);
        was.premultiply(q2.setFromUnitVectors(t2.copy(L.md).applyQuaternion(was), m));
        q[meta].copy(was.rotateTowards(q[meta], (this.dt * SWING * 1.4) / loose));
      }
      (L.foot = L.foot || quat()).copy(q[trunk]).invert().multiply(q[meta]);
      p[paw].copy(Cc).addScaledVector(m, -L.l3);
      q[paw].copy(Pq);
      L.pos.copy(p[paw]);
    }
  }
  tailSolve(dt) {
    const { q, p, C, info } = this;
    const tp = info.tailPose;
    const base = q.pelvis;
    let at = this.child('tail0', 'pelvis');
    const par = base.clone();
    for (let i = 0; i < 6; i++) {
      const T = this.tail[i];
      const up = (tp.up + C.tu) * ss(-1.2, 1.4, i + 0.4) + (tp.curl + C.tc) * i;
      const sd = ((tp.side + C.ts) * (i + 1)) / 4 + (this.wagA ? this.wagA(i) : 0);
      const want = t1.set(-cos(up) * cos(sd), sin(up) * cos(sd), sin(sd)).applyQuaternion(base);
      if (dt > 0) {
        const k = lerp(900, 260, i / 5);
        const c = 2 * sqrt(k) * lerp(0.9, 0.55, i / 5);
        const n = max(1, Math.ceil(dt / 0.006));
        const h = dt / n;
        for (let j = 0; j < n; j++) {
          T.vel.addScaledVector(
            t2.subVectors(want, T.dir).multiplyScalar(k).addScaledVector(T.vel, -c),
            h,
          );
          T.dir.addScaledVector(T.vel, h);
        }
        T.dir.normalize();
      } else {
        T.dir.copy(want);
        T.vel.set(0, 0, 0);
      }
      const end = t2.copy(at).addScaledVector(T.dir, T.len);
      if (end.y < T.r) {
        end.y = T.r;
        const d = v3().subVectors(end, at);
        const hz = hypot(d.x, d.z);
        const dy = clamp(d.y, -T.len * 0.98, T.len * 0.98);
        const k = sqrt(max(T.len * T.len - dy * dy, 0)) / (hz || 1);
        d.set(d.x * k, dy, d.z * k);
        T.dir.copy(d).normalize();
        end.copy(at).add(d);
      }
      const b = 'tail' + i;
      const cur = t3.copy(T.rest).applyQuaternion(par);
      q[b].copy(q1.setFromUnitVectors(cur, T.dir)).multiply(par);
      par.copy(q[b]);
      if (i < 5) p['tail' + (i + 1)].copy(end);
      at = p['tail' + min(i + 1, 5)];
    }
  }
  earSolve(dt) {
    // ears are carried by the head: they trail when it moves and fall with gravity when it turns over
    const { q, p, C } = this;
    const back = quat().copy(this.root.quaternion).multiply(q.head).invert();
    const g = t4.set(0, -1, 0).applyQuaternion(back);
    g.y += 1;
    g.multiplyScalar(980);
    const G = g.clone();
    ['R', 'L'].forEach((S, i) => {
      const e = this.ears[i];
      const sd = i ? -1 : 1;
      const b = 'ear' + S;
      const t = 'earTip' + S;
      this.child(b, 'head');
      const at = t1.copy(p[b]).applyMatrix4(this.root.matrixWorld);
      const f = v3();
      if (e.first || dt <= 0) {
        e.vel.set(0, 0, 0);
        e.first = false;
      } else {
        const v = t2.subVectors(at, e.last).divideScalar(dt);
        f.subVectors(e.vel, v).divideScalar(dt).clampLength(0, 9000).applyQuaternion(back);
        e.vel.copy(v);
      }
      e.last.copy(at);
      f.add(G);
      for (let j = 0; j < 2; j++) {
        // each half of the ear is a damped spring pushed by that force
        const K = j ? 150 : 340;
        const D = j ? 9 : 15;
        const w = v3()
          .crossVectors(e.r[j], f)
          .multiplyScalar(j ? 0.012 : 0.01);
        if (dt > 0) {
          const n = max(1, Math.ceil(dt / 0.006));
          const h = dt / n;
          for (let k = 0; k < n; k++) {
            e.v[j].addScaledVector(
              t2.copy(w).addScaledVector(e.a[j], -K).addScaledVector(e.v[j], -D),
              h,
            );
            e.a[j].addScaledVector(e.v[j], h);
          }
        } else {
          e.a[j].copy(w).divideScalar(K);
          e.v[j].set(0, 0, 0);
        }
        e.a[j].clampLength(0, j ? 1.1 : 0.7);
      }
      const rot = (v) => {
        const a = v.length();
        return a < 1e-5 ? q1.identity() : q1.setFromAxisAngle(t3.copy(v).divideScalar(a), a);
      };
      const bk = C.earB + (C['earB' + S] || 0);
      const up = C.earU + (C['earU' + S] || 0);
      // bk folds the ear along the neck, up perks it
      q[b]
        .copy(q.head)
        .multiply(rot(e.a[0]))
        .multiply(q1.setFromAxisAngle(AX, sd * (bk * 0.22 - up * 0.28)))
        .multiply(q1.setFromAxisAngle(AY, -sd * bk * 0.7))
        .multiply(q1.setFromAxisAngle(AZ, bk * 0.38 - up * 0.05));
      this.child(t, b);
      q[t]
        .copy(q[b])
        .multiply(rot(e.a[1]))
        .multiply(q1.setFromAxisAngle(AX, -sd * up * 0.3))
        .multiply(q1.setFromAxisAngle(AZ, up * 0.1));
      // an ear below the head of a dog that lies down is folded flat by the ground
      this.lay(b, e.r[0]);
      this.child(t, b);
      this.lay(t, e.r[1]);
    });
  }
  /** Turns bone b just so far that its end, at r from its beginning, is above the ground. */
  lay(b, r) {
    const { p, q, s } = this;
    const to = t1.copy(r).applyQuaternion(q[b]);
    const least = 0.8 * s - p[b].y;
    if (to.y >= least) return;
    const long = r.length();
    const y = clamp(least, -long, long * 0.5);
    const wide = hypot(to.x, to.z) || 1;
    const k = sqrt(max(long * long - y * y, 0)) / wide;
    t2.set(to.x * k, y, to.z * k).normalize();
    q[b].premultiply(q1.setFromUnitVectors(to.normalize(), t2));
  }
  lids() {
    const { q, C } = this;
    ['R', 'L'].forEach((S, i) => {
      const cl = clamp(max(C.blink, i ? C.wink : 0));
      const up = lerp(
        -(C.squint + (this.info.lids || 0) * (1 - C.squint)) * 0.42 + clamp(C.ey, -0.3, 0.3) * 0.55,
        -0.97,
        cl,
      );
      const lo = lerp(C.squint * 0.22 + clamp(C.ey, -0.3, 0.1) * 0.2, 0.24, cl);
      this.child('lidU' + S, 'head');
      this.child('lidL' + S, 'head');
      const ax = this.lidAxis ? this.lidAxis[i] : AZ;
      q['lidU' + S].copy(q.head).multiply(q1.setFromAxisAngle(ax, up));
      q['lidL' + S].copy(q.head).multiply(q1.setFromAxisAngle(ax, lo));
      if (!i) this.lidAngle = LID.up + up;
    });
  }
  follow(dt) {
    // hair keeps moving after the skin has stopped: each bone hands the coat a late, springy copy of its motion
    if (dt <= 0) return;
    const M = this.root.matrixWorld;
    const rq = this.root.quaternion;
    const n = max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    const qw = quat();
    const dq = quat();
    BONES.forEach((b, i) => {
      const o = this.vel[i];
      const at = t1.copy(this.p[b]).applyMatrix4(M);
      qw.copy(rq).multiply(this.q[b]);
      if (o.first) {
        o.last.copy(at);
        o.q.copy(qw);
        o.avg.set(0, 0, 0);
        o.first = false;
        return;
      }
      const v = t2.subVectors(at, o.last).divideScalar(dt);
      o.last.copy(at);
      o.avg.lerp(v, 1 - exp(-dt * 3.5));
      const want = t3.subVectors(o.avg, v).multiplyScalar(0.0042).clampLength(0, 0.55);
      dq.copy(qw).multiply(o.q.invert());
      o.q.copy(qw);
      if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
      const turn = v3(dq.x, dq.y, dq.z)
        .multiplyScalar((-2 / dt) * 0.0042)
        .clampLength(0, 0.09);
      for (let j = 0; j < n; j++) {
        o.v.addScaledVector(
          t4.subVectors(want, o.off).multiplyScalar(420).addScaledVector(o.v, -22),
          h,
        );
        o.off.addScaledVector(o.v, h);
        o.sv.addScaledVector(
          t4.subVectors(turn, o.spin).multiplyScalar(420).addScaledVector(o.sv, -22),
          h,
        );
        o.spin.addScaledVector(o.sv, h);
      }
      const k = i * 4;
      const k2 = (NB + i) * 4;
      const k3 = (NB * 2 + i) * 4;
      const L = this.lag;
      L[k] = o.off.x;
      L[k + 1] = o.off.y;
      L[k + 2] = o.off.z;
      L[k2] = o.spin.x;
      L[k2 + 1] = o.spin.y;
      L[k2 + 2] = o.spin.z;
      L[k3] = at.x;
      L[k3 + 1] = at.y;
      L[k3 + 2] = at.z;
    });
    this.lagTex.needsUpdate = true;
  }
  settle() {
    for (const o of this.vel) {
      o.first = true;
      for (const k of ['v', 'off', 'spin', 'sv']) o[k].set(0, 0, 0);
    }
    for (const e of this.ears) {
      e.first = true;
    }
    for (const T of this.tail) T.vel.set(0, 0, 0);
    this.lag.fill(0);
    this.lagTex.needsUpdate = true;
    this.solve(0);
  }
}
