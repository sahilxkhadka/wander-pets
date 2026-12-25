// Packs what is in dist/ into one file, to install or to publish: npm run package
// The Marketplace only shows pictures from the web, so links and pictures of the readme lead to the repository.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const { version, repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const web = repository.url.replace(/^git\+|\.git$/g, '');
const vsce = createRequire(import.meta.url).resolve('@vscode/vsce/vsce');

execFileSync(
  process.execPath,
  [
    vsce,
    'package',
    '--no-dependencies',
    ...['--baseContentUrl', `${web}/blob/HEAD/${repository.directory}`],
    ...['--baseImagesUrl', `${web}/raw/HEAD/${repository.directory}`],
    ...['--out', join(root, `wander-pets-vscode-${version}.vsix`)],
  ],
  { cwd: root, stdio: 'inherit' },
);
