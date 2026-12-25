// All five dogs in one picture, on the beach: for the web page.
import { placeAt, image, lay } from './canvas.js';
import { filmsOf } from './dogs.js';
import { SPAN } from '@wander-pets/engine';

const PLACE = 'beach';
const [WIDTH, HEIGHT] = [1600, 1000];
const POINTS = 1150; // to the unit
const FINER = 2; // so much finer than the picture it is painted
const MIDDLE = [0.2, -0.01]; // what is in the middle of the picture, in units from the middle of the place
// Which clip, which picture of it, how far to the right in the picture (in units), and how far behind the middle of the
// place (in centimetres). Those that are furthest away come first.
const DOGS = {
  bodhi: ['wave', 0, 0.385, 74],
  tiger: ['tilt', 34, 0.515, 60],
  shadow: ['sit', 30, 0.73, 34],
  rusty: ['sit', 0, 0.235, 30],
  toffee: ['down', 0, 0.49, -14],
};

export async function group(to) {
  const x = Math.round(WIDTH / 2 - MIDDLE[0] * POINTS);
  const y = Math.round(HEIGHT / 2 + MIDDLE[1] * POINTS);
  const under = await placeAt(PLACE, {
    ...{ left: -SPAN.x[0] - x / POINTS, top: SPAN.y[1] - y / POINTS },
    ...{ width: WIDTH, height: HEIGHT, points: POINTS },
  });
  const size = { width: WIDTH, height: HEIGHT };
  const [shadows, dogs] = [[], []];
  for (const [name, [clip, i, right, back]] of Object.entries(DOGS)) {
    const stage = await filmsOf(name, PLACE);
    const { place, dog } = stage;
    const { r, f } = place.camera(1, 1, 1, 0, 0);
    const flat = Math.hypot(f[0], f[2]);
    const where = [0, 1, 2].map(
      (k) => r[k] * right * (place.eye[2] + back) + (k === 1 ? 0 : (f[k] / flat) * back),
    );
    const seen = (by) => place.camera(POINTS * by, WIDTH * by, HEIGHT * by, x * by, y * by, where);
    const now = stage.moment(clip, i);
    const { dark, w, h, ...at } = stage.shadow(now, seen(1));
    const shadow = Buffer.alloc(w * h * 4);
    dark.forEach((v, k) => {
      shadow.set(
        [...place.tint, v].map((c) => Math.round(c * 255)),
        k * 4,
      );
    });
    shadows.push([{ data: shadow, width: w, height: h }, at.x, at.y]);

    const cam = seen(FINER);
    const paper = dog.paint(cam, now.pose, now.controls, place);
    place.hides(paper, cam);
    const nothing = new Float32Array(WIDTH * HEIGHT);
    dogs.push([{ data: dog.fur.frame(cam, FINER, nothing, place.tint).slice(), ...size }]);
  }
  for (const layer of [...shadows, ...dogs]) lay(under, ...layer);
  await image(under).webp({ quality: 84, effort: 6 }).toFile(to);
}
