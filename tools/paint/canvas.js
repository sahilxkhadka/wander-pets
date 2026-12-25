// Pictures as plain bytes: { data, width, height }, with three bytes a point, or four if one can see through it.
import { join } from 'node:path';
import { SPAN } from '@wander-pets/engine';
import sharp from 'sharp';
import { ASSETS } from './paths.js';

/** A part of the still picture of a place. left, top: where it begins, in units from the corner of the picture; points: to
 * the unit. */
export async function placeAt(place, { left, top, width, height, points }) {
  const still = sharp(join(ASSETS, 'img', `${place}-still.webp`)).removeAlpha();
  const by = (await still.metadata()).width / (SPAN.x[1] - SPAN.x[0]);
  const all = { left, top, width: width / points, height: height / points };
  const part = Object.entries(all).map(([name, v]) => [name, Math.round(v * by)]);
  const data = await still
    .extract(Object.fromEntries(part))
    .resize(width, height, { fit: 'fill' })
    .raw()
    .toBuffer();
  return { data, width, height };
}

/** Lays a picture that one can see through over another one, with its corner at (left, top). */
export function lay(under, picture, left = 0, top = 0) {
  for (let y = 0; y < picture.height; y++) {
    const v = y + top;
    if (v < 0 || v >= under.height) continue;
    for (let x = 0; x < picture.width; x++) {
      const u = x + left;
      if (u < 0 || u >= under.width) continue;
      const i = (y * picture.width + x) * 4;
      const o = (v * under.width + u) * 3;
      const much = picture.data[i + 3] / 255;
      for (let k = 0; k < 3; k++) {
        under.data[o + k] = Math.round(under.data[o + k] * (1 - much) + picture.data[i + k] * much);
      }
    }
  }
}

/** For sharp: a file, or another size. */
export const image = ({ data, width, height }) =>
  sharp(data, { raw: { width, height, channels: data.length / width / height } });
