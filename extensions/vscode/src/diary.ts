// The diary of the dog: on which days somebody was at work, how many lines were written by hand and by Claude, and what came
// of it. Numbers only, no code and no names of files, in one small file on this computer that all windows share.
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
const LONG = 20_000; // lines: files that are longer were not written by hand

export const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The number of a day, the same in summer and in winter time. */
const numberOf = (key: string) => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY);
export const dayOf = (b: Book, key: string): Day => {
  const d = { ...NOTHING, ...b.days[key] };
  d.me = Math.max(d.me, 0); // lines can be taken back on another day than they were written
  return d;
};
const worked = (d: Partial<Day>) => Object.values(d).some((v) => v > 0);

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
/** Files that nobody writes line by line. */
export const isOurs = (file: string) =>
  !/(?:^|[\\/])(?:node_modules|dist|build|vendor|\.git)[\\/]|\.(?:lock|map|min\.\w+|svg|csv|log)$|(?:package-lock|composer|pnpm-lock)\.\w+$/i.test(
    file,
  );

interface Text {
  getText(): string;
  lineCount: number;
}

export class Diary {
  private book: Book;
  private waiting: { key: string; add: Partial<Day> }[] = [];
  private seen = new Set<string>();
  private eaten = 0;
  private timer?: NodeJS.Timeout;
  private readonly file: string;
  /** The lines that files had when somebody began to write in them, and how many new ones have been counted since. */
  private known = new Map<string, { lines: Map<string, number>; counted: number }>();

  /** won: is told which badges are new. changed: there are other numbers. */
  constructor(
    folder: string,
    private readonly isOn: () => boolean,
    private readonly changed: (won: string[]) => void,
  ) {
    this.file = path.join(folder, 'diary.json');
    this.book = this.read();
  }

  private read(): Book {
    let b: Partial<Book> = {};
    try {
      b = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Partial<Book>;
    } catch (e) {
      // it can't be read any more: keep it for somebody who can repair it, and begin again
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        try {
          fs.renameSync(this.file, `${this.file}.broken`);
        } catch {
          /* then there is nothing to keep */
        }
      }
    }
    return { days: b.days ?? {}, bones: b.bones ?? 0, won: b.won ?? {}, met: b.met ?? [] };
  }

  // ---- what goes into it
  add(add: Partial<Day>, at = new Date()): void {
    if (!this.isOn() || !Object.values(add).some(Boolean)) return;
    this.waiting.push({ key: keyOf(at), add });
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
    if (this.book.bones < 1) return false;
    this.eaten++;
    this.write();
    return true;
  }
  /** Somebody looks at this file now, or an agent has just changed it: what is in it already is not theirs. */
  look(file: string, doc: Text): void {
    if (!this.isOn() || !isOurs(file) || doc.lineCount > LONG) return;
    this.known.delete(file);
    this.known.set(file, { lines: linesOf(doc.getText()), counted: 0 });
    if (this.known.size > 20) this.known.delete(this.known.keys().next().value!);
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
  }

  // ---- the file
  private soon(): void {
    this.timer ??= setTimeout(() => this.write(), 1500);
  }
  /** Another window may have written in the meantime, so its numbers are read again first. */
  write(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    const { waiting, seen, eaten } = this;
    const b = this.read();
    this.book = b;
    if (!waiting.length && !seen.size && !eaten) return;
    this.waiting = [];
    this.seen = new Set();
    this.eaten = 0;
    for (const { key, add } of waiting) {
      if (!b.days[key] && worked(add)) b.bones++; // a new day begins with one
      const d = (b.days[key] ??= {}) as Record<string, number>;
      for (const [k, v] of Object.entries(add)) d[k] = (d[k] ?? 0) + v;
      b.bones += add.fixed ?? 0;
    }
    b.bones = Math.max(b.bones - eaten, 0);
    b.met = [...new Set([...b.met, ...seen])];
    const won = waiting.length || seen.size ? this.badges(b) : [];
    for (const id of won) b.won[id] = keyOf(new Date());
    b.bones += won.length;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(`${this.file}.${process.pid}`, JSON.stringify(b));
      fs.renameSync(`${this.file}.${process.pid}`, this.file);
    } catch (e) {
      console.error('Wander Pets: the diary could not be written.', e);
    }
    this.changed(won);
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
