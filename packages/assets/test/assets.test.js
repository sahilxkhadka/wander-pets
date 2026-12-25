import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { expect, it } from 'vitest';
import { CLIPS } from '../../engine/src/clips.js';
import { DOGS, PARTS, copyTo, filesFor, folder } from '../index.js';

/** With the slashes that a web address has, also on Windows. */
const plain = (path) => path.replaceAll(sep, '/');
const list = async (look, dog) =>
  JSON.parse(await readFile(join(folder, look, `${dog}.json`), 'utf8'));

it('knows every file it holds', async () => {
  const kept = await Promise.all(
    ['film', 'cutout', 'pixel', 'img'].map(async (part) =>
      (await readdir(join(folder, part), { recursive: true, withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => plain(join(entry.parentPath, entry.name).slice(folder.length + 1))),
    ),
  );
  expect(filesFor().toSorted()).toEqual(kept.flat().toSorted());
});

it('gives only what a choice needs', () => {
  const files = filesFor({ dogs: ['rusty'], looks: ['pixel'] });
  expect(files).toContain('pixel/rusty.json');
  expect(files).toContain('img/snow-pixel.webp');
  expect(files.join()).not.toMatch(/film|sky|pixel.tiger/);
  expect(files).toContain('img/tiger-face.webp'); // for the editor
  expect(files).toContain('img/rusty-tricks.webp');
  expect(files).not.toContain('img/tiger-tricks.webp');
  expect(filesFor({ dogs: ['rusty'], looks: ['film'] })).toContain('film/see-through.webm');
  const alone = filesFor({ dogs: ['rusty'], looks: ['cutout'] });
  expect(alone).toContain('cutout/rusty/wag.webm');
  expect(alone).toContain('film/see-through.webm');
  expect(alone.join()).not.toMatch(/still|film.rusty/);
  expect(() => filesFor({ dogs: ['garfield'] })).toThrow('garfield');
  expect(() => filesFor({ looks: ['vhs'] })).toThrow('vhs');
});

it.each(DOGS)('has every clip of %s, filmed, without its place and in pixels', async (dog) => {
  for (const look of ['film', 'cutout', 'pixel']) {
    const { clips } = await list(look, dog);
    expect(Object.keys(clips).toSorted()).toEqual(Object.keys(CLIPS).toSorted());
  }
});

it.each(DOGS)('says how high %s jumps, and that nothing else leaves the ground', async (dog) => {
  const { clips } = await list('film', dog);
  const leaps = Object.keys(clips).filter((name) => clips[name].tops);
  expect(leaps).toEqual(['jump']);
  expect(clips.jump.tops).toHaveLength(clips.jump.n);
});

it('copies them to a server', async () => {
  const target = await mkdtemp(join(tmpdir(), 'wander-pets-'));
  try {
    const files = await copyTo(target, { dogs: ['toffee'], looks: ['pixel'] });
    const copied = (await readdir(target, { recursive: true })).map(plain);
    for (const file of files) expect(copied).toContain(file);
  } finally {
    await rm(target, { recursive: true });
  }
  expect(PARTS).toContain('pixel');
});
