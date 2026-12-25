// Which files a page needs for which dogs and looks.
import { readdirSync } from 'node:fs';
import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Where the files are on this computer. */
export const folder = dirname(fileURLToPath(import.meta.url));

export const DOGS = ['shadow', 'bodhi', 'rusty', 'tiger', 'toffee'];
export const LOOKS = ['film', 'pixel', 'drawn', 'live'];
/** What there is for them: the looks, and the films for `<WanderPet cutout />`, which shows a dog without its place. */
export const PARTS = [...LOOKS, 'cutout'];

// what a look needs of every place, as the ends of the names in img/
const PLACES = {
  film: ['still'],
  pixel: ['pixel'],
  drawn: ['paint'],
  live: ['wide', 'near', 'dim', 'sky', 'sun'],
  cutout: [],
};

/**
 * The files for these dogs and looks, as paths inside the folder.
 * @param {{ dogs?: string[], looks?: string[] }} [choice] everything, unless told otherwise
 * @returns {string[]}
 */
export function filesFor({ dogs = DOGS, looks = PARTS } = {}) {
  for (const dog of dogs) if (!DOGS.includes(dog)) throw Error(`There is no dog called ${dog}.`);
  for (const look of looks) if (!PARTS.includes(look)) throw Error(`There is no look ${look}.`);
  const ends = looks.flatMap((look) => PLACES[look]);
  const pictures = readdirSync(join(folder, 'img')).filter((file) => {
    const [name, end] = file.replace('.webp', '').split('-');
    if (end === 'tricks') return dogs.includes(name);
    return DOGS.includes(name) || ends.includes(end); // the editor for home-made dogs shows all five faces
  });
  const clips = looks
    .filter((look) => ['film', 'pixel', 'cutout'].includes(look))
    .flatMap((look) =>
      dogs.flatMap((dog) => [
        `${look}/${dog}.json`,
        ...readdirSync(join(folder, look, dog)).map((file) => `${look}/${dog}/${file}`),
      ]),
    );
  // with this one the page finds out whether a browser can play films that one can see through
  const hasFilms = looks.includes('film') || looks.includes('cutout');
  const test = hasFilms ? ['film/see-through.webm'] : [];
  return [...pictures.map((file) => `img/${file}`), ...clips, ...test];
}

/** Copy them into another folder. */
export async function copyTo(target, choice) {
  const files = filesFor(choice);
  await Promise.all(
    files.map(async (file) => {
      await mkdir(dirname(join(target, file)), { recursive: true });
      await cp(join(folder, file), join(target, file));
    }),
  );
  return files;
}
