// The dogs that somebody has made: which there are, who lives in the side bar, and when they are painted.
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startFrom } from '@wander-pets/engine/own';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Kennel, MOST } from '../src/kennel.ts';
import { playground } from './lib.js';

const HERE = playground();
const { settings, painters, warn } = vi.hoisted(() => ({
  settings: { dog: 'bodhi' },
  painters: [], // every painter that was started
  warn: vi.fn(),
}));

vi.mock('vscode', () => ({
  ConfigurationTarget: { Global: 1, Workspace: 2 },
  EventEmitter: class {
    #heard = new Set();
    event = (hear) => this.#heard.add(hear);
    fire = () => this.#heard.forEach((hear) => hear());
    dispose() {}
  },
  window: { showWarningMessage: warn },
  workspace: {
    getConfiguration: () => ({
      get: (key) => settings[key],
      inspect: () => ({}),
      update: async (key, value) => {
        settings[key] = value;
      },
    }),
  },
}));
vi.mock('node:child_process', () => ({
  fork: (_, [folder, name, dog]) => {
    const painter = Object.assign(new EventEmitter(), {
      ...{ folder, name, dog: JSON.parse(dog), stderr: new EventEmitter(), kill: vi.fn() },
      /** It paints everything and stops. */
      finish() {
        mkdirSync(join(folder, name), { recursive: true });
        writeFileSync(join(folder, `${name}.json`), '{}');
        painter.emit('exit', 0);
      },
    });
    painters.push(painter);
    return painter;
  },
}));

let count = 0;
let kennel;
let state;
const open = () => {
  const ctx = {
    extensionPath: '/wander-pets',
    globalStorageUri: { fsPath: join(HERE, String(count)) },
    globalState: {
      get: (key, or) => state[key] ?? or,
      update: async (key, value) => {
        state[key] = value;
      },
      setKeysForSync() {},
    },
  };
  return new Kennel(ctx);
};
const bruno = { ...startFrom('rusty'), name: 'Bruno', coat: 'gold' };
const mausi = { ...startFrom('shadow'), name: 'Mausi', ears: 'long' };
const last = () => painters.at(-1);
const names = () => kennel.dogs.map(({ name }) => name);

beforeEach(() => {
  count++;
  state = {};
  settings.dog = 'bodhi';
  painters.length = 0;
  warn.mockReset().mockResolvedValue(undefined);
  kennel = open();
});

describe('the dogs', () => {
  it('starts with none, and paints nothing for the five', () => {
    kennel.look();
    expect(kennel.dogs).toEqual([]);
    expect(kennel.resident).toBeUndefined();
    expect(painters).toHaveLength(0);
  });
  it('keeps a new dog and lets it move in', async () => {
    expect(await kennel.save(bruno)).toBe(true);
    expect(settings.dog).toBe('own');
    expect(kennel.resident).toMatchObject({ name: 'Bruno', coat: 'gold' });
    expect(kennel.resident.id).toMatch(/^own-[a-z0-9]{4,20}$/);
    expect(open().dogs, 'after a restart').toEqual(kennel.dogs);
  });
  it('keeps a changed dog as the same one', async () => {
    await kennel.save(bruno);
    await kennel.save(mausi);
    const [first] = kennel.dogs;
    await kennel.save({ ...first, name: 'Bruno II' });
    expect(names()).toEqual(['Bruno II', 'Mausi']);
    expect(kennel.resident.id).toBe(first.id);
  });
  it('does not keep what is no dog, and no more than there is room for', async () => {
    expect(await kennel.save({ base: 'cat' })).toBe(false);
    for (let i = 0; i < MOST; i++) {
      expect(await kennel.save({ ...bruno, name: `Dog ${i}` })).toBe(true);
    }
    expect(await kennel.save(bruno)).toBe(false);
    expect(await kennel.save({ ...kennel.dogs[3], name: 'Changed' })).toBe(true);
    expect(kennel.dogs).toHaveLength(MOST);
  });
  it('lets the dog it was made from come when it is removed', async () => {
    await kennel.save(bruno);
    await kennel.save(mausi);
    await kennel.remove(kennel.dogs[0].id);
    expect(settings.dog, 'another one lives here').toBe('own');
    await kennel.remove(kennel.dogs[0].id);
    expect(kennel.dogs).toEqual([]);
    expect(settings.dog).toBe('shadow');
  });
  it('lets the last one live here when the one that did is gone', async () => {
    await kennel.save(bruno);
    await kennel.save(mausi);
    state.lives = 'own-gone';
    expect(kennel.resident.name).toBe('Mausi');
  });
  it('keeps the face of a dog as long as it looks like that', async () => {
    const face = `data:image/webp;base64,${'A'.repeat(200)}`;
    await kennel.save(bruno);
    const { id } = kennel.resident;
    await kennel.keepFace(id, 'https://example.org/cat.png');
    await kennel.keepFace(id, `data:image/webp;base64,${'A'.repeat(30_000)}`);
    expect(kennel.resident.face).toBeUndefined();
    await kennel.keepFace(id, face);
    expect(kennel.resident.face).toBe(face);
    await kennel.save({ ...kennel.resident, name: 'Bru' });
    expect(kennel.resident.face).toBe(face);
    await kennel.save({ ...kennel.resident, coat: 'red' });
    expect(kennel.resident.face).toBeUndefined();
  });
});

