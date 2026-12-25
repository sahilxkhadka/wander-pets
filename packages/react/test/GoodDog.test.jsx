// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { StrictMode, createRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoodDog, startFrom } from '../src/index.js';

// There is no video and no canvas in here, so a stand-in for the stage writes down what it is told.
const stages = vi.hoisted(() => []);

vi.mock(import('@good-dog/engine'), async (load) => ({
  ...(await load()),
  DogStage: class {
    play = vi.fn(() => true);
    show = vi.fn();
    feel = vi.fn();
    hears = vi.fn();
    there = vi.fn();
    remove = vi.fn();
    setQuality = vi.fn();
    choose = vi.fn((look) => {
      this.look = look;
    });

    constructor(box, options) {
      Object.assign(this, options, { box });
      stages.push(this);
    }
  },
}));

const theStage = () => stages.at(-1);

beforeEach(() => {
  stages.length = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('shows one of the five', () => {
  render(<GoodDog dog="rusty" look="pixel" mood="rest" className="mine" title="My dog" />);
  expect(theStage().look).toBe('pixel');
  expect(theStage().show).toHaveBeenCalledExactlyOnceWith('rusty');
  expect(theStage().feel).toHaveBeenLastCalledWith('rest');
  expect(screen.getByRole('img', { name: 'Rusty, a dog' })).toBe(theStage().box);
  expect(screen.getByTitle('My dog').className).toBe('good-dog mine');
});

it('takes one of the five to another place', () => {
  render(<GoodDog dog="rusty" place="beach" />);
  expect(theStage().show.mock.lastCall[0]).toEqual({
    base: 'rusty',
    name: 'Rusty',
    place: 'beach',
  });
});

it('does not call the dog again for the same dog in a new object', () => {
  const pepper = { ...startFrom('bodhi'), name: 'Pepper' };
  const { rerender } = render(<GoodDog dog={pepper} />);
  rerender(<GoodDog dog={{ ...pepper }} />);
  expect(theStage().show).toHaveBeenCalledTimes(1);
  rerender(<GoodDog dog={{ ...pepper, coat: 'black' }} />);
  expect(theStage().show).toHaveBeenCalledTimes(2);
  expect(stages).toHaveLength(1);
});

it('waits until a slider rests before it changes a dog that is being made', () => {
  vi.useFakeTimers();
  const dog = startFrom('bodhi');
  const { rerender } = render(<GoodDog draft dog={dog} />);
  for (const size of [10, 20, 30]) {
    act(() => vi.advanceTimersByTime(50));
    rerender(<GoodDog draft dog={{ ...dog, size }} />);
  }
  expect(theStage().show).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(250));
  expect(theStage().show).toHaveBeenCalledOnce();
  expect(theStage().show.mock.lastCall).toMatchObject([{ size: 30 }, { draft: true }]);
});

it('changes the look, the mood and the headphones of the dog that is there', () => {
  const { rerender } = render(<GoodDog />);
  rerender(<GoodDog look="live" quality="light" mood="breathe" headphones />);
  expect(stages).toHaveLength(1);
  expect(theStage().choose).toHaveBeenCalledWith('live');
  expect(theStage().setQuality).toHaveBeenCalledWith('light');
  expect(theStage().feel).toHaveBeenLastCalledWith('breathe');
  expect(theStage().hears).toHaveBeenLastCalledWith(true);
});

it('has a home-made dog painted now or later, and says how far it is', () => {
  const pepper = { ...startFrom('bodhi'), name: 'Pepper', coat: 'gold' };
  const onPainting = vi.fn();
  const { rerender } = render(<GoodDog dog={pepper} paint="later" onPainting={onPainting} />);
  expect(theStage().paint).toBe('later');
  rerender(<GoodDog dog={pepper} onPainting={onPainting} />);
  expect(theStage().paint).toBe('auto');
  expect(theStage().show).toHaveBeenCalledTimes(2);
  theStage().on.painting({ state: 'on', share: 0.5 });
  expect(onPainting).toHaveBeenLastCalledWith({ state: 'on', share: 0.5 });
});

it('can be asked for a trick', () => {
  const dog = createRef();
  render(<GoodDog ref={dog} />);
  expect(dog.current.play('wave')).toBe(true);
  expect(theStage().play).toHaveBeenCalledWith('wave');
  dog.current.wake();
  expect(theStage().there).toHaveBeenCalled();
});

it('calls whoever listens now', () => {
  const early = vi.fn();
  const late = vi.fn();
  const { rerender } = render(<GoodDog onTrick={early} />);
  rerender(<GoodDog onTrick={late} />);
  theStage().on.trick('spin');
  theStage().on.busy('Calling Shadow'); // nobody listens to that
  expect(early).not.toHaveBeenCalled();
  expect(late).toHaveBeenCalledWith('spin', undefined);
});

it('notices when somebody is there', () => {
  render(<GoodDog />);
  window.dispatchEvent(new Event('pointermove'));
  window.dispatchEvent(new Event('pointermove'));
  expect(theStage().there).toHaveBeenCalledOnce();
});

it('goes away with its component, also in strict mode', () => {
  const { unmount } = render(<GoodDog dog="tiger" />, { wrapper: StrictMode });
  expect(stages).toHaveLength(2);
  expect(stages[0].remove).toHaveBeenCalledOnce();
  expect(stages[1].show).toHaveBeenCalledWith('tiger');
  unmount();
  expect(stages[1].remove).toHaveBeenCalledOnce();
});
