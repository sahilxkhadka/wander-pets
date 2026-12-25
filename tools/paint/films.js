// The films and the small pictures of a dog: for the web page, the React package and Chrome. For every dog there is then
//
//   film/<dog>.json          how long each clip is, and where it belongs in the picture of the place
//   film/<dog>/<clip>.webm   a film that one can see through, with the shadow of the dog
//   cutout/                  the same as film/ once more, for a dog that is shown without its place
//   pixel/<dog>.json         the same for the small pictures, and their colours
//   pixel/<dog>/<clip>.bin   all pictures of a clip, see pack.js in packages/engine/src/painter. The numbers: 0 nothing, 1 to
//                            31 the colours of the dog, 32 to 46 its shadow on the ground, from hardly there to darkest
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { deflateRaw } from 'node:zlib';
import { HOMES, PAPER, PICTURES, cameraIn } from '@wander-pets/engine';
import { PixelClip, SHADOWS, asText, fromText, lookOf, palette } from '@wander-pets/engine/painter';
import { filmsOf } from './dogs.js';
import { parts, readJson, sorted, writeJson } from './files.js';
import { ASSETS } from './paths.js';
import { Take } from './take.js';

const POINTS = 640; // of a film, to the unit: fewer than are painted, because the same bytes then show more of the fur
const LARGE = 720; // for a dog without its place: there is nothing else to see, so it is often shown larger
const LONG = ['shadow', 'rusty']; // their long hair is still there in fewer bytes; a short coat would turn smooth
const deflate = promisify(deflateRaw);

/** Paints a dog. clips: only these, in the colours that it has; done(line): what has been done. */
export async function films(crew, dog, { clips, to, done }) {
  const files = { film: join(to, 'film', `${dog}.json`), pixel: join(to, 'pixel', `${dog}.json`) };
  for (const kind in files) await mkdir(join(to, kind, dog), { recursive: true });
  const was = clips && { film: await readJson(files.film), pixel: await readJson(files.pixel) };
  let colours = was?.pixel?.colours;
  if (!colours) {
    const some = await Promise.all(
      parts(crew.many).map((part) => crew.do(samples, { dog, ...part })),
    );
    colours = asText(palette(some.flat(), lookOf(dog).collar));
  }

  const lists = { film: { ...was?.film?.clips }, pixel: { ...was?.pixel?.clips } };
  let bytes = 0;
  const names = clips ?? Object.keys(PICTURES);
  // the longest ones first, so that all are busy to the end
  names.sort((a, b) => PICTURES[b] - PICTURES[a]);
  await Promise.all(
    names.map(async (name) => {
      const made = await crew.do(film, { dog, name, colours, to });
      lists.film[name] = made.film;
      lists.pixel[name] = made.pixel;
      bytes += made.bytes;
      done(`${dog} ${name}: ${made.film.n} pictures`);
    }),
  );

  const about = { ...cameraIn(HOMES[dog]), face: await crew.do(face, { dog }) };
  await writeJson(files.film, {
    about: { ...about, points: POINTS, joined: true },
    clips: sorted(lists.film),
  });
  await writeJson(files.pixel, { about, colours, ...SHADOWS, clips: sorted(lists.pixel) });
  done(`${dog}: ${names.length} clips, ${(bytes / 1e6).toFixed(1)} MB`);
}

/** Paints the films of a dog without its place. clips, done: as above. */
export async function cutouts(crew, dog, { clips, to, done }) {
  const file = join(to, 'cutout', `${dog}.json`);
  await mkdir(join(to, 'cutout', dog), { recursive: true });
  const { colours } = await readJson(join(ASSETS, 'pixel', `${dog}.json`));
  const list = { ...(clips && (await readJson(file))?.clips) };
  let bytes = 0;
  const names = clips ?? Object.keys(PICTURES);
  names.sort((a, b) => PICTURES[b] - PICTURES[a]);
  await Promise.all(
    names.map(async (name) => {
      const made = await crew.do(film, { dog, name, colours, to, cutout: true });
      list[name] = made.film;
      bytes += made.bytes;
      done(`${dog} ${name}, without its place: ${made.film.n} pictures`);
    }),
  );
  const about = {
    ...{ ...cameraIn(HOMES[dog]), shift: 0, face: await crew.do(face, { dog, place: PAPER }) },
    ...{ points: LARGE, joined: true },
  };
  await writeJson(file, { about, clips: sorted(list) });
  done(`${dog}, without its place: ${names.length} clips, ${(bytes / 1e6).toFixed(1)} MB`);
}

// ---- what a thread does

export const samples = async ({ dog, part, parts }) => (await filmsOf(dog)).samples(part, parts);
export const face = async ({ dog, place }) => (await filmsOf(dog, place)).face();

/** Paints one clip for both looks, or, for a cutout, only its film. */
export async function film({ dog, name, colours, to, cutout }) {
  const stage = await filmsOf(dog, cutout ? PAPER : HOMES[dog]);
  const plan = stage.plan(name);
  const { n, fps, box } = plan;
  const pixels = new PixelClip(stage, plan, fromText(colours));
  const take = await Take.begin(plan.W * (stage.over / 2), plan.H * (stage.over / 2), fps);
  try {
    for (let i = 0; i < n; i++) {
      const picture = stage.paint(plan, i);
      if (i % plan.step === 0) pixels.add(picture);
      await take.add(stage.film(picture));
    }
    const { about, bytes } = pixels.done();
    const small = await deflate(bytes, { level: 9 });
    if (!cutout) await writeFile(join(to, 'pixel', dog, `${name}.bin`), small);
    const points = cutout ? LARGE : POINTS;
    const large = await take.save(join(to, cutout ? 'cutout' : 'film', dog, `${name}.webm`), {
      width: box[2] * points,
      height: box[3] * points,
      isLong: LONG.includes(dog) && !cutout,
      rough: cutout ? 44 : 40,
      // a guided breath starts in the middle of this one, so the page has to find any place in it quickly
      every: name === 'calm' ? fps * 2 : 999,
    });
    const both = { n, fps, box, ...pixels.common() };
    return { film: both, pixel: about, bytes: large + (cutout ? 0 : small.length) };
  } finally {
    await take.remove();
  }
}
