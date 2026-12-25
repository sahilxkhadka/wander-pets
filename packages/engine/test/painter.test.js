// The painter as it is, without a browser: it runs in a worker of a page or of VS Code, and in Node.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { PICTURES } from '../src/clips.js';
import { PAPER } from '../src/dogs/names.js';
import { startFrom } from '../src/dogs/own.js';
import { Films, PixelClip } from '../src/painter/films.js';
import { Painter, Stills, asText, palette, squeeze } from '../src/painter/index.js';
import { boxOf, pack } from '../src/painter/pack.js';
import { fromText } from '../src/painter/shrink.js';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

let wasm;
let painter;
beforeAll(async () => {
  wasm = await read('src/painter/fur.wasm');
  painter = await Painter.load(wasm, await read('model/dog_skin.skn'));
});

it('is made of the fur.c beside it', async () => {
  const [made] = WebAssembly.Module.customSections(await WebAssembly.compile(wasm), 'source');
  const why = 'fur.c has changed: npm run build:wasm -w packages/engine';
  expect(Buffer.from(made).toString('hex'), why).toBe(hash(await read('src/painter/fur.c')));
});

describe('a single picture', () => {
  const pepper = { ...startFrom('bodhi'), name: 'Pepper', place: 'room', marks: 'plain' };
  const small = { points: 160, quick: true };

  /** The mean colour of what is solid, and how much of the picture that is. */
  const look = ({ data }) => {
    const sum = [0, 0, 0];
    let solid = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 250) continue;
      solid++;
      for (let k = 0; k < 3; k++) sum[k] += data[i + k];
    }
    return { colour: sum.map((v) => v / solid), share: solid / (data.length / 4) };
  };

  it('is the same every time', () => {
    const [one, two] = [1, 2].map(() => new Stills(painter).paint({ dog: pepper, ...small }));
    expect(hash(one.data)).toBe(hash(two.data));
  });

  it('shows the coat that was chosen', () => {
    const stills = new Stills(painter);
    const [black, cream] = ['black', 'cream'].map((coat) =>
      look(stills.paint({ dog: { ...pepper, coat }, ...small })),
    );
    expect(Math.max(...black.colour)).toBeLessThan(90);
    expect(Math.min(...cream.colour)).toBeGreaterThan(110);
    expect(cream.colour[0]).toBeGreaterThan(cream.colour[2]); // a warm white
    for (const { share } of [black, cream]) {
      expect(share).toBeGreaterThan(0.08); // the rest is its shadow, and nothing
      expect(share).toBeLessThan(0.4);
    }
  });

  it('says where in the picture of the place it belongs', () => {
    const { width, height, box, span } = new Stills(painter).paint({ dog: pepper, ...small });
    const [left, top, w, h] = box;
    expect(width / height).toBeCloseTo(w / h, 1);
    expect(left).toBeLessThan(0);
    expect(left + w).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(0.1);
    expect(top - h).toBeLessThan(-0.1);
    expect(span[0]).toBeGreaterThanOrEqual(left);
    expect(span[1]).toBeLessThanOrEqual(left + w);
  });

  it('can be only its face', () => {
    const { width, height } = new Stills(painter).paint({ dog: 'rusty', face: 1.6, ...small });
    expect(width / height).toBeCloseTo(1.6, 1);
  });
});

describe('the clips of a dog', { timeout: 60_000 }, () => {
  let films;
  beforeAll(() => {
    films = new Films(painter.dog('bodhi', { hairs: 4000, quick: true }), 'meadow', { over: 2 });
  });

  it('have about as many pictures as clips.js says', () => {
    for (const [name, about] of Object.entries(PICTURES)) {
      const { length } = films.stage.clip(name).rows;
      expect(length / about, name).toBeGreaterThan(0.85);
      expect(length / about, name).toBeLessThan(1.15);
    }
  });

  it('fit together: each begins as the one before it ends', () => {
    const [stand, wag] = ['stand', 'wag'].map((name) => films.stage.clip(name).rows);
    const bones = (row) => films.pose('stand', row).V;
    const far = (a, b) => a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0);
    expect(far(bones(stand.at(-1)), bones(wag[0]))).toBeLessThan(2); // centimetres
  });

  it('may be wider without a place, where no picture ends', () => {
    const right = ({ box: [x, , w] }) => x + w;
    const { length } = films.stage.clip('run').rows;
    const some = [0.2, 0.5, 0.8].map((share) => Math.round(length * share));
    expect(right(films.plan('run', some))).toBeCloseTo(0.9);
    const alone = new Films(films.dog, PAPER, { over: 2 });
    expect(right(alone.plan('run', some))).toBeGreaterThan(0.95);
  });

  it('come out as small pictures and as what a page has to know about them', async () => {
    const colours = palette(films.samples(0, 6));
    expect(colours.length).toBeLessThanOrEqual(31);
    expect(asText(fromText(asText(colours)))).toEqual(asText(colours));

    const plan = films.plan('jump');
    const clip = new PixelClip(films, plan, colours);
    for (let i = 0; i < plan.n; i += plan.step) clip.add(films.paint(plan, i));
    const { about, bytes } = clip.done();
    expect(about).toMatchObject({ n: plan.n, fps: 24 });
    expect(about.tops).toHaveLength(plan.n);
    expect(Math.max(...about.tops)).toBeGreaterThan(about.tops[0] + 0.05); // it leaves the ground
    expect((await squeeze(bytes)).length).toBeLessThan(bytes.length);
  });
});

it('packs pictures row by row, without the empty space around them', () => {
  // prettier-ignore
  const pictures = [
    Uint8Array.of(0, 0, 0, 0,  0, 5, 6, 0,  0, 0, 7, 0),
    Uint8Array.of(0, 0, 0, 0,  0, 0, 0, 0,  0, 8, 0, 9),
  ];
  const box = boxOf(pictures, 4, 3);
  expect(box).toEqual([1, 1, 4, 3]);
  const bytes = pack(pictures, 4, box);
  // where something begins in a row and how wide it is, for every row of every picture
  const rows = new Uint16Array(bytes.buffer, 0, 8);
  expect([...rows]).toEqual([0, 2, 0, 0, 1, 1, 0, 3]);
  expect([...bytes.subarray(16)]).toEqual([5, 6, 7, 8, 0, 9]);
});
