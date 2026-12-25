// Remembering, on real repositories: is the picture right, and is the person's own repository left exactly as it was?
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as memory from '../src/git.ts';
import { commit, git, playground, repository, write } from './lib.js';

const HERE = playground();
const STORE = join(HERE, 'store');
const folder = (name) => join(HERE, name);
const open = (path) => memory.repoOf(path, STORE);
const isWindows = process.platform === 'win32';
// an awkward name, as far as Windows lets a file have one
const ODD = isWindows ? "ü ber/näh 'q' .js" : 'ü ber/näh "q" .js';
const list = (changes) => changes.map((c) => `${c.kind} ${c.path} +${c.plus} -${c.minus}`).sort();

/** Everything about the files of a folder in one short text. */
function fingerprint(path) {
  const hash = createHash('sha1');
  const names = readdirSync(path, { recursive: true }).sort();
  for (const name of names) {
    const file = join(path, name);
    const stat = statSync(file);
    hash.update(name);
    if (!stat.isFile()) continue;
    hash.update(readFileSync(file));
    // git may renew the date of an object that it finds again
    if (!/(?:^|[\\/])(?:objects[\\/]|sharedindex)/.test(name)) hash.update(String(stat.mtimeMs));
  }
  return hash.digest('hex');
}

describe('remembering', () => {
  it('sees what is changed, new, deleted, linked and binary, and touches nothing', async () => {
    const shop = repository(folder('all kinds'));
    if (!isWindows) symlinkSync('a.txt', join(shop, 'link'));
    commit(shop, {
      'a.txt': 'one\ntwo\nthree\n',
      'gone.txt': 'x\n',
      [ODD]: 'let a\n',
      'run.sh': 'echo\n',
      '.gitignore': 'node_modules\n*.log\n',
    });
    write(shop, { 'staged.txt': 's\n', 'node_modules/x/i.js': '1', 'big.bin': Buffer.alloc(3e6) });
    git(shop, 'add', 'staged.txt');
    const repo = await open(shop);
    const before = await memory.remember(repo);

    rmSync(join(shop, 'gone.txt'));
    if (!isWindows) {
      rmSync(join(shop, 'link'));
      symlinkSync('run.sh', join(shop, 'link'));
      chmodSync(join(shop, 'run.sh'), 0o755);
    }
    write(shop, {
      'a.txt': 'one\n2\nthree\nfour\n',
      [ODD]: 'let b\n',
      'new file.js': 'n\n',
      'debug.log': 'no',
      'bin.dat': Buffer.from([0, 1, 2, 3]),
    });
    const own = fingerprint(join(shop, '.git'));
    const after = await memory.remember(repo);
    const changes = await memory.between(repo, before, after);

    expect(list(changes)).toEqual([
      'A bin.dat +-1 --1',
      'A new file.js +1 -0',
      'D gone.txt +0 -1',
      'M a.txt +2 -1',
      ...(isWindows ? [] : ['M link +1 -1', 'M run.sh +0 -0']),
      `M ${ODD} +1 -1`,
    ]);
    expect(fingerprint(join(shop, '.git'))).toBe(own);
    expect(await memory.remember(repo), 'nothing changed: the same id').toBe(after);

    const change = (path) => changes.find((c) => c.path === path);
    expect((await memory.content(repo, change('gone.txt').before)).toString()).toBe('x\n');
    expect(await memory.hunks(repo, change('a.txt'))).toEqual([
      { before: 2, gone: 1, after: 2, came: 1 },
      { before: 3, gone: 0, after: 4, came: 1 },
    ]);

    const elsewhere = folder('laid out');
    mkdirSync(elsewhere);
    await memory.unpack(repo, before, elsewhere);
    expect(readFileSync(join(elsewhere, 'a.txt'), 'utf8')).toBe('one\ntwo\nthree\n');
    if (!isWindows) expect(readlinkSync(join(elsewhere, 'link'))).toBe('a.txt');
    expect(existsSync(join(elsewhere, 'new file.js'))).toBe(false);
  });

  it('brings line ends of Windows back as they were', async () => {
    const shop = repository(folder('crlf'));
    git(shop, 'config', 'core.autocrlf', 'true');
    commit(shop, { 'w.txt': 'a\r\nb\r\n' });
    const repo = await open(shop);
    const before = await memory.remember(repo);
    write(shop, { 'w.txt': 'a\r\nc\r\n' });
    const changes = await memory.between(repo, before, await memory.remember(repo));
    expect(list(changes)).toEqual(['M w.txt +1 -1']);
    const old = await memory.content(repo, changes[0].before, 'w.txt');
    expect(old.toString()).toBe('a\r\nb\r\n');
  });

  it('works before the first commit', async () => {
    const shop = repository(folder('empty'));
    write(shop, { a: '1\n' });
    const repo = await open(shop);
    const before = await memory.remember(repo);
    write(shop, { a: '2\n' });
    const changes = await memory.between(repo, before, await memory.remember(repo));
    expect(list(changes)).toEqual(['M a +1 -1']);
    expect(await memory.lastCommit(repo)).toBeUndefined();
  });

  it('works in the middle of a merge', async () => {
    const shop = repository(folder('merge'), { a: '1\n' });
    git(shop, 'checkout', '-qb', 'other');
    commit(shop, { a: '2\n' });
    git(shop, 'checkout', '-q', 'main');
    commit(shop, { a: '3\n' });
    expect(() => git(shop, 'merge', 'other')).toThrow();
    const repo = await open(shop);
    const { tree } = await memory.lastCommit(repo);
    const [change] = await memory.between(repo, tree, await memory.remember(repo));
    expect((await memory.content(repo, change.after)).toString()).toMatch(/<<<<<<</);
  });

  it('works in a linked worktree', async () => {
    const shop = repository(folder('main tree'), { a: '1\n' });
    const tree = folder('work tree');
    git(shop, 'worktree', 'add', '-q', tree, '-b', 'w');
    write(tree, { a: '5\n' });
    const repo = await open(tree);
    expect(repo.root).toBe(tree);
    const last = await memory.lastCommit(repo);
    const changes = await memory.between(repo, last.tree, await memory.remember(repo));
    expect(list(changes)).toEqual(['M a +1 -1']);
  });

  it('leaves submodules alone', async () => {
    const lib = repository(folder('lib'), { q: '1\n' });
    const shop = repository(folder('with a submodule'));
    git(shop, 'submodule', '--quiet', 'add', lib, 'lib');
    commit(shop, { a: '1\n' });
    write(shop, { a: '2\n', 'lib/q': '2\n' });
    const repo = await open(shop);
    const last = await memory.lastCommit(repo);
    const changes = await memory.between(repo, last.tree, await memory.remember(repo));
    expect(list(changes)).toEqual(['M a +1 -1']);
  });

  it('works with a split index', async () => {
    const shop = repository(folder('split'));
    git(shop, 'config', 'core.splitIndex', 'true');
    commit(shop, { a: '1\n' });
    write(shop, { a: '2\n' });
    const repo = await open(shop);
    const own = fingerprint(join(shop, '.git'));
    const last = await memory.lastCommit(repo);
    const changes = await memory.between(repo, last.tree, await memory.remember(repo));
    expect(list(changes)).toEqual(['M a +1 -1']);
    expect(fingerprint(join(shop, '.git'))).toBe(own);
  });

  it('starts no filters, no hooks and no watchers of the repository', async () => {
    const shop = repository(folder('hooks'), { a: '1\n' });
    const trap = (name) => `touch '${folder(`${name} ran`)}'`;
    write(shop, {
      '.gitattributes': '*.psd filter=lfs diff=lfs merge=lfs -text\n',
      '.git/hooks/post-index-change': `#!/bin/sh\n${trap('hook')}\n`,
      'a.psd': 'x\n',
    });
    chmodSync(join(shop, '.git/hooks/post-index-change'), 0o755);
    git(shop, 'config', 'filter.lfs.clean', `${trap('filter')}; cat`);
    git(shop, 'config', 'filter.lfs.required', 'true');
    git(shop, 'config', 'core.fsmonitor', trap('watcher'));
    await memory.remember(await open(shop));
    for (const name of ['hook', 'filter', 'watcher']) {
      expect(existsSync(folder(`${name} ran`)), name).toBe(false);
    }
  });

  it('is nothing for a folder without git', async () => {
    mkdirSync(folder('plain'));
    expect(await open(folder('plain'))).toBeUndefined();
  });
});