describe('the painter', () => {
  it('paints a dog first and then its puppies, once', async () => {
    const news = vi.fn();
    kennel.onNews(news);
    await kennel.save(bruno);
    expect(painters).toHaveLength(1);
    expect(last().dog).toMatchObject({ base: 'rusty', coat: 'gold' });
    expect(kennel.pictures(kennel.resident)).toBeUndefined();
    news.mockClear();
    last().emit('message', { done: 13, of: 26 });
    expect(news).toHaveBeenCalledOnce();
    expect(kennel.painting).toEqual({ id: kennel.resident.id, share: 0.5 });

    last().finish();
    const { id, file, pup } = kennel.pictures(kennel.resident);
    expect(file).toBe(join(kennel.folder, id));
    expect(pup, 'the puppies are on their way').toBeUndefined();
    expect(kennel.painting).toBeUndefined();
    expect(painters).toHaveLength(2);
    expect(last().dog.puppy).toMatchObject({ base: 'rusty', coat: 'gold' });
    last().finish();
    expect(kennel.pictures(kennel.resident).pup).toBe(`${file}-pup`);
    kennel.look();
    expect(painters).toHaveLength(2);
  });
  it('does not paint a dog again that only has another name', async () => {
    await kennel.save(bruno);
    last().finish();
    last().finish();
    await kennel.save({ ...kennel.resident, name: 'Bru', place: 'beach' });
    expect(kennel.pictures(kennel.resident)).toBeDefined();
    expect(painters).toHaveLength(2);
  });
  it('stops when another dog is wanted', async () => {
    await kennel.save(bruno);
    const [first] = painters;
    await kennel.save(mausi);
    expect(first.kill).toHaveBeenCalled();
    first.emit('exit', null);
    expect(warn).not.toHaveBeenCalled();
    expect(painters).toHaveLength(2);
    await kennel.moveIn('tiger');
    expect(last().kill).toHaveBeenCalled();
    expect(painters).toHaveLength(2);
  });
  it('says when it did not work, and tries again only when asked to', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    let answer;
    warn.mockReturnValue(new Promise((ok) => (answer = ok)));
    await kennel.save(bruno);
    last().stderr.emit('data', Buffer.from('there is no room on the disk'));
    last().emit('exit', 1);
    expect(warn).toHaveBeenCalledWith('Wander Pets: Bruno could not be painted.', 'Try Again');
    expect(log.mock.calls[0].join(' ')).toContain('there is no room on the disk');
    expect(kennel.painting).toMatchObject({ failed: true });
    kennel.look();
    expect(painters).toHaveLength(1);
    answer('Try Again');
    await vi.waitFor(() => expect(painters).toHaveLength(2));
    expect(kennel.painting).toMatchObject({ share: 0 });
  });
  it('stops with VS Code', async () => {
    await kennel.save(bruno);
    kennel.dispose();
    expect(last().kill).toHaveBeenCalled();
    last().emit('exit', null);
    expect(warn).not.toHaveBeenCalled();
  });
});

it('throws away the pictures of dogs that are gone, a day later', async () => {
  await kennel.save(bruno);
  last().finish();
  last().finish();
  const { file } = kennel.pictures(kennel.resident);
  const other = join(kennel.folder, 'something-else.json');
  writeFileSync(other, '');
  await kennel.remove(kennel.resident.id);
  await new Promise((ok) => setTimeout(ok, 50));
  expect(existsSync(`${file}.json`), 'maybe it comes back').toBe(true);

  const longAgo = new Date(Date.now() - 2 * 86_400_000);
  for (const old of [file, `${file}.json`, `${file}-pup`, `${file}-pup.json`, other]) {
    utimesSync(old, longAgo, longAgo);
  }
  kennel.look();
  await vi.waitFor(() => {
    expect([file, `${file}.json`, `${file}-pup`, `${file}-pup.json`].some(existsSync)).toBe(false);
  });
  expect(existsSync(other)).toBe(true);
});
