// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { DogEditor, startFrom } from '../src/index.js';

const onChange = vi.fn();

function Test() {
  const [dog, setDog] = useState({ ...startFrom('rusty'), name: 'Pepper', id: 'own-pepper' });
  const change = (next) => {
    onChange(next);
    setDog(next);
  };
  return <DogEditor value={dog} onChange={change} />;
}

const choose = (group, option) =>
  userEvent.click(
    within(screen.getByRole('group', { name: group })).getByRole('radio', { name: option }),
  );

afterEach(() => {
  cleanup();
  onChange.mockReset();
});

it('changes one thing at a time', async () => {
  render(<Test />);
  await choose('Coat colour', 'Grey');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ base: 'rusty', coat: 'grey', name: 'Pepper' }),
  );
  await choose('Place', 'Beach at sunrise');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ coat: 'grey', place: 'beach' }),
  );
});

it('keeps the body, the name and the place when it starts from another dog', async () => {
  render(<Test />);
  fireEvent.change(screen.getByRole('slider', { name: 'Legs, short to long' }), {
    target: { value: '-40' },
  });
  await choose('Collar', 'Blue');
  await choose('Start from', 'Shadow');
  expect(onChange).toHaveBeenLastCalledWith({
    ...startFrom('shadow'),
    legs: -40,
    name: 'Pepper',
    id: 'own-pepper',
    place: 'woods',
  });
});

it('shows what the dog has from the one it was made of', () => {
  render(<DogEditor value={startFrom('toffee')} onChange={onChange} />);
  const chosen = (group) =>
    within(screen.getByRole('group', { name: group })).getByRole('radio', { checked: true }).value;
  expect(chosen('Eyes')).toBe('amber');
  expect(chosen('Nose')).toBe('brown');
  expect(chosen('Ears')).toBe('half');
  expect(chosen('Tail')).toBe('up');
});
