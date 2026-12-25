// Tracking: which of the changes since it last worked is the one that broke it? The dog runs the command
// again and again in a copy of the project, each time with some of the changes, and halves what is left.
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { Change, Hunk, Repo, between, content, hunks, ignored, run, unpack } from './git';
import { Find, sniff } from './nose';

export interface Piece {
  change: Change;
  hunk?: Hunk;
}
export interface Trail {
  /** found: these pieces break it. innocent: it fails without any of the changes too. lost: the copy does not show the
   * same trouble. */
  end: 'found' | 'innocent' | 'lost' | 'stopped';
  pieces: Piece[];
  /** Without the pieces everything else works. */
  sure: boolean;
  runs: number;
  ms: number;
  text?: string;
}
export interface Order {
  repo: Repo;
  good: string;
  bad: string;
  command: string;
  cwd: string;
  shell: string;
  /** What was wrong, so that another failure is not mistaken for this one. */
  finds: Find[];
  said(step: { run: number; about: number; ms: number; left: number }): void;
  stopped(): boolean;
  onStop(f: () => void): void;
}
type Verdict = 'works' | 'broken' | 'other';

/** What a project needs to run and git does not keep. Results of a build are made anew. */
const NEEDED =
  /^(?:node_modules|\.venv|venv|env|virtualenv|vendor|\.bundle|Pods|\.pnp\.c?js|\.pnp\.loader\.mjs|\.yarn|deps|\.env(?:\..+)?|local\.properties|\.npmrc|\.tool-versions|elm-stuff|bower_components|Carthage)$/;

export async function track(o: Order): Promise<Trail> {
  const t0 = Date.now();
  const copy = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'wander-pets-')));
  let runs = 0;
  let longest = 0;
  let child: ChildProcess | undefined;
  o.onStop(() => {
    if (child) kill(child);
  });
  try {
    const changes = await between(o.repo, o.good, o.bad);
    await unpack(o.repo, o.good, copy);
    await furnish(o.repo, copy);
    const files = await Promise.all(changes.map((c) => layer(o.repo, c)));
    const on = new Map<string, string>(); // what lies in the copy now, by path
    const lay = async (pieces: Set<Piece>) => {
      for (const f of files) {
        const mine = f.pieces.filter((p) => pieces.has(p));
        const key = mine.map((p) => f.pieces.indexOf(p)).join();
        if ((on.get(f.change.path) ?? '') === key) continue;
        on.set(f.change.path, key);
        const at = path.join(copy, f.change.path);
        const bytes = f.mix(mine);
        await fs.rm(at, { force: true });
        if (!bytes) continue;
        await fs.mkdir(path.dirname(at), { recursive: true });
        if (f.change.mode === '120000') await fs.symlink(bytes.toString(), at);
        else await fs.writeFile(at, bytes, { mode: f.change.mode === '100755' ? 0o755 : 0o644 });
      }
    };
    const roots = [o.repo.root, await fs.realpath(o.repo.root).catch(() => o.repo.root)];
    const cwd = path.join(copy, path.relative(o.repo.root, o.cwd));
    const command = instead(o.command, roots, copy);
    const marks = signs(o.finds, roots);
    const known = new Map<string, Verdict>();
    const ids = new Map<Piece, number>();
    files.flatMap((f) => f.pieces).forEach((p, i) => ids.set(p, i));
    const trial = async (pieces: Set<Piece>, left: number): Promise<Verdict> => {
      const key = [...pieces]
        .map((p) => ids.get(p)!)
        .sort((a, b) => a - b)
        .join();
      const old = known.get(key);
      if (old) return old;
      if (o.stopped()) throw new Stopped();
      runs++;
      o.said({
        run: runs,
        about: runs + Math.max(0, Math.ceil(Math.log2(Math.max(left, 1)))),
        ms: longest,
        left,
      });
      await lay(pieces);
      const t = Date.now();
      const r = await once(
        command,
        cwd,
        o.shell,
        copy,
        longest ? Math.max(longest * 4, 60000) : 15 * 60000,
        (c) => {
          child = c;
        },
      );
      child = undefined;
      if (o.stopped()) throw new Stopped();
      longest = Math.max(longest, Date.now() - t);
      let v: Verdict = 'works';
      if (r.code !== 0) {
        const f = await sniff(r.text, {
          cwd,
          search: async (ends) => find(copy, new Set(ends.map((e) => path.basename(e)))),
          own: async (x) => {
            const real = await fs.realpath(x).catch(() => '');
            return real.startsWith(copy + path.sep) ? real : undefined;
          },
        });
        const now = signs(f, [copy]);
        v = !marks.size || [...now].some((s) => marks.has(s)) ? 'broken' : 'other';
      }
      known.set(key, v);
      return v;
    };
    const every = files.map((f) => new Set(f.pieces));
    const all = new Set(files.flatMap((f) => f.pieces));
    const none = new Set<Piece>();
    const done = (end: Trail['end'], pieces: Piece[] = [], sure = false): Trail => ({
      end,
      pieces,
      sure,
      runs,
      ms: Date.now() - t0,
    });

    // first the two ends: it has to work without the changes and break with them, or there is nothing to track
    const start = await trial(none, every.length);
    if (start !== 'works') return done(start === 'broken' ? 'innocent' : 'lost');
    if ((await trial(all, every.length)) !== 'broken') return done('lost');
    // then the files, then the places in them
    let [pass, fail] = await narrow(none, all, every, trial);
    const left = [...fail].filter((p) => !pass.has(p));
    if (left.length > 1) {
      [pass, fail] = await narrow(
        pass,
        fail,
        left.map((p) => new Set([p])),
        trial,
      );
    }
    const guilty = [...fail].filter((p) => !pass.has(p));
    const without = new Set([...all].filter((p) => !guilty.includes(p)));
    return done('found', guilty, (await trial(without, 1)) === 'works');
  } catch (e) {
    if (e instanceof Stopped) {
      return { end: 'stopped', pieces: [], sure: false, runs, ms: Date.now() - t0 };
    }
    throw e;
  } finally {
    await fs.rm(copy, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
  }
}
class Stopped extends Error {}

