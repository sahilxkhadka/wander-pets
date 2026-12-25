// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { DogPicker, LookPicker, TrickButton } from '../src/index.js';

afterEach(cleanup);

it('offers all dogs, and tells which one was picked', async () => {
  const [onChoose, onMake] = [vi.fn(), vi.fn()];
  const own = [
    { id: 'own-a', name: 'Pepper' },
    { id: 'own-b', name: 'Salt' },
  ];
  const faces = { 'own-a': 'data:image/webp;base64,AAAA' };
  render(<DogPicker {...{ own, faces, onChoose, onMake }} chosen="own-b" />);
  expect(screen.getAllByRole('radio')).toHaveLength(7);
  expect(screen.getByRole('radio', { name: 'Salt' }).checked).toBe(true);
  expect(screen.getByText('S')).toBeTruthy(); // no photo of it yet
  await userEvent.click(screen.getByRole('radio', { name: 'Tiger' }));
  expect(onChoose).toHaveBeenCalledExactlyOnceWith('tiger');
  await userEvent.click(screen.getByRole('button', { name: 'New dog' }));
  expect(onMake).toHaveBeenCalledOnce();
});

it('says what a look is good for', async () => {
  const onChange = vi.fn();
  render(<LookPicker title="Look" value="pixel" onChange={onChange} />);
  expect(screen.getByRole('group', { name: 'Look' }).textContent).toContain('The lightest of all');
  await userEvent.click(screen.getByRole('radio', { name: 'Live 3D' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith('live');
});

it('asks for a trick, unless the dog has not learned it yet', async () => {
  const onClick = vi.fn();
  const trick = { dog: 'rusty', trick: 'bow', title: 'Bow', onClick };
  const { rerender } = render(<TrickButton {...trick} />);
  await userEvent.click(screen.getByRole('button', { name: 'Bow' }));
  expect(onClick).toHaveBeenCalledOnce();
  rerender(<TrickButton {...trick} disabled />);
  await userEvent.click(screen.getByRole('button', { name: 'Bow' }));
  expect(onClick).toHaveBeenCalledOnce();
});
