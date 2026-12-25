// Which dogs there are, and how a thread gets one of them ready.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DOGS, HOMES } from '@wander-pets/engine';
import { Films, Painter, Strips } from '@wander-pets/engine/painter';

export const FIVE = Object.keys(DOGS);
const PUPPY = '-pup'; // bodhi-pup is Bodhi at ten weeks. Only VS Code has puppies.
export const ALL = [...FIVE, ...FIVE.map((name) => name + PUPPY)];
export const isPuppy = (name) => name.endsWith(PUPPY);
const dogOf = (name) => (isPuppy(name) ? { puppy: name.slice(0, -PUPPY.length) } : name);

const file = (name) => readFile(fileURLToPath(import.meta.resolve(`@wander-pets/engine/${name}`)));
let painter;
let now = {}; // the dog that was painted last, because getting one ready takes seconds

/** A dog for the painter. There is room for one at a time. */
export async function paintedDog(name, hairs = 120000) {
  painter ??= Painter.load(await file('painter/fur.wasm'), await file('painter/model'));
  if (now.name !== name || now.hairs !== hairs) {
    now = { name, hairs, dog: (await painter).dog(dogOf(name), { hairs }) };
  }
  return now.dog;
}

// As fine as it gets: twice the work of what a home-made dog gets on somebody's computer.
const FINE = { over: 4, sky: 48 };

/** A dog on the stage of its films, at home or somewhere else. */
export async function filmsOf(name, place = HOMES[name], hairs = undefined) {
  const dog = await paintedDog(name, hairs);
  if (now.films?.place.name !== place) now.films = new Films(dog, place, FINE);
  return now.films;
}
/** A dog on the stage of the strips for VS Code. */
export async function stripsOf(name) {
  const dog = await paintedDog(name, isPuppy(name) ? 70000 : 120000);
  now.strips ??= new Strips(dog, FINE);
  return now.strips;
}
