// Maths, signed distance primitives and meshing. No Three.js here: this file runs inside a worker.
const { abs, sqrt, min, max, floor } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const len = (x, y, z) => sqrt(x * x + y * y + z * z);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a) => {
  const l = len(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const turn = (v, ax, a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = dot(v, ax) * (1 - c);
  const q = cross(ax, v);
  return [
    v[0] * c + q[0] * s + ax[0] * k,
    v[1] * c + q[1] * s + ax[1] * k,
    v[2] * c + q[2] * s + ax[2] * k,
  ];
};

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y, z) {
  // value noise, -1..1
  const X = floor(x);
  const Y = floor(y);
  const Z = floor(z);
  let u = x - X;
  let v = y - Y;
  let w = z - Z;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const a = hash(X, Y, Z);
  const b = hash(X + 1, Y, Z);
  const c = hash(X, Y + 1, Z);
  const d = hash(X + 1, Y + 1, Z);
  const e = hash(X, Y, Z + 1);
  const f = hash(X + 1, Y, Z + 1);
  const g = hash(X, Y + 1, Z + 1);
  const h = hash(X + 1, Y + 1, Z + 1);
  const p = a + (b - a) * u;
  const q = c + (d - c) * u;
  const r = e + (f - e) * u;
  const s = g + (h - g) * u;
  const m = p + (q - p) * v;
  const n = r + (s - r) * v;
  return (m + (n - m) * w) * 2 - 1;
}
export const fbm = (x, y, z, o = 3) => {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * noise(x, y, z);
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    a *= 0.5;
  }
  return s;
};

const LUT = 96;
export function table(rows) {
  // smooth, overshoot-free resample of [t, a, b, c...] rows
  const n = rows[0].length - 1;
  const last = rows.length - 1;
  const t0 = rows[0][0];
  const t1 = rows[last][0];
  const out = [];
  for (let c = 0; c < n; c++) {
    const a = new Float64Array(LUT + 2);
    const v = (i) => rows[i][c + 1];
    const sl = rows.map((r, i) => {
      if (!i || i === last) return 0;
      const d0 = (v(i) - v(i - 1)) / (r[0] - rows[i - 1][0]);
      const d1 = (v(i + 1) - v(i)) / (rows[i + 1][0] - r[0]);
      return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
    });
    for (const [e, o] of [
      [0, 1],
      [last, last - 1],
    ]) {
      sl[e] = (v(o) - v(e)) / (rows[o][0] - rows[e][0]);
    }
    for (let k = 0; k <= LUT; k++) {
      const x = lerp(t0, t1, k / LUT);
      let i = 0;
      while (i < last - 1 && x > rows[i + 1][0]) i++;
      const h = rows[i + 1][0] - rows[i][0];
      const s = (x - rows[i][0]) / h;
      const s2 = s * s;
      const s3 = s2 * s;
      a[k] =
        (2 * s3 - 3 * s2 + 1) * v(i) +
        (s3 - 2 * s2 + s) * h * sl[i] +
        (3 * s2 - 2 * s3) * v(i + 1) +
        (s3 - s2) * h * sl[i + 1];
    }
    a[LUT + 1] = a[LUT];
    out.push(a);
  }
  return out;
}
function section(a, ra, b, rb, p) {
  // distance to a superellipse, first order
  const u = abs(a) / ra;
  const v = abs(b) / rb;
  if (p < 2.02) {
    const k = sqrt(u * u + v * v);
    if (k < 1e-6) return -min(ra, rb);
    const gx = u / ra;
    const gy = v / rb;
    return ((k - 1) * k) / sqrt(gx * gx + gy * gy);
  }
  const k = (u ** p + v ** p) ** (1 / p);
  if (k < 1e-6) return -min(ra, rb);
  const gx = u ** (p - 1) / ra;
  const gy = v ** (p - 1) / rb;
  return (k - 1) / (k ** (1 - p) * sqrt(gx * gx + gy * gy));
}
const cap = (d, o) => {
  if (o > 0) {
    const m = max(d, 0);
    return sqrt(o * o + m * m);
  }
  return max(d, o);
}; // o: signed overshoot past an end

