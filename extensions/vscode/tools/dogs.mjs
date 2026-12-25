// Packs the pictures of the dogs for the page of the extension.
//
// pictures/<dog>/<clip>.png holds all pictures of a clip side by side and can be painted over in any pixel editor.
// dist/dogs/<dog>/<clip>.bin holds the same without the nothing around the dog, in the way the page uses it, so that
// nothing has to be worked out there: see pack.js in packages/engine/src/painter.
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { deflateRaw } from 'node:zlib';
import { pack } from '@wander-pets/engine/painter';
import { PNG } from 'pngjs';

const FROM = join(import.meta.dirname, '../pictures');
const deflate = promisify(deflateRaw);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const age = (file) =>
  stat(file).then(
    (s) => s.mtimeMs,
    () => 0,
  );

/** The number of a colour, from 1. One that the dog does not have counts as the nearest one it has. */
function numberOf(colours) {
  const known = new Map();
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    if (!known.has(key)) {
      const far = colours.map(
        ([R, G, B]) => (r - R) ** 2 * 2 + (g - G) ** 2 * 4 + (b - B) ** 2 * 3,
      );
      known.set(key, far.indexOf(Math.min(...far)) + 1);
    }
    return known.get(key);
  };
}

/** The pictures of one clip, and what the page has to know about them. */
export async function packClip(png, about, colours) {
  const { width, data } = PNG.sync.read(png);
  const { n, w, h, x, y } = about;
  const number = numberOf(colours);
  // two by two pixels are one unit of the stage: the corner of a picture has to be on a whole one
  const [left, top] = [Math.abs(x % 2), Math.abs(y % 2)];
  const W = left + w + ((left + w) % 2);
  const H = top + h + ((top + h) % 2);
  const pictures = Array.from({ length: n }, (_, k) => {
    const picture = new Uint8Array(W * H);
    for (let v = 0; v < h; v++) {
      for (let u = 0; u < w; u++) {
        const i = (v * width + k * w + u) * 4;
        if (data[i + 3] < 128) continue;
        picture[(v + top) * W + u + left] = number(data[i], data[i + 1], data[i + 2]);
      }
    }
    return picture;
  });
  const bytes = await deflate(pack(pictures, W, [0, 0, W, H]), { level: 9 });
  return { bytes, about: { ...about, x: x - left, y: y - top, w: W, h: H } };
}

/** Packs all dogs into this folder. What is newer than its pictures already stays as it is. */
export async function packDogs(to) {
  const dogs = (await readdir(FROM)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  await Promise.all(
    dogs.map(async (dog) => {
      const file = join(FROM, `${dog}.json`);
      const done = join(to, `${dog}.json`);
      const { colours, clips } = JSON.parse(await readFile(file, 'utf8'));
      const names = Object.keys(clips);
      const pictures = names.map((name) => join(FROM, dog, `${name}.png`));
      const newest = Math.max(...(await Promise.all([file, ...pictures].map(age))));
      if ((await age(done)) > newest) return;
      await mkdir(join(to, dog), { recursive: true });
      const rgbs = colours.map(rgb);
      for (const [i, name] of names.entries()) {
        const { bytes, about } = await packClip(await readFile(pictures[i]), clips[name], rgbs);
        clips[name] = about;
        await writeFile(join(to, dog, `${name}.bin`), bytes);
      }
      await writeFile(done, JSON.stringify({ colours, clips }));
    }),
  );
}
