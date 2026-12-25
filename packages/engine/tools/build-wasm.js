// Makes src/painter/fur.wasm out of src/painter/fur.c. Only needed after a change of fur.c, because the result is part of the repository.
//
// It takes Zig, which brings everything along: https://ziglang.org/download, or `pip install ziglang`.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, '../src/painter');
const EXPORTS =
  'malloc free upward ambient lines shadow wipe cover hair skin blocked frame smaller size_hair';
const [from, to] = [join(HERE, 'fur.c'), join(HERE, 'fur.wasm')];
const args = [
  ...['cc', '-target', 'wasm32-wasi', '-O3', '-ffast-math', '-msimd128', '-mexec-model=reactor'],
  '-Wl,--strip-all',
  ...EXPORTS.split(' ').map((name) => `-Wl,--export=${name}`),
  ...['-o', to, from],
];

const tries = [
  ['zig', args],
  ['python3', ['-m', 'ziglang', ...args]],
];
const works = tries.some(([command, all]) => {
  const { status, error } = spawnSync(command, all, { stdio: 'inherit' });
  return !error && status === 0;
});
if (!works) {
  console.error('This takes Zig: https://ziglang.org/download, or pip install ziglang');
  process.exit(1);
}

// The source it was made of goes into the file, so that a test can tell when somebody forgot to run this.
const name = Buffer.from('source');
const hash = createHash('sha256')
  .update(await readFile(from))
  .digest();
const section = Buffer.concat([
  Buffer.from([0, name.length + hash.length + 1, name.length]),
  name,
  hash,
]);
const file = Buffer.concat([await readFile(to), section]);
await writeFile(to, file);
console.log(`src/painter/fur.wasm: ${(file.length / 1000).toFixed(0)} KB`);