// loft along x: rows of [x, top, middle, bottom, half width, power, keel]
export function xloft(rows, k, bone) {
  const T = table(rows.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5] ?? 2, r[6] ?? 0]));
  const x0 = rows[0][0];
  const x1 = rows.at(-1)[0];
  return {
    k,
    bone,
    f(x, y, z) {
      const s = clamp((x - x0) / (x1 - x0)) * LUT;
      const i = s | 0;
      const q = s - i;
      const g = (c) => T[c][i] + (T[c][i + 1] - T[c][i]) * q;
      const mid = g(1);
      const up = y > mid;
      const r = max(up ? g(0) - mid : mid - g(2), 0.05);
      const e = g(5);
      let hw = max(g(3), 0.05);
      if (!up && e > 0) {
        const t = min((mid - y) / r, 1);
        hw *= 1 - e * t * t;
      } // narrower toward the breastbone
      return cap(section(y - mid, r, z, hw, g(4)), max(x0 - x, x - x1));
    },
  };
}
// loft between two points: rows of [t, front/top radius, back/bottom radius, side radius]
export function loft(A, B, rows, k, bone) {
  const T = table(rows);
  const d = sub(B, A);
  const L = len(...d);
  const u = [d[0] / L, d[1] / L, d[2] / L];
  const s = norm([-u[2] * u[0], -u[2] * u[1], 1 - u[2] * u[2]]);
  const f = cross(s, u);
  const [ax, ay, az] = A;
  return {
    k,
    bone,
    f(x, y, z) {
      x -= ax;
      y -= ay;
      z -= az;
      const w = x * u[0] + y * u[1] + z * u[2];
      const h = clamp(w / L) * LUT;
      const i = h | 0;
      const q = h - i;
      const g = (c) => T[c][i] + (T[c][i + 1] - T[c][i]) * q;
      const pf = x * f[0] + y * f[1] + z * f[2];
      const ps = x * s[0] + y * s[1] + z * s[2];
      const ra = g(pf > 0 ? 0 : 1);
      const rb = g(2);
      const o = max(-w, w - L);
      if (o <= 0) return max(section(pf, ra, ps, rb, 2), o);
      const rc = 0.8 * min(ra, rb);
      const a = pf / ra;
      const b = ps / rb;
      const c = o / rc;
      const k0 = sqrt(a * a + b * b + c * c);
      const m = a / ra;
      const n = b / rb;
      const e = c / rc; // rounded ends
      return (k0 * (k0 - 1)) / (sqrt(m * m + n * n + e * e) || 1);
    },
  };
}
export function ell(c, r, k, bone, rz = 0, ry = 0) {
  // ellipsoid turned by rz in the side plane, then ry about the vertical
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const [a, b, d] = r;
  const [px, py, pz] = c;
  const mr = min(a, b, d);
  return {
    k,
    bone,
    f(x, y, z) {
      x -= px;
      y -= py;
      z -= pz;
      const X = x * cy - z * sy;
      const Z = x * sy + z * cy;
      const u = (X * cz + y * sz) / a;
      const v = (y * cz - X * sz) / b;
      const w = Z / d;
      const k0 = sqrt(u * u + v * v + w * w);
      if (k0 < 1e-6) return -mr;
      const g = u / a;
      const h = v / b;
      const i = w / d;
      return (k0 * (k0 - 1)) / sqrt(g * g + h * h + i * i);
    },
  };
}
export const scaled = (p, s, o = [0, 0, 0]) => {
  const f = p.f;
  const i = 1 / s;
  const [a, b, c] = o;
  return { ...p, k: p.k * s, f: (x, y, z) => f((x - a) * i, (y - b) * i, (z - c) * i) * s };
};
export const smin = (a, b, k) => {
  const h = k - abs(a - b);
  return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0);
};

export function blend(use, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < use.length; i++) {
    const p = use[i];
    const e = p.f(x, y, z);
    const h = p.k - abs(d - e);
    d = (d < e ? d : e) - (h > 0 ? (h * h) / (4 * p.k) : 0);
  }
  return d;
}

