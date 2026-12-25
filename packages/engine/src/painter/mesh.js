// Everything without hair is a net of points: here are the shapes, and all of them together.
import { normals } from './model.js';

const { PI, cos, sin } = Math;

/** The faces of a net of points, row by row; closed: every row is a ring. */
export function grid(rows, columns, closed = false) {
  const out = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < (closed ? columns : columns - 1); j++) {
      const next = (j + 1) % columns;
      const [a, b] = [i * columns + j, i * columns + next];
      out.push(a, a + columns, b, a + columns, b + columns, b);
    }
  }
  return out;
}

/** A ball that looks along x. */
export function ball(rows = 30, columns = 40) {
  const P = [];
  for (let i = 0; i < rows; i++) {
    const u = (i / (rows - 1)) * PI;
    for (let j = 0; j < columns; j++) {
      const v = (j / columns) * 2 * PI;
      P.push([cos(u), sin(u) * cos(v), sin(u) * sin(v)]);
    }
  }
  return { P, F: grid(rows, columns, true) };
}

/** Several nets as one. */
export class Mesh {
  parts = [];
  count = 0;
  /** The first one, given as long rows of numbers. */
  first(V, F, N, C, M) {
    this.parts.push({ V, F, N, C, M });
    this.count = V.length / 3;
  }
  /** One more. up: which way it looks at every point, if that is known; wet: how much it shines, sharp: how small the
   * shine is. */
  add(points, faces, up, colours, wet, sharp) {
    const V = Float32Array.from(points.flat());
    this.parts.push({
      V,
      N: up ? up.flat() : normals(V, faces, new Float32Array(V.length)),
      F: faces.map((k) => k + this.count),
      C: colours.flat(),
      M: points.flatMap(() => [wet, sharp, 0]),
    });
    this.count += points.length;
  }
  all() {
    const join = (key, Kind) => {
      const out = new Kind(this.parts.reduce((sum, part) => sum + part[key].length, 0));
      let at = 0;
      for (const part of this.parts) {
        out.set(part[key], at);
        at += part[key].length;
      }
      return out;
    };
    return {
      V: join('V', Float32Array),
      F: join('F', Int32Array),
      N: join('N', Float32Array),
      C: join('C', Float32Array),
      M: join('M', Float32Array),
    };
  }
}
