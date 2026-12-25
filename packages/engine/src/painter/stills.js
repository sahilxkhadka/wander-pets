// Single pictures of a dog: for somebody who is making one and wants to see it now, and for portraits.
import { clean, lookKey } from '../dogs/own.js';
import { HOMES } from '../dogs/names.js';
import { Films } from './films.js';
import { POINTS, bounds } from './small.js';
import { see } from './light.js';

const { ceil, floor, round } = Math;
const FACE = 88; // small pixels: so high is a portrait

/** Paints pictures of dogs, one after the other. */
export class Stills {
  #made = null; // the dog before, because often only its place or its pose changes
  constructor(painter) {
    this.painter = painter;
  }
  #dog(dog, quick) {
    const key = `${lookKey(clean(dog) ?? dog)}|${quick}`;
    if (this.#made?.key !== key) {
      const made = this.painter.dog(dog, { hairs: quick ? 40000 : 110000, quick });
      this.#made = { key, dog: made, films: new Map() };
    }
    return this.#made;
  }

  /**
   * One picture of a dog over its shadow, see-through, in bytes; the box that it fills in the picture of the place (left, top,
   * width and height, in units from the spot where the dog stands); and from where to where the dog itself reaches.
   * dog: one of the five by name, or a home-made dog; place: where it is, if not at home; clip, at: a moment, for example
   * the middle (0.5) of 'wave'; points: to the unit; face: only its face, in a picture so many times as wide as it is high;
   * quick: in half the time, less finely.
   */
  paint({ dog, place, clip = 'stand', at = 0, points = 800, face = 0, quick = false }) {
    place ??= dog.place ?? HOMES[dog];
    const made = this.#dog(dog, quick);
    // so many points in a row are painted for a small pixel; two of them for one of the picture
    const over = ceil((points / POINTS) * 8) / 4;
    const kind = `${place}|${over}`;
    if (!made.films.has(kind)) made.films.set(kind, new Films(made.dog, place, { over }));
    const films = made.films.get(kind);
    const { rows } = films.stage.clip(clip);
    const i = floor((rows.length - 1) * at);
    const plan = films.plan(clip, [i]);
    if (face) Object.assign(plan, faceOf(films, clip, rows[i], face));
    const picture = films.paint(plan, i);
    const size = over / 2;
    const flat = films.place.camera(POINTS, 0, 0, 0, 0);
    const [left, , right] = bounds(made.dog, flat, picture.pose);
    return {
      data: films.film(picture, size).slice(),
      width: plan.W * size,
      height: plan.H * size,
      box: [plan.x, -plan.y, plan.W, plan.H].map((v) => v / POINTS),
      span: [left / POINTS, right / POINTS],
    };
  }
}

/** The part of the picture where the face is, in small pixels. */
function faceOf(films, clip, row, ratio) {
  const pose = films.pose(clip, row);
  const cam = films.place.camera(POINTS, 0, 0, 0, 0);
  const [a, b] = pose.eyes.map((p) => see(cam, p));
  const wide = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + wide * 0.35];
  const W = round(FACE * ratio);
  return { x: round(x - W / 2), y: round(y - FACE / 2), W, H: FACE };
}
