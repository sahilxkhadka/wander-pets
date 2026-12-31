// What Claude Code writes down on this computer: a small file for each of its sessions that says whether it is at work,
// rests or waits for somebody, and a log with every step. Both are only read here, and nothing of them goes anywhere
// else.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/** The folder of Claude Code. Its extension for VS Code may be told to use another one. */
let home = '';
export const homeIs = (dir?: string) => {
  home = dir || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
};
homeIs();
export const homeOf = () => home;
export const sessions = () => path.join(home, 'sessions');
/** The files with the state are named after the process. What else lies beside them is not for others. */
export const isSession = (f?: string): f is string => !!f && /^\d+\.json$/.test(f);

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
}

/** What one of the small files says now, or nothing when it is gone. */
export async function stateOf(f: string): Promise<State | undefined> {
  for (let i = 0; i < 4; i++) {
    try {
      const s = JSON.parse(await fs.promises.readFile(path.join(sessions(), f), 'utf8')) as State;
      return typeof s.sessionId === 'string' && typeof s.cwd === 'string' ? s : undefined;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code) return undefined;
    }
    await new Promise((ok) => setTimeout(ok, 20)); // it was just being written
  }
  return undefined;
}

const projects = () => path.join(home, 'projects');
const logs = (s: State) => path.join(projects(), s.cwd.replace(/[^a-zA-Z0-9]/g, '-'));
/** The log of a session. Its folder is named after the one in which Claude Code was started. */
export async function logOf(s: State): Promise<string | undefined> {
  const all = projects();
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

/** Calls when there may be a log that was not there before. */
export function awaitLog(s: State, changed: () => void): { close(): void } | undefined {
  for (const dir of [logs(s), projects(), home]) {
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
