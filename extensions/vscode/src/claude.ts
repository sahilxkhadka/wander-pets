// What Claude Code writes down on this computer: a small file for each of its sessions that says whether it is at work,
// rests or waits for somebody, and a log with every step. Both are only read here, and nothing of them goes anywhere
// else.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/** The folders of Claude Code. Its extension for VS Code may be told to use another one: dir. Somebody with two accounts
 * has one for each, such as ~/.claude-work, and only the terminal knows of it. So all that look like one are taken. The
 * first is the one it should use. */
export function homes(dir?: string): string[] {
  const user = os.homedir();
  const first = dir || process.env.CLAUDE_CONFIG_DIR || path.join(user, '.claude');
  let names: string[] = [];
  try {
    names = fs.readdirSync(user).filter((n) => n.startsWith('.claude'));
  } catch {
    /* then there is only the first */
  }
  const others = [...names, path.join('.config', 'claude')]
    .map((n) => path.join(user, n))
    .filter((d) =>
      ['projects', 'sessions', '.claude.json'].some((n) => fs.existsSync(path.join(d, n))),
    );
  const real = (d: string) => {
    try {
      return fs.realpathSync.native(d);
    } catch {
      return path.resolve(d);
    }
  };
  return [...new Set([first, ...others].map(real))];
}
export const sessions = (home: string) => path.join(home, 'sessions');
/** The files with the state are named after the process. What else lies beside them is not for others. */
export const isSession = (f?: string): f is string => !!f && /^\d+\.json$/.test(path.basename(f));

/** pid: 0 if only the log is known. */
export interface State {
  pid: number;
  sessionId: string;
  cwd: string;
  startedAt: number;
  status?: string;
  waitingFor?: string;
  promptedAt?: number;
  name?: string;
  nameSource?: string;
  entrypoint?: string;
  kind?: string;
  version?: string;
  /** The folder of Claude Code it belongs to. */
  home: string;
  log?: string;
}

/** What one of the small files says now, or nothing when it is gone. f: its whole path. */
export async function stateOf(f: string): Promise<State | undefined> {
  for (let i = 0; i < 4; i++) {
    try {
      const s = JSON.parse(await fs.promises.readFile(f, 'utf8')) as State;
      if (typeof s.sessionId !== 'string' || typeof s.cwd !== 'string') return undefined;
      return { ...s, home: path.dirname(path.dirname(f)), log: undefined };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code) return undefined;
    }
    await new Promise((ok) => setTimeout(ok, 20)); // it was just being written
  }
  return undefined;
}

export const projects = (home: string) => path.join(home, 'projects');
const logs = (s: State) => path.join(projects(s.home), s.cwd.replace(/[^a-zA-Z0-9]/g, '-'));
/** The log of a session. Its folder is named after the one in which Claude Code was started. */
export async function logOf(s: State): Promise<string | undefined> {
  if (s.log) return s.log;
  const all = projects(s.home);
  const name = `${s.sessionId}.jsonl`;
  const there = (f: string) =>
    fs.promises.access(f).then(
      () => true,
      () => false,
    );
  const first = path.join(logs(s), name);
  if (await there(first)) return first;
  for (const d of await fs.promises.readdir(all).catch(() => [] as string[])) {
    if (await there(path.join(all, d, name))) return path.join(all, d, name);
  }
  return undefined;
}

/** Tells when something in a file or a folder has changed. Where the system has no watchers left, it looks every few
 * seconds. */
