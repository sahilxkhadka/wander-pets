// Remembers how the code was, without touching the person's repository: git writes into a folder of our
// own (its own index, its own objects) and only reads theirs. No commits, no refs, no stash, no hooks.
import { execFile } from 'child_process';
import { createHash } from 'crypto';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';

export interface Repo {
  root: string;
  gitDir: string;
  objects: string;
  store: string;
}
export interface Change {
  path: string;
  kind: 'A' | 'M' | 'D';
  before: string;
  after: string;
  mode: string;
  plus: number;
  minus: number;
}

const EMPTY = /^0+$/;
const BIG_FILE = 1024 * 1024;
const MANY_NEW = 2000;
const QUIET = [
  '-c',
  'core.fsmonitor=false',
  '-c',
  'core.hooksPath=/dev/null',
  '-c',
  'core.quotePath=false',
  '-c',
  'core.safecrlf=false',
  '-c',
  'gc.auto=0',
  '-c',
  'core.splitIndex=false',
  '-c',
  'core.untrackedCache=false',
];
const NO_LFS = [
  '-c',
  'filter.lfs.clean=',
  '-c',
  'filter.lfs.smudge=',
  '-c',
  'filter.lfs.process=',
  '-c',
  'filter.lfs.required=false',
];

let git = 'git';
export const useGit = (command: string) => {
  git = command;
};

export function run(
  args: string[],
  cwd: string,
  opt: { env?: NodeJS.ProcessEnv; input?: string; raw?: boolean } = {},
): Promise<Buffer> {
  return new Promise((ok, no) => {
    const child = execFile(
      git,
      [...QUIET, ...args],
      {
        cwd,
        env: {
          ...process.env,
          GIT_OPTIONAL_LOCKS: '0',
          GIT_TERMINAL_PROMPT: '0',
          LC_ALL: 'C',
          ...opt.env,
        },
        encoding: 'buffer',
        maxBuffer: 256 * 1024 * 1024,
        windowsHide: true,
      },
      (e, out, err) =>
        e
          ? no(Object.assign(Error(err.toString().trim() || e.message), { code: e.code }))
          : ok(out),
    );
    // the person's own work goes first
    try {
      if (child.pid) os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      /* it has already ended */
    }
    if (opt.input !== undefined) {
      child.stdin?.on('error', () => {
        /* git ended early */
      });
      child.stdin?.end(opt.input);
    }
  });
}
const text = async (args: string[], cwd: string, env?: NodeJS.ProcessEnv) =>
  (await run(args, cwd, { env })).toString().replace(/\n$/, '');
const parts = (b: Buffer) => b.toString().split('\0').filter(Boolean);

const repos = new Map<string, Promise<Repo | undefined>>();
/** The repository a folder is in, or nothing. */
export function repoOf(dir: string, storage: string): Promise<Repo | undefined> {
  if (!repos.has(dir)) {
    repos.set(
      dir,
      (async () => {
        try {
          const [top, gitDir, objects, up = ''] = (
            await text(
              [
                'rev-parse',
                '--show-toplevel',
                '--absolute-git-dir',
                '--git-path',
                'objects',
                '--show-cdup',
              ],
              dir,
            )
          ).split('\n');
          const store = path.join(
            storage,
            createHash('sha1').update(top).digest('hex').slice(0, 12),
          );
          // git follows links; the person knows the folder by the name they opened it with
          const known = path.resolve(dir, up);
          const same = await Promise.all([known, top].map((p) => fs.realpath(p).catch(() => p)));
          return {
            root: same[0] === same[1] ? known : path.normalize(top),
            gitDir,
            objects: path.resolve(dir, objects),
            store,
          };
        } catch {
          repos.delete(dir);
          return undefined;
        }
      })(),
    );
  }
  return repos.get(dir)!;
}

const own = (r: Repo, index?: string): NodeJS.ProcessEnv => ({
  GIT_DIR: r.gitDir,
  GIT_WORK_TREE: r.root,
  GIT_OBJECT_DIRECTORY: path.join(r.store, 'objects'),
  GIT_ALTERNATE_OBJECT_DIRECTORIES: r.objects.includes(path.delimiter)
    ? JSON.stringify(r.objects)
    : r.objects,
  ...(index ? { GIT_INDEX_FILE: index } : {}),
});

