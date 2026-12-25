// A very small painter: fills flat shapes into a picture kept in memory, the nearer one on top. Shapes must not cave in.
// For a few thousand tiny shapes this takes a fraction of the time an ordinary canvas needs for the same picture.
const { min, max, ceil, floor, sin, cos, PI } = Math;
export const ink = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; // 0 to 255 each

export class Raster {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.p = new Float32Array(64);
  }
  resize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = this.canvas.width = w;
    this.h = this.canvas.height = h;
    this.image = new ImageData(w, h);
    this.c = new Uint32Array(this.image.data.buffer);
    this.z = new Float32Array(w * h);
    this.l = new Float32Array(h);
    this.r = new Float32Array(h);
    this.cl = new Float32Array(h);
    this.cr = new Float32Array(h);
    this.s = new Float32Array(h * 6);
    this.box = [0, 0, 0, 0];
    this.next = [w, h, 0, 0];
  }
  clear() {
    const [x0, y0, x1, y1] = this.box;
    const { w } = this;
    for (let y = y0; y < y1; y++) {
      this.c.fill(0, y * w + x0, y * w + x1);
      this.z.fill(0, y * w + x0, y * w + x1);
    }
    this.was = this.box;
    this.next = [this.w, this.h, 0, 0];
  }
  /** Put the finished picture on the canvas; only the part that changed. */
  show() {
    const a = this.was;
    const b = (this.box = this.next);
    if (b[2] <= b[0]) b.fill(0);
    const e = a[2] > a[0];
    const x0 = e ? min(a[0], b[0]) : b[0];
    const y0 = e ? min(a[1], b[1]) : b[1];
    const x1 = max(a[2], b[2]);
    const y1 = max(a[3], b[3]);
    if (x1 > x0) this.g.putImageData(this.image, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }

  /** Fill the first n points of this.p. z: larger is nearer; mix: how much covers what is there; clip: only inside the shape held with hold(). */
  fill(n, colour, z, mix = 1, clip = false) {
    const { p, l, r, w, h, c, z: Z, next } = this;
    let lo = 1e9;
    let hi = -1e9;
    for (let i = 1; i < n * 2; i += 2) {
      const y = p[i];
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    const y0 = max(ceil(lo - 0.5), 0);
    const y1 = min(floor(hi - 0.5), h - 1);
    if (!(y1 >= y0)) {
      this.y0 = 0;
      this.y1 = -1;
      return;
    }
    for (let y = y0; y <= y1; y++) {
      l[y] = 1e9;
      r[y] = -1e9;
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let xa = p[i * 2];
      let ya = p[i * 2 + 1];
      let xb = p[j * 2];
      let yb = p[j * 2 + 1];
      if (ya === yb) continue;
      if (ya > yb) {
        const x = xa;
        const y = ya;
        xa = xb;
        ya = yb;
        xb = x;
        yb = y;
      }
      const s = (xb - xa) / (yb - ya);
      const a = max(ceil(ya - 0.5), y0);
      const b = min(floor(yb - 0.5), y1);
      for (let y = a, x = xa + (a + 0.5 - ya) * s; y <= b; y++, x += s) {
        if (x < l[y]) l[y] = x;
        if (x > r[y]) r[y] = x;
      }
    }
    let left = w;
    let right = 0;
    for (let y = y0; y <= y1; y++) {
      let a = max(ceil(l[y] - 0.5), 0);
      let b = min(floor(r[y] - 0.5), w - 1);
      if (clip) {
        if (y < this.cy0 || y > this.cy1) continue;
        a = max(a, ceil(this.cl[y] - 0.5));
        b = min(b, floor(this.cr[y] - 0.5));
      }
      if (b < a) continue;
      if (a < left) left = a;
      if (b > right) right = b;
      const o = y * w;
      if (mix === 1) {
        for (let i = o + a, e = o + b; i <= e; i++) {
          if (z >= Z[i]) {
            Z[i] = z;
            c[i] = colour;
          }
        }
      } else {
        for (let i = o + a, e = o + b; i <= e; i++) {
          if (z >= Z[i] && c[i]) {
            const u = c[i];
            let v = 255 << 24;
            for (let k = 0; k < 24; k += 8) {
              v |= (((u >> k) & 255) * (1 - mix) + ((colour >> k) & 255) * mix) << k;
            }
            c[i] = v;
          }
        }
      }
    }
    if (right >= left) {
      if (left < next[0]) next[0] = left;
      if (y0 < next[1]) next[1] = y0;
      if (right >= next[2]) next[2] = right + 1;
      if (y1 >= next[3]) next[3] = y1 + 1;
    }
    this.y0 = y0;
    this.y1 = y1;
  }
  /** Fill the first four points of this.p with colours that run into each other. q: red, green and blue of each point. */
  blend(q, z) {
    const { p, l, r, s: C, w, h, c, z: Z, next } = this;
    let lo = 1e9;
    let hi = -1e9;
    for (let i = 1; i < 8; i += 2) {
      const y = p[i];
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    const y0 = max(ceil(lo - 0.5), 0);
    const y1 = min(floor(hi - 0.5), h - 1);
    if (!(y1 >= y0)) return;
    for (let y = y0; y <= y1; y++) {
      l[y] = 1e9;
      r[y] = -1e9;
    }
    for (let i = 0; i < 4; i++) {
      let a = i;
      let b = (i + 1) % 4;
      if (p[a * 2 + 1] === p[b * 2 + 1]) continue;
      if (p[a * 2 + 1] > p[b * 2 + 1]) {
        const t = a;
        a = b;
        b = t;
      }
      const xa = p[a * 2];
      const ya = p[a * 2 + 1];
      const d = 1 / (p[b * 2 + 1] - ya);
      const sx = (p[b * 2] - xa) * d;
      const A = a * 3;
      const B = b * 3;
      const m = max(ceil(ya - 0.5), y0);
      const n = min(floor(p[b * 2 + 1] - 0.5), y1);
      for (let y = m; y <= n; y++) {
        const t = (y + 0.5 - ya) * d;
        const x = xa + (y + 0.5 - ya) * sx;
        const u = y * 6;
        if (x < l[y]) {
          l[y] = x;
          C[u] = q[A] + (q[B] - q[A]) * t;
          C[u + 1] = q[A + 1] + (q[B + 1] - q[A + 1]) * t;
          C[u + 2] = q[A + 2] + (q[B + 2] - q[A + 2]) * t;
        }
        if (x > r[y]) {
          r[y] = x;
          C[u + 3] = q[A] + (q[B] - q[A]) * t;
          C[u + 4] = q[A + 1] + (q[B + 1] - q[A + 1]) * t;
          C[u + 5] = q[A + 2] + (q[B + 2] - q[A + 2]) * t;
        }
      }
    }
    let left = w;
    let right = 0;
    for (let y = y0; y <= y1; y++) {
      const a = max(ceil(l[y] - 0.5), 0);
      const b = min(floor(r[y] - 0.5), w - 1);
      if (b < a) continue;
      if (a < left) left = a;
      if (b > right) right = b;
      const u = y * 6;
      const d = 1 / max(r[y] - l[y], 1);
      const t = a + 0.5 - l[y];
      const dr = (C[u + 3] - C[u]) * d;
      const dg = (C[u + 4] - C[u + 1]) * d;
      const db = (C[u + 5] - C[u + 2]) * d;
      let R = C[u] + dr * t;
      let G = C[u + 1] + dg * t;
      let B = C[u + 2] + db * t;
      for (let i = y * w + a, e = y * w + b; i <= e; i++, R += dr, G += dg, B += db) {
        if (z >= Z[i]) {
          Z[i] = z;
          c[i] = 0xff000000 | (B << 16) | (G << 8) | R;
        }
      }
    }
    if (right >= left) {
      if (left < next[0]) next[0] = left;
      if (y0 < next[1]) next[1] = y0;
      if (right >= next[2]) next[2] = right + 1;
      if (y1 >= next[3]) next[3] = y1 + 1;
    }
  }
  hold() {
    this.cy0 = this.y0;
    this.cy1 = this.y1;
    for (let y = this.y0; y <= this.y1; y++) {
      this.cl[y] = this.l[y];
      this.cr[y] = this.r[y];
    }
  } // the last shape becomes the window for shapes filled with clip

  // ---- shapes made of points
  shape(points, colour, z, mix, clip) {
    for (let i = 0; i < points.length; i++) this.p[i] = points[i];
    this.fill(points.length / 2, colour, z, mix, clip);
  }
  oval(x, y, rx, ry, turn, colour, z, mix, clip) {
    const n = max(8, min(28, ceil(max(rx, ry) * 1.6)));
    const a = cos(turn);
    const b = sin(turn);
    const p = this.p;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 2 * PI;
      const u = cos(t) * rx;
      const v = sin(t) * ry;
      p[i * 2] = x + u * a - v * b;
      p[i * 2 + 1] = y + u * b + v * a;
    }
    this.fill(n, colour, z, mix, clip);
  }
  line(x0, y0, x1, y1, width, colour, z) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const k = width / 2 / (Math.hypot(dx, dy) || 1);
    const px = -dy * k;
    const py = dx * k;
    const ex = dx * k * 0.4;
    const ey = dy * k * 0.4;
    const p = this.p;
    p[0] = x0 - ex + px;
    p[1] = y0 - ey + py;
    p[2] = x1 + ex + px;
    p[3] = y1 + ey + py;
    p[4] = x1 + ex - px;
    p[5] = y1 + ey - py;
    p[6] = x0 - ex - px;
    p[7] = y0 - ey - py;
    this.fill(4, colour, z);
  }
  curve(x0, y0, cx, cy, x1, y1, width, colour, z, n = 7) {
    let a = x0;
    let b = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      this.line(a, b, x, y, width, colour, z);
      a = x;
      b = y;
    }
    this.oval(x0, y0, width / 2, width / 2, 0, colour, z);
    this.oval(x1, y1, width / 2, width / 2, 0, colour, z);
  }
}
