// The places of the pixel dogs: the still pictures of the five places, in pixels of the same size as those of the dogs.
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { apart, chance, middles, packed, shrink } from '@wander-pets/engine/painter';
import sharp from 'sharp';

const [W, H] = [720, 400]; // 400 pixels to the unit, like the dogs; the still pictures show 1.8 by 1 of them
const COLOURS = 96;
const FINER = 4;
const MIX = 0.7; // how much two colours take turns
const CLOSE = 0.06 ** 2; // but only if they are not further apart
// prettier-ignore
const TURNS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v - 7.5) / 16);

/** Makes <place>-pixel.webp out of <place>-still.webp in this folder. */
export async function place({ name, folder }) {
  const still = sharp(join(folder, `${name}-still.webp`)).removeAlpha();
  const large = await still
    .resize(W * FINER, H * FINER)
    .raw()
    .toBuffer();
  const { colour } = shrink(packed(large), W * FINER, H * FINER, FINER, MIX);
  const file = join(folder, `${name}-pixel.webp`);
  await sharp(few(colour), { raw: { width: W, height: H, channels: 3 } })
    .webp({ lossless: true, quality: 100, effort: 6 })
    .toFile(file);
  return `${name}: ${((await stat(file)).size / 1000).toFixed(0)} KB`;
}

/** The same in few colours. Between two of them that are close the pixels take turns, so that the sky has no steps. */
function few(colour) {
  const at = (i) => [...colour.subarray(i * 3, i * 3 + 3)];
  const next = chance(1);
  const some = Array.from({ length: 90000 }, () => at(Math.floor(next() * W * H)));
  const colours = middles(some, COLOURS, 2);
  const places = colours.map((c) => apart(...c));
  const bytes = colours.map((c) => c.map((v) => Math.round(v * 255)));
  const out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const p = apart(...at(i));
    const [a, b] = nearestTwo(p, places);
    const way = places[b].map((v, k) => v - places[a][k]);
    const far = way.reduce((sum, v) => sum + v * v, 0);
    const share = way.reduce((sum, v, k) => sum + (p[k] - places[a][k]) * v, 0) / far; // on the way from a to b
    const turn = TURNS[(Math.floor(i / W) % 4) * 4 + ((i % W) % 4)];
    out.set(bytes[far < CLOSE && share + turn * MIX > 0.5 ? b : a], i * 3);
  }
  return out;
}

function nearestTwo(p, places) {
  let [a, b, least, second] = [0, 0, Infinity, Infinity];
  places.forEach((q, i) => {
    const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
    if (d < least) [a, b, least, second] = [i, a, d, least];
    else if (d < second) [b, second] = [i, d];
  });
  return [a, b];
}
