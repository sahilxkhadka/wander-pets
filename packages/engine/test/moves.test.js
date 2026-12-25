import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sketch } from '../src/body/grow.js';
import { Rig } from '../src/body/rig.js';
import { rng } from '../src/body/shape.js';
import { DOGS } from '../src/dogs/five.js';
import { TRICKS as LISTED } from '../src/dogs/tricks.js';
import { Actor } from '../src/moves/motion.js';
import { TRICKS, play } from '../src/moves/tricks.js';

const STEP = 1 / 30;
const ENDLESS = ['nap', 'settle', 'turnTo']; // the first two go on until somebody wakes it; the last needs an angle

beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(rng(5));
});
afterEach(() => {
  vi.restoreAllMocks();
});

it('knows how to do every trick somebody can ask for', () => {
  for (const [name] of LISTED) expect(TRICKS).toHaveProperty(name);
});

describe.each(DOGS)('$name', (info) => {
  const body = sketch(info.id);
  /** A dog that nobody draws: only its bones. */
  const dogOf = () => {
    const rig = new Rig(body, info);
    rig.stand();
    rig.settle();
    const dog = new Actor(rig, info);
    dog.dip = { nk: -1.6 }; // so far does it lower its neck to drink
    dog.turn = (angle) => play(dog, 'turnTo', angle);
    for (let i = 0; i < 30; i++) dog.update(STEP);
    return dog;
  };

  it.each(Object.keys(TRICKS).filter((name) => !ENDLESS.includes(name)))(
    'does "%s" from beginning to end, with every bone in its place',
    (name) => {
      const dog = dogOf();
      const { p: at, q: turn, root } = dog.rig;
      play(dog, name);
      let seconds = 0;
      let [lost, lowest, highest] = [0, 0, 0];
      for (; dog.busy && seconds < 40; seconds += STEP) {
        dog.update(STEP);
        for (const bone in at) {
          const { x, y, z } = at[bone];
          const { x: a, y: b, z: c, w: d } = turn[bone];
          if (!Number.isFinite(x + y + z + a + b + c + d)) lost++;
          lowest = Math.min(lowest, y + root.position.y);
          highest = Math.max(highest, y + root.position.y);
        }
      }
      expect(lost, 'bones that are nowhere').toBe(0);
      expect(seconds, 'seconds until it is done').toBeLessThan(40);
      expect(
        lowest,
        'the lowest bone, in centimetres: an ear or a leg may sink in a little',
      ).toBeGreaterThan(-9);
      expect(highest, 'the highest bone, in centimetres').toBeLessThan(150);
    },
  );
});
