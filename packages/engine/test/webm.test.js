import { expect, it } from 'vitest';
import { webm } from '../src/studio/webm.js';

// the tags that hold other tags, and the others that this test looks at
const HOLDS = {
  '1a45dfa3': 'EBML',
  18538067: 'Segment',
  '1549a966': 'Info',
  '1654ae6b': 'Tracks',
  ae: 'TrackEntry',
  e0: 'Video',
  '1f43b675': 'Cluster',
  a0: 'BlockGroup',
  '75a1': 'BlockAdditions',
  a6: 'BlockMore',
  '1c53bb6b': 'Cues',
  bb: 'CuePoint',
  b7: 'CueTrackPositions',
};
const NAMES = {
  4282: 'DocType',
  4489: 'Duration',
  b0: 'PixelWidth',
  ba: 'PixelHeight',
  '53c0': 'AlphaMode',
  e7: 'Timestamp',
  a1: 'Block',
  a5: 'BlockAdditional',
  fb: 'ReferenceBlock',
  b3: 'CueTime',
  f1: 'CueClusterPosition',
};

/** All tags in these bytes: { name, at, body, inside }. Fails if a length does not fit. */
function read(bytes, from = 0, to = bytes.length) {
  const tags = [];
  let at = from;
  while (at < to) {
    const start = at;
    const sizeOfId = Math.clz32(bytes[at]) - 23;
    const id = Buffer.from(bytes.subarray(at, at + sizeOfId)).toString('hex');
    at += sizeOfId;
    const view = new DataView(bytes.buffer, bytes.byteOffset + at, 4);
    const length = view.getUint32(0) & 0x0fffffff;
    at += 4;
    if (at + length > to) throw Error(`${id} at ${start} is too long`);
    const inside = HOLDS[id] && read(bytes, at, at + length);
    tags.push({
      name: HOLDS[id] ?? NAMES[id] ?? id,
      at: start,
      body: bytes.subarray(at, at + length),
      inside,
    });
    at += length;
  }
  return tags;
}
const all = (tags, name) =>
  tags.flatMap((tag) => [
    ...(tag.name === name ? [tag] : []),
    ...(tag.inside ? all(tag.inside, name) : []),
  ]);
const number = ({ body }) => body.reduce((sum, byte) => sum * 256 + byte, 0);

const FPS = 24;
const frames = Array.from({ length: 60 }, (_, i) => ({
  t: (i * 1000) / FPS,
  key: i % 48 === 0,
  colour: Uint8Array.of(1, i),
  solid: Uint8Array.of(2, i),
}));

it('writes a film that one can see through', async () => {
  const file = webm({ w: 640, h: 400, fps: FPS, frames });
  expect(file.type).toBe('video/webm');
  const tags = read(await file.bytes());
  expect(tags.map(({ name }) => name)).toEqual(['EBML', 'Segment']);
  const [doc] = all(tags, 'DocType');
  expect(new TextDecoder().decode(doc.body)).toBe('webm');
  const { inside } = all(tags, 'Video')[0];
  expect(Object.fromEntries(inside.map((tag) => [tag.name, number(tag)]))).toEqual({
    PixelWidth: 640,
    PixelHeight: 400,
    AlphaMode: 1,
  });
  const { body } = all(tags, 'Duration')[0];
  expect(new DataView(body.buffer, body.byteOffset).getFloat64(0)).toBe(2500);

  // every picture comes with how solid it is, and builds on the one before unless it is a key picture
  const groups = all(tags, 'BlockGroup');
  expect(groups).toHaveLength(60);
  groups.forEach((group, i) => {
    const [block] = all([group], 'Block');
    const [solid] = all([group], 'BlockAdditional');
    expect([...block.body.subarray(4)]).toEqual([1, i]);
    expect([...solid.body]).toEqual([2, i]);
    expect(all([group], 'ReferenceBlock')).toHaveLength(frames[i].key ? 0 : 1);
  });
});

it('says where a player can jump to', async () => {
  const bytes = await webm({ w: 64, h: 64, fps: FPS, frames }).bytes();
  const tags = read(bytes);
  const [segment] = all(tags, 'Segment');
  const clusters = all(tags, 'Cluster');
  expect(clusters.map(({ inside }) => number(all(inside, 'Timestamp')[0]))).toEqual([0, 2000]);
  expect(all(tags, 'CueTime').map(number)).toEqual([0, 2000]);
  const start = segment.at + 8; // after the number and the length of the segment
  const places = all(tags, 'CueClusterPosition').map((tag) => start + number(tag));
  expect(places).toEqual(clusters.map(({ at }) => at));
});
