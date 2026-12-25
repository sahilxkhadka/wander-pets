// The parts of the painting commands that can be checked in a moment. Whether a dog looks right only a person can tell.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { png, sorted } from '../files.js';

it('writes pictures of few colours that every program can read', () => {
  const numbers = Uint8Array.from([0, 1, 2, 2, 1, 0]);
  const colours = [
    [1, 0.5, 0],
    [0.2, 0.4, 1],
  ];
  const { width, height, data } = PNG.sync.read(png(numbers, 3, 2, colours));
  expect([width, height]).toEqual([3, 2]);
  const [nothing, orange, blue] = [
    [0, 0, 0, 0],
    [255, 128, 0, 255],
    [51, 102, 255, 255],
  ];
  expect([...data]).toEqual([nothing, orange, blue, blue, orange, nothing].flat());
});

it('keeps the clips of a list in order', () => {
  expect(Object.keys(sorted({ wag: 1, beg: 2, 'down-sit': 3 }))).toEqual([
    'beg',
    'down-sit',
    'wag',
  ]);
});

describe('the command', () => {
  const run = (...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [
      join(import.meta.dirname, '../index.js'),
      ...args,
    ]);
    return { status, text: `${stdout}${stderr}` };
  };

  it('says what it can do', () => {
    const { status, text } = run();
    expect(status).toBe(0);
    for (const word of ['look', 'films', 'strips', 'faces', 'places', 'group', 'icon']) {
      expect(text).toContain(`npm run paint ${word}`);
    }
  });

  it.each([
    [['dance'], 'There is no command "dance"'],
    [['films'], 'Which dog? There are shadow'],
    [['films', 'lassie'], 'There is no dog "lassie"'],
    [['strips', 'bodhi-pup', '--clips', 'fly'], 'There is no clip "fly"'],
    [['look', 'bodhi', 'wag', '--loud'], '--loud'],
  ])('tells what is wrong with %j', (args, why) => {
    const { status, text } = run(...args);
    expect(status).toBe(1);
    expect(text).toContain(why);
    expect(text).not.toContain('    at '); // no stack
  });
});
