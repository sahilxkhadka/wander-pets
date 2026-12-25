import { expect, it } from 'vitest';
import { CLIPS } from '../../../packages/engine/src/clips.js';
import { GUIDES, lengthOfGuide, stepAt } from '../src/guides.js';
import { MINUTE, fresh } from '../src/rules.js';
import { clock, dogOf, nameOf, plural, spell } from '../src/words.js';

it('writes times the way people read them', () => {
  expect(clock(25 * MINUTE)).toBe('25:00');
  expect(clock(61 * MINUTE)).toBe('1:01:00');
  expect(clock(999)).toBe('0:01');
  expect(spell(65)).toBe('1 h 5 min');
  expect(spell(120)).toBe('2 h');
  expect(spell(0)).toBe('0 min');
  expect(plural(1, 'treat')).toBe('1 treat');
  expect(plural(3, 'day')).toBe('3 days');
});

it('finds the dog that is chosen, and Shadow when that one is gone', () => {
  const pepper = { id: 'own-pepper', name: 'Pepper' };
  expect(nameOf({ ...fresh(), dog: 'tiger' })).toBe('Tiger');
  expect(dogOf({ dog: 'own-pepper', own: [pepper] })).toBe(pepper);
  expect(nameOf({ dog: 'own-pepper', own: [pepper] })).toBe('Pepper');
  expect(dogOf({ dog: 'own-pepper', own: [] })).toBe('shadow');
});

it('goes through a guide step by step', () => {
  const { stretch, eyes } = GUIDES;
  expect(lengthOfGuide(stretch)).toBe(60);
  expect(stepAt(stretch, 0)).toMatchObject({ index: 0, into: 0 });
  expect(stepAt(stretch, 12.5)).toMatchObject({ index: 1, into: 0.5 });
  expect(stepAt(stretch, 60)).toBeNull();
  expect(stepAt(eyes, 19.9).index).toBe(0);
});

it('only asks the dog for things it can do', () => {
  const asked = Object.values(GUIDES)
    .flatMap(({ steps }) => steps)
    .flatMap(({ dog }) => dog ?? []);
  expect(asked.length).toBeGreaterThan(4);
  for (const trick of asked) expect(CLIPS).toHaveProperty(trick);
});
