// Gives everything in this repository the same new version: npm run bump 1.5.0
//
// One version for all, because the page, the packages and both extensions are made of the same dogs.
import { execSync } from 'node:child_process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const [version] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Which version? For example: npm run bump 1.5.0');
  process.exit(1);
}

const { workspaces } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const files = globSync(['package.json', ...workspaces.map((folder) => `${folder}/package.json`)], {
  cwd: root,
}).map((file) => ({
  file: join(root, file),
  about: JSON.parse(readFileSync(join(root, file), 'utf8')),
}));
const ours = new Set(files.map(({ about }) => about.name));

for (const { file, about } of files) {
  about.version = version;
  for (const kind of ['dependencies', 'devDependencies']) {
    for (const name in about[kind]) if (ours.has(name)) about[kind][name] = version;
  }
  writeFileSync(file, `${JSON.stringify(about, null, 2)}\n`);
}
execSync('npm install --package-lock-only --ignore-scripts', { cwd: root, stdio: 'inherit' });
console.log(
  `Everything is ${version} now. Next: say in CHANGELOG.md what is new, see docs/publishing.md`,
);
