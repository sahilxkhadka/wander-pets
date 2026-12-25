#!/usr/bin/env node
// npx wander-pets-assets public/wander-pets [--dogs rusty,bodhi] [--looks film,pixel]
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DOGS, PARTS, copyTo, folder } from './index.js';

const HELP = `Copies the pictures and films of the dogs to where your server finds them.

  wander-pets-assets <folder> [--dogs ${DOGS.join(',')}] [--looks ${PARTS.join(',')}]

Without --dogs and --looks you get everything, which is 72 MB.`;

const list = { type: 'string' };
const OPTIONS = { dogs: list, looks: list, help: { type: 'boolean', short: 'h' } };

try {
  const { values, positionals } = parseArgs({ options: OPTIONS, allowPositionals: true });
  const [target, ...more] = positionals;
  if (values.help) {
    console.log(HELP);
  } else if (!target || more.length) {
    throw Error('Name one folder.');
  } else {
    const files = await copyTo(target, {
      dogs: values.dogs?.split(','),
      looks: values.looks?.split(','),
    });
    const bytes = files.reduce((sum, file) => sum + statSync(join(folder, file)).size, 0);
    console.log(`${files.length} files, ${(bytes / 1e6).toFixed(1)} MB, in ${target}`);
  }
} catch (error) {
  console.error(`${error.message}\n\n${HELP}`);
  process.exitCode = 1;
}
