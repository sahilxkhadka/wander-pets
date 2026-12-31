// Counting what agents write with commands and through helpers, on real repositories.
import { appendFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { repoOf } from '../src/git.ts';
import { bringsBack, gained, Meter, typed } from '../src/meter.ts';
import { commit, git, playground, repository, write } from './lib.js';

const HERE = playground();
let n = 0;
let folder;
let lines;
let meter;
beforeEach(async () => {
  folder = repository(join(HERE, `shop-${++n}`), {
    'cart.js': 'one\ntwo\n',
    '.gitignore': 'out/\n',
  });
  lines = [];
  meter = new Meter(
    await repoOf(folder, ''),
    (more) => lines.push(more),
    async () => undefined,
  );
  write(folder, { 'cart.js': 'one\ntwo\nmine\n', 'old.js': 'mine\ntoo\n' }); // before the turn
  meter.begin();
  await meter.count();
});

describe('a turn', () => {
  it('counts lines in known and in new files, without blank ones', async () => {
    appendFileSync(join(folder, 'cart.js'), 'three\n\n  four\n');
    write(folder, {
      'src/new.js': 'a\n\nb\nc\n',
      'out/made.js': 'x\n',
      'package-lock.json': '{\n}\n',
    });
    await meter.count();
    expect(lines).toEqual([5]);
    appendFileSync(join(folder, 'cart.js'), 'five\n');
    await meter.count(true);
    expect(lines).toEqual([5, 1]);
  });
  it('goes on over a commit, and counts nothing twice', async () => {
    appendFileSync(join(folder, 'cart.js'), 'three\n');
    await meter.count();
    commit(folder, { 'src/new.js': 'a\nb\n' });
    await meter.count();
    await meter.count(true);
    expect(lines).toEqual([1, 2]);
  });
  it('leaves out what the editing tools have said, and what somebody saves', async () => {
    appendFileSync(join(folder, 'cart.js'), 'three\nfour\nfive\n');
    write(folder, { 'hand.js': 'a\nb\n' });
    meter.said(join(folder, 'cart.js'), 2, Date.now());
    meter.byHand(join(folder, 'hand.js'));
    await meter.count();
    expect(lines).toEqual([1]);
  });
  it('does not count what git brings', async () => {
    git(folder, 'stash', '-u');
    git(folder, 'checkout', '-qb', 'other');
    commit(folder, { 'theirs.js': 'a\nb\nc\n' });
    git(folder, 'checkout', '-q', 'main');
    meter.spoil();
    await meter.count();
    git(folder, 'merge', '-q', 'other');
    await meter.count();
    expect(lines).toEqual([]);
    appendFileSync(join(folder, 'cart.js'), 'three\n');
    await meter.count(true);
    expect(lines).toEqual([1]);
  });
  it('is over at the end, and begins anew', async () => {
    await meter.count(true);
    appendFileSync(join(folder, 'cart.js'), 'by somebody\n');
    await meter.count();
    meter.begin();
    await meter.count(true);
    expect(lines).toEqual([]);
  });
  it('is no trouble when the folder goes away', async () => {
    rmSync(folder, { recursive: true, force: true });
    await meter.count(true);
    expect(lines).toEqual([]);
  });
});

it('works in a repository without a commit', async () => {
  const empty = repository(join(HERE, 'empty'));
  const all = [];
  const m = new Meter(
    await repoOf(empty, ''),
    (k) => all.push(k),
    async () => undefined,
  );
  m.begin();
  await m.count();
  write(empty, { 'a.js': '1\n2\n' });
  await m.count();
  commit(empty, { 'b.js': '3\n' });
  await m.count(true);
  expect(all).toEqual([2, 1]);
});

it('reads what git prints', () => {
  const diff = [
    'diff --git a.js a.js',
    '--- a.js',
    '+++ a.js',
    '@@ -1,2 +1,3 @@',
    '-moved',
    '--- a line that begins with dashes',
    '+  moved',
    '+++ a line that begins with plus signs',
    '+',
    'diff --git my file.js my file.js',
    '--- my file.js\t',
    '+++ my file.js\t',
    '@@ -0,0 +1 @@',
    '+new',
    'diff --git a.png a.png',
    'Binary files a.png and a.png differ',
  ].join('\n');
  expect([...gained(diff)]).toEqual([
    ['a.js', 1],
    ['my file.js', 1],
  ]);
});

it('knows the commands that bring lines back', () => {
  for (const c of ['git stash pop', 'cd a && git -C b apply x.patch', 'git restore .']) {
    expect(bringsBack(c), c).toBe(true);
  }
  for (const c of ['git commit -m "apply it"', 'git status', 'npm test', 'git log stash']) {
    expect(bringsBack(c), c).toBe(false);
  }
});

it('finds what a command writes itself', () => {
  const command = [
    "cat > src/a.js <<'EOF'",
    'one',
    'two > three',
    'EOF',
    'cat <<END | tee "b.js"',
    'four',
    'END',
    'python3 - <<E',
    'print(1)',
    'E',
    'cat <<X > /dev/null',
    'no',
    'X',
  ].join('\n');
  expect(typed(command)).toEqual([
    { file: 'src/a.js', content: 'one\ntwo > three' },
    { file: 'b.js', content: 'four' },
  ]);
});
