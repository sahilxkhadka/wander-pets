// Portraits of the dogs in front of their places: for the lists of dogs and for the notifications.
import { join } from 'node:path';
import { HOMES, SPAN, SPOT } from '@wander-pets/engine';
import { POINTS, bothEyes } from '@wander-pets/engine/painter';
import { image, lay, placeAt } from './canvas.js';
import { filmsOf } from './dogs.js';
import { ASSETS, CHROME } from './paths.js';

const [CLIP, PICTURE] = ['wag', 42]; // from this clip, and which picture of it
const WIDE = 0.21; // so much of it a portrait shows, in units

export async function portrait({ dog }) {
  const stage = await filmsOf(dog);
  const plan = stage.plan(CLIP, [PICTURE]);
  const picture = stage.paint(plan, PICTURE);
  const size = stage.over / 2;
  const points = POINTS * size;
  const { cam, pose, controls } = picture;
  const [[x1, y1], [x2, y2]] = bothEyes(cam, pose, controls, stage.over);
  // the middle of its face, a little below the eyes, in the picture of the dog and in that of the place
  const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2 + Math.abs(x1 - x2) / 2].map((v) => v * size);
  const side = Math.round(WIDE * points);
  const [left, top] = [x, y].map((v) => Math.round(v - side / 2));
  const place = HOMES[dog];
  const head = await placeAt(place, {
    left: SPOT[place] - SPAN.x[0] + plan.x / POINTS + left / points,
    top: SPAN.y[1] + plan.y / POINTS + top / points,
    ...{ width: side, height: side, points },
  });
  const [width, height] = [plan.W * size, plan.H * size];
  lay(head, { data: stage.film(picture), width, height }, -left, -top);
  const face = image(head);
  await face
    .clone()
    .resize(192)
    .png()
    .toFile(join(CHROME, 'icons', `${dog}.png`));
  await face
    .resize(160)
    .webp({ quality: 88, effort: 6 })
    .toFile(join(ASSETS, 'img', `${dog}-face.webp`));
  return `${dog}: portrait`;
}
