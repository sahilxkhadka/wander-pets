// The head of a dog as a large painting, on a yellow tile: the icon of the VS Code extension.
import { see, stripCamera } from '@wander-pets/engine/painter';
import sharp from 'sharp';
import { stripsOf } from './dogs.js';

const [DOG, CLIP, PICTURE] = ['rusty', 'wag', 20];
const SIDE = 512; // so large is it painted
const POINTS = 2650; // to the unit
const FINER = 4;
const EYES = [0.492, 0.44]; // where the middle between its eyes is on the tile
const square = (more) => `<rect x="16" y="16" width="480" height="480" rx="110" ${more}/>`;
const svg = (what) => Buffer.from(`<svg viewBox="0 0 ${SIDE} ${SIDE}" xmlns="http://www.w3.org/2000/svg">${what}</svg>`); // prettier-ignore

export async function icon(to) {
  const stage = await stripsOf(DOG);
  const { pose, controls } = stage.moment(CLIP, PICTURE);
  const [a, b] = pose.eyes.map((eye) => see(stripCamera(POINTS, 0, 0, 0, 0), eye));
  const [x, y] = [0, 1].map((k) => (EYES[k] * SIDE - (a[k] + b[k]) / 2) * FINER);
  const cam = stripCamera(POINTS * FINER, SIDE * FINER, SIDE * FINER, x, y);
  stage.dog.paint(cam, pose, controls, stage);
  const nothing = new Float32Array(SIDE * SIDE); // no shadow
  const head = stage.dog.fur.frame(cam, FINER, nothing, [0, 0, 0]).slice();
  const tile = await sharp(svg(square('fill="#ffcf70"')))
    .composite([
      { input: head, raw: { width: SIDE, height: SIDE, channels: 4 } },
      { input: svg(square('')), blend: 'dest-in' },
    ])
    .png()
    .toBuffer();
  await sharp(tile).resize(256).png({ compressionLevel: 9 }).toFile(to);
}
