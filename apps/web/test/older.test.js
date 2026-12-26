import { expect, it } from 'vitest';
import { byDay, withOlder } from '../older.js';

it('says a colour in words that older browsers know', () => {
  expect(byDay('#fff')).toBe(null);
  expect(byDay('light-dark(#fff, #000)')).toBe('#fff');
  expect(byDay('0 1px 2px light-dark(rgb(22 35 27 / 0.07), rgb(0 0 0 / 0.3))')).toBe(
    '0 1px 2px rgb(22 35 27 / 0.07)',
  );
  expect(byDay('color-mix(in oklab, var(--ink) 13%, var(--paper))')).toBe('rgb(22 35 27 / 13%)');
  expect(byDay('color-mix(in oklab, var(--wander-bg) 82%, light-dark(#fff, #0b0d0c))')).toBe(
    'var(--wander-bg)',
  );
  expect(byDay('color-mix(in oklab, var(--strong), light-dark(#000, #fff) 14%)')).toBe(
    'var(--strong)',
  );
  expect(byDay('color-mix(in oklab, currentColor 35%, transparent)')).toBe('currentColor');
  expect(byDay('linear-gradient(color-mix(in oklab, red var(--much), blue), #fff)')).toBe(
    'linear-gradient(red, #fff)',
  );
});

it('adds rules only for them, where the others stand', () => {
  const css = '@media (width>=9px){a{top:0;color:light-dark(red,blue)}}b{left:0}';
  const all = withOlder(css);
  expect(all.startsWith(css)).toBe(true);
  const added = all.slice(css.length).replace(/\s/g, '');
  expect(added).toContain('@media(width>=9px){a{color:red}}');
  expect(added).not.toContain('left:0');
});
