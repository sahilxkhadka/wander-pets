// Prints what CHANGELOG.md says about this version, for the page of its release.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (file) => readFileSync(join(import.meta.dirname, '..', file), 'utf8');
const { version } = JSON.parse(read('package.json'));
const [, ...parts] = read('CHANGELOG.md').split(/^## /m);
const part = parts.find((text) => text.startsWith(version));
if (!part) throw Error(`CHANGELOG.md says nothing about ${version}.`);
console.log(part.slice(part.indexOf('\n')).trim());
