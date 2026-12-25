// Small helpers for the files that the painter makes.
import { readFile, writeFile } from 'node:fs/promises';
import { crc32, deflateSync } from 'node:zlib';

/** What a file says, or null if it is not there. */
export const readJson = (file) => readFile(file, 'utf8').then(JSON.parse, () => null);
export const writeJson = (file, what) => writeFile(file, JSON.stringify(what));

/** The same list with its names in the order of the alphabet, so that a dog that is painted again changes no more lines than
 * it has to. */
export const sorted = (list) =>
  Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1)));

/** Equal parts of a list, one for everybody who works on it. */
export const parts = (many) => Array.from({ length: many }, (_, part) => ({ part, parts: many }));

/** A picture of few colours as a PNG file. numbers: the colour of every point, from 1; 0 is see-through. colours: red, green
 * and blue of each, from 0 to 1. */
export function png(numbers, width, height, colours) {
  const chunk = (type, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length);
    out.write(type, 4, 'latin1');
    out.set(data, 8);
    out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width);
  head.writeUInt32BE(height, 4);
  head.set([8, 3], 8); // eight bits for every point: the number of its colour
  const rows = Buffer.alloc((width + 1) * height); // each row begins with a 0: it is stored as it is
  for (let y = 0; y < height; y++) {
    rows.set(numbers.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  }
  const bytes = colours.flat().map((v) => Math.round(v * 255));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('PLTE', Buffer.from([0, 0, 0, ...bytes])),
    chunk('tRNS', Buffer.from([0])),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
