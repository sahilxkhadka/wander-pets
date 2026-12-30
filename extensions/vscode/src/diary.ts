// The diary of the dog: on which days somebody was at work, how many lines were written by hand and by Claude, and what came
// of it. Only dates, numbers, badges and scenes, no code and no names of files, in one small file on this computer that all
// windows share.
import * as fs from 'fs';
import * as path from 'path';
import { BADGES } from './badges';

/** by hand, by Claude; turns of agents and how long they took; checks that passed; things that broke and work again. */
export interface Day {
  me: number;
  ai: number;
  turns: number;
  ms: number;
  passed: number;
  fixed: number;
}
export interface Book {
  days: Record<string, Partial<Day>>;
  bones: number;
  /** Badges, and the day each was won. */
  won: Record<string, string>;
  /** The scenes that somebody has seen. */
  met: string[];
  /** What has been counted lately. After a reload, or with two windows, the same things are heard of again. */
  done: string[];
}
export interface Summary {
  streak: number;
  best: number;
  today: Day;
  bones: number;
}

const DAY = 86_400_000;
const NOTHING: Day = { me: 0, ai: 0, turns: 0, ms: 0, passed: 0, fixed: 0 };
/** So many days without work in a row do not end a streak: a weekend is a weekend. */
export const REST = 2;
const LONG = 10_000; // lines: files that are longer were not written by hand
const LARGE = 1_000_000; // bytes, likewise
/** Files that somebody writes in at the same time, and things that may be heard of twice. */
const FILES = 10;
const HEARD = 400;
/** The first news is written soon, more of it not so often. */
const SOON = 1500;
const APART = 10_000;

export const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The number of a day, the same in summer and in winter time. */
const numberOf = (key: string) => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY);
export const dayOf = (b: Book, key: string): Day => ({ ...NOTHING, ...b.days[key] });
const worked = (d: Partial<Day>) => Object.values(d).some((v) => v > 0);

