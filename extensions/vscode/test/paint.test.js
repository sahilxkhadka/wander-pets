// The process that paints a home-made dog. Everything it would paint takes minutes, so here it finds most of it done.
import { fork } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { startFrom } from '@wander-pets/engine/own';
import { PUPPY, STRIPS } from '@wander-pets/engine/painter';
import { build } from 'esbuild';
import { beforeAll, expect, it } from 'vitest';
import { playground } from './lib.js';

const HERE = playground();
const { resolve } = createRequire(import.meta.url);
const PROGRAM = join(HERE, 'paint.js');
const bruno = { ...startFrom('rusty'), name: 'Bruno', coat: 'gold', collar: 'blue' };
const COLOURS = Array.from({ length: 31 }, (_, i) => [i / 31, i / 40, i / 50]);

beforeAll(async () => {
  await build({
    entryPoints: [join(import.meta.dirname, '../paint/paint.js')],
    outfile: PROGRAM,
    ...{ bundle: true, platform: 'node', format: 'cjs', target: 'node20' },
  });
  mkdirSync(join(HERE, 'painter'));
  copyFileSync(resolve('@wander-pets/engine/painter/fur.wasm'), join(HERE, 'painter/fur.wasm'));
  copyFileSync(resolve('@wander-pets/engine/painter/model'), join(HERE, 'painter/dog.skn'));
});

/** Paints a dog in a folder of its own where only these clips are missing. */
function paint(name, dog, missing, { colours = COLOURS } = {}) {
  const folder = join(HERE, 'dogs');
  const parts = join(folder, name);
  mkdirSync(parts, { recursive: true });
  const all = dog.puppy ? PUPPY : STRIPS;
  const clips = Object.fromEntries(
    all.filter((clip) => !missing.includes(clip)).map((clip) => [clip, { n: 1 }]),
  );
  writeFileSync(join(parts, 'done.json'), JSON.stringify({ colours, clips }));
  const heard = [];
  const child = fork(PROGRAM, [folder, name, JSON.stringify(dog)], { execArgv: [] });
  child.on('message', (message) => heard.push(message));
  const over = new Promise((ok) => child.on('exit', ok));
  return { ...{ folder, parts, all, heard, child, over }, whole: join(folder, `${name}.json`) };
}

it('goes on where it was, and says how far it is', { timeout: 60_000 }, async () => {
  const { all, heard, over, parts, whole, folder } = paint('own-1', bruno, ['tilt']);
  expect(await over).toBe(0);
  expect(heard).toEqual([
    { done: all.length - 1, of: all.length },
    { done: all.length, of: all.length },
  ]);
  const { colours, clips } = JSON.parse(readFileSync(whole, 'utf8'));
  expect(colours).toHaveLength(31);
  expect(colours[0]).toMatch(/^#[0-9a-f]{6}$/);
  expect(Object.keys(clips).toSorted()).toEqual(all.toSorted());

  const { n, w, h, fps, eyes, head } = clips.tilt;
  const bytes = inflateRawSync(readFileSync(join(parts, 'tilt.bin')));
  const rows = new Uint16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + h * n * 4));
  let pixels = 0;
  for (let i = 1; i < rows.length; i += 2) pixels += rows[i];
  expect(bytes.byteLength, 'the format that the page reads').toBe(rows.byteLength + pixels);
  expect(pixels / n, 'the dog fills a part of the picture').toBeGreaterThan(w * h * 0.2);
  expect(fps).toBeGreaterThan(5);
  expect([eyes.length / n, head.length / n].every((many) => many >= 2)).toBe(true);
  expect(readdirSync(parts), 'nothing is left behind').toEqual(['tilt.bin']);
  expect(readdirSync(folder)).not.toContain('own-1.lock');
});

it('waits while another window paints the same dog', { timeout: 60_000 }, async () => {
  const folder = join(HERE, 'dogs');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'own-2.lock'), String(process.pid)); // this process is alive
  const { child, over, parts, whole, all, heard } = paint('own-2', { puppy: bruno }, ['sit']);
  await expect.poll(() => heard.length, { timeout: 10_000 }).toBeGreaterThan(0);
  expect(heard[0]).toEqual({ done: all.length - 1, of: all.length });
  expect(existsSync(join(parts, 'sit.bin'))).toBe(false);
  writeFileSync(whole, '{}'); // the other one is ready
  expect(await over).toBe(0);
  expect(child.exitCode).toBe(0);
  expect(existsSync(join(parts, 'sit.bin'))).toBe(false);
});
