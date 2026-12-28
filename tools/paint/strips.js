// The strips of a dog for VS Code: every picture of every clip, in small pixels and few colours. For every dog there is then
//
//   pictures/<dog>.json         its colours, and where each picture belongs
//   pictures/<dog>/<clip>.png   all pictures of a clip side by side. They can be painted over in any pixel editor, with the
//                               colours that they have
//
// The build of the extension packs them, see extensions/vscode/tools/dogs.mjs.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  PUPPY,
  STRIPS,
  asText,
  fromText,
  lookOf,
  palette,
  unpack,
} from '@wander-pets/engine/painter';
import { isPuppy, stripsOf } from './dogs.js';
import { parts, png, readJson, writeJson } from './files.js';

/** Paints a dog. clips: only these, in the colours that it has; done(line): what has been done. */
export async function strips(crew, dog, { clips, to, done }) {
  const file = join(to, `${dog}.json`);
  await mkdir(join(to, dog), { recursive: true });
  const was = clips && (await readJson(file));
  let colours = was?.colours;
  if (!colours) {
    const some = await Promise.all(
      parts(crew.many).map((part) => crew.do(shades, { dog, ...part })),
    );
    colours = asText(palette(some.flat(), lookOf(dog.replace('-pup', '')).collar));
  }

  const list = { ...was?.clips };
  let [pictures, bytes] = [0, 0];
  const its = isPuppy(dog) ? PUPPY : STRIPS;
  const names = clips ? its.filter((name) => clips.includes(name)) : its;
  for (const name of names) list[name] ??= null; // in this order, whichever is ready first
  await Promise.all(
    names.map(async (name) => {
      const made = await crew.do(strip, { dog, name, colours, to });
      list[name] = made.about;
      pictures += made.about.n;
      bytes += made.bytes;
    }),
  );
  await writeJson(file, { colours, clips: list });
  done(`${dog}: ${names.length} clips, ${pictures} pictures, ${(bytes / 1e6).toFixed(1)} MB`);
}

// ---- what a thread does

export const shades = async ({ dog, part, parts }) => (await stripsOf(dog)).samples(part, parts);

/** Paints one clip. */
export async function strip({ dog, name, colours, to }) {
  const rgb = fromText(colours);
  const { about, bytes } = (await stripsOf(dog)).clip(name, rgb);
  const { n, w, h } = about;
  const all = new Uint8Array(n * w * h);
  unpack(bytes, about).forEach((picture, i) => {
    for (let y = 0; y < h; y++) all.set(picture.subarray(y * w, (y + 1) * w), (y * n + i) * w);
  });
  const file = png(all, n * w, h, rgb);
  await writeFile(join(to, dog, `${name}.png`), file);
  return { about, bytes: file.length };
}
