import { expect, it } from 'vitest';
import { CLIPS, PICTURES, RESTS, way } from '../src/clips.js';
import { CUES, TRICKS } from '../src/dogs/tricks.js';

it('finds the way from one rest to another', () => {
  expect(way('stand', 'sleep')).toEqual(['stand-sit', 'sit-down', 'down-sleep']);
  expect(way('sleep', 'sit')).toEqual(['sleep-down', 'down-sit']);
  expect(way('down', 'down')).toEqual([]);
});

it('has a clip for every step on the way, and each clip begins and ends in a rest', () => {
  for (const from of RESTS) {
    for (const to of RESTS) for (const clip of way(from, to)) expect(CLIPS).toHaveProperty(clip);
  }
  for (const { from, to } of Object.values(CLIPS)) {
    expect(RESTS).toContain(from);
    expect(RESTS).toContain(to);
  }
});

it('paints every clip of a home-made dog, and first the one that brings it to life', () => {
  const names = Object.keys(PICTURES);
  expect(names[0]).toBe('stand');
  expect(names.toSorted()).toEqual(Object.keys(CLIPS).toSorted());
});

it('has a clip and a cue for every trick', () => {
  for (const [name, title] of TRICKS) {
    expect(CLIPS).toHaveProperty(name);
    expect(title).not.toBe('');
    expect(CUES[name]).toMatch(/[!?]$/);
  }
});
