// Packs dist/ into one file for the Chrome Web Store: npm run package
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { zipSync } from 'fflate';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const PACKED = new Set(['.webm', '.webp', '.png']); // already as small as they get
const SAME_DAY = new Date(2026, 0, 1); // so that the same content always gives the same file

const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(dist.length + 1))
  .sort();

const zip = zipSync(
  Object.fromEntries(
    files.map((file) => [
      file.split(sep).join('/'),
      [readFileSync(join(dist, file)), { level: PACKED.has(extname(file)) ? 0 : 9 }],
    ]),
  ),
  { mtime: SAME_DAY },
);
const name = `wander-pets-chrome-${version}.zip`;
writeFileSync(join(root, name), zip);
console.log(`${name}: ${files.length} files, ${(zip.length / 1e6).toFixed(1)} MB`);