let turn: Promise<unknown> = Promise.resolve();
/** The code as it is on disk right now, as the id of a git tree. */
export function remember(r: Repo): Promise<string> {
  const mine = turn.then(async () => {
    await fs.mkdir(path.join(r.store, 'objects'), { recursive: true });
    const index = path.join(r.store, 'index');
    const env = own(r, index);
    // their index knows which files have not changed, so only the others are read
    try {
      const theirs = path.join(r.gitDir, 'index');
      const { atime, mtime } = await fs.stat(theirs);
      await fs.copyFile(theirs, index);
      await fs.utimes(index, atime, mtime); // git tells by this date which files it has to look at twice
    } catch {
      await fs.rm(index, { force: true });
    }
    await run([...NO_LFS, 'add', '-u', '--', '.'], r.root, { env });
    const fresh = parts(await run(['ls-files', '-o', '--exclude-standard', '-z'], r.root, { env }));
    if (fresh.length && fresh.length <= MANY_NEW) {
      const small = (
        await Promise.all(
          fresh.map(async (f) => {
            try {
              const s = await fs.lstat(path.join(r.root, f));
              return (s.isFile() || s.isSymbolicLink()) && s.size <= BIG_FILE ? f : '';
            } catch {
              return '';
            }
          }),
        )
      ).filter(Boolean);
      if (small.length) {
        await run([...NO_LFS, 'update-index', '--add', '-z', '--stdin'], r.root, {
          env,
          input: `${small.join('\0')}\0`,
        });
      }
    }
    return text(['write-tree'], r.root, env);
  });
  turn = mine.catch(() => undefined);
  return mine;
}

/** The last commit, for when nothing has worked yet since the dog came. */
export async function lastCommit(r: Repo): Promise<{ tree: string; at: number } | undefined> {
  try {
    const [tree, at] = (await text(['log', '-1', '--format=%T %ct'], r.root)).split(' ');
    return { tree, at: +at * 1000 };
  } catch {
    return undefined;
  }
}

export async function between(r: Repo, before: string, after: string): Promise<Change[]> {
  if (before === after) return [];
  const p = parts(
    await run(
      ['diff-tree', '-r', '-z', '--no-renames', '--raw', '--numstat', before, after],
      r.root,
      { env: own(r) },
    ),
  );
  const out = new Map<string, Change>();
  for (let i = 0; i < p.length; i++) {
    const raw = /^:(\d+) (\d+) (\w+) (\w+) (\w)/.exec(p[i]);
    if (raw) {
      const file = p[++i];
      if (raw[2] !== '160000' && raw[1] !== '160000') {
        out.set(file, {
          path: file,
          before: raw[3],
          after: raw[4],
          mode: raw[5] === 'D' ? raw[1] : raw[2],
          kind: raw[5] === 'A' || raw[5] === 'D' ? raw[5] : 'M',
          plus: 0,
          minus: 0,
        });
      }
      continue;
    }
    const num = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(p[i]);
    const c = num && out.get(num[3]);
    if (c) {
      c.plus = num[1] === '-' ? -1 : +num[1];
      c.minus = num[2] === '-' ? -1 : +num[2];
    }
  }
  return [...out.values()];
}

/** What a file held. With `file`, line ends and the like come back the way this repository wants them on disk. */
export async function content(r: Repo, blob: string, file?: string): Promise<Buffer> {
  if (!blob || EMPTY.test(blob)) return Buffer.alloc(0);
  return run(
    file ? ['cat-file', '--filters', `--path=${file}`, blob] : ['cat-file', 'blob', blob],
    r.root,
    { env: own(r) },
  );
}

export interface Hunk {
  before: number;
  gone: number;
  after: number;
  came: number;
}
export async function hunks(r: Repo, c: Change): Promise<Hunk[]> {
  if (c.kind !== 'M' || c.plus < 0) return [];
  const out = (
    await run(
      ['diff', '-U0', '--no-color', '--no-ext-diff', '--no-textconv', c.before, c.after],
      r.root,
      { env: own(r) },
    )
  ).toString('latin1');
  return [...out.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => ({
    before: +m[1],
    gone: +(m[2] ?? 1),
    after: +m[3],
    came: +(m[4] ?? 1),
  }));
}

/** Lays the code as it was into an empty folder. */
export async function unpack(r: Repo, tree: string, into: string): Promise<void> {
  const index = path.join(r.store, `index-${process.pid}-${Date.now()}`);
  const env = own(r, index);
  try {
    await run(['read-tree', tree], r.root, { env });
    await run(
      [
        ...NO_LFS,
        'checkout-index',
        '-a',
        '-f',
        '-q',
        `--prefix=${into.split(path.sep).join('/')}/`,
      ],
      r.root,
      { env },
    );
  } finally {
    await fs.rm(index, { force: true });
  }
}

/** Folders and files git is told to ignore, such as node_modules and .env. */
export const ignored = async (r: Repo) =>
  parts(await run(['ls-files', '-o', '-i', '--exclude-standard', '--directory', '-z'], r.root));

/** Forgets everything about a repository once it takes up more than `limit` bytes. True when it did. */
export async function tidy(r: Repo, limit = 200 * 1024 * 1024): Promise<boolean> {
  let sum = 0;
  const dir = path.join(r.store, 'objects');
  for (const d of await fs.readdir(dir).catch(() => [])) {
    for (const f of await fs.readdir(path.join(dir, d)).catch(() => [])) {
      sum += (await fs.stat(path.join(dir, d, f)).catch(() => ({ size: 0 }))).size;
    }
  }
  if (sum < limit) return false;
  await fs.rm(r.store, { recursive: true, force: true });
  return true;
}
