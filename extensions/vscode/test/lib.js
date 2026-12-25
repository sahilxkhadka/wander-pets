// Folders and repositories to play with, gone again after the tests.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll } from 'vitest';

/** An empty folder for one file of tests. */
export function playground() {
  // in its long form, because Windows likes to shorten names: C:\Users\SOMEBO~1
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'wander-pets-test-')));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

export function write(folder, files) {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  }
}

const ME = ['-c', 'user.name=a', '-c', 'user.email=a@b', '-c', 'commit.gpgsign=false'];
export const git = (folder, ...args) =>
  execFileSync('git', [...ME, '-c', 'protocol.file.allow=always', ...args], {
    cwd: folder,
    stdio: 'pipe',
  }).toString();

/** A new repository with these files, in one commit. */
export function repository(folder, files) {
  mkdirSync(folder, { recursive: true });
  git(folder, 'init', '-q', '-b', 'main');
  git(folder, 'config', 'core.autocrlf', 'false'); // git for Windows would change the ends of lines
  if (files) commit(folder, files);
  return folder;
}
export function commit(folder, files) {
  write(folder, files);
  git(folder, 'add', '-A');
  git(folder, 'commit', '-qm', 'x');
}