export function watch(what: string, changed: (file?: string) => void): { close(): void } {
  let w: fs.FSWatcher | undefined;
  let timer: NodeJS.Timeout | undefined;
  const look = () => {
    timer ??= setInterval(() => changed(), 3000);
  };
  try {
    w = fs.watch(what, { persistent: false }, (_, f) => changed(f ?? undefined));
    w.on('error', () => {
      w?.close();
      look();
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw e;
    look();
  }
  return {
    close() {
      w?.close();
      clearInterval(timer);
    },
  };
}

/** The session that a log is of, if it is the log of one: those of its helpers lie deeper. */
export const idOf = (log: string) =>
  /[\\/]projects[\\/][^\\/]+[\\/]([\w-]{30,})\.jsonl$/.exec(log)?.[1];

/** Calls with the log that grows, of any session. macOS and Windows tell that of a whole tree at no cost. Elsewhere only
 * the folders in which something was begun lately are watched, and new ones. */
export function watchLogs(home: string, grows: (log: string) => void): { close(): void } {
  const all = projects(home);
  const open = new Map<string, fs.FSWatcher>();
  const add = (dir: string, recursive = false) => {
    if (open.has(dir)) return;
    try {
      const w = fs.watch(dir, { persistent: false, recursive }, (_, f) => {
        if (!f) return;
        const file = path.join(dir, f);
        if (idOf(file)) grows(file);
        else if (!recursive && dir === all) add(file);
      });
      w.on('error', () => {
        w.close();
        open.delete(dir);
      });
      open.set(dir, w);
    } catch {
      /* it is not there, or not a folder */
    }
  };
  const tree = process.platform === 'darwin' || process.platform === 'win32';
  add(all, tree);
  if (!tree) {
    const at = (d: string) => fs.statSync(d, { throwIfNoEntry: false })?.mtimeMs ?? 0;
    const names = open.size ? fs.readdirSync(all).map((n) => path.join(all, n)) : [];
    const late = names.map((d) => ({ d, t: at(d) })).sort((a, b) => b.t - a.t);
    for (const { d } of late.slice(0, 30)) add(d);
  }
  return {
    close() {
      for (const w of open.values()) w.close();
    },
  };
}

/** The logs that have grown in the last minutes. */
export async function lately(home: string): Promise<State[]> {
  const { readdir } = fs.promises;
  const all: string[] = [];
  for (const d of await readdir(projects(home)).catch(() => [])) {
    const dir = path.join(projects(home), d);
    for (const f of await readdir(dir).catch(() => [])) {
      if (idOf(path.join(dir, f))) all.push(path.join(dir, f));
    }
  }
  return (await Promise.all(all.map(stateIn))).filter((s) => !!s);
}

/** What a log says about its session, if that has done something in the last minutes. */
export async function stateIn(log: string): Promise<State | undefined> {
  const h = await fs.promises.open(log, 'r').catch(() => undefined);
  if (!h) return undefined;
  try {
    const { size, mtimeMs } = await h.stat();
    if (Date.now() - mtimeMs > 10 * 60_000) return undefined;
    const b = Buffer.alloc(Math.min(size, PIECE));
    await h.read(b, 0, b.length, size - b.length);
    for (const l of b.toString().split('\n').reverse()) {
      if (!l.includes('"cwd":')) continue;
      try {
        const { cwd, version, entrypoint } = JSON.parse(l) as State;
        if (typeof cwd !== 'string') continue;
        const home = path.dirname(path.dirname(path.dirname(log)));
        const sessionId = idOf(log)!;
        return { pid: 0, sessionId, cwd, version, entrypoint, startedAt: mtimeMs, home, log };
      } catch {
        /* only the end of a line */
      }
    }
  } finally {
    await h.close();
  }
  return undefined;
}

/** Calls when there may be a log that was not there before. */
export function awaitLog(s: State, changed: () => void): { close(): void } | undefined {
  for (const dir of [logs(s), projects(s.home), s.home]) {
    try {
      return watch(dir, changed);
    } catch {
      /* not there yet either */
    }
  }
  return undefined;
}

const PIECE = 256 * 1024;
const LONG = 1024 * 1024;
const END = 0x0a;

/** The lines that are added to a log, and nothing twice. The first look takes only its end, to learn what is going on:
 * those lines are old. */
export class Tail {
  private at = -1;
  private rest: Buffer[] = [];
  private size = 0;
  private skips = false;
  private reading?: Promise<void>;
  private again = false;
  private timer?: NodeJS.Timeout;
  private watcher?: { close(): void };

  /** pause: for how many milliseconds lines may be collected before they are read. heard: called after each reading. */
  constructor(
    private readonly file: string,
    private readonly line: (l: string, old: boolean) => void,
    private readonly heard: () => void,
    private readonly pause: () => number,
  ) {}
  /** Goes on where it stopped. */
  start(): void {
    this.watcher ??= watch(this.file, () => {
      this.timer ??= setTimeout(() => {
        this.timer = undefined;
        void this.read();
      }, this.pause());
    });
    void this.read();
  }
  stop(): void {
    this.watcher?.close();
    this.watcher = undefined;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  read(): Promise<void> {
    if (this.reading) {
      this.again = true;
      return this.reading;
    }
    return (this.reading = (async () => {
      do {
        this.again = false;
        await this.more().catch(() => undefined);
      } while (this.again);
      this.reading = undefined;
      this.heard();
    })());
  }
  private async more(): Promise<void> {
    const h = await fs.promises.open(this.file, 'r');
    try {
      const { size } = await h.stat();
      const old = this.at < 0;
      if (old) {
        this.at = Math.max(size - PIECE, 0);
        this.skips = this.at > 0;
      } else if (size < this.at) {
        this.at = size;
        this.rest = [];
        this.size = 0;
      }
      while (this.at < size) {
        const b = Buffer.allocUnsafe(Math.min(size - this.at, PIECE));
        const { bytesRead } = await h.read(b, 0, b.length, this.at);
        if (!bytesRead) break;
        this.at += bytesRead;
        this.take(b.subarray(0, bytesRead), old);
      }
    } finally {
      await h.close();
    }
  }
  private take(b: Buffer, old: boolean): void {
    let from = 0;
    for (let i = b.indexOf(END); i >= 0; i = b.indexOf(END, from)) {
      const l = b.subarray(from, i);
      from = i + 1;
      if (this.skips) this.skips = false;
      else this.line((this.size ? Buffer.concat([...this.rest, l]) : l).toString(), old);
      this.rest = [];
      this.size = 0;
    }
    if (from === b.length || this.skips) return;
    this.rest.push(b.subarray(from));
    this.size += b.length - from;
    if (this.size > LONG) {
      // a picture or the like
      this.skips = true;
      this.rest = [];
      this.size = 0;
    }
  }
}
