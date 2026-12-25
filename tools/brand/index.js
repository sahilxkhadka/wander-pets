// Makes all icons and logos again: npm run brand
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { files } from './files.js';

const ROOT = join(import.meta.dirname, '../..');

for (const [name, what] of Object.entries(await files())) {
  await mkdir(dirname(join(ROOT, name)), { recursive: true });
  await writeFile(join(ROOT, name), what);
  console.log(name);
}
