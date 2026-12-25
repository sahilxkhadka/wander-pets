// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fromCode, startFrom, toCode } from '@wander-pets/react';
import { App } from '../src/App.jsx';
import { MOST_DOGS } from '../src/hooks/useKennel.js';
import { PAPERS } from '../src/papers.js';

const stage = vi.hoisted(() => ({
  play: vi.fn(() => true),
  portrait: vi.fn(async () => 'data:image/webp;base64,AAAA'),
}));

// jsdom can neither play a film nor draw, so a sentence stands in for the dog. The tests in e2e/ look at the real ones.
vi.mock(import('@wander-pets/react'), async (load) => {
  const { useImperativeHandle } = await import('react');
  const all = await load();
  return {
    ...all,
    WanderPet({ ref, dog, look, children, ...rest }) {
      useImperativeHandle(ref, () => stage);
      stage.told = rest;
      const { name, base, place } = typeof dog === 'string' ? { name: all.DOGS[dog] } : dog;
      return (
        <div>
          <p data-testid="dog">{[name, base, place, look].filter(Boolean).join(' ')}</p>
          {children}
        </div>
      );
    },
  };
});

const pepper = { ...startFrom('rusty'), name: 'Pepper', coat: 'grey', place: 'beach' };
const linkTo = (dog) => `#${new URLSearchParams({ dog: toCode(dog) })}`;
const theDog = () => screen.getByTestId('dog').textContent;
const radio = (name) => screen.getByRole('radio', { name });
const waiting = () => within(screen.getByRole('group', { name: 'Dogs' }));
const button = (name) => screen.getByRole('button', { name });
const kept = (what = 'wander-pets') => JSON.parse(localStorage.getItem(what));

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '<meta name="theme-color" />';
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
});

it('brings the dog that is chosen, on paper of its colour', async () => {
  render(<App />);
  expect(theDog()).toBe('Shadow auto');
  await userEvent.click(radio('Tiger'));
  await userEvent.click(radio('Pixel art'));
  expect(theDog()).toBe('Tiger pixel');
  const [, colour] = PAPERS.room;
  expect(document.documentElement.style.getPropertyValue('--paper')).toBe(colour);
  expect(document.querySelector('meta').content).toBe(colour);

  cleanup();
  render(<App />);
  expect(theDog()).toBe('Tiger pixel');
});

it('asks for tricks', async () => {
  render(<App />);
  await userEvent.click(button('High five'));
  expect(stage.play).toHaveBeenCalledWith('five');
});

it('shows a dog alone or in the place where it lives', async () => {
  render(<App />);
  expect(stage.told.cutout).toBe(true);
  await userEvent.click(radio('Snowy pines'));
  expect(stage.told.cutout).toBe(false);
  await userEvent.click(radio('Rusty'));
  expect(radio('Autumn woods').checked).toBe(true);

  await userEvent.click(button('New dog'));
  expect(stage.told.cutout).toBe(true); // there one chooses its paper
});

it('lets the dogs wait that are not in front', async () => {
  const { container } = render(<App />);
  const pictures = () => container.querySelectorAll('img[data-spot]');
  expect(pictures()).toHaveLength(4);
  expect(waiting().getAllByRole('radio')).toHaveLength(5);
  expect(waiting().getByRole('radio', { name: 'Shadow' }).checked).toBe(true);
  cleanup();

  history.replaceState(null, '', linkTo(pepper));
  render(<App />);
  expect(document.querySelectorAll('img[data-spot]')).toHaveLength(5);
});

it('makes, changes and removes a dog', async () => {
  render(<App />);
  await userEvent.click(button('New dog'));
  await userEvent.click(button('Save'));
  expect(kept().own).toEqual([]); // it needs a name

  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Salt');
  await userEvent.click(radio('White'));
  await userEvent.click(button('Save'));
  expect(theDog()).toBe('Salt shadow snow auto');
  expect(kept().own).toMatchObject([{ name: 'Salt', base: 'shadow', coat: 'white' }]);

  await userEvent.click(button('Change Salt'));
  await userEvent.click(radio('Salmon'));
  await userEvent.click(button('Cancel'));
  expect(theDog()).toBe('Salt shadow snow auto');

  await userEvent.click(button('Change Salt'));
  await userEvent.click(button('Remove Salt'));
  expect(kept()).toEqual({ own: [], chosen: 'shadow' });
});

