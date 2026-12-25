// Tracking, in real projects: does the dog find the change that broke it?
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { between, remember, repoOf } from '../src/git.ts';
import { sniff } from '../src/nose.ts';
import { narrow, track } from '../src/track.ts';
import { commit, playground, repository, write } from './lib.js';

const HERE = playground();
const COPIES = join(HERE, 'copies');
mkdirSync(COPIES);
for (const name of ['TMPDIR', 'TEMP', 'TMP']) vi.stubEnv(name, COPIES); // where the dog makes its copies

// Every shell of a terminal is told in its own way to run a command.
const SHELLS =
  process.platform === 'win32'
    ? ['powershell.exe', 'cmd.exe', String.raw`C:\Program Files\Git\bin\bash.exe`]
    : ['/bin/sh'];

/** Runs a command in the real folder, where it has to fail. */
function fail(command, cwd) {
  try {
    execFileSync('sh', ['-c', command], { cwd, stdio: 'pipe' });
  } catch (e) {
    return `${e.stdout}${e.stderr}`;
  }
  throw new Error(`${command} should fail`);
}

/** Lets the dog find out which of these changes breaks the command. */
async function find(shop, command, breakIt, { sub = '', shell = SHELLS[0] } = {}) {
  const repo = await repoOf(shop, join(HERE, 'store'));
  const good = await remember(repo);
  breakIt();
  const bad = await remember(repo);
  const cwd = join(repo.root, sub);
  const finds = await sniff(fail(command, cwd), {
    cwd,
    own: async (file) => (file.startsWith(repo.root) && existsSync(file) ? file : undefined),
    search: async () => [],
  });
  const trail = await track({
    repo,
    good,
    bad,
    command,
    cwd,
    shell,
    finds,
    said() {},
    stopped: () => false,
    onStop() {},
  });
  expect(await remember(repo), 'the real folder stays as it is').toBe(bad);
  const copies = readdirSync(COPIES).filter((name) => name.startsWith('wander-pets-'));
  expect(copies, 'the copy is gone').toEqual([]);
  const places = trail.pieces.map((p) => p.change.path + (p.hunk ? `:${p.hunk.after}` : ''));
  return { ...trail, places, files: (await between(repo, good, bad)).length };
}

const TEST = 'node test.mjs';
const comments = Array.from({ length: 6 }, (_, i) => `// line ${i}\n`).join('');
const part = (i) =>
  `${comments}export const add = (x) => x + ${i};\n${comments}${comments}export const times = (x) => x * ${i + 1};\n`;
const all = Array.from({ length: 14 }, (_, i) => i);

/** Fourteen files, and a test that needs all of them. */
const project = (name) =>
  repository(join(HERE, name), {
    'package.json': JSON.stringify({ type: 'module', scripts: { test: TEST } }),
    ...Object.fromEntries(all.map((i) => [`src/m${i}.js`, part(i)])),
    'test.mjs': `import assert from 'node:assert/strict';
${all.map((i) => `import * as m${i} from './src/m${i}.js';`).join('\n')}
assert.equal([${all.map((i) => `m${i}.add(1)`)}].reduce((a, b) => a + b), 105);
assert.equal(m9.times(2), 20);
`,
  });
const edit = (shop, file, ...pairs) => {
  let text = readFileSync(join(shop, file), 'utf8');
  for (const [from, to] of pairs) text = text.replace(from, to);
  write(shop, { [file]: text });
};

