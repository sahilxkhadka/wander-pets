// Grows one dog from its description: the mesh of its skin, how the bones move it, and its coat, all as lists of numbers.
import {
  clamp,
  lerp,
  ss,
  len,
  add,
  sub,
  norm,
  cross,
  dot,
  turn,
  mix3,
  rng,
  hash,
  noise,
  polygonise,
  normals,
  smin,
} from './shape.js';
import {
  anatomy,
  BONES,
  BI,
  NB,
  PAIRED,
  baseName,
  JAW_OPEN,
  LID,
  TOES,
  pawSize,
} from './anatomy.js';
import { dogOf } from '../dogs/own.js';
const { abs, sin, cos, sqrt, min, max, exp, floor, PI } = Math;

const mulv = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const FLOW = {
  pelvis: [-1, -0.35, 0.1],
  spine: [-1, -0.32, 0.1],
  chest: [-0.92, -0.45, 0.1],
  fSc: [-0.75, -0.7, 0.05],
  neck: [-0.62, -0.8, 0.12],
  neck2: [-0.6, -0.8, 0.15],
  head: [-1, 0.05, 0.28],
  jaw: [-1, -0.1, 0.25],
  ear: [0, 0, 0],
  earTip: [0, 0, 0],
  lidU: [0, 0, 0],
  lidL: [0, 0, 0],
  fUp: [-0.45, -0.9, 0],
  fLow: [-0.14, -1, 0],
  fMeta: [0.1, -1, 0],
  fPaw: [0.95, -0.5, 0],
  hUp: [-0.55, -0.85, 0],
  hLow: [-0.62, -0.8, 0],
  hMeta: [0.05, -1, 0],
  hPaw: [0.95, -0.5, 0],
  tail0: [-1, -0.1, 0],
  tail1: [-1, -0.1, 0],
  tail2: [-1, -0.1, 0],
  tail3: [-1, -0.1, 0],
  tail4: [-1, -0.1, 0],
  tail5: [-1, -0.1, 0],
};
const BASE = BONES.map(baseName);

function boneOf(A, name, x, y, z, w, put) {
  const s = A.S.size;
  if (name === 'torso') {
    const a = ss(A.X(-18) * s, -2 * s, x);
    const b = ss(-4 * s, A.X(11) * s, x);
    put('pelvis', w * (1 - a));
    put('spine', w * a * (1 - b));
    put('chest', w * a * b);
  } else if (name === 'neckline') {
    const n = A.J.neck;
    const h = A.J.head;
    const dx = h[0] - n[0];
    const dy = h[1] - n[1];
    const t = ((x - n[0]) * dx + (y - n[1]) * dy) / (dx * dx + dy * dy);
    const a = ss(-0.22, 0.22, t);
    const b = ss(0.28, 0.68, t);
    const c = ss(0.8, 1.12, t);
    put('chest', w * (1 - a));
    put('neck', w * a * (1 - b));
    put('neck2', w * a * b * (1 - c));
    put('head', w * a * b * c);
  } else {
    put(PAIRED.has(name) ? name + (z >= 0 ? 'R' : 'L') : name, w);
  }
}
function skin(A, m, iters) {
  const W = (m.W = new Float32Array(m.n * NB));
  const P = A.parts;
  const ds = new Float32Array(P.length);
  for (let i = 0; i < m.n; i++) {
    const x = m.V[i * 3];
    const y = m.V[i * 3 + 1];
    const z = m.V[i * 3 + 2];
    let lo = 1e9;
    let t = 0;
    for (let q = 0; q < P.length; q++) lo = min(lo, (ds[q] = P[q].f(x, y, abs(z))));
    const put = (b, w) => {
      W[i * NB + BI[b]] += w;
      t += w;
    };
    for (let q = 0; q < P.length; q++) {
      const e = (ds[q] - lo) / 1.05;
      if (e < 7) boneOf(A, P[q].bone, x, y, z, exp(-e), put);
    }
    for (let b = 0; b < NB; b++) W[i * NB + b] /= t;
  }
  const deg = new Uint16Array(m.n);
  const S = new Float32Array(W.length);
  const I = m.I;
  for (let a = 0; a < I.length; a++) deg[I[a]] += 2;
  for (let it = 0; it < iters; it++) {
    S.fill(0);
    for (let t = 0; t < I.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = I[t + e] * NB;
        const b = I[t + ((e + 1) % 3)] * NB;
        for (let q = 0; q < NB; q++) {
          S[a + q] += W[b + q];
          S[b + q] += W[a + q];
        }
      }
    }
    for (let i = 0; i < m.n; i++) {
      if (deg[i]) {
        for (let q = 0; q < NB; q++) {
          W[i * NB + q] = W[i * NB + q] * 0.3 + (0.7 * S[i * NB + q]) / deg[i];
        }
      }
    }
  }
}
// how enclosed each point is, read from the volumes: under the belly, between the legs, in the folds of the neck
function occlusion(A, m) {
  m.ao = new Float32Array(m.n);
  const steps = [
    [1.2, 0.34],
    [3, 0.26],
    [6, 0.22],
    [11, 0.18],
  ];
  for (let i = 0; i < m.n; i++) {
    const p = [m.V[i * 3], m.V[i * 3 + 1], m.V[i * 3 + 2]];
    const n = [m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]];
    let o = 0;
    for (const [h, k] of steps) {
      let d = 1e3;
      const x = p[0] + n[0] * h;
      const y = p[1] + n[1] * h;
      const z = abs(p[2] + n[2] * h);
      for (const q of A.parts) {
        const e = q.f(x, y, z);
        if (e < d) d = e;
      }
      o += k * clamp(1 - d / h);
    }
    m.ao[i] = clamp(1.06 - o * 1.15, 0.12, 1);
  }
}

