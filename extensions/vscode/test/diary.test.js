// The diary: what counts as a line, which days make a streak, and that nothing is lost between two windows.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BADGES } from '../src/badges.ts';
import { bookPage } from '../src/book.ts';
import { Diary, fresh, isOurs, linesOf, streaks, written } from '../src/diary.ts';
import { playground } from './lib.js';

const HERE = playground();
let count = 0;
const folder = () => join(HERE, String(count++));
const open = (at = folder(), on = true) => {
  const won = [];
  return Object.assign(
    new Diary(
      at,
      () => on,
      (ids) => won.push(...ids),
    ),
    { all: won, at },
  );
};
const doc = (...lines) => ({ getText: () => lines.join('\n'), lineCount: lines.length });
const book = (...days) => ({
  days: Object.fromEntries(days.map((d) => [d, { me: 1 }])),
  bones: 0,
  won: {},
  met: [],
});
afterEach(() => vi.useRealTimers());

describe('a line', () => {
  it('counts when it is new, but not when it is blank or only moved in', () => {
    expect(fresh(linesOf('a\nb'), linesOf('a\n\n  b\nc\nc'))).toBe(2);
  });

  it('of Claude is taken from what its tools say', () => {
    const lines = [' same', '-  old', '-gone', '+old', '+new', '+', '+more'];
    expect(written({ structuredPatch: [{ lines }] })).toBe(2);
    expect(written({ type: 'create', content: 'a\n\nb\n', structuredPatch: [] })).toBe(2);
    for (const other of [undefined, 'Error', { stdout: '' }, { structuredPatch: [null] }]) {
      expect(written(other)).toBe(0);
    }
  });

  it('does not count in files that nobody writes', () => {
    expect(isOurs('/p/src/cart.js')).toBe(true);
    for (const f of ['/p/package-lock.json', '/p/node_modules/a.js', 'C:\\p\\dist\\a.js']) {
      expect(isOurs(f), f).toBe(false);
    }
  });

  it('by hand counts once, however often it is saved', () => {
    const d = open();
    d.look('/p/a.js', doc('one'));
    d.saved('/p/a.js', doc('one', 'con'));
    d.saved('/p/a.js', doc('one', 'const a = 1;'));
    d.saved('/p/a.js', doc('one', 'const a = 1;', 'two'));
    d.write();
    expect(d.summary.today.me).toBe(2);
    d.saved('/p/a.js', doc('one'));
    d.write();
    expect(d.summary.today.me).toBe(0);
  });

  it('that an agent has written into the open file is not by hand', () => {
    const d = open();
    d.look('/p/a.js', doc('one'));
    d.look('/p/a.js', doc('one', 'by Claude')); // the file has changed on the disk
    d.saved('/p/a.js', doc('one', 'by Claude', 'mine'));
    d.write();
    expect(d.summary.today.me).toBe(1);
  });
});

describe('a streak', () => {
  it.each([
    ['one day', ['2026-12-30'], 1, 1],
    ['over a weekend', ['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'], 4, 4],
    ['ends after three days off', ['2026-12-24', '2026-12-25', '2026-12-29'], 1, 2],
    ['goes on although nothing was done today', ['2026-12-28', '2026-12-29'], 2, 2],
    ['is over', ['2026-12-20', '2026-12-21'], 0, 2],
    ['over the change to summer time', ['2026-03-28', '2026-03-29', '2026-03-30'], 0, 3],
    ['nothing', [], 0, 0],
  ])('%s', (_, days, streak, best) => {
    expect(streaks(book(...days), '2026-12-30')).toEqual({ streak, best });
  });
});

describe('the file', () => {
  it('is shared by two windows, and nothing gets lost', () => {
    const a = open();
    const b = open(a.at);
    a.add({ ai: 10 });
    b.add({ ai: 5, turns: 1 });
    a.write();
    b.write();
    a.write();
    expect(a.summary.today).toMatchObject({ ai: 15, turns: 1 });
  });

  it('is kept when it can not be read, and a new one begins', () => {
    const d = open();
    d.add({ me: 1 });
    d.write();
    writeFileSync(join(d.at, 'diary.json'), '{"days":');
    const again = open(d.at);
    again.add({ me: 2 });
    again.write();
    expect(again.summary.today.me).toBe(2);
    expect(readFileSync(join(d.at, 'diary.json.broken'), 'utf8')).toBe('{"days":');
  });

  it('is not written when the diary is turned off', () => {
    const d = open(folder(), false);
    d.add({ me: 5 });
    d.meet('cook');
    d.write();
    expect(d.summary).toBeUndefined();
    expect(existsSync(join(d.at, 'diary.json'))).toBe(false);
  });
});

describe('bones and badges', () => {
  it('come for a new day, for what works again and for each badge, and the dog eats them', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 12) });
    const d = open();
    d.add({ fixed: 1 });
    d.write();
    expect(d.all).toEqual(['first', 'fixed-1']);
    expect(d.summary.bones).toBe(4);
    for (let i = 0; i < 4; i++) expect(d.eat()).toBe(true);
    expect(d.eat()).toBe(false);
    d.add({ fixed: 1 });
    d.write();
    expect(d.all).toHaveLength(2); // each is won once
  });

  it('have names of their own', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(new Set(BADGES.map((b) => b.name)).size).toBe(BADGES.length);
  });
});

describe('the page', () => {
  const about = { source: 'x', css: 'x', name: '<b>Rex</b>' };
  it('can show an empty diary and a full one, and has no script', () => {
    const full = {
      ...book('2026-12-29', '2026-12-30'),
      met: ['cook'],
      won: { first: '2026-12-29' },
    };
    for (const b of [book(), full]) {
      const html = bookPage(b, about, new Date(2026, 11, 30, 9));
      expect(html).not.toMatch(/NaN|undefined|<script|<b>Rex/);
    }
    expect(bookPage(full, about, new Date(2026, 11, 30, 9))).toContain('2 days');
  });
});