/** Zeller's delta debugging: brings the set that works and the set that breaks as close together as they go. */
export async function narrow<T>(
  pass: Set<T>,
  fail: Set<T>,
  groups: Set<T>[],
  trial: (s: Set<T>, left: number) => Promise<Verdict>,
): Promise<[Set<T>, Set<T>]> {
  let rest = groups.filter((g) => [...g].some((x) => fail.has(x) && !pass.has(x)));
  let n = 2;
  while (rest.length > 1) {
    n = Math.min(n, rest.length);
    const slices = Array.from({ length: n }, (_, i) =>
      rest.slice(Math.floor((i * rest.length) / n), Math.floor(((i + 1) * rest.length) / n)),
    );
    let moved = false;
    for (const slice of slices) {
      const more = new Set([...pass, ...slice.flatMap((g) => [...g])]);
      const a = await trial(more, rest.length);
      if (a === 'broken') {
        fail = more;
        rest = slice;
        n = 2;
        moved = true;
        break;
      }
      const others = rest.filter((g) => !slice.includes(g));
      if (a === 'works') {
        pass = more;
        rest = others;
        n = Math.max(n - 1, 2);
        moved = true;
        break;
      }
      const less = new Set([...pass, ...others.flatMap((g) => [...g])]);
      const b = await trial(less, rest.length);
      if (b === 'works') {
        pass = less;
        rest = slice;
        n = 2;
        moved = true;
        break;
      }
      if (b === 'broken') {
        fail = less;
        rest = others;
        n = Math.max(n - 1, 2);
        moved = true;
        break;
      }
    }
    if (moved) continue;
    if (n >= rest.length) break;
    n *= 2;
  }
  return [pass, fail];
}

interface Layer {
  change: Change;
  pieces: Piece[];
  mix(pieces: Piece[]): Buffer | undefined;
}
/** One changed file, cut into its places, and a way to put it together with only some of them. */
async function layer(r: Repo, change: Change): Promise<Layer> {
  const cuts = await hunks(r, change);
  const before = change.kind === 'A' ? undefined : await content(r, change.before, change.path);
  const after = change.kind === 'D' ? undefined : await content(r, change.after, change.path);
  if (cuts.length < 2) {
    return { change, pieces: [{ change, hunk: cuts[0] }], mix: (p) => (p.length ? after : before) };
  }
  const a = split(before!);
  const b = split(after!);
  const pieces = cuts.map((hunk) => ({ change, hunk }));
  return {
    change,
    pieces,
    mix: (chosen) => {
      const out: string[] = [];
      let at = 0;
      for (const { hunk: h } of pieces.filter((p) => chosen.includes(p)) as { hunk: Hunk }[]) {
        const from = h.gone ? h.before - 1 : h.before;
        out.push(
          ...a.slice(at, from),
          ...b.slice(h.came ? h.after - 1 : h.after, (h.came ? h.after - 1 : h.after) + h.came),
        );
        at = from + h.gone;
      }
      out.push(...a.slice(at));
      return Buffer.from(out.join(''), 'latin1');
    },
  };
}
const split = (b: Buffer) => b.toString('latin1').match(/[^\n]*\n|[^\n]+$/g) ?? [];

