// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { TRICKS, TrickPicture, configure, startFrom } from '../src/index.js';

afterEach(cleanup);
const show = (props) => render(<TrickPicture {...props} />).container.firstChild;
const at = (picture) => picture.style.getPropertyValue('--wander-at');
const sheet = (picture) => picture.style.maskImage || picture.style.backgroundImage;

it('finds every trick on the sheet of the dog', () => {
  const [first, last] = [TRICKS[0][0], TRICKS.at(-1)[0]];
  expect(at(show({ dog: 'bodhi', trick: first }))).toBe('0% 0%');
  expect(at(show({ dog: 'bodhi', trick: last }))).toBe('100% 100%');
  expect(new Set(TRICKS.map(([trick]) => at(show({ dog: 'bodhi', trick })))).size).toBe(16);
  expect(sheet(show({ dog: 'bodhi', trick: 'sit' }))).toBe(
    'url("/wander-pets/img/bodhi-tricks.webp")',
  );
});

it('shows a home-made dog as a shape in the colour of its fur', () => {
  const pepper = show({ dog: { ...startFrom('rusty'), coat: 'grey' }, trick: 'sit' });
  expect(pepper.className).toContain('wander-shape');
  expect(pepper.style.getPropertyValue('--wander-fur')).toMatch(/^#/);
  expect(sheet(pepper)).toContain('rusty-tricks.webp');

  const likeRusty = show({ dog: startFrom('rusty'), trick: 'sit' });
  expect(likeRusty.className).not.toContain('wander-shape');
});

it('finds the sheet from the page, also when the address is a relative one', () => {
  configure({ assets: './dogs/' });
  const picture = show({ dog: 'bodhi', trick: 'sit' });
  configure({ assets: '/wander-pets/' });
  // written on the element itself; from a variable, the browser would look beside the style sheet
  expect(sheet(picture)).toBe('url("./dogs/img/bodhi-tricks.webp")');
  expect(picture.style.cssText).not.toMatch(/--[\w-]+: *url/);
});

it('is nothing that a screen reader reads out', () => {
  expect(show({ trick: 'wag', className: 'mine' }).getAttribute('aria-hidden')).toBe('true');
});