// ---- skin patches that are not part of the volume: ears and eyelids
const patch = () => ({ V: [], N: [], I: [], W: [], t: [], s: [], kind: [], F: [] });
function sheet(p, nu, nv, at, flip) {
  // at(u, v) -> { p, n, w: [[bone, weight]...], f: flow, kind, t, s }
  const o = p.V.length / 3;
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const q = at(i / nu, j / nv);
      p.V.push(...q.p);
      p.N.push(...norm(q.n));
      p.F.push(...norm(q.f));
      p.t.push(q.t);
      p.s.push(q.s);
      p.kind.push(q.kind);
      const w = new Float32Array(NB);
      for (const [b, k] of q.w) w[BI[b]] += k;
      p.W.push(w);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = o + i * (nv + 1) + j;
      const b = a + 1;
      const c = a + nv + 1;
      const d = c + 1;
      flip ? p.I.push(a, b, c, b, d, c) : p.I.push(a, c, b, b, c, d);
    }
  }
}
function finish(p) {
  const n = p.V.length / 3;
  const W = new Float32Array(n * NB);
  p.W.forEach((w, i) => W.set(w, i * NB));
  return {
    V: new Float32Array(p.V),
    N: new Float32Array(p.N),
    I: new Uint32Array(p.I),
    W,
    n,
    patch: p,
    ao: new Float32Array(n).fill(1),
  };
}
function earPatch(A) {
  const p = patch();
  for (const e of A.ears) {
    const R = e.side > 0 ? 'R' : 'L';
    const th = 0.16 * A.hs;
    for (const face of [1, -1]) {
      sheet(
        p,
        e.n,
        14,
        (u, v) => {
          const k = Math.round(u * e.n);
          const f = e.frames[k];
          const s = v * 2 - 1;
          const a = s * f.roll;
          const r = f.w / f.roll;
          const out = add(
            f.F.map((q) => -q * cos(a)),
            f.S,
            sin(a),
          );
          const mid = [0, 1, 2].map(
            (q) => f.C[q] + f.S[q] * r * sin(a) + f.F[q] * (r - r * cos(a)),
          );
          const edge = 1 - s ** 8;
          const tipIn = 1 - ss(0.93, 1, u);
          const t = u;
          const w1 = ss(e.foldT - 0.14, e.foldT + 0.1, t);
          const w0 = 1 - ss(0, 0.16, t);
          return {
            p: add(mid, out, face * th * edge * tipIn),
            n: out.map((q) => q * face),
            f: add(f.T, f.S, s * 0.35 * (face < 0 ? 1.6 : 1)),
            w: [
              ['head', w0],
              ['ear' + R, (1 - w0) * (1 - w1)],
              ['earTip' + R, (1 - w0) * w1],
            ],
            kind: face > 0 ? 'earOut' : 'earIn',
            t,
            s,
          };
        },
        face > 0 !== e.side > 0,
      );
    }
  }
  return finish(p);
}
function eyeFrame(A, side) {
  // f looks out of the eye, a runs from the inner to the outer corner, u is up
  const E = A.EYE;
  const f0 = [cos(E.yaw) * cos(E.pitch), sin(E.pitch), sin(E.yaw) * cos(E.pitch)];
  let a = norm(cross(f0, [0, 1, 0]));
  let u = cross(a, f0);
  a = turn(a, f0, -E.tilt);
  u = turn(u, f0, -E.tilt);
  if (dot(a, [-0.2, 0, 1]) < 0) {
    a = a.map((q) => -q);
  }
  const sg = (v) => [v[0], v[1], v[2] * side];
  return { c: sg(E.C), f: sg(f0), a: sg(a), u: sg(u) };
}
function lidPatch(A) {
  const p = patch();
  const E = A.EYE;
  const Ro = E.R + 0.1 * A.hs;
  for (const side of [1, -1]) {
    const F = eyeFrame(A, side);
    const R = side > 0 ? 'R' : 'L';
    for (const up of [1, -1]) {
      const rim = up > 0 ? LID.up : LID.low;
      const dir = (th, b) =>
        [0, 1, 2].map((q) => F.a[q] * sin(b) + cos(b) * (F.f[q] * cos(th) + F.u[q] * sin(th)));
      sheet(
        p,
        16,
        26,
        (u, v) => {
          // the first two rows turn the edge of the lid inward against the eye
          const b = (v * 2 - 1) * PI * 0.495;
          const th0 = 0.03 + (rim - 0.03) * max(1 - (abs(b - 0.04) / 1.16) ** 2.6, 0) ** 0.75;
          const al = u < 0.13 ? 0 : ((u - 0.13) / 0.87) * 1.25;
          const d = dir(th0 + up * al, b);
          const r =
            lerp(E.R + 0.012, Ro, ss(0, 0.16, u)) +
            0.1 * A.hs * ss(0.3, 1, u) +
            (up > 0 ? 0.02 : 0);
          const corner = 1 - 0.05 * abs(sin(b)) ** 6;
          const away = add(dir(th0 + up * (al + 0.1), b), d, -1);
          const edge = norm(away).map((q) => -q);
          return {
            p: add(F.c, d, r * corner),
            n: u < 0.1 ? add(d, edge, 0.9) : d,
            f: add(norm(away), F.a, 0.5 * sin(b)),
            w: [[(up > 0 ? 'lidU' : 'lidL') + R, 1]],
            kind: 'lid',
            t: al * Ro,
            s: up,
          };
        },
        up > 0 !== side > 0,
      );
    }
  }
  return finish(p);
}

