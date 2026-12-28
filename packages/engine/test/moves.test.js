import { Vector3 } from 'three';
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

  it.each([
    ['left', 1],
    ['right', -1],
  ])('spins to the %s without crossing its legs, and ends where it began', (_, way) => {
    const dog = dogOf();
    const { rig } = dog;
    const { x, z, yaw } = dog;
    const aside = new Vector3();
    /** How far a right paw is to the right of the left one, seen from the shoulders or the hips. */
    const apart = (right, left, trunk) => {
      aside.set(0, 0, 1).applyQuaternion(rig.q[trunk]).setY(0).normalize();
      return aside.dot(rig.legs[right].pos) - aside.dot(rig.legs[left].pos);
    };
    play(dog, 'spin', 2, way);
    const least = { front: Infinity, hind: Infinity };
    for (let i = 0; dog.busy && i < 400; i++) {
      dog.update(STEP);
      least.front = Math.min(least.front, apart(0, 1, 'chest'));
      least.hind = Math.min(least.hind, apart(2, 3, 'pelvis'));
    }
    expect(least.front, 'centimetres between the front paws').toBeGreaterThan(0);
    expect(least.hind, 'centimetres between the hind paws').toBeGreaterThan(0);
    expect(Math.hypot(dog.x - x, dog.z - z)).toBeLessThan(0.1);
    expect(dog.yaw - yaw).toBeCloseTo(way * 4 * Math.PI);
  });

  it('jumps off with its hind paws and lands on its front paws', () => {
    const dog = dogOf();
    const { rig } = dog;
    const ground = rig.legs.map((leg) => leg.pos.y + rig.root.position.y);
    /** How high the lower one of two paws is. */
    const high = (a, b) =>
      Math.min(...[a, b].map((n) => rig.legs[n].pos.y + rig.root.position.y - ground[n]));
    play(dog, 'jump');
    const seen = [];
    for (let i = 0; dog.busy && i < 400; i++) {
      dog.update(STEP);
      seen.push([high(0, 1) > 2, high(2, 3) > 2]);
    }
    const off = seen.findIndex(([front, hind]) => front && !hind);
    const air = seen.findIndex(([front, hind]) => front && hind);
    const down = seen.findIndex(([front, hind], i) => i > air && !front && hind);
    const stands = seen.findIndex(([front, hind], i) => i > air && !front && !hind);
    expect(off, 'its chest goes up first').toBeGreaterThan(-1);
    expect(air).toBeGreaterThan(off);
    expect(down, 'its front paws touch the ground first').toBeGreaterThan(air);
    expect(stands).toBeGreaterThan(down);
  });

  it.each(['walk', 'run'])('comes back from a "%s" to where it stood', (name) => {
    const dog = dogOf();
    const { x, z, yaw } = dog;
    play(dog, name);
    for (let i = 0; dog.busy && i < 600; i++) dog.update(STEP);
    expect(Math.hypot(dog.x - x, dog.z - z)).toBeLessThan(1);
    expect(Math.abs(Math.sin((dog.yaw - yaw) / 2))).toBeLessThan(0.01);
  });

  it('runs with legs that fold, and flies for a moment in every stride', () => {
    const dog = dogOf();
    const { rig } = dog;
    const { s } = dog;
    const ground = rig.legs.map((leg) => leg.pos.y);
    const highest = [0, 0, 0, 0];
    let flights = 0;
    let flew = false;
    let straightest = 0;
    let slid = 0;
    let before = null;
    play(dog, 'run');
    for (let i = 0; dog.busy && i < 600; i++) {
      dog.update(STEP);
      const up = rig.legs.map((leg, n) => leg.pos.y - ground[n]);
      up.forEach((y, n) => (highest[n] = Math.max(highest[n], y)));
      const flies = dog.ft.every((F) => F.air);
      if (flies && !flew) flights++;
      flew = flies;
      if (dog.steps?.much > 0.9) {
        for (const S of ['R', 'L']) {
          const [hip, knee, hock] = ['hUp', 'hLow', 'hMeta'].map((bone) => rig.p[bone + S]);
          const bend = hip.clone().sub(knee).angleTo(hock.clone().sub(knee));
          straightest = Math.max(straightest, (bend * 180) / Math.PI);
        }
      }
      const now = dog.ft.map((F) => [F.x, F.z, F.air]);
      now.forEach(([x, z, air], n) => {
        if (before && !air && !before[n][2]) {
          slid = Math.max(slid, Math.hypot(x - before[n][0], z - before[n][1]));
        }
      });
      before = now;
    }
    expect(flights).toBeGreaterThan(2);
    expect(Math.min(...highest), 'centimetres that every paw is lifted').toBeGreaterThan(11 * s);
    expect(straightest, 'degrees in the knee: a straight leg has 180').toBeLessThan(150);
    expect(slid, 'centimetres that a paw slides on the ground').toBeLessThan(0.1);
  });

  it('keeps its hind paws where they are while it stands up', () => {
    const dog = dogOf();
    const { rig } = dog;
    const least = Math.min(rig.legs[2].pos.y, rig.legs[3].pos.y); // of a paw that stands
    play(dog, 'sit');
    for (let i = 0; dog.busy && i < 200; i++) dog.update(STEP);
    const were = [2, 3].map((n) => rig.legs[n].pos.clone());
    let slid = 0;
    play(dog, 'wag'); // which begins with standing up
    for (let i = 0; dog.busy && i < 60; i++) {
      dog.update(STEP);
      [2, 3].forEach((n, k) => {
        const { x, y, z } = rig.legs[n].pos;
        const lifted = Math.max(y, were[k].y) > least + 0.1;
        if (!lifted) slid = Math.max(slid, Math.hypot(x - were[k].x, z - were[k].z));
        were[k].copy(rig.legs[n].pos);
      });
    }
    expect(slid, 'centimetres in a thirtieth of a second').toBeLessThan(1);
  });
});
