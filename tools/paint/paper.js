// Dogs without a place, for the web page: they stand on plain paper there, with their shadow.
import { join } from 'node:path';
import { PAPER } from '@wander-pets/engine';
import { POINTS } from '@wander-pets/engine/painter';
import { image } from './canvas.js';
import { filmsOf } from './dogs.js';

// What a picture shows, in units from the spot between the paws. The style sheet of the page counts on it.
const [LEFT, TOP, WIDE, HIGH] = [-0.34, 0.225, 0.96, 0.5];

/** What the dogs do while they wait: which clip, and which picture of it. */
export const WAITING = [
  { dog: 'shadow', clip: 'sit', i: 40, file: 'shadow' },
  { dog: 'bodhi', clip: 'sit', i: 20, file: 'bodhi' },
  { dog: 'rusty', clip: 'stand', i: 10, file: 'rusty' },
  { dog: 'tiger', clip: 'stand', i: 0, file: 'tiger' },
  { dog: 'toffee', clip: 'down', i: 0, file: 'toffee' },
];
/** The same dog with more and more hair. */
export const FUR = [0, 5000, 30000].map((hairs) => ({
  ...{ dog: 'shadow', clip: 'stand', i: 0 },
  ...{ hairs, file: `hairs-${hairs}` },
}));
FUR.push({ ...FUR[0], hairs: 120000, file: 'hairs-120000' });

export async function onPaper({ dog, clip, i, hairs, file, folder }) {
  const stage = await filmsOf(dog, PAPER, hairs);
  const plan = stage.plan(clip, [i]);
  const size = stage.over / 2;
  const points = POINTS * size;
  const dogIs = stage.film(stage.paint(plan, i));
  const long = plan.W * size * 4;
  const [width, height] = [WIDE * points, HIGH * points].map(Math.round);
  const data = Buffer.alloc(width * height * 4);
  const [x, y] = [plan.box[0] - LEFT, TOP - plan.box[1]].map((v) => Math.round(v * points));
  if (x < 0 || y < 0 || x + plan.W * size > width || y + plan.H * size > height) {
    throw Error(`${file}: the paper is too small, the dog needs ${plan.box}`);
  }
  for (let row = 0; row < plan.H * size; row++) {
    data.set(dogIs.subarray(row * long, (row + 1) * long), ((y + row) * width + x) * 4);
  }
  await image({ data, width, height })
    .webp({ quality: 88, alphaQuality: 90, effort: 6 })
    .toFile(join(folder, `${file}.webp`));
  return `${file}.webp`;
}