/** What a file says that somebody may have written into. Throws if it is no diary at all. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function clean(b: any): Book {
  if (typeof b !== 'object' || !b || Array.isArray(b)) throw new Error('This is no diary.');
  const pairs = (o: unknown): [string, unknown][] =>
    Object.entries(o && typeof o === 'object' ? o : {});
  const count = (n: unknown) => (Number.isFinite(n) ? Math.max(n as number, 0) : 0);
  const names = (l: unknown) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []);
  const isDate = (s: unknown): s is string =>
    typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s));
  const day = (d: unknown): Partial<Day> =>
    Object.fromEntries(pairs(d).filter(([k, n]) => k in NOTHING && count(n)));
  return {
    days: Object.fromEntries(
      pairs(b.days)
        .filter(([k]) => isDate(k))
        .map(([k, d]) => [k, day(d)]),
    ),
    bones: Math.floor(count(b.bones)),
    won: Object.fromEntries(pairs(b.won).filter((x): x is [string, string] => isDate(x[1]))),
    met: names(b.met),
    done: names(b.done),
  };
}

/** How many days of work hang together, up to today, and the most there ever were. */
export function streaks(b: Book, today = keyOf(new Date())): { streak: number; best: number } {
  const days = Object.keys(b.days)
    .filter((k) => k <= today && worked(b.days[k]))
    .sort()
    .map(numberOf);
  let run = 0;
  let best = 0;
  days.forEach((d, i) => {
    run = i && d - days[i - 1] <= REST + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  const last = days.at(-1);
  return { streak: last !== undefined && numberOf(today) - last <= REST + 1 ? run : 0, best };
}

/** Which lines there are and how often each. Blank ones, and how far a line is moved in, do not count. */
export function linesOf(text: string | string[]): Map<string, number> {
  const all = new Map<string, number>();
  for (const l of typeof text === 'string' ? text.split('\n') : text) {
    const line = l.trim();
    if (line) all.set(line, (all.get(line) ?? 0) + 1);
  }
  return all;
}
/** How many lines are in the second text that are not in the first one. */
export function fresh(before: Map<string, number>, after: Map<string, number>): number {
  let n = 0;
  for (const [line, many] of after) n += Math.max(many - (before.get(line) ?? 0), 0);
  return n;
}
/** What an agent has written, from what its tool says about it: { type: 'create', content } or { structuredPatch }. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function written(result: any): number {
  if (result?.type === 'create' && typeof result.content === 'string') {
    return fresh(new Map(), linesOf(result.content));
  }
  if (!Array.isArray(result?.structuredPatch)) return 0;
  const lines = result.structuredPatch.flatMap((h: { lines?: string[] }) => h?.lines ?? []);
  const of = (sign: string) =>
    linesOf(lines.filter((l: string) => l[0] === sign).map((l: string) => l.slice(1)));
  return fresh(of('-'), of('+'));
}
/** Files that nobody writes line by line. file: from the folder that is open, because that one may lie in one called dist. */
export const isOurs = (file: string) =>
  !/(?:^|[\\/])(?:(?:node_modules|dist|\.git)[\\/]|(?:package-lock|npm-shrinkwrap)\.json$|pnpm-lock\.yaml$)|\.(?:lock|map|min\.\w+|svg|csv|log)$/i.test(
    file,
  );

interface Known {
  lines: Map<string, number>;
  counted: number;
  at: number;
}
interface Text {
  getText(): string;
  lineCount: number;
}

export class Diary {
  private book: Book;
  private waiting: { key: string; add: Partial<Day>; id?: string }[] = [];
  private seen = new Set<string>();
  private eaten = 0;
  private timer?: NodeJS.Timeout;
  private wrote = -APART;
  private readonly file: string;
  /** The lines that files had when somebody began to write in them, how many new ones have been counted since, and when
   * the file was written last as far as we know, or 0. */
  private known = new Map<string, Known>();

  /** won: is told which badges are new. changed: there are other numbers. */
  constructor(
    folder: string,
    private readonly isOn: () => boolean,
    private readonly changed: (won: string[]) => void,
  ) {
    this.file = path.join(folder, 'diary.json');
    this.book = this.read() ?? clean({});
  }

  /** Nothing if another program holds the file just now: then it must not be written either. */
  private read(): Book | undefined {
    let text;
    try {
      text = fs.readFileSync(this.file, 'utf8');
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'ENOENT' ? clean({}) : undefined;
    }
    try {
      return clean(JSON.parse(text));
    } catch {
      /* the computer went out while it was written, or somebody has made a mistake in it */
    }
    try {
      // for somebody who can repair it
      fs.copyFileSync(this.file, `${this.file}.broken`, fs.constants.COPYFILE_EXCL);
    } catch {
      /* there is one already */
    }
    try {
      return clean(JSON.parse(fs.readFileSync(`${this.file}.old`, 'utf8')));
    } catch {
      return clean({});
    }
  }

  // ---- what goes into it
  /** id: a name for what has happened, if other windows may hear of it too. */
  add(add: Partial<Day>, id?: string): void {
    if (!this.isOn() || !Object.values(add).some(Boolean)) return;
    this.waiting.push({ key: keyOf(new Date()), add, id });
    this.soon();
  }
  /** Somebody has seen this scene. */
  meet(scene: string): void {
    if (!this.isOn() || this.book.met.includes(scene) || this.seen.has(scene)) return;
    this.seen.add(scene);
    this.soon();
  }
  /** Takes a bone out for the dog. False if there is none. */
  eat(): boolean {
    this.write();
    if (this.book.bones - this.eaten < 1) return false;
    this.eaten++;
    this.write();
    return true;
  }
  /** Somebody looks at this file now: what is in it already is not theirs. */
  look(file: string, doc: Text): void {
    if (!this.isOn() || doc.lineCount > LONG) return;
    // if it has only just been written, this may still be the text from before
    this.stamp(file, this.start(file, doc.getText()), 5000);
  }
  private start(file: string, text: string): Known {
    const k = { lines: linesOf(text), counted: 0, at: 0 };
    this.known.delete(file);
    this.known.set(file, k);
    if (this.known.size > FILES) this.known.delete(this.known.keys().next().value!);
    return k;
  }
  /** Takes down when the file was written, if that is so many milliseconds ago. */
  private stamp(file: string, k: Known, ago = 0): void {
    k.at = 0;
    fs.stat(file, (e, s) => {
      if (!e && Date.now() - s.mtimeMs >= ago) k.at = s.mtimeMs;
    });
  }
  /** Somebody is about to save it. If git or an agent has written to it in the meantime, or if nobody has looked at it
   * yet, what is on the disk now is not theirs. */
  saves(file: string): void {
    if (!this.isOn()) return;
    const k = this.known.get(file);
    try {
      const { mtimeMs, size } = fs.statSync(file);
      if (k && mtimeMs === k.at) return;
      const text = size > LARGE ? '\0' : fs.readFileSync(file, 'utf8');
      if (/[\0\ufffd]/.test(text)) {
        this.known.delete(file);
      } // too long, or in another alphabet
      else {
        this.start(file, text);
      }
    } catch {
      if (!k) this.start(file, ''); // a new one
    }
  }
  /** Somebody has saved it. Lines that are written and taken out again before they leave the file count for nothing. */
  saved(file: string, doc: Text): void {
    const k = this.known.get(file);
    if (!k) {
      this.look(file, doc);
      return;
    }
    if (doc.lineCount > LONG) return;
    const n = fresh(k.lines, linesOf(doc.getText()));
    this.add({ me: n - k.counted });
    k.counted = n;
    this.stamp(file, k);
  }

  // ---- the file
  private soon(): void {
    const wait = Math.max(this.wrote + APART - performance.now(), SOON);
    this.timer ??= setTimeout(() => this.write(), wait);
  }
  /** Another window may have written in the meantime, so its numbers are read again first. What can't be written now
   * waits for the next news. */
  write(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    const b = this.read();
    if (!b) return;
    this.book = b;
    const { waiting, seen, eaten } = this;
    if (!waiting.length && !seen.size && !eaten) return;
    this.wrote = performance.now();
    const done = new Set(b.done);
    for (const { key, add, id } of waiting) {
      if (id && done.has(id)) continue;
      if (id) done.add(id);
      const d: Partial<Day> = { ...b.days[key] };
      for (const k of Object.keys(add) as (keyof Day)[]) {
        // lines can be taken back on another day than they were written
        d[k] = Math.max((d[k] ?? 0) + add[k]!, 0);
      }
      if (!b.days[key]) {
        if (!worked(d)) continue;
        b.bones++; // a new day begins with one
      }
      b.days[key] = d;
      b.bones += add.fixed ?? 0;
    }
    b.done = [...done].slice(-HEARD);
    b.bones = Math.max(b.bones - eaten, 0);
    b.met = [...new Set([...b.met, ...seen])];
    const won = waiting.length || seen.size ? this.badges(b) : [];
    for (const id of won) b.won[id] = keyOf(new Date());
    b.bones += won.length;
    if (!this.store(b)) return;
    this.waiting = [];
    this.seen = new Set();
    this.eaten = 0;
    this.changed(won);
  }
  private store(b: Book): boolean {
    const own = `${this.file}.${process.pid}`;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const last = fs.statSync(this.file, { throwIfNoEntry: false });
      // the diary as it was at the end of the last day, in case this one gets lost
      if (last?.size && keyOf(last.mtime) !== keyOf(new Date())) {
        const old = fs.readFileSync(this.file, 'utf8');
        if (old.endsWith('}')) fs.writeFileSync(`${this.file}.old`, old);
      }
      fs.writeFileSync(own, JSON.stringify(b));
      fs.renameSync(own, this.file);
      return true;
    } catch (e) {
      console.error('Wander Pets: the diary could not be written.', e);
      fs.rm(own, { force: true }, () => undefined);
      return false;
    }
  }
  private badges(b: Book): string[] {
    const { best } = streaks(b);
    const days = Object.keys(b.days).map((k) => dayOf(b, k));
    const all = { ...NOTHING };
    for (const d of days) for (const k of Object.keys(all) as (keyof Day)[]) all[k] += d[k];
    const facts = {
      all,
      best,
      most: Math.max(0, ...days.map((d) => d.me)),
      met: b.met.length,
      hour: new Date().getHours(),
    };
    return BADGES.filter(({ id, is }) => !b.won[id] && is(facts)).map(({ id }) => id);
  }

  // ---- what comes out of it
  get pages(): Book {
    this.write();
    return this.book;
  }
  get summary(): Summary | undefined {
    if (!this.isOn()) return undefined;
    const { book } = this;
    return {
      ...streaks(book),
      today: dayOf(book, keyOf(new Date())),
      bones: book.bones,
    };
  }
}
