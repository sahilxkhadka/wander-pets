// @vitest-environment jsdom
// How a home-made dog comes alive on the stage, clip by clip. Its looks and the painters are stand-ins; what is painted
// stands in a list.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DogStage } from '../src/dog-stage.js';
import { PICTURES } from '../src/clips.js';
import { PAPER } from '../src/dogs/names.js';
import { startFrom } from '../src/dogs/own.js';
import { openNews, reelKey } from '../src/shelf.js';

const pepper = { ...startFrom('tiger'), name: 'Pepper', coat: 'gold' };
const salt = { ...startFrom('shadow'), name: 'Salt', coat: 'grey' };

const fake = vi.hoisted(() => ({ painted: {}, studios: [], plays: true, records: true }));

vi.mock(import('../src/films.js'), async (load) => ({
  ...(await load()),
  canPlay: async () => fake.plays,
  playerHere: async () => class {},
  isPainted: async (dog, look) => typeof dog === 'string' || !!fake.painted[look]?.stand,
}));
vi.mock(import('../src/shelf.js'), async (load) => ({
  ...(await load()),
  reelOf: async () => ({ film: {}, pixel: {}, ...fake.painted }),
}));
vi.mock('../src/studio/record.js', () => ({ canRecord: async () => fake.records }));
vi.mock('../src/studio/studio.js', () => ({
  Studio: class {
    isWaiting = false;
    stop = vi.fn();
    constructor(dog, options) {
      Object.assign(this, options, { dog });
      fake.studios.push(this);
    }
  },
}));
const lookOf = (kind) =>
  class {
    kind = kind;
    now = null;
    shows = vi.fn();
    renew = vi.fn();
    remove = vi.fn();
    constructor(box, on) {
      this.on = on;
    }
    async show(dog) {
      this.now = { dog };
      this.on.ready(dog);
    }
    knows(name) {
      return kind !== 'still' && (kind === 'drawn' || !!fake.painted[kind]?.[name]);
    }
    feel() {}
    curtain() {
      return null;
    }
  };
vi.mock('../src/looks/still.js', () => ({ StillView: lookOf('still') }));
vi.mock('../src/looks/filmed.js', () => ({ FilmedView: lookOf('film') }));
vi.mock('../src/looks/pixel.js', () => ({ PixelView: lookOf('pixel') }));
vi.mock('../src/looks/drawn.js', () => ({ DrawnView: lookOf('drawn') }));

const news = openNews();
let stage;
let said;
let ready;
let instead;

const come = (options) => {
  [said, ready, instead] = [[], [], []];
  stage = new DogStage(document.body, {
    ...options,
    on: {
      painting: (how) => said.push(how),
      ready: (dog, look) => ready.push(look),
      instead: (why) => instead.push(why),
    },
  });
  return stage;
};
const studio = () => fake.studios.at(-1);
/** Something is painted: it is on the shelf, and everybody hears of it. */
const paint = (clip, looks = ['film', 'pixel']) => {
  for (const look of looks) (fake.painted[look] ??= {})[clip] = {};
  news.postMessage({ key: reelKey(pepper), clip });
};

beforeEach(() => {
  Object.assign(fake, { painted: {}, studios: [], plays: true, records: true });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 8 });
});
afterEach(() => {
  stage.remove();
  vi.unstubAllGlobals();
});

it('stands there as a picture first, comes alive with its first clip, and shows what it learns', async () => {
  await come().show(pepper);
  expect(ready).toEqual(['still']);
  expect(said.at(-1)).toEqual({ state: 'on', share: 0, minutes: null, knows: [] });
  expect(studio()).toMatchObject({ dog: pepper, films: true });

  paint('stand');
  await vi.waitFor(() => expect(ready).toEqual(['still', 'film']));
  paint('wag');
  await vi.waitFor(() => expect(stage.view.shows).toHaveBeenCalledWith('wag'));
  expect(stage.view.renew).toHaveBeenCalled();
  expect(said.at(-1).knows).toEqual(['wag']);

  news.postMessage({ key: reelKey(pepper), share: 0.4, minutes: 2 });
  await vi.waitFor(() => expect(said.at(-1)).toMatchObject({ share: 0.4, minutes: 2 }));
  news.postMessage({ key: reelKey(salt), share: 0.9, minutes: 1 }); // another dog
  news.postMessage({ key: reelKey(pepper), share: 1, minutes: 0 }); // painted, but not kept yet
  await vi.waitFor(() => expect(said.at(-1)).toMatchObject({ state: 'on', share: 1 }));
  fake.painted.film.spin = {}; // nobody has heard of this one when everything is done
  news.postMessage({ key: reelKey(pepper), isDone: true });
  await vi.waitFor(() => expect(said.at(-1)).toMatchObject({ state: 'done', share: 1 }));
  expect(stage.view.renew).toHaveBeenCalledTimes(2);
  expect(stage.view.shows).toHaveBeenLastCalledWith('spin');
  expect(studio().stop).toHaveBeenCalled();
  expect(fake.studios).toHaveLength(1);
});

