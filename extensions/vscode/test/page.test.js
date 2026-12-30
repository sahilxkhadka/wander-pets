// The parts of the side bar's page that can be checked without a page: the scenes, and the packed pictures.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { FX } from '../page/effects.js';
import { ART } from '../page/props.js';
import { ALBUM, anyWord, CLAUDE, SCENES, sceneOf } from '../page/scenes.js';
import { packClip } from '../tools/dogs.mjs';

const PICTURES = join(import.meta.dirname, '../pictures');
const dogs = readdirSync(PICTURES)
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.slice(0, -5));
const about = (dog) => JSON.parse(readFileSync(join(PICTURES, `${dog}.json`), 'utf8'));

describe('the scenes', () => {
  const { clips } = about('bodhi');

  it.each(Object.entries(SCENES))('%s has all it needs', (name, scene) => {
    if (scene.fx) expect(FX).toHaveProperty(scene.fx);
    if (scene.hat && scene.hat !== 'glasses') expect(ART).toHaveProperty(scene.hat);
    for (const move of scene.moves.flat()) expect(clips).toHaveProperty(move.mill ?? move);
    for (const verb of scene.verbs?.split(' ') ?? []) {
      expect(sceneOf(verb[0].toUpperCase() + verb.slice(1)), verb).toBe(name);
    }
  });

  it('know more than 300 verbs, each only once', () => {
    const verbs = Object.values(SCENES).flatMap((scene) => scene.verbs?.split(' ') ?? []);
    expect(verbs.length).toBeGreaterThan(300);
    expect(new Set(verbs).size).toBe(verbs.length);
  });

  it('have an answer to words that nobody knows, always the same one', () => {
    for (const words of ['Fixing the total of the cart', 'Discombobbling', 'Xyzzying', '…']) {
      expect(SCENES).toHaveProperty(sceneOf(words));
      expect(sceneOf(words)).toBe(sceneOf(words));
    }
    expect(sceneOf('Fixing the total of the cart')).toBe('forge');
  });

  it("know every one of Claude's own words", () => {
    expect(CLAUDE).toHaveLength(187);
    const known = new Set(Object.values(SCENES).flatMap((scene) => scene.verbs?.split(' ') ?? []));
    const plain = (word) => word.replace(/[^\p{L}]/gu, '').toLowerCase();
    expect(CLAUDE.filter((word) => !known.has(plain(word)))).toEqual([]);
  });

  it('come one after the other when nobody says a word, each once before one comes again', () => {
    const played = ALBUM.map(() => sceneOf(anyWord()));
    expect(new Set(played).size).toBe(ALBUM.length);
    let last = played.at(-1);
    for (let i = 0; i < 300; i++) {
      const next = sceneOf(anyWord(last));
      expect(next).not.toBe(last);
      last = next;
    }
  });
});

describe('the pictures of the dogs', () => {
  it.each(dogs)('%s: every strip is as large as its list says', (dog) => {
    const { colours, clips } = about(dog);
    expect(colours.length).toBeLessThanOrEqual(31);
    expect(Object.keys(clips)).toHaveLength(dog.endsWith('-pup') ? 9 : 26);
    for (const [name, clip] of Object.entries(clips)) {
      const png = readFileSync(join(PICTURES, dog, `${name}.png`));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([clip.n * clip.w, clip.h]);
      if (clip.head) expect(clip.head, name).toHaveLength(clip.n * 3);
      if (clip.eyes) expect(clip.eyes, name).toHaveLength(clip.n * 4);
      if (clip.gone) expect(clip.gone, name).toHaveLength(clip.n);
    }
  });

  it('are packed row by row, without the nothing around the dog', async () => {
    // two pictures of three by two pixels, side by side
    const drawn = ['.r. rb.', '... ..x'].map((row) => row.replace(' ', ''));
    const colours = { r: [200, 0, 0, 255], b: [0, 0, 200, 255], x: [190, 10, 0, 255] };
    const png = new PNG({ width: 6, height: 2 });
    [...drawn.join('')].forEach((c, i) => png.data.set(colours[c] ?? [0, 0, 0, 0], i * 4));

    const clip = { n: 2, fps: 6, w: 3, h: 2, x: -5, y: -4 };
    const rgb = [colours.r, colours.b].map((c) => c.slice(0, 3));
    const packed = await packClip(PNG.sync.write(png), clip, rgb);

    // the corner is on an even place now, so there is one more pixel on the left
    expect(packed.about).toEqual({ n: 2, fps: 6, w: 4, h: 2, x: -6, y: -4 });
    const bytes = inflateRawSync(packed.bytes);
    const rows = [2, 1, 1, 2, 0, 0, 3, 1]; // where the dog begins and how wide it is, picture after picture
    expect([
      ...new Uint16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + 16)),
    ]).toEqual(rows);
    expect([...bytes.subarray(16)]).toEqual([1, 1, 2, 1]); // a colour the dog does not have is the nearest one
  });
});