// ---- coat: how long, which way, how bare, what colour
function where(A, m, i) {
  // everything the colour rules may want to know about a point
  const x = m.V[i * 3];
  const y = m.V[i * 3 + 1];
  const z = m.V[i * 3 + 2];
  const w = {};
  for (let b = 0; b < NB; b++) {
    const q = m.W[i * NB + b];
    if (q > 0.002) w[BASE[b]] = (w[BASE[b]] || 0) + q;
  }
  return ctx(
    A,
    [x, y, z],
    [m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]],
    w,
    m.patch && { kind: m.patch.kind[i], t: m.patch.t[i], s: m.patch.s[i] },
  );
}
function ctx(A, p, n, w, pt) {
  const s = A.S.size;
  const side = p[2] < 0 ? -1 : 1;
  const W = (...k) => {
    let t = 0;
    for (const q of k) t += w[q] || 0;
    return t;
  };
  let gy = p[1] / s;
  gy = gy < 30 * A.S.legs ? gy / A.S.legs : gy - A.up; // undo the leg length, so markings sit at the same joints
  const bx = p[0] / s;
  const shift = bx - A.X(bx); // likewise for the length of the back
  const hx0 = (p[0] - A.O[0]) / A.hs;
  const hx = hx0 < 11.6 ? hx0 : 11.6 + (hx0 - 11.6) / A.H.muzLen;
  return {
    p,
    n,
    w,
    W,
    side,
    x: bx + shift,
    y: gy,
    z: abs(p[2]) / s,
    hx,
    hy: (p[1] - A.O[1]) / A.hs,
    hz: abs(p[2]) / A.hs,
    sz: p[2] / A.hs,
    nx: n[0],
    ny: n[1],
    nz: n[2] * side,
    pt,
    body: W('pelvis', 'spine', 'chest', 'fSc'),
    neck: W('neck', 'neck2'),
    head: W('head', 'jaw', 'lidU', 'lidL'),
    ear: W('ear', 'earTip'),
    tail: W('tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'),
    fore: W('fUp', 'fLow', 'fMeta', 'fPaw'),
    hind: W('hUp', 'hLow', 'hMeta', 'hPaw'),
    tailT: clamp((A.J.tail0[0] - p[0]) / (A.J.tail0[0] - A.J.tail6[0])),
    eye: len(p[0] - A.EYE.C[0], p[1] - A.EYE.C[1], abs(p[2]) - A.EYE.C[2]) / A.hs,
    nose: len(p[0] - A.NOSE.C[0], (p[1] - A.NOSE.C[1]) * 1.05, p[2] * 0.95) / (A.NOSE.s * A.hs),
  };
}
function lay(A, m) {
  const D = A.dog;
  const C = D.coat;
  const F = { ruff: 2, belly: 1.6, fore: 3, breech: 3, tail: 5, ear: 0.6, cheek: 1, ...C.feather };
  m.len = new Float32Array(m.n);
  m.flow = new Float32Array(m.n * 3);
  m.bare = new Float32Array(m.n);
  m.col = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n; i++) {
    const c = where(A, m, i);
    const { W, w, x, y, z, nx, ny, hx, hy, hz, head: H, body, neck, tail } = c;
    let L = 0;
    let fx = 0;
    let fy = 0;
    let fz = 0;
    let bare = 0;
    let tint = null;
    for (const k in w) {
      const q = w[k];
      const f = FLOW[k];
      L +=
        q *
        (C.len[k] ??
          C.len[
            {
              fSc: 'chest',
              neck2: 'neck',
              lidU: 'head',
              lidL: 'head',
              earTip: 'ear',
              hPaw: 'fPaw',
              hMeta: 'fMeta',
              hLow: 'fLow',
              hUp: 'fUp',
            }[k]
          ] ??
          C.len[k.slice(0, 4)] ??
          1);
      fx += q * f[0];
      fy += q * f[1];
      fz += q * f[2] * c.side;
    }
    const back = max(-nx, 0);
    const under = max(-ny, 0);
    const ruff = (W('chest') + neck) * ss(-0.15, 0.7, nx + under * 0.3) * ss(74, 62, y);
    L += ruff * F.ruff;
    fx += ruff * 0.8;
    fy -= ruff * 0.6;
    const nape = neck * ss(0.1, -0.6, nx);
    L += nape * F.ruff * 0.5;
    const belly = body * ss(0.35, 0.9, under);
    L += belly * F.belly;
    fy -= belly * 0.5;
    const fe = (W('fLow') + W('fUp') * 0.7) * ss(0.45, 0.9, back) * ss(12, 27, y);
    L += fe * F.fore;
    fx -= fe * 0.9;
    const br = (W('hUp') + W('pelvis') * ss(-26, -33, x)) * ss(0.3, 0.85, back);
    L += br * F.breech;
    fx -= br * 0.35;
    fy -= br * 0.4;
    L += W('hLow') * ss(0.35, 0.9, back) * F.breech * 0.4;
    if (tail > 0.01) {
      const t = c.tailT;
      const u = ss(-0.5, 0.8, under);
      L +=
        tail *
        F.tail *
        lerp(C.tailTop ?? 0.55, 1, u) *
        ss(0, 0.3, t) *
        lerp(1, C.tailTip ?? 0.7, ss(0.75, 1, t));
      fy -= tail * u * 0.9;
      fz += tail * m.N[i * 3 + 2] * 0.5;
      fy += tail * max(ny, 0) * (C.tailTop ?? 0.55) * 0.5;
    }
    if (H > 0.3) {
      const muz = H * ss(9.4, 13, hx);
      const chk = H * ss(1.6, -1.2, hy) * ss(10, 6, hx) * ss(-1, 2, hx + 1);
      L = lerp(L, C.muzzle ?? 0.38, muz);
      L += chk * F.cheek;
      fy -= chk * 0.8;
      fx -= chk * 0.2;
      const top = H * ss(0.4, 0.9, ny);
      fz -= top * 0.28 * c.side * ss(2.6, 0, hz);
      const e = c.eye;
      L = lerp(L, min(L, 0.34), ss(3.1, 1.5, e)); // short round the eyes
      // muzzle hair fans back from the nose
      fy += muz * ny * 0.3;
    }
    if (H > 0.3 && !c.pt) {
      const e = c.eye;
      const bald = (k, to) => {
        if (k <= 0) return;
        tint = tint ? mix3(tint, to, k) : to;
        bare = max(bare, k);
      };
      const sk = D.skin;
      bald(ss(A.EYE.r + 0.1, A.EYE.r + 0.02, e), sk.rim);
      bald(ss(1.72, 1.5, c.nose), sk.nose);
      const jaw = W('jaw');
      const v =
        jaw > 0.5
          ? add([5.6, -2.6, 0], turn([hx - 5.6, hy + 2.6, 0], [0, 0, 1], JAW_OPEN))
          : [hx, hy, 0];
      const cn = jaw > 0.5 ? turn([nx, ny, 0], [0, 0, 1], JAW_OPEN)[1] : ny;
      if (hx > 9.6) {
        const inside =
          jaw > 0.5
            ? ss(0.35, 0.75, cn) * ss(-2.75, -2.3, v[1])
            : ss(-0.45, -0.8, ny) * ss(-1.1, -1.5, hy);
        bald(inside, mix3(sk.lip, sk.mouth, 0.8 * ss(1.7, 0.9, hz) * ss(17.6, 15.5, hx)));
      }
    }
    const paw = W('fPaw') + W('hPaw');
    if (paw > 0.4 && ny < 0.1) {
      // bare pads under the feet
      const fr = W('fPaw') > W('hPaw');
      const k = pawSize(A.S.bone, fr);
      const px = (x - A.X(fr ? 15.4 : -25.9)) / k;
      const pz = (z - 6.8 * lerp(1, A.S.girth, 0.7)) / k;
      const py = y / k;
      let e = len((px - 0.3) / 1.7, (py - 0.75) / 0.85, pz / 1.75);
      for (const [dz, dx] of TOES) {
        e = min(e, len((px - dx - 0.3) / 1.15, (py - 0.5) / 0.58, (pz - dz) / 0.82));
      }
      const q = ss(1.3, 1.08, e) * ss(0.1, -0.35, ny);
      if (q > 0) {
        bare = max(bare, q);
        tint = mix3(D.skin.nose, [0.02, 0.017, 0.016], 0.5);
      }
    }
    if (A.collar && neck > 0.2) {
      const a = dot(sub([m.V[i * 3], m.V[i * 3 + 1], m.V[i * 3 + 2]], A.collar.C), A.collar.n);
      const f = max(1, A.dog.coat.len.neck / 4.2);
      L *= lerp(0.3 / f, 1, ss(0.7 * f, 2.5 * f ** 1.6, a > 0 ? a : -a * 1.4));
    } // pressed flat by the collar
    if (c.pt) {
      const f = m.patch.F;
      const k = c.pt.kind;
      fx = f[i * 3];
      fy = f[i * 3 + 1];
      fz = f[i * 3 + 2];
      if (k === 'earOut') {
        L =
          C.len.ear * lerp(0.8, 1.1, c.pt.t) +
          F.ear * ss(0.55, 1, abs(c.pt.s)) * ss(0.8, 0.2, c.pt.t);
      }
      if (k === 'earIn') {
        L = C.len.ear * lerp(C.earIn ?? 0.9, 0.45, ss(0, 0.6, c.pt.t));
        bare = 0.35 * ss(0.75, 0.3, abs(c.pt.s)) * ss(0.9, 0.5, c.pt.t);
        m.ao[i] = lerp(0.35, 0.9, ss(0, 0.75, c.pt.t));
      }
      if (k === 'lid') {
        const r = c.pt.t;
        bare = ss(0.2, 0.11, r);
        L = clamp(0.16 + r * 0.3, 0.1, 0.36);
        m.ao[i] = c.pt.s > 0 ? 0.8 : 0.95;
      }
    }
    m.len[i] = L;
    const fl = len(fx, fy, fz) || 1;
    m.flow[i * 3] = fx / fl;
    m.flow[i * 3 + 1] = fy / fl;
    m.flow[i * 3 + 2] = fz / fl;
    m.bare[i] = bare;
    const [root, tip] = D.color(c, 0.5);
    const under2 = mix3(root, tip, 0.3).map((q) => q * 0.62);
    let col = under2;
    if (bare > 0) {
      const t =
        tint ||
        (c.pt?.kind === 'lid' ? D.skin.rim : c.pt?.kind === 'earIn' ? D.skin.ear : D.skin.rim);
      col = mix3(col, t, clamp(bare * (c.pt?.kind === 'earIn' ? 2.2 : 1)));
    }
    m.col.set(col, i * 3);
  }
}

