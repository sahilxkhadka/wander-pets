import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PICTURES } from '../src/clips.js';
import { PAPER } from '../src/dogs/names.js';
import { startFrom } from '../src/dogs/own.js';

const pepper = { ...startFrom('tiger'), name: 'Pepper', coat: 'gold' };
const salt = { ...startFrom('shadow'), name: 'Salt', coat: 'grey' };
const about = { film: { n: 60, fps: 24 }, pixel: { n: 30, fps: 12 } };
const files = () => ({ film: new Blob(['film']), pixel: new Blob(['pixel']) });

let shelf;

beforeEach(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.resetModules(); // the module keeps the database open
  shelf = await import('../src/shelf.js');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const begin = async (dog) => {
  const key = shelf.reelKey(dog);
  await shelf.keepReel({ key, colours: ['#102030'], film: {}, pixel: {} });
  return key;
};

it('keeps a dog clip by clip, so that painting can go on later', async () => {
  const key = await begin(pepper);
  expect(await shelf.reelOf(key)).toMatchObject({ colours: ['#102030'], film: {}, pixel: {} });
  expect(await shelf.clipOf(key, 'wag')).toBeNull();

  await shelf.keepClip(key, 'wag', files(), about);
  const reel = await shelf.reelOf(key);
  expect(reel.film).toEqual({ wag: about.film });
  expect(reel.pixel).toEqual({ wag: about.pixel });
  expect(await (await shelf.clipOf(key, 'wag')).film.text()).toBe('film');
});

it('adds the film of a clip to the pixels that are there already', async () => {
  const key = await begin(pepper);
  const { film, pixel } = files();
  await shelf.keepClip(key, 'wag', { pixel }, { pixel: about.pixel });
  await shelf.keepClip(key, 'wag', { film }, { film: about.film });
  expect(await shelf.clipOf(key, 'wag')).toMatchObject({ film: {}, pixel: {} });
  expect(await shelf.reelOf(key)).toMatchObject({ film: { wag: {} }, pixel: { wag: {} } });
});

it('lets a dog from an older version learn only what has changed', async () => {
  const key = shelf.reelKey(pepper);
  const both = { stand: about.film, spin: about.film };
  const db = await new Promise((resolve) => {
    const request = indexedDB.open('wander-pets', 3);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('grown', { keyPath: 'key' }).createIndex('used', 'used');
      const reels = request.result.createObjectStore('reels', { keyPath: 'key' });
      reels.put({ key, colours: ['#102030'], film: both, pixel: both, used: 1 });
      const clips = request.result.createObjectStore('clips', { keyPath: ['reel', 'name'] });
      for (const name in both) clips.put({ ...files(), reel: key, name });
    };
    request.onsuccess = () => resolve(request.result);
  });
  db.close();

  const reel = await shelf.reelOf(key);
  expect(reel).toMatchObject({ colours: ['#102030'], film: { stand: {} }, pixel: { stand: {} } });
  expect(reel.film).not.toHaveProperty('spin');
  expect(reel.pixel).not.toHaveProperty('spin');
  expect(await shelf.clipOf(key, 'stand')).not.toBeNull();
  expect(await shelf.clipOf(key, 'spin')).toBeNull();
});

it('knows how much of a dog is painted, by its pictures', () => {
  const reel = { film: { stand: {} }, pixel: { stand: {}, wag: {} } };
  const all = Object.values(PICTURES).reduce((a, b) => a + b);
  expect(shelf.shareOf(null, ['film'])).toBe(0);
  expect(shelf.shareOf(reel, ['film', 'pixel'])).toBeCloseTo(PICTURES.stand / all);
  expect(shelf.shareOf(reel, ['pixel'])).toBeCloseTo((PICTURES.stand + PICTURES.wag) / all);
  expect(shelf.shareOf({ film: PICTURES, pixel: PICTURES }, ['film', 'pixel'])).toBe(1);
});

it('gives dogs that look the same in the same place the same name', () => {
  const twin = { ...pepper, id: 'own-2', name: 'Paprika' };
  expect(shelf.reelKey(twin)).toBe(shelf.reelKey(pepper));
  expect(shelf.reelKey({ ...pepper, place: 'beach' })).not.toBe(shelf.reelKey(pepper));
  expect(shelf.reelKey({ ...pepper, coat: 'black' })).not.toBe(shelf.reelKey(pepper));
});

it('throws away what was painted of dogs that are gone, with all their clips', async () => {
  const [a, b] = [await begin(pepper), await begin(salt)];
  for (const key of [a, b]) await shelf.keepClip(key, 'stand', files(), about);
  await shelf.keepOnly([salt]);
  expect(await shelf.reelOf(a)).toBeNull();
  expect(await shelf.clipOf(a, 'stand')).toBeNull();
  expect(await shelf.clipOf(b, 'stand')).not.toBeNull();
  await expect(shelf.keepClip(a, 'wag', files(), about)).rejects.toThrow('thrown away');
  await shelf.forget();
  expect(await shelf.reelOf(b)).toBeNull();
});

it('keeps a dog that was painted without its place, as long as the dog is there', async () => {
  const alone = await begin({ ...pepper, place: PAPER });
  await shelf.keepOnly([pepper]);
  expect(await shelf.reelOf(alone)).not.toBeNull();
  await shelf.keepOnly([]);
  expect(await shelf.reelOf(alone)).toBeNull();
});

it('has room for twelve painted dogs, and the one not seen for longest goes first', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const dogs = Array.from({ length: 13 }, (_, i) => ({ ...pepper, size: i }));
  const keys = [];
  for (const dog of dogs) {
    vi.advanceTimersByTime(1000);
    keys.push(await begin(dog));
  }
  expect(await shelf.reelOf(keys[0])).toBeNull();
  expect(await shelf.reelOf(keys[1])).not.toBeNull();
  expect(await shelf.reelOf(keys[12])).not.toBeNull();
});

it('keeps grown dogs, too, but only a few', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  for (let i = 0; i < 8; i++) {
    vi.advanceTimersByTime(1000);
    await shelf.keep(`dog ${i}`, { hairs: i });
  }
  await vi.waitFor(async () => expect(await shelf.fetchKept('dog 0')).toBeNull());
  expect(await shelf.fetchKept('dog 7')).toEqual({ hairs: 7 });
});

it('does without a database, as in a private window', async () => {
  vi.stubGlobal('indexedDB', {
    open: () => {
      throw Error('not allowed');
    },
  });
  vi.spyOn(console, 'warn').mockReturnValue();
  expect(await shelf.reelOf('a')).toBeNull();
  expect(await shelf.fetchKept('a')).toBeNull();
  await shelf.keep('a', {});
  await shelf.keepOnly([]);
  await shelf.forget();
});
