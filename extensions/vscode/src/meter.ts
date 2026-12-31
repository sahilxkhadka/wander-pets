// Counts the lines that agents write without their editing tools: with commands, and through helpers. Git tells how many
// lines more there are in a project than a moment ago. What the editing tools have said themselves is taken off, and files
// that somebody has saved by hand are left out. Nothing is stored for it but numbers.
import * as fs from 'fs/promises';
import * as path from 'path';
import { fresh, isOurs, linesOf } from './diary';
import { type Repo, run } from './git';

/** How many lines each file has gained since some commit. */
type Lines = Map<string, number>;
interface Look {
  at: number;
  lines: Lines;
}

const LARGE = 1024 * 1024;
const MANY = 2000;
/** More lines at once in one file were made by a program. */
const MADE = 3000;
/** So long the lines are collected after a command, and so slow git may be before this is too much for the computer. */
const APART = 10_000;
const SLOW = 4000;
const NOTHING = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
/** Lines that come back are not written. */
export const bringsBack = (command: string) =>
  /\bgit(?:\s+-C\s+\S+)?\s+(?:stash|apply|restore)\b/.test(command);

export class Meter {
  private last?: Look;
  private from = '';
  private moves = 0; // how long the list of what happened to HEAD is
  private told: { file: string; n: number; at: number }[] = [];
  private hands = new Map<string, number>();
  private spoilt = 0;
  private counted = 0;
  private off = false;
  private real: string; // git and Claude follow links
  private turn: Promise<void> = Promise.resolve();
  private timer?: NodeJS.Timeout;

  /** wrote: is told about the lines. settled: waits until the logs of the agents are read. */
  constructor(
    private readonly repo: Repo,
    private readonly wrote: (lines: number) => void,
    private readonly settled: () => Promise<void>,
  ) {
    this.real = repo.root;
    void fs
      .realpath(repo.root)
      .then((p) => (this.real = p))
      .catch(() => undefined);
  }

  /** A turn begins, and nobody else was at work: from here on it counts. */
  begin(): void {
    this.queue(async () => {
      this.last = undefined;
      await this.anew();
    });
  }
  /** Something may have been written. */
  soon(): void {
    if (this.off || this.timer) return;
    this.timer = setTimeout(
      () => void this.count(),
      Math.max(this.counted + APART - Date.now(), 1000),
    );
  }
  /** Counts what there is now. end: nobody is at work any more. */
  count(end = false): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    return this.queue(async () => {
      if (this.last) await this.compare();
      if (end) this.last = undefined;
    });
  }
  /** An editing tool has written so many lines, and they are counted already. */
  said(file: string, n: number, at: number): void {
    this.told.push({ file: this.name(file), n, at });
  }
  byHand(file: string): void {
    this.hands.set(this.name(file), Date.now());
  }
  /** What is new now came from git. */
  spoil(): void {
    this.spoilt = Date.now();
  }
  stop(): void {
    clearTimeout(this.timer);
    this.off = true;
  }

  private name(file: string): string {
    const all = [this.repo.root, this.real].map((r) => path.relative(r, file));
    return (all.find((f) => !f.startsWith('..')) ?? file).split(path.sep).join('/');
  }
  private queue(f: () => Promise<void>): Promise<void> {
    if (this.off) return this.turn;
    return (this.turn = this.turn.then(f).catch(() => {
      this.last = undefined; // no git, or no such folder any more
    }));
  }
  /** Everything is measured from where the branch is now. */
  private async anew(): Promise<void> {
    this.from = await run(['rev-parse', '--verify', '-q', 'HEAD'], this.repo.root).then(
      (b) => b.toString().trim(),
      () => NOTHING,
    );
    this.moves = (await this.moved()).size;
    this.last = await this.look();
  }
  /** Has the branch gone somewhere else than to a new commit? */
  private async moved(): Promise<{ size: number; far: boolean }> {
    const file = path.join(this.repo.gitDir, 'logs', 'HEAD');
    const b = await fs.readFile(file).catch(() => Buffer.alloc(0));
    const news = b.subarray(this.moves).toString().split('\n').filter(Boolean);
    const far = (l: string) => !/^(\w+) \1 /.test(l) && !/\tcommit(?! \(merge\))\b/.test(l);
    return { size: b.length, far: news.some(far) };
  }
  private async look(): Promise<Look> {
    const { root } = this.repo;
    const at = Date.now();
    const lines: Lines = new Map();
    const how = ['-U0', '-w', '--no-color', '--no-renames', '--no-ext-diff', '--no-textconv'];
    const [known, untracked] = await Promise.all([
      run(
        ['diff', ...how, '--no-relative', '--ignore-submodules', '--no-prefix', this.from, '--'],
        root,
      ),
      run(['ls-files', '-o', '--exclude-standard', '-z'], root),
    ]);
    for (const [file, n] of gained(known.toString())) if (isOurs(file)) lines.set(file, n);
    const names = untracked.toString().split('\0').filter(isOurs).filter(Boolean);
    if (names.length <= MANY) {
      for (const file of names) {
        const n = await length(path.join(root, file));
        if (n) lines.set(file, n);
      }
    }
    if (Date.now() - at > SLOW) this.off = true;
    return { at, lines };
  }
  private async compare(): Promise<void> {
    const before = this.last!;
    this.counted = Date.now();
    const now = await this.look();
    await this.settled();
    const { size, far } = await this.moved();
    const here = (at: number) => at <= now.at;
    const said = new Map<string, number>();
    for (const { file, n, at } of this.told) {
      if (here(at)) said.set(file, (said.get(file) ?? 0) + n);
    }
    this.told = this.told.filter(({ at }) => !here(at));
    const { hands } = this;
    this.hands = new Map([...hands].filter(([, at]) => !here(at)));
    if (far || this.spoilt >= before.at) {
      this.moves = size;
      await this.anew();
      return;
    }
    this.moves = size;
    this.last = now;
    let sum = 0;
    for (const [file, n] of now.lines) {
      const more = n - (before.lines.get(file) ?? 0);
      if (!hands.has(file) && more <= MADE) sum += Math.max(more - (said.get(file) ?? 0), 0);
    }
    if (sum) this.wrote(sum);
  }
}

