// Where the films of the five come from.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const there = new Set();
let films;

beforeEach(async () => {
  there.clear();
  for (const file of ['film/rusty.json', 'cutout/rusty.json', 'film/bodhi.json']) there.add(file);
  vi.stubGlobal('fetch', async (address) => {
    const file = address.split('/').slice(-2).join('/');
    return new Response(JSON.stringify({ file }), { status: there.has(file) ? 200 : 404 });
  });
  vi.resetModules();
  films = await import('../src/films.js');
});
afterEach(() => vi.unstubAllGlobals());

it('has other films for a dog without its place', async () => {
  const [home, alone] = [
    await films.filmOf('rusty'),
    await films.filmOf('rusty', { cutout: true }),
  ];
  expect(home.file).toBe('film/rusty.json');
  expect(await home.url('wag')).toMatch(/film\/rusty\/wag.webm$/);
  expect(alone.file).toBe('cutout/rusty.json');
  expect(await alone.url('wag')).toMatch(/cutout\/rusty\/wag.webm$/);
});

it('takes those from home if a page does not have the others', async () => {
  const film = await films.filmOf('bodhi', { cutout: true });
  expect(await film.url('wag')).toMatch(/film\/bodhi\/wag.webm$/);
});
