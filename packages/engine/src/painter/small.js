// What is the same for all small pictures of a dog: how they are made from a large painting, and what a page has to know
// about them.
import { dot, sub, turn, unit } from './maths.js';
import { see } from './light.js';
import { COLOURS, shrink } from './shrink.js';

const { abs, ceil, floor, max, min, round, sqrt } = Math;
export const POINTS = 400; // pixels of a small dog per unit; one unit is as wide as the camera is far away

/** The part of a picture that a dog needs in a pose: left, top, right, bottom. cam: its spot is at (0, 0). */
export function bounds({ furlen }, { o, r, u, f, k }, { V }) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0, j = 0; j < V.length; i++, j += 3) {
    const a = V[j] - o[0];
    const b = V[j + 1] - o[1];
    const c = V[j + 2] - o[2];
    const by = k / (a * f[0] + b * f[1] + c * f[2]);
    const x = (a * r[0] + b * r[1] + c * r[2]) * by;
    const y = -(a * u[0] + b * u[1] + c * u[2]) * by;
    const fur = (furlen[i] * 1.15 + 0.4) * by; // it may stick out to every side
    if (x - fur < left) left = x - fur;
    if (x + fur > right) right = x + fur;
    if (y - fur < top) top = y - fur;
    if (y + fur > bottom) bottom = y + fur;
  }
  return [floor(left) - 2, floor(top) - 2, ceil(right) + 2, ceil(bottom) + 2];
}

/** One painting, made small: over times smaller. */
export const small = (paint, { W, H }, over) => shrink(paint, W, H, over, 0.6);

/** Some of its pixels, for the choice of colours. */
export function some({ colour, cover }, many = 6000) {
  const on = [];
  for (let i = 0; i < cover.length; i++) if (cover[i] > 0.7) on.push(i);
  const step = max(floor(on.length / many), 1);
  return on.filter((_, i) => i % step === 0).map((i) => [...colour.subarray(i * 3, i * 3 + 3)]);
}

/** For heads(): where each eye is in the picture, how much it looks at us, and whether it is shut. */
export function bothEyes(cam, { eyes, R }, controls, by = 1) {
  return [1, -1].map((k, i) => {
    const [x, y] = see(cam, eyes[i]);
    const way = turn(R, unit([0.72, 0.1, 0.69 * k]));
    return [x / by, y / by, dot(way, unit(sub(cam.o, eyes[i]))), controls[i]];
  });
}

/** Where a hat sits in each picture of a clip: the middle of its brim, and how far the head leans (pixels up for ten to the
 * right). pictures: the numbers of the colours, w wide, beginning at (left, top); seen: both eyes in every picture, see
 * bothEyes(); fine: so many pixels of the dog are one of the hat. */
export function heads(pictures, w, [left, top], seen, fine = 1) {
  const wide = max(...seen.map(([a, b]) => abs(b[0] - a[0]))); // as far apart are the eyes when the dog looks at us
  const out = pictures.map((k, i) => {
    const [[x1, y1, f1], [x2, y2, f2]] = seen[i];
    const turned = min(max((x2 - x1) / wide, -1), 1);
    const side = sqrt(1 - turned ** 2) * (f1 > f2 ? 1 : -1); // 1: it looks to the right, -1: to the left
    const x = (x1 + x2) / 2 - side * wide * 0.72;
    const y = (y1 + y2) / 2;
    const [u, v] = [round(x - left), round(y - top)];
    const first = max(v - round(wide * 1.7), 0);
    let crown = v - round(wide * 0.8);
    for (let j = first; j <= v; j++) {
      const row = k.subarray(j * w + max(u - 3, 0), j * w + u + 4);
      if (row.filter((c) => c > 0 && c <= COLOURS).length > 3) {
        crown = j;
        break;
      }
    }
    const lean = abs(turned) < 0.5 ? 0 : min(max((-(y2 - y1) / (x2 - x1)) * 10, -4), 4);
    return [x / fine, (crown + top) / fine, lean];
  });
  // it does not jump about
  const at = (i) => out[min(max(i, 0), out.length - 1)];
  return out.flatMap((now, i) =>
    now.map((v, k) => round((at(i - 1)[k] + v * 2 + at(i + 1)[k]) / 4)),
  );
}
