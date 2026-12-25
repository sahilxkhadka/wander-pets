// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIPS } from '../src/clips.js';
import { Routine, aim, now, upOf, upTo } from '../src/routine.js';

const MINUTE = 60;
const isStill = (name) => CLIPS[name].from === name; // standing, sitting, lying or sleeping

/** A dog that nobody can see: it only writes down what it does and when. A move takes two seconds. */
class Notebook extends Routine {
  lines = [];
  learned = CLIPS;

  constructor(test) {
    super({ trick: (name, over) => name && !over && test?.said?.push(name), fail() {} }, test);
    void this.run();
  }
  get clips() {
    return this.learned;
  }
  async enter() {
    this.now = {};
    this.first(['wag']);
  }
  left() {
    return this.done - now();
  }
  async perform(name) {
    this.lines.push({ name, at: now() });
    this.done = now() + 2;
    this.hurry = false;
    while (!this.hurry && !this.coming && !this.over && this.left() > 0) {
      await this.pause(this.done);
    }
  }

  /** What it did in the last so many seconds. */
  since(at) {
    return this.lines.filter((line) => line.at >= at).map(({ name }) => name);
  }
}

let lessMotion = false;
let dog;
const pass = (seconds) => vi.advanceTimersByTimeAsync(seconds * 1000);
const come = async (test, learned = CLIPS) => {
  dog = new Notebook(test);
  dog.learned = learned;
  await dog.change('shadow', () => ({}));
  await pass(0.1);
  return dog;
};

beforeEach(() => {
  lessMotion = false;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('matchMedia', () => ({ matches: lessMotion }));
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
});
afterEach(() => {
  dog.end();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a trick', () => {
  it('starts from the rest it needs', async () => {
    await come({ quiet: true });
    const asked = now();
    expect(dog.play('wave')).toBe(true);
    await pass(5);
    expect(dog.since(asked).slice(0, 2)).toEqual(['stand-sit', 'wave']);
    expect(dog.rest).toBe('sit');
  });

  it('breaks off a long move, but lets one finish that is nearly over', async () => {
    await come({ quiet: true });
    dog.play('spin');
    await pass(0.5);
    let asked = now();
    dog.play('jump');
    await pass(0.1);
    expect(dog.since(asked)).toEqual(['jump']);

    await pass(1.4);
    asked = now();
    dog.play('bow');
    await pass(0.1);
    expect(dog.since(asked)).toEqual([]);
    await pass(1);
    expect(dog.since(asked)).toEqual(['bow']);
  });

  it('that is only a way of being makes the dog do something when it already is', async () => {
    await come({ quiet: true });
    dog.play('sit');
    await pass(3);
    const asked = now();
    dog.play('sit');
    await pass(0.5);
    expect(dog.since(asked)).toEqual(['pet']);
  });

  it('has to be one the dog knows', async () => {
    await come({ quiet: true });
    expect(dog.play('fly')).toBe(false);
  });
});

describe('a dog', () => {
  it('greets whoever opens the page, unless they prefer less motion', async () => {
    await come();
    expect(dog.lines[0].name).toBe('wag');
    dog.end();
    lessMotion = true;
    await come();
    await pass(MINUTE);
    expect(dog.lines).toEqual([]);
    dog.play('jump');
    await pass(3);
    expect(dog.since(0)).toEqual(['jump']);
  });

  it('moves all the time while somebody is there', async () => {
    await come({ quiet: true });
    const start = now();
    for (let i = 0; i < MINUTE / 5; i++) {
      dog.there();
      await pass(5);
    }
    expect(dog.since(start).length).toBeGreaterThanOrEqual(MINUTE / 2 - 2);
  });

  it('holds still between single moves when nobody is, and then falls asleep', async () => {
    await come({ quiet: true });
    await pass(30);
    const alone = now();
    await pass(2 * MINUTE);
    expect(dog.since(alone).length).toBeLessThanOrEqual(5);

    await pass(3 * MINUTE);
    expect(dog.rest).toBe('sleep');
    const asleep = now();
    await pass(10 * MINUTE);
    expect(new Set(dog.since(asleep))).toEqual(new Set(['sleep']));
    expect(dog.since(asleep).length).toBeLessThan(25);

    const back = now();
    dog.there();
    await pass(8);
    expect(dog.since(back).slice(0, 3)).toEqual(['sleep-down', 'down-sit', 'tilt']);
  });

  it('does nothing at all while nobody can see it', async () => {
    await come({ quiet: true });
    dog.offscreen = true;
    dog.poke();
    await pass(3);
    const gone = now();
    await pass(5 * MINUTE);
    expect(dog.since(gone)).toEqual([]);
    dog.offscreen = false;
    dog.there();
    await pass(1);
    expect(dog.since(gone)).toHaveLength(1);
  });

  it('sleeps during a focus round and breathes along in a guide', async () => {
    await come({ quiet: true });
    dog.feel('rest');
    await pass(7);
    expect(dog.rest).toBe('sleep');

    const start = now();
    dog.feel('breathe');
    await pass(20);
    const [up, ...calm] = dog.since(start);
    expect(up).toBe('sleep-down');
    expect(new Set(calm)).toEqual(new Set(['calm']));

    dog.feel('free');
    await pass(1);
    expect(dog.rest).toBe('down');
  });

  it('does something of its own accord now and then', async () => {
    await come({ quiet: true });
    const start = now();
    for (let i = 0; i < 10; i++) {
      dog.there();
      await pass(6);
    }
    expect(dog.since(start).filter((name) => !isStill(name)).length).toBeGreaterThan(0);
  });
});