function top4(w, SI, SW, o) {
  // the four strongest bones, as bytes that sum to exactly 255
  let s = 0;
  const b = [0, 0, 0, 0];
  const v = [0, 0, 0, 0];
  for (let q = 0; q < NB; q++) {
    const x = w[q];
    if (x <= v[3]) continue;
    let k = 3;
    while (k > 0 && x > v[k - 1]) {
      v[k] = v[k - 1];
      b[k] = b[k - 1];
      k--;
    }
    v[k] = x;
    b[k] = q;
  }
  for (const x of v) s += x;
  let t = 0;
  for (let k = 3; k > 0; k--) {
    const r = Math.round((v[k] / s) * 255);
    SI[o + k] = b[k];
    SW[o + k] = r;
    t += r;
  }
  SI[o] = b[0];
  SW[o] = 255 - t;
}
const enc = (v) => Math.round(sqrt(clamp(v)) * 255); // colours are stored as square roots to keep the darks smooth

function packSkin(meshes) {
  const n = meshes.reduce((s, m) => s + m.n, 0);
  const ni = meshes.reduce((s, m) => s + m.I.length, 0);
  const o = {
    pos: new Float32Array(n * 3),
    nor: new Int8Array(n * 4),
    col: new Uint8Array(n * 4),
    flow: new Int8Array(n * 4),
    si: new Uint8Array(n * 4),
    sw: new Uint8Array(n * 4),
    idx: new Uint32Array(ni),
    n,
  };
  let b = 0;
  let t = 0;
  for (const m of meshes) {
    o.pos.set(m.V, b * 3);
    for (let i = 0; i < m.I.length; i++) o.idx[t + i] = m.I[i] + b;
    t += m.I.length;
    for (let i = 0; i < m.n; i++) {
      const j = (b + i) * 4;
      for (let k = 0; k < 3; k++) {
        o.nor[j + k] = Math.round(m.N[i * 3 + k] * 127);
        o.flow[j + k] = Math.round(m.flow[i * 3 + k] * 127);
        o.col[j + k] = enc(m.col[i * 3 + k]);
      }
      o.nor[j + 3] = Math.round(m.ao[i] * 127);
      o.flow[j + 3] = Math.round(m.bare[i] * 127);
      o.col[j + 3] = Math.round(m.ao[i] * 255);
      top4(m.W.subarray(i * NB, i * NB + NB), o.si, o.sw, j);
    }
    b += m.n;
  }
  return o;
}
function growFur(A, meshes, count, thick) {
  const D = A.dog;
  const C = D.coat;
  const rnd = rng(11);
  const wide = (L) => clamp(0.02 + L * 0.0125, 0.022, C.wide ?? 0.07) * thick;
  let tot = 0;
  const nt = meshes.reduce((s, m) => s + m.I.length / 3, 0);
  const cum = new Float64Array(nt);
  const who = new Uint8Array(nt);
  const tri = new Uint32Array(nt);
  let ti = 0;
  // hairs per unit area rise where they are short, so the coat is equally opaque everywhere
  meshes.forEach((m, mi) => {
    for (let t = 0; t < m.I.length; t += 3) {
      const a = m.I[t] * 3;
      const b = m.I[t + 1] * 3;
      const c = m.I[t + 2] * 3;
      const V = m.V;
      const ux = V[b] - V[a];
      const uy = V[b + 1] - V[a + 1];
      const uz = V[b + 2] - V[a + 2];
      const vx = V[c] - V[a];
      const vy = V[c + 1] - V[a + 1];
      const vz = V[c + 2] - V[a + 2];
      const ar = 0.5 * len(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      const L = (m.len[a / 3] + m.len[b / 3] + m.len[c / 3]) / 3;
      const bare = (m.bare[a / 3] + m.bare[b / 3] + m.bare[c / 3]) / 3;
      const face = V[a] > A.J.head[0] ? 1.35 : 1;
      tot += ar * (1 / (max(L, 0.3) * wide(L)) + 6) * (1 - bare) * face;
      cum[ti] = tot;
      who[ti] = mi;
      tri[ti++] = t;
    }
  });
  const o = {
    root: new Float32Array(count * 3),
    nor: new Int8Array(count * 4),
    dir: new Int16Array(count * 4),
    lock: new Int16Array(count * 4),
    col: new Uint8Array(count * 4),
    tip: new Uint8Array(count * 4),
    par: new Uint8Array(count * 4),
    si: new Uint8Array(count * 4),
    sw: new Uint8Array(count * 4),
    n: 0,
  };
  const wb = new Float32Array(NB);
  let n = 0;
  const p = [0, 0, 0];
  const nn = [0, 0, 0];
  const f = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    // visit the surface in scattered order, so drawing fewer hairs thins the coat evenly
    const target = ((((i * 104729) % count) + rnd()) / count) * tot;
    let lo = 0;
    let hi = nt - 1;
    while (lo < hi) {
      const md = (lo + hi) >> 1;
      cum[md] < target ? (lo = md + 1) : (hi = md);
    }
    const m = meshes[who[lo]];
    const t = tri[lo];
    let u = rnd();
    let v = rnd();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;
    const a = m.I[t];
    const b = m.I[t + 1];
    const c = m.I[t + 2];
    const L1 = (r) => r[a] * w + r[b] * u + r[c] * v;
    const L3 = (r, q) => {
      for (let k = 0; k < 3; k++) q[k] = r[a * 3 + k] * w + r[b * 3 + k] * u + r[c * 3 + k] * v;
    };
    if (L1(m.bare) > 0.3 + rnd() * 0.3) continue;
    L3(m.V, p);
    L3(m.N, nn);
    L3(m.flow, f);
    const nl = len(...nn) || 1;
    nn[0] /= nl;
    nn[1] /= nl;
    nn[2] /= nl;
    const base = L1(m.len);
    let L = base * (0.72 + rnd() * 0.5);
    // slow swirl in the lie of the coat, plus a little disorder per hair
    const mess = C.mess ?? 1;
    const sw = noise(p[0] * 0.12, p[1] * 0.12, p[2] * 0.12 + 9) * 0.32 * clamp(base / 3) * mess;
    const j = 0.24 * mess;
    f[0] += (rnd() - 0.5) * j;
    f[1] += (rnd() - 0.5) * j + sw * 0.4;
    f[2] += (rnd() - 0.5) * j + sw * 0.5;
    const dn = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2];
    for (let k = 0; k < 3; k++) f[k] -= nn[k] * dn;
    const fl = len(...f) || 1;
    // hairs gather toward the nearest lock centre
    const cs = lerp(0.3, 1.7, clamp(base / 6));
    const X = floor(p[0] / cs);
    const Y = floor(p[1] / cs);
    const Z = floor(p[2] / cs);
    let bd = 1e9;
    let bx = 0;
    let by = 0;
    let bz = 0;
    for (let q = X - 1; q <= X + 1; q++) {
      for (let r = Y - 1; r <= Y + 1; r++) {
        for (let s = Z - 1; s <= Z + 1; s++) {
          const hx = (q + hash(q, r, s)) * cs;
          const hy = (r + hash(q + 51, r, s)) * cs;
          const hz = (s + hash(q, r + 77, s)) * cs;
          const d = (hx - p[0]) ** 2 + (hy - p[1]) ** 2 + (hz - p[2]) ** 2;
          if (d < bd) {
            bd = d;
            bx = hx;
            by = hy;
            bz = hz;
          }
        }
      }
    }
    const lock = hash(Math.round(bx * 97), Math.round(by * 97), Math.round(bz * 97));
    const cl = (C.clump ?? 0.66) * clamp(base / 2.6);
    const gx = bx - p[0];
    const gy = by - p[1];
    const gz = bz - p[2];
    const gd = gx * nn[0] + gy * nn[1] + gz * nn[2];
    L *= lerp(1, 0.78 + lock * 0.44, clamp(base / 3));
    for (let q = 0; q < NB; q++) {
      wb[q] = m.W[a * NB + q] * w + m.W[b * NB + q] * u + m.W[c * NB + q] * v;
    }
    top4(wb, o.si, o.sw, n * 4);
    const ww = {};
    for (let q = 0; q < NB; q++) if (wb[q] > 0.002) ww[BASE[q]] = (ww[BASE[q]] || 0) + wb[q];
    const pt = m.patch && { kind: m.patch.kind[a], t: L1(m.patch.t), s: L1(m.patch.s) };
    const k3 = n * 3;
    const k4 = n * 4;
    const [rc, tc, band = 0.5] = D.color(ctx(A, p, nn, ww, pt), rnd());
    const sh =
      (ww.head > 0.5 ? 0.74 + rnd() * 0.48 : 0.84 + rnd() * 0.3) *
      lerp(1, 0.86 + lock * 0.28, clamp(base / 2));
    for (let k = 0; k < 3; k++) {
      o.root[k3 + k] = p[k] - nn[k] * 0.06;
      o.nor[k4 + k] = Math.round(nn[k] * 127);
      o.dir[k4 + k] = Math.round((f[k] / fl) * 32767);
      o.lock[k4 + k] = Math.round(
        clamp((((k ? (k > 1 ? gz : gy) : gx) - nn[k] * gd) * cl) / 4, -1, 1) * 32767,
      );
      o.col[k4 + k] = enc(rc[k] * sh);
      o.tip[k4 + k] = enc(tc[k] * sh);
    }
    o.nor[k4 + 3] = Math.round(L1(m.ao) * 127);
    o.dir[k4 + 3] = Math.round(clamp(L / 20) * 32767);
    o.lock[k4 + 3] = Math.round(lock * 32767);
    o.col[k4 + 3] = Math.round(band * 255);
    o.tip[k4 + 3] = Math.round(
      clamp((ww.chest || 0) + (ww.spine || 0) * 0.8 + (ww.fSc || 0) * 0.5) * 255,
    ); // how much this hair rides on the breath
    const lift = (C.lift ?? 1) * (lerp(0.3, 0.3, clamp(base / 4)) + rnd() * 0.2);
    o.par[k4] = Math.round(clamp(lift) * 255);
    o.par[k4 + 1] = Math.floor(rnd() * 256);
    o.par[k4 + 2] = Math.round(clamp(((0.03 + rnd() * 0.05) * mess) / 0.25) * 255);
    o.par[k4 + 3] = Math.round(clamp((wide(base) * (0.75 + rnd() * 0.5)) / 0.2) * 255);
    n++;
  }
  o.n = n;
  return o;
}
function collarMesh(A) {
  // a strap that follows the neck all the way round
  const { C, n } = A.collar;
  const u = norm(cross(n, [0, 0, 1]));
  const v = cross(u, n);
  const N = 72;
  const R = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * PI;
    const d = add(mulv(u, cos(a)), mulv(v, sin(a)));
    let r = 18 * A.S.size;
    for (let k = 0; k < 60; k++) {
      const q = add(C, d, r);
      const e = A.field(q[0], q[1], q[2], A.parts);
      r -= e * 0.8;
      if (abs(e) < 0.01) break;
    }
    R.push([d, r + max(0, A.dog.coat.len.neck - 3.4) * 0.17 * A.S.size]);
  }
  for (let k = 0; k < 3; k++) {
    const o = R.map((q) => q[1]);
    R.forEach((q, i) => {
      q[1] = (o[(i + N - 1) % N] + o[i] * 2 + o[(i + 1) % N]) / 4;
    });
  }
  const w = 1.05;
  const t = 0.3;
  const prof = [
    [-w, 0],
    [-w, t * 0.8],
    [-w * 0.85, t],
    [w * 0.85, t],
    [w, t * 0.8],
    [w, 0],
  ];
  const P = [];
  const I = [];
  const m = prof.length;
  for (const [d, r] of R) for (const [a, h] of prof) P.push(...add(add(C, d, r + 0.55 + h), n, a));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      const b = ((i + 1) % N) * m + j;
      I.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  let low = 0;
  R.forEach(([d], i) => {
    if (d[0] * 0.55 - d[1] > R[low][0][0] * 0.55 - R[low][0][1]) low = i;
  });
  return {
    pos: new Float32Array(P),
    idx: new Uint16Array(I),
    tag: add(C, R[low][0], R[low][1] + 1.1),
    dir: R[low][0],
  };
}
function noseMesh(A, cell = 0.075) {
  const E = (x, y, z, cx, cy, cz, a, b, c, rz = 0, ry = 0) => {
    x -= cx;
    y -= cy;
    z -= cz;
    const X = x * cos(ry) - z * sin(ry);
    const Z = x * sin(ry) + z * cos(ry);
    const u = (X * cos(rz) + y * sin(rz)) / a;
    const v = (y * cos(rz) - X * sin(rz)) / b;
    const w = Z / c;
    const k = len(u, v, w);
    return (k * (k - 1)) / (len(u / a, v / b, w / c) || 1);
  };
  const solid = (x, y, z) => {
    let d = smin(
      E(x, y, z, -0.25, 0.28, 0, 1.3, 1.02, 1.3),
      E(x, y, z, -0.3, -0.02, 0.92, 1.12, 0.86, 0.74, 0, -0.35),
      0.5,
    ); // dome and the two wings
    d = smin(d, E(x, y, z, -0.32, -0.82, 0, 1.02, 0.8, 0.62), 0.5);
    return smin(d, E(x, y, z, 0.35, -0.28, 0, 0.62, 0.72, 0.34), 0.35); // the bridge between the nostrils
  };
  const f = (x, y, z) => {
    z = abs(z);
    let d = solid(x, y, z);
    const hole = smin(
      E(x, y, z, 0.72, -0.12, 0.62, 0.8, 0.33, 0.3, 0.1, -0.25),
      E(x, y, z, 0.28, -0.42, 1.22, 0.85, 0.13, 0.62, 0, -0.5),
      0.16,
    ); // round in front, then a slit that curls back along the side
    d = -smin(-d, hole, 0.12);
    d = -smin(-d, len(0, max(y + 0.05, 0), z) - 0.035 + (x < 0.2 ? 0.2 - x : 0), 0.16); // the centre groove
    return d + (noise(x * 8, y * 8, z * 8) * 0.55 + noise(x * 15, y * 15, z * 15) * 0.35) * 0.02;
  };
  const m = polygonise([-2.2, -2.2, -2.4], [2.2, 2.2, 2.4], cell, null, f, []);
  normals(m, f, [], 0.05);
  const ao = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n; i++) {
    ao.fill(
      exp(min(solid(m.V[i * 3], m.V[i * 3 + 1], abs(m.V[i * 3 + 2])) + 0.03, 0) * 9) *
        (0.72 + 0.28 * ss(-1.4, 0.4, m.V[i * 3 + 1])),
      i * 3,
      i * 3 + 3,
    );
  } // dark inside the nostrils
  return { pos: m.V, nor: m.N, idx: m.I, ao };
}

