// Builds the extension into dist/: npm run build, or npm run dev to build again after every change.
import { cp, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { build, context } from 'esbuild';
import { packDogs } from './dogs.mjs';

const root = join(import.meta.dirname, '..');
const watch = process.argv.includes('--watch');

const base = {
  absWorkingDir: root,
  bundle: true,
  minify: !watch,
  sourcemap: watch && 'inline',
  legalComments: 'none',
  logLevel: 'info',
};
// Only main.js is loaded when VS Code starts. It loads the others when they are needed for the first time.
const host = { ...base, platform: 'node', target: 'node20', format: 'cjs' };
const page = { ...base, platform: 'browser', target: 'chrome124', format: 'esm' };
const bundles = [
  {
    ...host,
    entryPoints: ['src/main.ts'],
    outfile: 'dist/main.js',
    external: ['vscode', './work.js', './agent.js'],
  },
  { ...host, entryPoints: ['src/agent.ts'], outfile: 'dist/agent.js', external: ['vscode'] },
  { ...host, entryPoints: ['src/work.ts'], outfile: 'dist/work.js', external: ['vscode'] },
  { ...host, entryPoints: ['paint/paint.js'], outfile: 'dist/paint.js' },
  { ...page, entryPoints: ['page/page.js'], outfile: 'dist/page.js' },
  {
    ...page,
    entryPoints: ['maker/main.jsx'],
    outfile: 'dist/maker.js',
    jsx: 'automatic',
    conditions: ['source'], // the packages of this repository as they are written, see packages/react/package.json
    define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  },
  { ...page, format: 'iife', entryPoints: ['maker/worker.js'], outfile: 'dist/worker.js' },
];

/** What the painter and the dog maker need besides code. */
async function copyFiles() {
  const dist = join(root, 'dist');
  const from = createRequire(import.meta.url).resolve;
  const faces = join(dirname(from('@wander-pets/assets/package.json')), 'img');
  await mkdir(join(dist, 'painter'), { recursive: true });
  await Promise.all([
    cp(from('@wander-pets/engine/painter/fur.wasm'), join(dist, 'painter/fur.wasm')),
    cp(from('@wander-pets/engine/painter/model'), join(dist, 'painter/dog.skn')),
    ...['shadow', 'bodhi', 'rusty', 'tiger', 'toffee'].map((dog) =>
      cp(join(faces, `${dog}-face.webp`), join(dist, 'assets/img', `${dog}-face.webp`)),
    ),
  ]);
}

await Promise.all([packDogs(join(root, 'dist/dogs')), copyFiles()]);
if (watch) for (const bundle of bundles) await (await context(bundle)).watch();
else await Promise.all(bundles.map((bundle) => build(bundle)));