/** Puts what the project needs into the copy as links, so that nothing is installed or copied. */
async function furnish(r: Repo, copy: string): Promise<void> {
  await run(['init', '-q'], copy).catch(() => undefined); // tools that look for a repository find this one and leave the real one alone
  for (const entry of await ignored(r).catch(() => [])) {
    const rel = entry.replace(/\/$/, '');
    const name = path.basename(rel);
    const from = path.join(r.root, rel);
    const to = path.join(copy, rel);
    if (!NEEDED.test(name)) continue;
    await fs.mkdir(path.dirname(to), { recursive: true });
    if (name === 'node_modules') await modules(from, to, r.root, copy);
    else await link(from, to);
  }
}
async function modules(from: string, to: string, root: string, copy: string): Promise<void> {
  await fs.mkdir(to, { recursive: true });
  for (const e of await fs.readdir(from, { withFileTypes: true })) {
    if (/^\.(?:cache|vite|vitest|temp|tmp)/.test(e.name)) continue;
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.name.startsWith('@') && e.isDirectory()) {
      await modules(a, b, root, copy);
      continue;
    }
    if (e.isSymbolicLink()) {
      // a package of this very project has to come from the copy
      const real = await fs.realpath(a).catch(() => '');
      const rel = path.relative(root, real);
      if (
        real &&
        !rel.startsWith('..') &&
        !path.isAbsolute(rel) &&
        !rel.split(path.sep).includes('node_modules')
      ) {
        await link(path.join(copy, rel), b);
        continue;
      }
    }
    await link(a, b);
  }
}
async function link(from: string, to: string): Promise<void> {
  const dir = await fs.stat(from).then(
    (x) => x.isDirectory(),
    () => true,
  );
  try {
    await fs.symlink(from, to, dir ? 'junction' : 'file'); // only Windows asks for the kind
  } catch {
    if (!dir) await fs.copyFile(from, to).catch(() => undefined); // Windows lets only some people link files
  }
}

const isCmd = (shell: string) => /^cmd/i.test(path.basename(shell));
/** How this shell is told to run one command. */
function argsOf(shell: string, command: string): string[] {
  if (/^(?:pwsh|powershell)/i.test(path.basename(shell))) {
    return ['-NoProfile', '-Command', command];
  }
  return isCmd(shell) ? ['/d', '/s', '/c', `"${command}"`] : ['-c', command];
}

const KEEP = 512 * 1024;
function once(
  command: string,
  cwd: string,
  shell: string,
  copy: string,
  limit: number,
  started: (c: ChildProcess) => void,
): Promise<{ code: number; text: string }> {
  return new Promise((ok) => {
    const args = argsOf(shell, command);
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      CI: process.env.CI ?? 'true',
      PWD: cwd,
      WANDER_PETS: '1',
    };
    for (const k of Object.keys(env)) if (/^(?:VSCODE_|ELECTRON_|GIT_)/.test(k)) delete env[k];
    const bins = ['node_modules/.bin'].map((b) => path.join(cwd, b));
    for (const v of ['.venv', 'venv', 'env']) {
      bins.push(path.join(copy, v, process.platform === 'win32' ? 'Scripts' : 'bin'));
    }
    const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
    env[key] = [...bins, env[key]].join(path.delimiter);
    if (/\b(?:py|python[\d.]*|pytest|tox|nox|unittest)\b/.test(command)) {
      // a project installed in place would otherwise be taken from the real folder
      env.PYTHONPATH = [copy, path.join(copy, 'src'), process.env.PYTHONPATH]
        .filter(Boolean)
        .join(path.delimiter);
      env.PYTHONDONTWRITEBYTECODE = '1';
    }
    const c = spawn(shell, args, {
      cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      windowsHide: true,
      windowsVerbatimArguments: isCmd(shell),
    });
    let out = '';
    const add = (d: Buffer) => {
      out += d.toString();
      if (out.length > KEEP * 2) out = Buffer.from(out.slice(-KEEP)).toString();
    };
    const clock = setTimeout(() => kill(c), limit);
    c.stdout.on('data', add);
    c.stderr.on('data', add);
    started(c);
    try {
      if (c.pid) os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      /* it has already ended */
    }
    c.on('error', (e) => {
      clearTimeout(clock);
      ok({ code: 127, text: String(e) });
    });
    c.on('close', (code) => {
      clearTimeout(clock);
      ok({ code: code ?? 1, text: out });
    });
  });
}
function kill(c: ChildProcess): void {
  if (!c.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  } else {
    try {
      process.kill(-c.pid, 'SIGKILL');
    } catch {
      /* it has already ended */
    }
  }
}

/** The same trouble has the same file and the same words, on whatever line it is by now. */
const signs = (finds: Find[], roots: string[]) =>
  new Set(
    finds
      .slice(0, 20)
      .map(
        (f) =>
          `${path.relative(roots[0], f.file)}|${instead(f.what, roots, '').replace(/\d+/g, '#')}`,
      ),
  );

/** Puts another folder in the place of these, however they are written. */
function instead(s: string, folders: string[], other: string): string {
  const all = new Set(folders.flatMap((f) => [f, f.split(path.sep).join('/')]));
  const any = [...all]
    .sort((a, b) => b.length - a.length)
    .map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return s.replace(
    new RegExp(`(?:${any})(?=$|[^\\w.-])`, process.platform === 'win32' ? 'gi' : 'g'),
    () => other,
  );
}

/** Files with one of these names in the copy. What is linked into it is not the person's own. */
async function find(dir: string, names: Set<string>): Promise<string[]> {
  const out: string[] = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (e.isDirectory() ? !/^(?:\.git|node_modules)$/.test(e.name) : false) {
      out.push(...(await find(path.join(dir, e.name), names)));
    } else if (names.has(e.name)) {
      out.push(path.join(dir, e.name));
    }
  }
  return out;
}