it('shows how far a new dog is painted, and which tricks it knows by then', async () => {
  history.replaceState(null, '', linkTo(pepper));
  render(<App />);
  const tell = (news) => act(() => stage.told.onPainting(news));
  const knows = ['wag', 'sit'];
  tell({ state: 'on', share: 0.437, minutes: 2.2, knows });
  expect(screen.getByRole('heading', { name: 'Painting Pepper: 43%' })).toBeTruthy();
  expect(screen.getByRole('progressbar').value).toBeCloseTo(0.437);
  expect(screen.getByText(/About 3 minutes left\./)).toBeTruthy();
  expect(button('Sit').disabled).toBe(false);
  expect(button('Wave').disabled).toBe(true);

  await userEvent.click(button('Stop for now'));
  expect(stage.told.paint).toBe('later');
  expect(kept('wander-pets-paint')).toBe('later');
  tell({ state: 'paused', share: 0.437, minutes: null, knows });
  await userEvent.click(button('Go on painting'));
  expect(stage.told.paint).toBe('auto');

  tell({ state: 'done', share: 1, minutes: 0, knows });
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getByText('Pepper knows every trick now.')).toBeTruthy();
  expect(button('Wave').disabled).toBe(false);
});

it('takes a portrait of a dog somebody has made, and a new one after a change', async () => {
  history.replaceState(null, '', linkTo(pepper));
  render(<App />);
  const [{ id }] = kept().own;
  const comes = () => act(() => stage.told.onReady(kept().own[0], 'still'));
  const face = () => radio('Pepper').parentElement.querySelector('img');
  expect(face()).toBeNull();
  await comes();
  expect(face().src).toMatch(/^data:image/);
  await comes();
  expect(stage.portrait).toHaveBeenCalledOnce();
  expect(Object.keys(kept('wander-pets-faces'))).toEqual([id]);

  await userEvent.click(button('Change Pepper'));
  await userEvent.click(radio('White'));
  await userEvent.click(button('Save'));
  expect(face()).toBeNull();
  await comes();
  expect(face()).not.toBeNull();

  await userEvent.click(button('Change Pepper'));
  await userEvent.click(button('Remove Pepper'));
  expect(kept('wander-pets-faces')).toEqual({});
});

it('hears of a dog that was made in another window', () => {
  render(<App />);
  localStorage.setItem(
    'wander-pets',
    JSON.stringify({ own: [{ ...pepper, id: 'own-dog1' }], chosen: 'own-dog1' }),
  );
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'wander-pets' })));
  expect(theDog()).toBe('Pepper rusty beach auto');
});

it('brings a dog along with a link, once', async () => {
  history.replaceState(null, '', linkTo(pepper));
  render(<App />);
  expect(theDog()).toBe('Pepper rusty beach auto');
  expect(location.hash).toBe('');

  await userEvent.click(radio('Bodhi'));
  act(() => {
    history.replaceState(null, '', linkTo(pepper));
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(theDog()).toBe('Pepper rusty beach auto');
  expect(kept().own).toHaveLength(1);
});

it('copies a link that brings the same dog to somebody else', async () => {
  const user = userEvent.setup();
  history.replaceState(null, '', linkTo(pepper));
  render(<App />);
  await user.click(button('Copy a link to Pepper'));
  const { hash } = new URL(await navigator.clipboard.readText());
  const dog = fromCode(new URLSearchParams(hash.slice(1)).get('dog'));
  expect(dog).toEqual({ ...pepper, id: null });
});

it('says so when there is no more room', () => {
  const own = Array.from({ length: MOST_DOGS }, (_, n) => ({ ...pepper, id: `own-dog${n}` }));
  localStorage.setItem('wander-pets', JSON.stringify({ own, chosen: 'own-dog3' }));
  render(<App />);
  expect(screen.queryByRole('button', { name: 'New dog' })).toBeNull();
  expect(screen.getByText(/room for 12 dogs/)).toBeTruthy();
});

it('is not upset by what somebody else has stored', () => {
  localStorage.setItem('wander-pets', '{"own":[{"base":"cat"},7],"chosen":"constructor"}');
  localStorage.setItem('wander-pets-look', 'not even JSON');
  render(<App />);
  expect(theDog()).toBe('Shadow auto');
});