describe('tracking', { timeout: 60_000 }, () => {
  it('finds one wrong line among fourteen files with two changes each', async () => {
    const shop = project('many');
    const trail = await find(shop, TEST, () => {
      for (const i of all) {
        const now = i === 9 ? '(x) => x * 11' : `(x) => ${i + 1} * x`;
        edit(shop, `src/m${i}.js`, ['// line 0', '// tidied'], [`(x) => x * ${i + 1}`, now]);
      }
      write(shop, { 'src/new.js': 'export {};\n' });
    });
    expect(trail).toMatchObject({ end: 'found', sure: true, places: ['src/m9.js:20'], files: 15 });
    expect(trail.runs).toBeLessThanOrEqual(9);
  });

  it.each(SHELLS)('works through npm test in %s, in a folder with a space', async (shell) => {
    const shop = project(`with a space ${SHELLS.indexOf(shell)}`);
    const breakIt = () => {
      edit(shop, 'src/m1.js', ['x + 1', '1 + x']);
      edit(shop, 'src/m2.js', ['x + 2', 'x + 5']);
      edit(shop, 'src/m3.js', ['x + 3', '3 + x']);
    };
    const trail = await find(shop, 'npm test', breakIt, { shell });
    expect(trail.places).toEqual(['src/m2.js:7']);
  });

  it('finds a file that was deleted', async () => {
    const shop = project('deleted');
    const trail = await find(shop, TEST, () => {
      rmSync(join(shop, 'src/m4.js'));
      edit(shop, 'src/m5.js', ['// line 0', '// more']);
    });
    expect(trail.pieces[0].change).toMatchObject({ path: 'src/m4.js', kind: 'D' });
  });

  it('keeps changes together that need each other', async () => {
    const shop = project('together');
    const trail = await find(shop, TEST, () => {
      edit(shop, 'src/m0.js', ['// line 0', 'export const start = 1;']);
      edit(
        shop,
        'src/m1.js',
        ['// line 0', "import { start } from './m0.js';"],
        ['x + 1', 'x + 1 + start'],
      );
    });
    expect(trail.end).toBe('found');
    expect(trail.pieces.some((p) => p.change.path === 'src/m1.js')).toBe(true);
  });

  it('follows the links of a monorepo into the copy', async () => {
    const shop = repository(join(HERE, 'mono'));
    mkdirSync(join(shop, 'node_modules/@me'), { recursive: true });
    symlinkSync(join(shop, 'packages/lib'), join(shop, 'node_modules/@me/lib'), 'junction');
    commit(shop, {
      '.gitignore': 'node_modules\n',
      'package.json': '{"workspaces":["packages/*"]}',
      'packages/lib/package.json': '{"name":"@me/lib","main":"i.js"}',
      'packages/lib/i.js': 'module.exports = 7;\n',
      'packages/app/package.json': '{"name":"app","scripts":{"test":"node t.js"}}',
      'packages/app/t.js': "require('assert').equal(require('@me/lib'), 7);\n",
    });
    const breakIt = () =>
      write(shop, { 'packages/lib/i.js': 'module.exports = 8;\n', 'packages/app/readme.md': 'x' });
    const trail = await find(shop, 'npm test', breakIt, { sub: 'packages/app' });
    expect(trail.places).toEqual(['packages/lib/i.js:1']);
  });

  it('says so when the code is not to blame', async () => {
    const outside = join(HERE, 'outside');
    const shop = repository(join(HERE, 'innocent'), {
      'src.js': '// 1\n',
      'test.mjs': `import { existsSync } from 'node:fs';\nif (existsSync(${JSON.stringify(outside)})) throw new Error('it is there');\n`,
    });
    const trail = await find(shop, TEST, () => {
      write(HERE, { outside: '' });
      write(shop, { 'src.js': '// 2\n' });
    });
    expect(trail).toMatchObject({ end: 'innocent', places: [] });
  });
});

describe('halving', () => {
  it('always ends with a guilty change, after few runs', async () => {
    let most = 0;
    for (let k = 0; k < 400; k++) {
      const size = 1 + (k % 40);
      const guilty = new Set([(k * 7) % size]);
      if (k % 3 === 0) guilty.add((k * 13) % size);
      const changes = new Set(Array.from({ length: size }, (_, i) => i));
      let runs = 0;
      const [works, breaks] = await narrow(
        new Set(),
        changes,
        [...changes].map((c) => new Set([c])),
        async (some) => {
          runs++;
          return [...guilty].every((c) => some.has(c)) ? 'broken' : 'works';
        },
      );
      const found = [...breaks].filter((c) => !works.has(c));
      expect(found).toHaveLength(1);
      expect(guilty).toContain(found[0]);
      most = Math.max(most, runs);
    }
    expect(most).toBeLessThan(12);
  });
});