export function build(dog, count, thick, rough = 1) {
  // dog: one of the five by id, or a dog somebody made; rough: a coarser body, for a quick look
  const id = typeof dog === 'string' ? dog : dog.id;
  const t0 = Date.now();
  const A = anatomy(dogOf(dog));
  const s = A.S.size;
  const J = A.J;
  const hs = A.hs;
  const x1 = J.head[0] + 24 * hs;
  const top = J.head[1] + 9 * hs;
  const body = polygonise(
    [J.tail6[0] - 4, -0.6, -15 * s],
    [J.head[0] + 4, top - 4, 14.5 * s],
    0.5 * s * rough,
    (x, y) => A.cut(x, y) < 0.55,
    A.field,
    A.parts,
  );
  normals(body, A.field, A.parts, 0.25);
  const head = polygonise(
    [J.neck[0] - 2, J.head[1] - 14 * hs, -9 * hs],
    [x1, top, 8.6 * hs],
    0.21 * hs * rough,
    (x, y) => A.cut(x, y) > -0.55,
    A.field,
    A.parts,
  );
  normals(head, A.field, A.parts, 0.12);
  if (A.dog.collar) {
    const n = norm(sub(J.head, J.neck));
    const a = -0.3;
    A.collar = {
      C: mix3(J.neck, J.head, 0.47),
      n: [n[0] * cos(a) - n[1] * sin(a), n[0] * sin(a) + n[1] * cos(a), 0],
    };
  }
  const t1 = Date.now();
  skin(A, body, 10);
  skin(A, head, 16);
  occlusion(A, body);
  occlusion(A, head);
  const all = [body, head, earPatch(A), lidPatch(A)];
  const t2 = Date.now();
  all.forEach((m) => lay(A, m));
  const skinOut = packSkin(all);
  const t3 = Date.now();
  const fur = growFur(A, all, count, thick);
  const nose = noseMesh(A);
  const t4 = Date.now();
  const eyes = [1, -1].map((sd) => eyeFrame(A, sd));
  const collar = A.collar && collarMesh(A);
  return {
    id,
    J,
    hs,
    O: A.O,
    eyes,
    collar,
    R: A.EYE.R,
    nose,
    noseAt: A.NOSE.C,
    noseS: A.NOSE.s * hs,
    muzLen: A.H.muzLen,
    muzW: A.H.muzW,
    muzH: A.H.muzH,
    hinge: A.hinge,
    skin: skinOut,
    fur,
    size: s,
    legs: A.S.legs,
    tailLen: A.TL.len * s,
    ms: [t1 - t0, t2 - t1, t3 - t2, t4 - t3],
  };
}
// ---- the same dog for the drawn picture: a few hundred flat patches and some tufts of fur, ready in a moment
export function sketch(dog) {
  const A = anatomy(dogOf(dog));
  const s = A.S.size;
  const J = A.J;
  const hs = A.hs;
  const top = J.head[1] + 9 * hs;
  const D = A.dog;
  const rnd = rng(5);
  const V = [];
  const nor = [];
  const col = [];
  const si = [];
  const sw = [];
  const Q = [];
  const kind = [];
  const T = [];
  const stout = (x, y, z, use) =>
    A.field(x, y, z, use) -
    s *
      (0.12 + 0.75 * ss(J.tail0[0] - 1, J.tail2[0], x) + 0.5 * ss(24, 15, y / s) * ss(4, 9, y / s)); // thin legs and tails would fall through a grid this wide
  const body = polygonise(
    [J.tail6[0] - 5, -0.9, -15.5 * s],
    [J.head[0] + 4, top - 4, 15 * s],
    2.75 * s,
    (x, y) => A.cut(x, y) < 3.2,
    stout,
    A.parts,
  );
  const head = polygonise(
    [J.neck[0] - 4, J.head[1] - 15 * hs, -9.5 * hs],
    [J.head[0] + 24 * hs, top, 9 * hs],
    1.12 * hs,
    (x, y) => A.cut(x, y) > -2.2,
    A.field,
    A.parts,
  );
  normals(body, A.field, A.parts, 0.6);
  normals(head, A.field, A.parts, 0.3);
  if (D.collar) {
    const n = norm(sub(J.head, J.neck));
    const a = -0.3;
    A.collar = {
      C: mix3(J.neck, J.head, 0.47),
      n: [n[0] * cos(a) - n[1] * sin(a), n[0] * sin(a) + n[1] * cos(a), 0],
    };
  }
  skin(A, body, 2);
  skin(A, head, 3);
  occlusion(A, body);
  occlusion(A, head);
  const ear = earPatch(A);
  const put = (m, quads, k) => {
    const o = V.length / 3;
    const want = [0, 0, 0, 0];
    const w = [0, 0, 0, 0];
    lay(A, m);
    for (let i = 0; i < m.n; i++) {
      // the coat fills the body out a little
      const c = Object.assign(where(A, m, i), { broad: true });
      const shades = [0.08, 0.3, 0.5, 0.7, 0.92].map((r) => {
        const [root, tip, band = 0.5] = D.color(c, r);
        return mix3(root, tip, clamp(1.22 - band, 0.3, 0.8));
      });
      const bare = m.bare[i];
      const L =
        min(m.len[i], 12) *
        (k === 1 ? 0.1 : c.head > 0.4 ? 0.16 : c.fore + c.hind > 0.6 ? 0.16 : 0.26) *
        (1 - bare);
      const q = i * 3;
      V.push(m.V[q] + m.N[q] * L, m.V[q + 1] + m.N[q + 1] * L, m.V[q + 2] + m.N[q + 2] * L);
      nor.push(m.N[q], m.N[q + 1], m.N[q + 2]);
      const t = [0, 1, 2].map((k) => shades.reduce((a, v) => a + v[k], 0) / 5);
      const a = clamp(bare * (c.pt?.kind === 'earIn' ? 2.2 : 1));
      const b = mix3(t, [m.col[q], m.col[q + 1], m.col[q + 2]], a).map(
        (v) => v * lerp(0.55, 1, m.ao[i]),
      );
      col.push(...b);
      top4(m.W.subarray(i * NB, i * NB + NB), want, w, 0);
      si.push(...want);
      sw.push(...w);
    }
    for (const [a, b, c, d] of quads) {
      Q.push(a + o, b + o, c + o, d + o);
      kind.push(k);
    }
    for (const [a, , c] of quads) {
      // tufts, more of them where the coat is long
      const L = (m.len[a] + m.len[c]) / 2;
      if (m.bare[a] > 0.3 || (k === 1 && L < 1.4)) continue;
      const many = k === 2 ? 0.32 : clamp((L - 0.9) * 0.42, 0.12, 1.15);
      for (let n = many; n > 0; n--) {
        if (rnd() > n) continue;
        const u = rnd();
        const P = [];
        const N = [];
        const F = [];
        const C = [];
        for (let q = 0; q < 3; q++) {
          P.push(lerp(m.V[a * 3 + q], m.V[c * 3 + q], u));
          N.push(lerp(m.N[a * 3 + q], m.N[c * 3 + q], u));
          F.push(lerp(m.flow[a * 3 + q], m.flow[c * 3 + q], u) + (rnd() - 0.5) * 0.35);
          C.push(lerp(col[(a + o) * 3 + q], col[(c + o) * 3 + q], u));
        }
        T.push({
          q: Q.length / 4 - 1,
          at: a + o,
          P,
          N,
          F: norm(F),
          L: L * (0.8 + rnd() * 0.7),
          C: ((k) => C.map((v) => v * k))(0.88 + rnd() * 0.38),
        });
      }
    }
  };
  const pairs = (I) => {
    const out = [];
    for (let i = 0; i < I.length; i += 6) {
      const [a, b, c, , d, e] = I.subarray(i, i + 6);
      out.push(d === c ? [a, b, c, e] : [a, d, b, c]);
    }
    return out;
  }; // two triangles make one patch
  put(body, pairs(body.I), 0);
  put(head, pairs(head.I), 2);
  {
    const quads = [];
    let o = 0;
    for (const e of A.ears) {
      for (const face of [1, -1]) {
        const us = [0, 0.16, 0.34, 0.52, 0.7, 0.86, 1].map((u) => Math.round(u * e.n));
        const vs = [0, 3, 7, 11, 14];
        const flip = face > 0 !== e.side > 0;
        for (let i = 0; i < us.length - 1; i++) {
          for (let j = 0; j < 4; j++) {
            const a = o + us[i] * 15 + vs[j];
            const b = o + us[i] * 15 + vs[j + 1];
            const c = o + us[i + 1] * 15 + vs[j];
            const d = o + us[i + 1] * 15 + vs[j + 1];
            quads.push(flip ? [a, b, d, c] : [a, c, d, b]);
          }
        }
        o += (e.n + 1) * 15;
      }
    }
    put(ear, quads, 1);
  }
  {
    const to = new Int32Array(V.length / 3).fill(-1);
    const keep = [];
    for (const q of Q) {
      if (to[q] < 0) {
        to[q] = keep.length;
        keep.push(q);
      }
    }
    const pick = (a, k) => keep.flatMap((i) => a.slice(i * k, i * k + k));
    Q.forEach((q, i) => {
      Q[i] = to[q];
    });
    for (const t of T) t.at = to[t.at];
    for (const [arr, k] of [
      [V, 3],
      [nor, 3],
      [col, 3],
      [si, 4],
      [sw, 4],
    ]) {
      const v = pick(arr, k);
      arr.length = 0;
      for (const x of v) arr.push(x);
    }
  } // only the points that patches use
  const nose = noseMesh(A, 0.52);
  const strap = A.collar && collarMesh(A);
  const U8 = (a) => new Uint8Array(a);
  const n = V.length / 3;
  const tufts = {
    n: T.length,
    at: new Uint16Array(T.map((t) => t.at)),
    P: new Float32Array(T.flatMap((t) => t.P)),
    N: new Float32Array(T.flatMap((t) => t.N)),
    F: new Float32Array(T.flatMap((t) => t.F)),
    L: new Float32Array(T.map((t) => t.L)),
    C: new Float32Array(T.flatMap((t) => t.C)),
  };
  let band = null;
  if (strap) {
    const m = 6;
    const N = 72;
    const P = [];
    const B = [];
    for (let i = 0; i < N; i += 4) {
      for (const j of [1, 4]) P.push(...strap.pos.subarray((i * m + j) * 3, (i * m + j) * 3 + 3));
    }
    for (let i = 0; i < N / 4; i++) {
      const a = i * 2;
      const b = ((i + 1) % (N / 4)) * 2;
      B.push(a, a + 1, b + 1, b);
    }
    band = { pos: new Float32Array(P), quads: new Uint16Array(B), tag: strap.tag };
  }
  return {
    id: typeof dog === 'string' ? dog : dog.id,
    J,
    hs,
    O: A.O,
    size: s,
    noseAt: A.NOSE.C,
    noseS: A.NOSE.s * hs,
    muzLen: A.H.muzLen,
    muzW: A.H.muzW,
    hinge: A.hinge,
    R: A.EYE.R,
    eyes: [1, -1].map((sd) => eyeFrame(A, sd)),
    legs: A.S.legs,
    skin: { pos: new Float32Array(V), nor: new Float32Array(nor), si: U8(si), sw: U8(sw), n },
    col: new Float32Array(col),
    quads: new Uint16Array(Q),
    kind: U8(kind),
    tufts,
    nose: { pos: nose.pos, quads: new Uint16Array(pairs(nose.idx).flat()) },
    band,
  };
}
