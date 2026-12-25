import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { files } from '../brand/files.js';

const root = join(import.meta.dirname, '../..');

it('has every icon and logo as npm run brand makes them', async () => {
  for (const [name, what] of Object.entries(await files())) {
    const there = readFileSync(join(root, name));
    if (name.endsWith('.svg')) {
      expect(there.toString().replaceAll('\r\n', '\n'), name).toBe(what);
      continue;
    }
    // another computer may pack or round a little differently
    const [is, wanted] = await Promise.all([there, what].map((picture) => sharp(picture).stats()));
    expect(is.channels.length, name).toBe(wanted.channels.length);
    is.channels.forEach(({ mean }, i) => {
      expect(Math.abs(mean - wanted.channels[i].mean), name).toBeLessThan(1);
    });
  }
});
