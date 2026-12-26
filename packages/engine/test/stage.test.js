// @vitest-environment jsdom
// Which look the stage takes when a computer cannot keep up. The looks themselves are stand-ins.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DogStage } from '../src/dog-stage.js';

vi.mock(import('../src/films.js'), async (load) => ({
  ...(await load()),
  canPlay: async () => true,
  playerHere: async () => class {},
  isPainted: async () => true,
}));
const lookOf = (kind) =>
  class {
    kind = kind;
    constructor(box, on) {
      this.on = on;
    }
    async show(dog) {
      this.now = { dog };
      this.on.ready(dog);
    }
    feel() {}
    remove() {}
    curtain() {
      return null;
    }
  };
vi.mock('../src/looks/live.js', () => ({ DogView: lookOf('live') }));
vi.mock('../src/looks/filmed.js', () => ({ FilmedView: lookOf('film') }));
vi.mock('../src/looks/pixel.js', () => ({ PixelView: lookOf('pixel') }));

let stage;
const instead = vi.fn();
const come = async (look, { cores = 8, ...test } = {}) => {
  vi.stubGlobal('navigator', { hardwareConcurrency: cores, deviceMemory: 8 });
  stage = new DogStage(document.body, { look, test, on: { instead } });
  await stage.show('shadow');
};

beforeEach(() => {
  instead.mockClear();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  stage.remove();
  vi.unstubAllGlobals();
});

it('shows a film instead of a live dog that stands still, and pixels where the computer is weak', async () => {
  for (const [cores, lighter] of [
    [8, 'film'],
    [2, 'pixel'],
  ]) {
    await come('live', { cores });
    expect(stage.showing).toBe('live');
    stage.view.on.slow();
    await vi.waitFor(() => expect(stage.showing).toBe(lighter));
    expect(instead).toHaveBeenLastCalledWith('slow');
    stage.choose('live'); // they want to see it all the same
    await stage.show('shadow');
    expect(stage.showing).toBe('live');
    stage.remove();
  }
});

it('leaves somebody the film they chose, but not the one it chose itself', async () => {
  await come('film');
  stage.view.on.slow();
  await stage.show('shadow');
  expect(stage.showing).toBe('film');
  expect(instead).not.toHaveBeenCalled();
  stage.remove();
  await come('auto');
  stage.view.on.slow();
  await vi.waitFor(() => expect(stage.showing).toBe('pixel'));
});