describe('a dog that is still being painted', () => {
  const only = (...names) => Object.fromEntries(names.map((name) => [name, {}]));

  it('stands about while it knows nothing else', async () => {
    await come({}, only('stand'));
    expect(dog.knows('wag')).toBe(false);
    expect(dog.play('wave')).toBe(false);
    dog.feel('rest'); // a focus round begins
    await pass(10 * MINUTE);
    expect(new Set(dog.since(0))).toEqual(new Set(['stand']));
  });

  it('does a trick only if it can get there, and back', async () => {
    await come({ quiet: true }, only('stand', 'wave', 'stand-sit', 'sit'));
    expect(dog.knows('wave')).toBe(false); // it could never stand up again
    expect(dog.knows('sit')).toBe(false);
    dog.learned = only('stand', 'wave', 'stand-sit', 'sit-stand', 'sit');
    expect(dog.knows('wave')).toBe(true);
    expect(dog.knows('sit')).toBe(true);
    expect(dog.knows('roll')).toBe(false);
    dog.play('wave');
    await pass(5);
    expect(dog.since(0)).toContain('wave');
  });

  it('comes as near to its sleep as it can', async () => {
    await come({ quiet: true }, only('stand', 'stand-sit', 'sit-stand', 'sit'));
    dog.feel('rest');
    await pass(MINUTE);
    expect(dog.rest).toBe('sit');
  });

  it('shows a new trick by itself, unless it is busy', async () => {
    const said = [];
    await come({ quiet: true, said }, only('stand', 'wag', 'spin', 'bow'));
    dog.shows('spin');
    await pass(3);
    expect(said).toEqual(['spin']);
    dog.play('bow');
    dog.shows('wag');
    await pass(3);
    expect(said).toEqual(['spin', 'bow']);
  });

  it('shows nothing by itself to somebody who prefers less motion', async () => {
    lessMotion = true;
    await come({ quiet: true }, only('stand', 'wag'));
    dog.shows('wag');
    await pass(5);
    expect(dog.since(0)).toEqual([]);
  });
});

describe('the camera', () => {
  it('stays level unless the head would leave the picture', () => {
    expect(upTo(0.2, 0.4)).toBe(0);
    expect(upTo(0.6, 0.4)).toBeCloseTo(0.215);
    const jump = { tops: [0.2, 0.3, 0.5, 0.5, 0.3, 0.2], fps: 6 };
    expect(upOf(jump, 0.5, 0.4, 0, 0.04)).toBeGreaterThan(0.1);
    expect(upOf(jump, 0, 0.4, 0, 0.04)).toBe(0);
    expect(upOf({ fps: 24 }, 0.5, 0.4, 0, 0.04)).toBe(0);
  });

  it('comes down gently after a leap', () => {
    const height = upOf({ fps: 24 }, 0, 0.4, 0.1, 0.04);
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThan(0.1);
  });

  it('does not turn while the dog can be seen where it is', () => {
    const half = 0.3;
    const first = aim(-0.1, 0.12, half);
    expect(aim(-0.09, 0.13, half, 0, first)).toBe(first);
    expect(aim(0.2, 0.5, half, 0, first)).toBeGreaterThan(first);
  });

  it('never looks past the picture of the place', () => {
    expect(aim(0.8, 1.4, 0.3)).toBeCloseTo(0.6);
    expect(aim(-1.4, -0.8, 0.3)).toBeCloseTo(-0.6);
  });
});