it('says that another window is painting, and what that one has done so far', async () => {
  await come().show(pepper);
  studio().isWaiting = true;
  news.postMessage({ key: reelKey(pepper) });
  await vi.waitFor(() => expect(said.at(-1)).toMatchObject({ state: 'waiting', share: 0 }));
  news.postMessage({ key: reelKey(pepper), share: 0.3, minutes: 3 });
  await vi.waitFor(() => expect(said.at(-1)).toMatchObject({ state: 'waiting', share: 0.3 }));
});

it('can be stopped, and goes on from there', async () => {
  fake.painted = { film: { stand: {}, wag: {} }, pixel: { stand: {}, wag: {} } };
  await come({ paint: 'later' }).show(pepper);
  expect(ready).toEqual(['film']);
  expect(said.at(-1)).toMatchObject({ state: 'paused', knows: ['wag'] });
  expect(said.at(-1).share).toBeGreaterThan(0);
  expect(fake.studios).toHaveLength(0);

  stage.paint = 'auto';
  await stage.show(pepper);
  expect(said.at(-1).state).toBe('on');
  expect(fake.studios).toHaveLength(1);

  stage.paint = 'later';
  await stage.show(pepper);
  expect(studio().stop).toHaveBeenCalled();
  expect(said.at(-1).state).toBe('paused');
  expect(said).not.toContain(null); // whoever shows it need not take it away in between
});

it('is not painted any more once another dog comes, or while it is being changed', async () => {
  await come().show(pepper);
  await stage.show('rusty');
  expect(studio().stop).toHaveBeenCalled();
  expect(said.at(-1)).toBeNull();
  expect(ready.at(-1)).toBe('film');

  await stage.show(pepper);
  expect(fake.studios).toHaveLength(2);
  await stage.show({ ...pepper, size: 20 }, { draft: true });
  expect(studio().stop).toHaveBeenCalled();
  expect(said.at(-1)).toBeNull();
  expect(ready.at(-1)).toBe('still');
});

it('needs no painting when everything is there, when it looks like one of the five, or when it is drawn', async () => {
  fake.painted = { film: PICTURES, pixel: PICTURES };
  await come().show(pepper);
  await stage.show({ ...startFrom('rusty'), name: 'Twin' });
  expect(ready).toEqual(['film', 'film']);

  fake.painted = {};
  stage.choose('drawn');
  await stage.show(pepper);
  expect(ready.at(-1)).toBe('drawn');
  expect(fake.studios).toHaveLength(0);
  expect(new Set(said)).toEqual(new Set([null]));
});

it('is only painted in pixels where films would be too much, or do not play', async () => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 2, deviceMemory: 4 });
  await come().show(pepper);
  expect(studio().films).toBe(false);
  paint('stand', ['pixel']);
  await vi.waitFor(() => expect(ready.at(-1)).toBe('pixel'));
  stage.remove();

  for (const cannot of ['plays', 'records']) {
    Object.assign(fake, { painted: {}, plays: true, records: true, [cannot]: false });
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 8 });
    await come().show(pepper);
    expect(studio().films).toBe(false);
    stage.remove();
  }
});

it('is drawn where it cannot be painted', async () => {
  await come().show(pepper);
  studio().failed(Error('no'));
  await vi.waitFor(() => expect(ready).toEqual(['still', 'drawn']));
  expect(instead).toEqual(['paint']);
  expect(said.at(-1)).toBeNull();

  stage.remove();
  await come({ paint: 'never' }).show(pepper);
  expect(ready).toEqual(['drawn']);
});

it('is painted on paper when its place is not wanted, and keeps the place it has', async () => {
  const brought = [];
  await come({ cutout: true }).show(pepper);
  expect(stage.view.now.dog.place).toBe(PAPER);
  expect(studio().dog).toMatchObject({ ...pepper, place: PAPER });
  expect(document.body.classList.contains('wander-cutout')).toBe(true);
  stage.on.ready = (dog) => brought.push(dog);
  await stage.show({ ...pepper, coat: 'black' });
  expect(brought[0]).toMatchObject({ coat: 'black', place: pepper.place });

  stage.choose('drawn');
  await stage.show(pepper);
  expect(stage.view.now.dog.place).toBe(pepper.place); // a dog that is not painted takes its light from there
});