/** How many lines each file has gained, from what git diff prints. Lines that have only moved do not count. */
export function gained(diff: string): Lines {
  const all: Lines = new Map();
  let file = '';
  let gone: string[] = [];
  let came: string[] = [];
  const next = () => {
    const n = file ? fresh(linesOf(gone), linesOf(came)) : 0;
    if (n) all.set(file, n);
    [file, gone, came] = ['', [], []];
  };
  let head = true;
  for (const l of diff.split('\n')) {
    if (l.startsWith('diff --git ')) {
      next();
      head = true;
    } else if (l.startsWith('@@ ')) {
      head = false;
    } else if (head) {
      if (l.startsWith('+++ ')) file = l.slice(4).replace(/\t$/, '');
    } else if (l[0] === '+') {
      came.push(l.slice(1));
    } else if (l[0] === '-') {
      gone.push(l.slice(1));
    }
  }
  next();
  return all;
}
/** How many lines a new file has, without the blank ones. */
async function length(file: string): Promise<number> {
  try {
    const s = await fs.lstat(file);
    if (!s.isFile() || s.size > LARGE) return 0;
    const text = await fs.readFile(file, 'utf8');
    if (text.includes('\0')) return 0;
    let n = 0;
    for (const many of linesOf(text).values()) n += many;
    return n;
  } catch {
    return 0;
  }
}

/** What a command writes into files itself: cat > cart.js <<'EOF'. For folders without git. */
export function typed(command: string): { file: string; content: string }[] {
  const all = [];
  const begins = /^([^\n]*)<<-?\s*(["']?)(\w+)\2([^\n]*)\n([^]*?)\n\s*\3[ \t]*$/gm;
  for (const [, before, , , after, content] of command.matchAll(begins)) {
    const to = /(?:>>?\s*|\btee\s+(?:-a\s+)?)(["']?)([^\s"'<>|;&]+)\1/.exec(`${before} ${after}`);
    if (to && !/^\/dev\//.test(to[2])) all.push({ file: to[2], content });
  }
  return all;
}
