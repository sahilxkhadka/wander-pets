import { describe, expect, it } from 'vitest';
import {
  BODY,
  PLACE,
  clean,
  dogOf,
  fiveOf,
  fromCode,
  known,
  lookKey,
  plainOf,
  startFrom,
  toCode,
} from '../src/dogs/own.js';
import { DOGS, HOMES } from '../src/dogs/names.js';

const pepper = {
  ...startFrom('bodhi'),
  id: 'own-pepper',
  name: 'Pepper',
  coat: 'black',
  ears: 'long',
  fur: 60,
};

describe('a home-made dog', () => {
  it('starts as one of the five', () => {
    for (const id of Object.keys(DOGS)) {
      const dog = startFrom(id);
      expect(plainOf(dog)).toBe(id);
      expect(dog.place).toBe(HOMES[id]);
      expect(fiveOf({ ...dog, place: 'beach' })).toBe(id);
    }
    expect(plainOf(pepper)).toBeNull();
    expect(fiveOf('rusty')).toBe('rusty');
  });

  it('may be described in short', () => {
    const { id: _, ...rest } = pepper;
    const short = { base: 'bodhi', name: 'Pepper', coat: 'black', ears: 'long', fur: 60 };
    expect(known(short)).toEqual({ ...rest, id: null });
    expect(known('tiger')).toBe('tiger');
    for (const no of ['garfield', { base: 'garfield' }, {}, null, undefined]) {
      expect(known(no)).toBeNull();
    }
  });

  it('becomes a full description for the sculptor', () => {
    const dog = dogOf(pepper);
    expect(dog).toMatchObject({ name: 'Pepper', set: 'meadow' });
    expect(dog.coat.len.spine).toBeGreaterThan(dogOf('bodhi').coat.len.spine);
    expect(dog.color).toBeTypeOf('function');
  });

  it('looks the same under another name and in another place', () => {
    expect(lookKey({ ...pepper, name: 'Salt', place: 'snow' })).toBe(lookKey(pepper));
    expect(lookKey({ ...pepper, tail: 'low' })).not.toBe(lookKey(pepper));
  });
});

describe('a code', () => {
  it('carries a dog to somebody else, but not its id', () => {
    const code = toCode({ ...pepper, name: 'Kāle 🐕' });
    expect(code).toMatch(/^wanderpets1:[\w+/=]+$/);
    expect(fromCode(`  ${code}\n`)).toEqual({ ...pepper, name: 'Kāle 🐕', id: null });
  });

  it('that is something else gives nothing', () => {
    for (const text of [
      '',
      'hello',
      'wanderpets1:',
      'wanderpets1:!!!',
      `wanderpets1:${btoa('[1]')}`,
      null,
    ]) {
      expect(fromCode(text)).toBeNull();
    }
    expect(fromCode(`wanderpets1:${'A'.repeat(3000)}`)).toBeNull();
  });
});

describe('a dog from somewhere else', () => {
  it('only keeps what can be chosen', () => {
    const dog = clean({
      ...pepper,
      name: `  <b>Pepper</b>\n${'x'.repeat(50)}`,
      coat: 'constructor',
      place: 'moon',
      size: 9999,
      legs: 'long',
      extra: 'no',
      id: '../../etc',
    });
    expect(dog.name).toHaveLength(24);
    expect(dog).toMatchObject({ coat: 'natural', place: 'meadow', size: 100, legs: 0, id: null });
    expect(dog).not.toHaveProperty('extra');
    expect(PLACE).toHaveProperty(dog.place);
    for (const [part] of BODY) expect(Math.abs(dog[part])).toBeLessThanOrEqual(100);
  });

  it('has to be a dog', () => {
    for (const thing of [null, 7, 'rusty', {}, { base: 'cat' }]) expect(clean(thing)).toBeNull();
  });
});
