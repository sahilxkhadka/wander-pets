// The diary: what counts as a line, which days make a streak, and that nothing is lost between two windows.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BADGES } from '../src/badges.ts';
import { bookPage } from '../src/book.ts';
import { ALBUM } from '../page/scenes.js';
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
  done: [],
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
    for (const f of [
      'src/composer.js',
      'build/tools.js',
      'vendor/mine.go',
      'src/package-lock.ts',
    ]) {
      expect(isOurs(f), f).toBe(true);
    }
    for (const f of ['package-lock.json', '/p/node_modules/a.js', 'C:\\p\\dist\\a.js', 'a.lock']) {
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

  it('that git has brought is not by hand either', () => {
    const d = open();
    const file = join(HERE, 'pulled.js');
    writeFileSync(file, 'one\n');
    d.look(file, doc('one'));
    d.saves(file);
    writeFileSync(file, 'one\nmine\n');
    d.saved(file, doc('one', 'mine'));
    writeFileSync(file, 'one\nmine\npulled\npulled too\n');
    utimesSync(file, 2e9, 2e9);
    d.saves(file);
    d.saved(file, doc('one', 'mine', 'pulled', 'pulled too', 'mine as well'));
    d.write();
    expect(d.summary.today.me).toBe(2);
  });
});

describe('a file that nobody has looked at yet', () => {
  it('counts only what is new in it when it is saved', () => {
    const d = open();
    const file = join(HERE, 'dirty.js');
    writeFileSync(file, 'one\ntwo\n');
    d.saves(file);
    d.saved(file, doc('one', 'two', 'mine'));
    d.write();
    expect(d.summary.today.me).toBe(1);
  });
  it('counts as a whole if there was none before', () => {
    const d = open();
    const file = join(HERE, 'new.js');
    d.saves(file);
    d.saved(file, doc('a', '', 'b'));
    d.write();
    expect(d.summary.today.me).toBe(2);
  });
  it('does not count when it can not be read as text', () => {
    const d = open();
    const file = join(HERE, 'wide.txt');
    writeFileSync(file, 'one\ntwo\n', 'utf16le');
    d.saves(file);
    d.saved(file, doc('one', 'two', 'mine'));
    d.write();
    expect(d.summary.today.me).toBe(0);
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

  it('counts what two windows hear of only once', () => {
    const a = open();
    const b = open(a.at);
    for (const d of [a, b, a]) {
      d.add({ ai: 10 }, 'toolu_1');
      d.write();
    }
    b.add({ ai: 1 }, 'toolu_2');
    b.write();
    expect(b.summary.today.ai).toBe(11);
  });

  it('is left alone while another program holds it, and nothing gets lost', () => {
    const d = open();
    d.add({ ai: 10 });
    d.write();
    const file = join(d.at, 'diary.json');
    renameSync(file, `${file}.kept`);
    mkdirSync(file); // can be neither read nor replaced
    d.add({ ai: 5 });
    d.write();
    expect(d.summary.today.ai).toBe(10);
    rmdirSync(file);
    renameSync(`${file}.kept`, file);
    d.write();
    expect(d.summary.today.ai).toBe(15);
    expect(readdirSync(d.at)).toEqual(['diary.json']);
  });

  it('comes back as it was the day before when it is damaged', () => {
    const d = open();
    const file = join(d.at, 'diary.json');
    d.add({ ai: 10 });
    d.write();
    const yesterday = Date.now() / 1000 - 86400;
    utimesSync(file, yesterday, yesterday);
    d.add({ ai: 5 });
    d.write();
    writeFileSync(file, '');
    expect(open(d.at).summary.today.ai).toBe(10);
  });

  it.each([
    'null',
    '[]',
    '{"days":5,"bones":"x","won":[1],"met":5}',
    '{"days":{"<b>":{"me":1},"2026-12-30":null,"2026-12-29":{"me":"<b>","ai":-3}},"won":{"first":"<b>"},"met":[null]}',
  ])('may say anything: %s', (text) => {
    const at = folder();
    mkdirSync(at);
    writeFileSync(join(at, 'diary.json'), text);
    const d = open(at);
    expect(d.summary).toMatchObject({ streak: 0, bones: 0, today: { me: 0 } });
    expect(bookPage(d.pages, { source: 'x', css: [], name: 'Rex' })).not.toMatch(/NaN|<b><b>/);
    d.add({ me: 1 });
    d.write();
    expect(d.summary.today.me).toBe(1);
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

  it('do not come for lines that are only taken out', () => {
    const d = open();
    d.add({ me: -3 });
    d.write();
    expect(d.summary).toMatchObject({ streak: 0, bones: 0 });
    d.add({ me: 2 });
    d.write();
    expect(d.summary).toMatchObject({ streak: 1, bones: 2, today: { me: 2 } });
    d.add({ me: -2 });
    d.add({ me: 2 });
    d.write();
    expect(d.summary.bones).toBe(2); // and not again and again
  });

  it('have names of their own', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(new Set(BADGES.map((b) => b.name)).size).toBe(BADGES.length);
  });
});

describe('the scenes', () => {
  it('can be read by older versions of Node, as in a Remote window', async () => {
    const { groupBy } = Map;
    delete Map.groupBy;
    vi.resetModules();
    try {
      expect((await import('../page/scenes.js')).ALBUM).toEqual(ALBUM);
    } finally {
      Map.groupBy = groupBy;
    }
  });
});

describe('the page', () => {
  const about = { source: 'x', css: ['x'], name: '<b>Rex</b>' };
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

  it('has a picture for every scene and every badge: npm run album -w wander-pets makes them', () => {
    const css = readFileSync(join(import.meta.dirname, '../media/album.css'), 'utf8');
    for (const s of ALBUM) expect(css).toContain(`.scene-${s} {`);
    for (const { id } of BADGES) expect(css).toContain(`.badge-${id} {`);
    expect(css.match(/^\./gm)).toHaveLength(ALBUM.length + BADGES.length);
  });

  it('has room for the numbers of a very long day', () => {
    const b = { ...book(), days: { '2026-12-30': { ai: 99_000 } } };
    expect(bookPage(b, about, new Date(2026, 11, 30, 9))).toContain('class="axis">100K<');
  });
});