// Surface nets over a grid. The left half mirrors the right; blocks far from the surface are skipped.
// F(x, y, z, parts) must accept z >= 0.
export function polygonise(lo, hi, h, keep, F, parts, mirror = true) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / h) + 1;
  let nz;
  let k0 = 0;
  if (mirror) {
    const half = Math.ceil(hi[2] / h);
    nz = half * 2 + 1;
    k0 = half;
    lo = [lo[0], lo[1], -half * h];
  } else {
    nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  }
  const G = new Float32Array(nx * ny * nz);
  const B = 8;
  const plane = nx * ny;
  for (let k = k0; k < nz; k += B) {
    for (let j = 0; j < ny; j += B) {
      for (let i = 0; i < nx; i += B) {
        const R = B * h * 0.87;
        const cx = lo[0] + (i + B / 2) * h;
        const cy = lo[1] + (j + B / 2) * h;
        const cz = lo[2] + (k + B / 2) * h;
        const c = F(cx, cy, cz, parts);
        const far = abs(c) > R * 1.7 + 1;
        let use = parts;
        if (!far && parts.length) {
          const ds = parts.map((p) => p.f(cx, cy, cz));
          const m = max(min(...ds), 0);
          use = parts.filter((p, q) => ds[q] < m + 3.4 * R + 5);
        }
        for (let kk = k; kk < min(nz, k + B); kk++) {
          for (let jj = j; jj < min(ny, j + B); jj++) {
            for (let ii = i; ii < min(nx, i + B); ii++) {
              G[ii + nx * jj + plane * kk] = far
                ? c
                : F(lo[0] + ii * h, lo[1] + jj * h, lo[2] + kk * h, use);
            }
          }
        }
      }
    }
  }
  if (mirror) {
    for (let k = 0; k < k0; k++) G.copyWithin(k * plane, (nz - 1 - k) * plane, (nz - k) * plane);
  }
  const V = [];
  const id = new Int32Array(G.length).fill(-1);
  const I = [];
  const sx = 1;
  const sy = nx;
  const sz = plane;
  const C = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const E = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0, o = nx * j + plane * k; i < nx - 1; i++, o++) {
        let m = 0;
        for (let c = 0; c < 8; c++) if (G[o + C[c]] < 0) m |= 1 << c;
        if (!m || m === 255) continue;
        let x = 0;
        let y = 0;
        let z = 0;
        let n = 0;
        for (const [a, b] of E) {
          if (((m >> a) & 1) !== ((m >> b) & 1)) {
            const ga = G[o + C[a]];
            const t = ga / (ga - G[o + C[b]]);
            x += lerp(a & 1, b & 1, t);
            y += lerp((a >> 1) & 1, (b >> 1) & 1, t);
            z += lerp(a >> 2, b >> 2, t);
            n++;
          }
        }
        const px = lo[0] + (i + x / n) * h;
        const py = lo[1] + (j + y / n) * h;
        const pz = lo[2] + (k + z / n) * h;
        if (keep && !keep(px, py, pz)) continue;
        id[o] = V.length / 3;
        V.push(px, py, pz);
      }
    }
  }
  const quad = (a, b, c, d, f) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const o = i + nx * j + plane * k;
        const s = G[o] < 0;
        if (s !== G[o + sx] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
        if (s !== G[o + sy] < 0) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], s);
        if (s !== G[o + sz] < 0) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], s);
      }
    }
  }
  return { V: new Float32Array(V), I: new Uint32Array(I), n: V.length / 3 };
}
export function normals(m, F, parts, e) {
  m.N = new Float32Array(m.V.length);
  for (let i = 0; i < m.n; i++) {
    const x = m.V[i * 3];
    const y = m.V[i * 3 + 1];
    const z = m.V[i * 3 + 2];
    const a = F(x + e, y, z, parts) - F(x - e, y, z, parts);
    const b = F(x, y + e, z, parts) - F(x, y - e, z, parts);
    const c = F(x, y, z + e, parts) - F(x, y, z - e, parts);
    const l = len(a, b, c) || 1;
    m.N[i * 3] = a / l;
    m.N[i * 3 + 1] = b / l;
    m.N[i * 3 + 2] = c / l;
  }
}
